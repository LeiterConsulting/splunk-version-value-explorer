'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const registry=require('../../content/automation-coverage.json');
const sha=x=>createHash('sha256').update(x).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const now=()=>new Date().toISOString();
const allow=(str)=>{
  const u=new URL(str);
  assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port
    && registry.publicSourceHosts.includes(u.hostname),'source-host');
  return u;
};
const {captureError}=require('./retry-delay.cjs');
const CLOCK=42000;
const redirects=new Set([301,302,303,307,308]);
const MAX=8*1024*1024;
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

async function run(){
  const startedAt=now(), deadline=Date.parse(startedAt)+CLOCK;
  assert.equal(git('rev-parse','HEAD^'),'62a353a5c0f61e5cb5e72138f09f91685a526c5e');
  assert.equal(git('rev-parse','HEAD'),process.env.GITHUB_SHA);
  assert.equal(process.env.GITHUB_REF,'refs/heads/shadow/versioncompass-es89-transport-dec19');
  assert.equal(process.env.GITHUB_RUN_ATTEMPT,'1');
  const ids={
    release:'release-notes-and-resources/8.9/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security',
    matrix:'release-notes-and-resources/8.9/splunk-enterprise-security-release-notes/splunk-enterprise-security-editions-cloud-capability-matrix',
    guide:'administer/8.9/investigations/phishing-investigation-and-threat-analysis-in-splunk-enterprise-security'
  };
  const rows=[];
  fs.mkdirSync('es89-observation');fs.mkdirSync('es89-observation/bytes');
  for(const [source,suffix] of Object.entries(ids)){
    const url='https://help.splunk.com/en/splunk-enterprise-security-8/'+suffix;
    const row={source,url,observedAt:now()};
    try {
      const {bytes,retrySignal,...result}=await probe(url,deadline);
      Object.assign(row,result,{observedAt:now(),retrySignal});
      if(bytes){
        row.sha256=sha(bytes);row.size=bytes.length;
        fs.writeFileSync('es89-observation/bytes/'+row.sha256,bytes);
      }
    } catch(e) {row.status='unavailable'; row.reason=e.name==='TimeoutError'?'request-timeout':'network-error';row.observedAt=now();}
    rows.push(row);
  }
  const receipt={schema:1,scope:'es-editions.history',purpose:'shadow-transport-only',startedAt,completedAt:now(),
    runId:process.env.GITHUB_RUN_ID,runAttempt:process.env.GITHUB_RUN_ATTEMPT,commit:process.env.GITHUB_SHA,
    reviewCredit:0,publicationAllowed:false,rows};
  fs.writeFileSync('es89-observation/result.json',JSON.stringify(receipt,null,2));
  console.log(JSON.stringify(receipt,null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
