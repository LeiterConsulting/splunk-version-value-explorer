// Source collection only. Bodies are retained locally and never grant assessment credit.
import {createHash, randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const plan=JSON.parse(readFileSync(path.join(directory,'plan.json')));
const {planDigest,...input}=plan;
const digest=b=>createHash('sha256').update(b).digest('hex');
const now=()=>new Date().toISOString();
assert.equal(digest(JSON.stringify(input)),planDigest);
assert.equal(planDigest,'30c7587306176e19278163fe58b038ae92b5ebaab548825923661de46bbb8e72');
const domains=new Set(['help.splunk.com','www.splunk.com','lantern.splunk.com','splunkbase.splunk.com','www.fedramp.gov','advisory.splunk.com','splunk.github.io']);
const check=url=>{const u=new URL(url);assert(u.protocol==='https:' && domains.has(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.hash);};
// Only this reviewed documentation move is eligible. Never follow an issue feed to a landing page.
const editions='https://help.splunk.com/en/splunk-enterprise-security-8/enterprise-security-editions';
const moved=editions+'/overview-of-splunk-enterprise-security-editions';
const ua='VersionCompass public documentation review';
const out=path.resolve(process.argv[2]);
function save(file,obj){const p=path.join(out,file);writeFileSync(p+'.tmp',JSON.stringify(obj,null,2),{mode:0o600,flag:'wx',flush:true});renameSync(p+'.tmp',p)}
const mode=process.argv[3];
assert(['first','resume'].includes(mode));
const keys={planDigest,base:plan.basis.commit,runId:process.env.GITHUB_RUN_ID,
 attempt:process.env.GITHUB_RUN_ATTEMPT,head:process.env.GITHUB_SHA,reviewCredit:0,publicationAllowed:false};
assert(keys.head && keys.runId && keys.attempt==='1');
const file=name=>path.join(out,name);
const read=name=>readFileSync(file(name));
const boundary=31;
let run,rows=[],recovery=null;
if(mode==='first'){
 mkdirSync(out,{mode:0o700});mkdirSync(file('bodies'),{mode:0o700});
 run={id:randomUUID(),start:now(),planDigest,base:plan.basis.commit,runId:process.env.GITHUB_RUN_ID??null,attempt:process.env.GITHUB_RUN_ATTEMPT??null,head:process.env.GITHUB_SHA??null,reviewCredit:0,publicationAllowed:false};
 save('start.json',run);
}else{
 const expected=process.argv[4];
 assert(!existsSync(file('collection.json')) && !existsSync(file('resumed.json')));
 const initial=read('initial.json');
 assert.equal(digest(initial),expected);
 const {rows:first,...metadata}=JSON.parse(initial);
 assert(!existsSync(file('bodies')) && !existsSync(file('checkpoint.json')));
 run=metadata;
 const saved=read('initial-index.json');
 assert.equal(digest(saved),process.argv[5]);
 const index=JSON.parse(saved);
 assert.equal(index.run,run.id);
 assert.equal(index.entries.length,first.filter(r=>r.state==='received').length);
 assert.deepEqual(run,{id:run.id,start:run.start,...keys});
 assert(Date.parse(now())-Date.parse(run.start)<600000 && now()>=run.start);
 assert.equal(first.length,boundary);
 for(const [i,row]of first.entries()){
  assert(row.i===i && row.url===plan.fetches[i].url && row.started>=run.start && row.started<=row.observedAt && row.observedAt<=now());
  assert(row.state==='held'||row.state==='received');
  const matches=index.entries.filter(e=>e.i===i);
  if(row.state==='received'){
   assert.equal(matches.length,1);
   const [e]=matches;
   assert(row.http===200 && row.bytes>0 && /^[a-f0-9]{64}$/.test(row.sha256));
   assert(e.sha256===row.sha256 && e.url===row.url && e.checkedAt===row.observedAt);
  }else assert.equal(matches.length,0);
 }
 mkdirSync(file('bodies'),{mode:0o700});
 rows=first;
 recovery={preserved:rows.length,remaining:plan.fetches.length-rows.length,resumedAt:now(),initialSha256:expected,initialIndexSha256:digest(saved),freshWorkspace:true};
 writeFileSync(file('resumed.json'),JSON.stringify(recovery),{flag:'wx',mode:0o600});
}
const queue=plan.fetches.map((f,i)=>({url:f.url,i})).slice(rows.length,mode==='first'?boundary:plan.fetches.length);
async function worker(){
 while(queue.length){
  const {url,i}=queue.shift();check(url);
  const row={i,url,started:now(),state:'held'};
  try{
   const get=target=>fetch(target,{redirect:'manual',signal:AbortSignal.timeout(25000),headers:{'User-Agent':ua}});
   let response=await get(url);
   if(url===editions && [301,302,307,308].includes(response.status) && new URL(response.headers.get('location'),url).href===moved){
    row.redirect={from:url,http:response.status,to:moved};await response.body?.cancel();check(moved);
    response=await get(moved);
   }
   row.finalUrl=response.url;
   row.http=response.status;
   row.contentType=response.headers.get('content-type');
   if(response.status!==200){row.reason='HTTP '+response.status;await response.body?.cancel()}
   else{
    let size=0;const pieces=[];
    for await(const chunk of response.body){size+=chunk.length;assert(size<=16*1024**2);pieces.push(chunk)}
    const body=Buffer.concat(pieces);
    row.bytes=size;row.sha256=digest(body);
    const f=path.join(out,'bodies',row.sha256);
    if(!existsSync(f))writeFileSync(f,body,{mode:0o600,flag:'wx',flush:true});
    assert.equal(digest(readFileSync(f)),row.sha256);
    row.title=(body.toString('utf8').match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]||'').trim().slice(0,260);
    if(!size||!/text\/html/i.test(row.contentType)||/site unavailable|access denied|just a moment|page not found|request rejected|attention required|not available/i.test(row.title))row.reason='inspect-body';
    else row.state='received';
   }
  }catch(e){row.reason=e.name==='TimeoutError'?'timeout':'transport-or-readback-error'}
  row.observedAt=now();rows.push(row);save('checkpoint.json',{...run,rows:[...rows].sort((a,b)=>a.i-b.i)});
 }
}
await Promise.all([worker(),worker(),worker()]);
if(mode==='first'){
 assert.equal(rows.length,boundary);
 const initial=read('checkpoint.json');
 writeFileSync(file('initial.json'),initial,{flag:'wx',mode:0o600,flush:true});
 console.log('Controlled process stop after',boundary,'receipts');
 process.exitCode=75;
}else{
assert.equal(rows.length,97);
assert.equal(new Set(rows.map(r=>r.i)).size,97);
const result={...run,recovery,completed:now(),rows:rows.sort((a,b)=>a.i-b.i),received:rows.filter(r=>r.state==='received').length};
save('collection.json',result);
console.log(JSON.stringify({id:run.id,received:result.received,held:rows.filter(r=>r.state!=='received').map(r=>[r.i,r.reason])}));
}
