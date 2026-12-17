'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict'), cp=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {record,ack,status,sha}=require('./handoff.cjs');
const pub=()=>false, dir='shadow-proof', ledger=dir+'/ledger';
const pin='62a353a5c0f61e5cb5e72138f09f91685a526c5e';
const id='aiSaiaCloudConnected240';
const read=(file)=>JSON.parse(fs.readFileSync(file,'utf8'));
const source=()=>read('content/datasets/guidance.json').sources[id];
const clock=()=>new Date().toISOString();
const roles={'process':'processor','audit':'audit','admission':'publisher-check'};
const scope=()=>{
  const {goals,claims}=read('content/advisor-admission.json');
  const {registryVersion,capabilities}=read('content/automation-coverage.json');
  assert.equal(registryVersion,'1.5.4');
  return ['agent-mode','soc-workflow'].map(goal=>{
    assert(goals[goal].some(i=>claims.find(c=>c.id===i).sources.includes(id)));
    const row=capabilities.find(c=>c.id==='advisor.'+goal);
    assert(!row.sources.some(s=>s.id===id));
    return {goal,capability:row.id,watch:row.primaryOwner};
  });
};
function put(file,obj){fs.writeFileSync(file,JSON.stringify(obj)+'\n',{flag:'wx'});}
const semantic=({sourceSha256,observedAt,...claim})=>claim;
const collectTyped=(body,when)=>{
  const child=cp.spawnSync(process.env.VC_SHADOW_PYTHON||'/tmp/vc-source-venv/bin/python',[__dirname+'/headed.py','/dev/stdin',when],{input:body,encoding:'utf8',timeout:12000,maxBuffer:32768});
  if(child.status!==0)throw Error('headed evidence not verified');
  const typed=JSON.parse(child.stdout); assert.equal(typed.sourceSha256,sha(body)); assert.equal(typed.url,source().url);
  return typed;
};
async function sourceRead(){
  const res=await fetch(source().url,{redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(res.status!==200)return {status:'unavailable',http:res.status};
  const body=Buffer.from(await res.arrayBuffer()); const observedAt=clock();
  assert(body.length>0&&body.length<500000);
  try{return {status:'evidence-received',http:200,byteLength:body.length,typed:collectTyped(body,observedAt)};}
  catch {return {status:'needs-review',reason:'headed-proof',http:200,bodySha256:sha(body)};}
}
async function main(){
 const stage=process.argv[2];
 const parent=cp.execFileSync('git',['rev-parse','HEAD^^'],{encoding:'utf8'}).trim();
 assert.equal(parent,pin);
 const affected=scope(); assert.deepEqual(affected.map(x=>x.watch),['version-release-watch','es-editions-watch']);
 assert.equal(new URL(source().url).hostname,'help.splunk.com');
 if(stage==='collect'){
   fs.mkdirSync(dir,{recursive:true});
   const startedAt=clock();
   let result;
   try{
     const http=await fetch(source().url,{redirect:'manual',signal:AbortSignal.timeout(25000)});
     result={http:http.status,status:'unavailable'};
     if (http.ok) {
       const body=Buffer.from(await http.arrayBuffer()); assert(body.length>0&&body.length<500000);
       const seen=clock();
       try{result={http:200,status:'evidence-received',byteLength:body.length,typed:collectTyped(body,seen)};}
       catch{result={http:200,status:'needs-review',reason:'headed-proof',bodySha256:sha(body)};}
     }
   }catch(error){result={status:'unavailable',reason:error.name};}
   const observedAt=clock(), receipt={schema:1,base:pin,sourceId:id,url:source().url,section:source().section,routes:affected,attempt:{githubRun:process.env.GITHUB_RUN_ID,githubAttempt:process.env.GITHUB_RUN_ATTEMPT,startedAt,observedAt},result,reviewCredit:0,publicationAllowed:pub()};
   put(dir+'/receipt.json',receipt);
   const bytes=fs.readFileSync(dir+'/receipt.json');
   const offers=['release','es'].map(owner=>({version:1,owner,run:randomUUID(),day:new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(startedAt)),startedAt,checkpoint:sha(bytes)}));
   for(const offer of offers)record(ledger,offer,bytes);
   put(dir+'/offers.json',offers);
   console.log('COLLECT',JSON.stringify({digest:sha(bytes),attempt:receipt.attempt,result,routes:affected}));
 }else if(roles[stage]){
   const bytes=fs.readFileSync(dir+'/receipt.json'), r=JSON.parse(bytes);
   const offers=read(dir+'/offers.json');
   assert.equal(r.attempt.githubRun,process.env.GITHUB_RUN_ID);
   assert.equal(r.attempt.githubAttempt,process.env.GITHUB_RUN_ATTEMPT);
   assert.equal(r.base,pin);assert.equal(r.sourceId,id);assert.equal(r.section,source().section);assert.equal(r.url,source().url);
   assert.equal(r.publicationAllowed,false);assert.equal(r.reviewCredit,0);
   assert.deepEqual(r.routes,affected);assert.deepEqual(offers.map(x=>x.owner),['release','es']);
   for(const o of offers){assert.equal(o.checkpoint,sha(bytes));assert.equal(o.startedAt,r.attempt.startedAt);}
   if(r.result.status==='evidence-received')assert.equal(r.result.typed.boundary.reviewCredit,0);
   if(stage==='audit'){
     if(r.result.status==='evidence-received'){
       const replay=await sourceRead();
       assert.equal(replay.status,'evidence-received','independent source evidence unavailable');
       assert.deepEqual(semantic(replay.typed),semantic(r.result.typed),'independent headed evidence differs');
       put(dir+'/independent-source.json',{checkedAt:replay.typed.observedAt,collectorSha256:r.result.typed.sourceSha256,independentSha256:replay.typed.sourceSha256,typedEvidenceAgrees:true,receiptSha256:sha(bytes)});
     }
     assert.throws(()=>ack(ledger,offers[0],'audit',Buffer.concat([bytes,Buffer.from('x')]),clock()),/mismatch/);
     assert.throws(()=>ack(ledger,{...offers[0],startedAt:r.attempt.observedAt},'audit',bytes,clock()),/ENOENT/);
   }
   for(const o of offers){assert(ack(ledger,o,roles[stage],bytes,clock()));assert(!ack(ledger,o,roles[stage],bytes,clock()));}
   if(stage==='admission'){
     if(r.result.status==='evidence-received'){
       const audited=read(dir+'/independent-source.json');
       assert.equal(audited.receiptSha256,sha(bytes)); assert.equal(audited.collectorSha256,r.result.typed.sourceSha256);
       assert.equal(audited.typedEvidenceAgrees,true); assert.match(audited.independentSha256,/^[0-9a-f]{64}$/);
     }
     const now=clock(), states=status(ledger,offers,now,now);
     assert(states.every(x=>x.status==='handoff-complete'&&!x.publicationAllowed));
     const proof={receipt:r,receiptSha256:sha(bytes),states,verdict:r.result.status==='evidence-received'?'scoped-independent-source-replay':'blocked-source-delivery-recorded',noWrite:true,newReviewCredit:0};
     put(dir+'/proof.json',proof);
     console.log('FINAL_SHADOW',JSON.stringify(proof));
   }else console.log(stage,sha(bytes),r.result.status);
 }else throw Error('Only named shadow stages are allowed');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
