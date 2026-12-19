'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {inspect}=require('./checkpoint.cjs');
const registry=require('../../content/automation-coverage.json');
const sha=x=>createHash('sha256').update(x).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const emit=(target,x)=>fs.writeFileSync(target,JSON.stringify(x),{flag:'wx'});
const now=()=>new Date().toISOString();
const allow=(str)=>{
  const u=new URL(str);
  assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port
    && registry.publicSourceHosts.includes(u.hostname),'source-host');
  return u;
};
const {captureError,decideRetry}=require('./retry-delay.cjs');
const CLOCK=80000, RESERVE=14000, BACKOFF=900;
const redirects=new Set([301,302,303,307,308]);
const MAX=8*1024*1024, TOTAL=160*1024*1024;
async function probe(url,deadline) {
  const signal=AbortSignal.timeout(Math.max(1,Math.min(12000,deadline-Date.now())));
  let target=allow(url);
  for(let i=0;i<5;i++){
    const r=await fetch(target,{redirect:'manual',signal,headers:{'User-Agent':'VersionCompass shadow documentation check'}});
    if(redirects.has(r.status)){
      await r.body?.cancel();
      const location=r.headers.get('location');
      if(!location)return {status:'invalid',reason:'redirect-location'};
      try{target=allow(new URL(location,target).href);}
      catch{return {status:'invalid',reason:'redirect-host'};}
      continue;
    }
    if(!r.ok){
      const receipt=captureError(r); await r.body?.cancel();
      return {status:'unavailable',reason:'HTTP '+r.status,retrySignal:receipt};
    }
    const chunks=[];let length=0;
    for await(const chunk of r.body){
      length+=chunk.length;
      if(length>MAX)return {status:'unavailable',reason:'body-size-limit'};
      chunks.push(Buffer.from(chunk));
    }
    const bytes=Buffer.concat(chunks);
    const title=bytes.subarray(0,65536).toString().match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]??'';
    if(!length||/access denied|just a moment|page not found|request rejected|attention required/i.test(title))
      return {status:'invalid',reason:'empty or interstitial body'};
    return {status:'received',bytes,finalUrl:target.href,http:r.status};
  }
  return {status:'invalid',reason:'redirect-limit'};
}
function identity(basis,startedAt) {
  const commit=git('rev-parse','HEAD'), base=git('rev-parse','00aba128925bfb5b117df1cf85eb7f923710d696^');
  git('merge-base','--is-ancestor','00aba128925bfb5b117df1cf85eb7f923710d696',commit);
  assert(git('rev-parse','HEAD^') === 'c12b9d8f5c1b13d8b42f20c07ad85737eea73da4','patched ancestor mismatch');
  assert(commit===process.env.GITHUB_SHA&&base===basis.commit&&
    process.env.GITHUB_EVENT_NAME==='push'&&process.env.GITHUB_REF==='refs/heads/shadow/versioncompass-integrated-advisor97-dec19'&&
    /^\d+$/.test(process.env.GITHUB_RUN_ID)&&process.env.GITHUB_RUN_ATTEMPT==='1','shadow GitHub identity');
  for(const f of basis.files)assert(sha(fs.readFileSync(f.path))===f.sha256,'basis file mismatch');
  return {base,runId:process.env.GITHUB_RUN_ID,runAttempt:process.env.GITHUB_RUN_ATTEMPT,commit,startedAt};
}
async function safeProbe(url,deadline) {
  try { return await probe(url,deadline); }
  catch(e) {
    const reason=e.name==='TimeoutError'?'request-timeout':'network-error';
    return {status:'unavailable',reason,retrySignal:{reason,receivedMs:Date.now()}};
  }
}
function writer(dir,deadline) {
  const bodyDir=path.join(dir,'bytes');
  return (url,result,tries)=>{
    if(!result.bytes) return {url,observedAt:now(),status:result.status,reason:result.reason,tries,
      ...(result.retrySignal?{retrySignal:result.retrySignal}:{})};
    const digest=sha(result.bytes), target=path.join(bodyDir,digest);
    if(!fs.existsSync(target)) {
      const total=fs.readdirSync(bodyDir).reduce((n,k)=>n+fs.statSync(path.join(bodyDir,k)).size,0);
      if(total+result.bytes.length>TOTAL) return {url,observedAt:now(),status:'unavailable',reason:'archive-byte-budget',tries};
      const fd=fs.openSync(target,'wx'); try{fs.writeFileSync(fd,result.bytes);fs.fsyncSync(fd);} finally{fs.closeSync(fd);}
      const d=fs.openSync(bodyDir,'r'); try{fs.fsyncSync(d);} finally{fs.closeSync(d);}
    }
    // Stamp after validated bytes and directory entry are synced. Late bodies
    // remain diagnostic and are never substituted into the original row.
    const observedAt=now();
    return {url,observedAt,status:'received',digest,tries,http:result.http,finalUrl:result.finalUrl};
  };
}
function persist(dir,plan,attempt,rows) {
  const checkpoint={schema:1,attempt,planDigest:plan.planDigest,rows:rows.sort((a,b)=>a.url.localeCompare(b.url))};
  const digest=sha(JSON.stringify(checkpoint));
  emit(path.join(dir,'checkpoint.json'),checkpoint);
  emit(path.join(dir,'control.json'),{cutoff:new Date(Date.parse(attempt.startedAt)+CLOCK).toISOString(),
    capturedAt:now(),digest,attempt,publicationAllowed:false});
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'digest='+digest+'\n');
  return digest;
}
async function collect(plan,dir) {
  const attempt=identity(plan.basis,now());
  const deadline=Date.parse(attempt.startedAt)+CLOCK;
  fs.mkdirSync(dir); fs.mkdirSync(path.join(dir,'bytes'));
  const write=writer(dir,deadline), rows=[], hosts=new Map();
  for(const {url} of plan.fetches){
    const h=allow(url).hostname;
    if(!hosts.has(h))hosts.set(h,[]);
    hosts.get(h).push(url);
  }
  const queue=[];
  while([...hosts.values()].some(x=>x.length))for(const a of hosts.values())if(a.length)queue.push(a.shift());
  let i=0;
  async function worker(){
    for(let url;Date.now()<deadline && (url=queue[i++]);) rows.push(write(url,await safeProbe(url,deadline),1));
  }
  await Promise.all(Array.from({length:4},worker));
  const checkpointDigest=persist(dir,plan,attempt,rows);
  const plannedAt=Date.now();
  const decisions=rows.filter(x=>x.retrySignal).map(x=>({url:x.url,initial:x.retrySignal,
    ...decideRetry(x.retrySignal,{nowMs:plannedAt,cutoffMs:deadline,minimumBackoffMs:BACKOFF,reserveMs:RESERVE})}));
  const batch={schema:1,attempt,planDigest:plan.planDigest,checkpointDigest,plannedAt,
    cutoffMs:deadline,claims:decisions.filter(x=>x.action==='request-claim'||x.action==='wait'),decisions,
    publicationAllowed:false};
  emit(path.join(dir,'batch.json'),batch);
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'claimDigest='+sha(JSON.stringify(batch))+'\n');
  console.log(JSON.stringify({phase:'initial',observed:rows.length,received:rows.filter(x=>x.status==='received').length,
    retryClaims:batch.claims.length,reasonCounts:decisions.reduce((a,x)=>(a[x.reason??x.action]=(a[x.reason??x.action]??0)+1,a),{})}));
}
async function retry(plan,dir,claimsPath) {
  const cp=json(path.join(dir,'checkpoint.json')), ctrl=json(path.join(dir,'control.json'));
  const batch=json(claimsPath), start=identity(plan.basis,ctrl.attempt.startedAt);
  const deadline=Date.parse(start.startedAt)+CLOCK;
  assert(sha(JSON.stringify(batch))===process.env.CLAIM_DIGEST && batch.schema===1 &&
    batch.cutoffMs===deadline && JSON.stringify(batch.attempt)===JSON.stringify(start) &&
    batch.publicationAllowed===false,'immutable exact-attempt claim expected');
  assert(batch.checkpointDigest===process.env.INITIAL_DIGEST && batch.planDigest===plan.planDigest,'initial proof drift');
  const readBody=d=>fs.readFileSync(path.join(dir,'bytes',d));
  const first=inspect({plan,attempt:start,checkpoint:cp,checkpointDigest:batch.checkpointDigest,
    observedAt:now(),cutoff:ctrl.cutoff,readBody});
  const rows=new Map(cp.rows.map(r=>[r.url,r]));
  const write=writer(dir,deadline), records=[];
  // This job alone owns dispatch, attempts >1 are refused in identity().
  // A killed job is not replayed; the original immutable checkpoint survives.
  assert(new Set(batch.claims.map(x=>x.url)).size===batch.claims.length,'duplicate claim');
  for (const c of [...batch.claims].sort((a,b)=>a.notBeforeMs-b.notBeforeMs)) {
    const original=rows.get(c.url);
    assert(original?.tries===1 && JSON.stringify(original.retrySignal)===JSON.stringify(c.initial),'invalid claimed retry');
    const expected=decideRetry(c.initial,{nowMs:batch.plannedAt,cutoffMs:deadline,minimumBackoffMs:BACKOFF,reserveMs:RESERVE});
    assert(['wait','request-claim'].includes(expected.action) && c.notBeforeMs===expected.notBeforeMs &&
      c.lastDispatchMs===expected.lastDispatchMs,'wrong retry timing');
    if(Math.max(Date.now(),c.notBeforeMs)>=c.lastDispatchMs){
      records.push({url:c.url,reason:'insufficient-time-after-checkpoint'});continue;
    }
    while(Date.now()<c.notBeforeMs) await new Promise(r=>setTimeout(r,Math.max(1,c.notBeforeMs-Date.now())));
    if(Date.now()>=c.lastDispatchMs){records.push({url:c.url,reason:'reserve-exhausted'});continue;}
    const dispatchedAt=now();
    const row=write(c.url,await safeProbe(c.url,deadline),2);
    const accepted=Date.parse(row.observedAt)<deadline && row.status==='received';
    if(accepted) rows.set(c.url,{...row,firstAttempt:original});
    records.push({url:c.url,dispatchedAt,notBeforeMs:c.notBeforeMs,accepted,result:row});
  }
  emit(path.join(dir,'retry-transitions.json'),{schema:1,attempt:start,claimDigest:process.env.CLAIM_DIGEST,
    firstScopeCount:first.dispositions.length,records,publicationAllowed:false});
  fs.renameSync(path.join(dir,'checkpoint.json'),path.join(dir,'initial-checkpoint.json'));
  fs.renameSync(path.join(dir,'control.json'),path.join(dir,'initial-control.json'));
  persist(dir,plan,start,[...rows.values()]);
  console.log(JSON.stringify({phase:'retry',sent:records.filter(x=>x.dispatchedAt).length,
    recovered:records.filter(x=>x.accepted).length,unattempted:records.filter(x=>!x.dispatchedAt).length}));
}
function replay(plan,dir){
  const ctrl=json(path.join(dir,'control.json')), checkpoint=json(path.join(dir,'checkpoint.json'));
  const attempt=identity(plan.basis,ctrl.attempt.startedAt);
  assert(ctrl.publicationAllowed===false && ctrl.digest===process.env.COLLECTOR_DIGEST,'output digest disagreement');
  assert(ctrl.cutoff===new Date(Date.parse(attempt.startedAt)+CLOCK).toISOString(),'cutoff disagreement');
  const o=inspect({plan,attempt,checkpoint,checkpointDigest:process.env.COLLECTOR_DIGEST,
    observedAt:now(),cutoff:ctrl.cutoff,readBody:d=>fs.readFileSync(path.join(dir,'bytes',d))});
  emit(process.env.REPLAY_OUT || 'transport-replay.json',o);
  const counts={};
  for(const {owner,state} of o.dispositions){counts[owner]??={};counts[owner][state]=(counts[owner][state]??0)+1;}
  console.log(JSON.stringify({counts,reviewCredit:0,publicationAllowed:false}));
}
async function main(){
  const [mode,p,dir]=process.argv.slice(2);
  const plan=json(p);
  if(mode==='collect')return collect(plan,dir);
  if(mode==='retry')return retry(plan,dir,process.argv[5]);
  assert(mode==='replay','invalid mode');
  return replay(plan,dir);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

