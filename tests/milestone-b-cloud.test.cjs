'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../scripts/lib/milestone-b-cloud.cjs');
const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
const {assess}=require('../scripts/check-soak.cjs');
const policy=require('../content/soak-policy.json');
function fixture(){
  const review=gate.load('.'),{s:{branch,base,previous}}=review;
  const repo='LeiterConsulting/splunk-version-value-explorer',ref='refs/pull/453/merge';
  const repository={id:1366223729,full_name:repo,owner:{id:152733483}};
  const merge='b'.repeat(40),head='a'.repeat(40),tree='c'.repeat(40);
  const event={repository,number:453,action:'synchronize',before:previous.head,after:head,
    pull_request:{number:453,state:'open',draft:true,merged:false,merge_commit_sha:previous.merge,
      base:{repo:structuredClone(repository),ref:'main',sha:base},head:{repo:structuredClone(repository),ref:branch,sha:head}}};
  const env={GITHUB_ACTIONS:'true',GITHUB_JOB:'validate',GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',
    GITHUB_EVENT_NAME:'pull_request',GITHUB_RUN_ATTEMPT:'1',GITHUB_RUN_ID:'99000000000',GITHUB_REF:ref,
    GITHUB_SHA:merge,GITHUB_WORKFLOW_SHA:merge,GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,
    GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main'};
  return {env,event,frame:{merge,head,tree,parents:[base,head],headParents:[previous.head],headTree:tree},review,
    now:Date.parse(review.a.checkedAt)+3000};
}
const bind=f=>gate.context(f.env,f.event,f.frame,f.review,f.now);
test('Cloud correction binds a single reviewed reader, its exact input set and its historical refusals',()=>{
  const {s,a}=gate.load('.'),{s:prior}=gate.historical('.');
  assert.equal(s.previous.run,'53031567027');assert.equal(s.previous.outcome,'automatic-validation-passed-visual-acceptance-held');
  assert.equal(s.reader.reader,'vc-41bb5422d30a2b5d');
  assert.deepEqual(s.reader,require('../scripts/export-evidence.cjs').exportReader());
  assert.notEqual(prior.inputsSHA256,s.inputsSHA256);
  assert.throws(()=>require('../scripts/lib/milestone-b-main.cjs').load('.'));
  const pr=require('../scripts/lib/milestone-b-pr.cjs'),b=require('../scripts/lib/milestone-b-review.cjs');
  for(const digest of [prior.inputsSHA256,'0'.repeat(64)])assert.throws(()=>pr.controls('.',b.load('.').scope,digest),/report inputs changed/);
  assert.throws(()=>b.projectHeader('.',[],prior.reader));
  for(const k of Object.keys(s))assert.throws(()=>gate.audit({...s,[k]:null},a));
  for(const k of Object.keys(s.limits))assert.throws(()=>gate.audit(s,{...a,limits:{...a.limits,[k]:true}}));
  assert.throws(()=>gate.audit(s,{...a,checkedAt:s.expiresAt}));
});
test('Only the next draft synchronization on the exact tree and first attempt is eligible for verification',()=>{
  const f=fixture(),b=bind(f),{s}=f.review;
  assert.deepEqual([b.phase,b.runId,b.merge,b.head,b.prior,b.publicationAllowed],['draft',f.env.GITHUB_RUN_ID,f.frame.merge,f.frame.head,s.previous.head,false]);
  for(const hint of [undefined,null,f.frame.merge,s.previous.merge]){
    f.event.pull_request.merge_commit_sha=hint;assert.deepEqual(bind(f),b);
  }
  for(const edit of [
    x=>x.env.GITHUB_RUN_ATTEMPT='2',x=>x.env.GITHUB_EVENT_NAME='push',x=>x.env.GITHUB_WORKFLOW_SHA=x.frame.tree,
    x=>x.event.action='opened',x=>x.event.pull_request.draft=false,x=>x.event.pull_request.auto_merge={},
    x=>x.frame.parents.reverse(),x=>x.frame.headParents=[],x=>x.frame.headTree=x.frame.head,
    x=>x.event.before=s.previous.merge,x=>x.event.pull_request.head.repo.id=0,
    x=>x.event.pull_request.base.sha=x.frame.head,x=>x.event.pull_request.number=452,
    x=>x.now=Date.parse(s.expiresAt),x=>x.env.GITHUB_REF='refs/heads/main',
    ...['53013462466','53023393443','53031567027','0'].map(id=>x=>x.env.GITHUB_RUN_ID=id),
    ...[...s.retiredObjects,s.previous.head,'d'.repeat(40)].map(id=>x=>x.event.pull_request.merge_commit_sha=id)
  ]){
    const trial=structuredClone(f);edit(trial);assert.throws(()=>bind(trial));
  }
});
test('Neither earlier schemas nor a current receipt grant publication, main execution or real-world credit',()=>{
  const f=fixture(),b=bind(f);
  const r={schemaVersion:b.schema,verification:b,commit:b.merge,tree:b.tree,outcome:'passed',publicationAllowed:false,
    runId:b.runId,startedAt:b.checkedAt,completedAt:new Date(f.now-500).toISOString(),
    navigation:{cases:Array.from({length:6},()=>({passed:true,headerDisclosure:true}))},
    cases:Array.from({length:260},(_,i)=>i<52?{exportsBlocked:true}:
      {keyboard:{passed:true,printTabs:6,saveTabs:1,downloadActivation:'Enter'}})};
  const input={...baseline,evaluatedAt:r.completedAt};
  const result=gate.evaluate(input,r,b,assess,policy,baseline,f.now);
  assert.deepEqual([result.status,result.validation,result.publicationAllowed,result.exportCredit],['hold','passed',false,false]);
  for(const patch of [{signed:true},{publicationAllowed:true},{commit:b.prior},{schemaVersion:'milestone-b-453-draft-v1'},
    {schemaVersion:'local-milestone-b-diagnostic-v1'},{schemaVersion:'vc-local-milestone-b-cloud-advisor-diagnostic-1'},
    {draft:{}},{runId:'53031567027'},{completedAt:b.expiresAt}])
    assert.throws(()=>gate.receiptMatches({...r,...patch},b,f.now));
  assert.throws(()=>gate.receiptMatches(r,{...b,phase:'main'},f.now));
  r.cases.at(-1).keyboard.downloadActivation='Click';
  assert.throws(()=>gate.evaluate(input,r,b,assess,policy,baseline,f.now));
});
