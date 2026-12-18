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
const retryable=new Set([408,425,429,500,502,503,504]);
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
      await r.body?.cancel();
      return {status:'unavailable',reason:'HTTP '+r.status,retry:retryable.has(r.status)};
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
  const commit=git('rev-parse','HEAD'), base=git('rev-parse','HEAD^');
  assert(commit===process.env.GITHUB_SHA&&base===basis.commit&&
    process.env.GITHUB_EVENT_NAME==='push'&&process.env.GITHUB_REF==='refs/heads/shadow/versioncompass-supplemental-collect-dec18'&&
    /^\d+$/.test(process.env.GITHUB_RUN_ID)&&process.env.GITHUB_RUN_ATTEMPT==='1','shadow GitHub identity');
  for(const f of basis.files)assert(sha(fs.readFileSync(f.path))===f.sha256,'basis file mismatch');
  return {base,runId:process.env.GITHUB_RUN_ID,runAttempt:process.env.GITHUB_RUN_ATTEMPT,commit,startedAt};
}
async function collect(plan,dir){
  const attempt=identity(plan.basis,now());
  const deadline=Date.parse(attempt.startedAt)+210000, cutoff=new Date(deadline).toISOString();
  fs.mkdirSync(dir);fs.mkdirSync(path.join(dir,'bytes'));let total=0;const rows=[];let i=0;
  const hosts=new Map();
  for(const {url} of plan.fetches){
    const h=allow(url).hostname;
    if(!hosts.has(h))hosts.set(h,[]);
    hosts.get(h).push(url);
  }
  const queue=[];
  while([...hosts.values()].some(x=>x.length))for(const arr of hosts.values())if(arr.length)queue.push(arr.shift());
  async function worker(){
    for(let url;Date.now()<deadline&&(url=queue[i++]);){
      let result, tries=0;
      for(;tries<2;){
        ++tries;
        try{result=await probe(url,deadline);}catch(e){
          result={status:'unavailable',reason:e.name==='TimeoutError'?'request-timeout':'network-error',retry:true};
        }
        if(!result.retry||tries>=2||deadline-Date.now()<1500)break;
        await new Promise(r=>setTimeout(r,900));
      }
      const observedAt=now();
      if(result.bytes){
        const digest=sha(result.bytes), target=path.join(dir,'bytes',digest);
        if(!fs.existsSync(target)){
          if(total+result.bytes.length>TOTAL){
            rows.push({url,observedAt,status:'unavailable',reason:'archive-byte-budget',tries});
            continue;
          }
          total+=result.bytes.length;
          fs.writeFileSync(target,result.bytes,{flag:'wx'});
        }
        rows.push({url,observedAt,status:'received',digest,tries,http:result.http,finalUrl:result.finalUrl});
      }else rows.push({url,observedAt,status:result.status,reason:result.reason,tries});
    }
  }
  await Promise.all(Array.from({length:4},worker));
  const checkpoint={schema:1,attempt,planDigest:plan.planDigest,rows:rows.sort((a,b)=>a.url.localeCompare(b.url))};
  // This output travels independently of the uploaded body files.
  const digest=sha(JSON.stringify(checkpoint));
  emit(path.join(dir,'checkpoint.json'),checkpoint);
  emit(path.join(dir,'control.json'),{cutoff,capturedAt:now(),digest,attempt,publicationAllowed:false});
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'digest='+digest+'\n');
  console.log(JSON.stringify({scheduled:plan.fetches.length,observed:rows.length,received:rows.filter(r=>r.status==='received').length,uniqueBodyBytes:total,retried:rows.filter(r=>r.tries>1).length}));
}
function replay(plan,dir){
  const ctrl=json(path.join(dir,'control.json')), checkpoint=json(path.join(dir,'checkpoint.json'));
  const attempt=identity(plan.basis,ctrl.attempt.startedAt);
  assert(ctrl.publicationAllowed===false && ctrl.digest===process.env.COLLECTOR_DIGEST,'output digest disagreement');
  assert(ctrl.cutoff===new Date(Date.parse(attempt.startedAt)+210000).toISOString(),'cutoff disagreement');
  const o=inspect({plan,attempt,checkpoint,checkpointDigest:process.env.COLLECTOR_DIGEST,
    observedAt:now(),cutoff:ctrl.cutoff,readBody:d=>fs.readFileSync(path.join(dir,'bytes',d))});
  emit('transport-replay.json',o);
  const counts={};
  for(const {owner,state} of o.dispositions){counts[owner]??={};counts[owner][state]=(counts[owner][state]??0)+1;}
  console.log(JSON.stringify({counts,reviewCredit:0,publicationAllowed:false}));
}
async function main(){
  const [mode,p,dir]=process.argv.slice(2);
  const plan=json(p);
  if(mode==='collect')return collect(plan,dir);
  assert(mode==='replay','invalid mode');
  return replay(plan,dir);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

