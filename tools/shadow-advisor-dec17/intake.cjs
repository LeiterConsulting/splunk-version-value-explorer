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
async function main(){
 const stage=process.argv[2];
 const parent=cp.execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim();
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
       const text=body.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
       const predicates={versionRow:/2\.4\.0\s+2\.0\.x\s+10\.4\.x and higher/i.test(text), paid:/qualifying paid license/i.test(text), freshSetup:/requires a fresh setup/i.test(text), commercial:/supported AWS commercial region/i.test(text)};
       result={http:http.status,status:Object.values(predicates).every(Boolean)?'evidence-received':'needs-review',byteLength:body.length,bodySha256:sha(body),predicates};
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
   if(r.result.status==='evidence-received')assert(Object.values(r.result.predicates).every(Boolean));
   if(stage==='audit'){
     assert.throws(()=>ack(ledger,offers[0],'audit',Buffer.concat([bytes,Buffer.from('x')]),clock()),/mismatch/);
     assert.throws(()=>ack(ledger,{...offers[0],startedAt:r.attempt.observedAt},'audit',bytes,clock()),/ENOENT/);
   }
   for(const o of offers){assert(ack(ledger,o,roles[stage],bytes,clock()));assert(!ack(ledger,o,roles[stage],bytes,clock()));}
   if(stage==='admission'){
     const now=clock(), states=status(ledger,offers,now,now);
     assert(states.every(x=>x.status==='handoff-complete'&&!x.publicationAllowed));
     const proof={receipt:r,receiptSha256:sha(bytes),states,verdict:r.result.status==='evidence-received'?'scoped-transport-only':'blocked-source-delivery-recorded',noWrite:true,newReviewCredit:0};
     put(dir+'/proof.json',proof);
     console.log('FINAL_SHADOW',JSON.stringify(proof));
   }else console.log(stage,sha(bytes),r.result.status);
 }else throw Error('Only named shadow stages are allowed');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});