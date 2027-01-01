'use strict';
require('./helpers/technical-history.cjs')(__filename);
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../scripts/lib/milestone-b-main.cjs');
const {assess}=require('../scripts/check-soak.cjs');
const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
const policy=require('../content/soak-policy.json');

function fixture(phase){
  const review=require('../scripts/lib/milestone-b-cloud.cjs').historical('.'),{branch,base,failed:{head:prior}}=review.s;
  const repo='LeiterConsulting/splunk-version-value-explorer';
  const repository={id:1366223729,full_name:repo,owner:{id:152733483}};
  const isDraft=phase==='draft',ref=isDraft?'refs/pull/453/merge':'refs/heads/main';
  const head='a'.repeat(40),merge=(isDraft?'b':'d').repeat(40),tree='c'.repeat(40);
  const subject='Merge pull request #453 from LeiterConsulting/'+branch;
  const event=isDraft?{repository,number:453,action:'synchronize',before:prior,after:head,
    pull_request:{number:453,state:'open',draft:true,merged:false,merge_commit_sha:null,
      base:{repo:structuredClone(repository),ref:'main',sha:base},head:{repo:structuredClone(repository),ref:branch,sha:head}}}:
    {repository,ref,before:base,after:merge,created:false,deleted:false,forced:false,head_commit:{id:merge,message:subject+'\n\nReview'}};
  const env={GITHUB_ACTIONS:'true',GITHUB_JOB:'validate',GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',
    GITHUB_EVENT_NAME:isDraft?'pull_request':'push',GITHUB_RUN_ATTEMPT:'1',GITHUB_RUN_ID:isDraft?'91001':'91002',
    GITHUB_REF:ref,GITHUB_SHA:merge,GITHUB_WORKFLOW_SHA:merge,GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,
    ...(isDraft?{GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main'}:{})};
  return {env,event,frame:{merge,head,tree,subject,parents:[base,head],headParents:[prior],headTree:tree},review,
    now:Date.parse(review.a.checkedAt)+3000};
}
const bind=f=>gate.context(f.env,f.event,f.frame,f.review,f.now);
function make(f){
  const b=bind(f);
  return {verification:b,commit:b.merge,tree:b.tree,runId:b.runId,schemaVersion:b.schema,startedAt:b.checkedAt,
    completedAt:new Date(f.now-500).toISOString(),outcome:'passed',publicationAllowed:false,
    navigation:{cases:Array.from({length:6},()=>({passed:true,headerDisclosure:true}))},
    cases:Array.from({length:260},(_,i)=>i<52?{exportsBlocked:true}:
      {keyboard:{passed:true,printTabs:6,saveTabs:1,downloadActivation:'Enter'}})};
}
test('The successor binds only verification inputs and gives no decision or release credit',()=>{
  const {s,a,active}=require('../scripts/lib/milestone-b-cloud.cjs').historical('.');
  assert.throws(()=>gate.load('.'),/scripts\/check-soak.cjs/);
  assert.equal(s.pr,453);
  assert.equal(s.prior,'8f07d5b3c1e4348629f2430a7753c4972faddcce');
  assert.equal(s.reader.reader,'vc-2fc370f8e285d21e');
  assert.deepEqual(active.reader,require('../scripts/export-evidence.cjs').exportReader());
  assert.equal(gate.delta.length,7);
  assert(gate.delta.every(f=>/^(scripts|tests|docs\/audits|tools\/export-verification)\//.test(f)));
  for(const key of Object.keys(s))assert.throws(()=>gate.audit({...s,[key]:null},a));
  for(const k of Object.keys(s.limits)){
    assert(!s.limits[k]);assert.throws(()=>gate.audit(s,{...a,limits:{...a.limits,[k]:true}}));
  }
  assert.throws(()=>gate.audit(s,{...a,checkedAt:s.expiresAt}));
  assert.throws(()=>gate.audit(s,{...a,decision:'approved'}));
});
test('A lagging synchronize hint has no authority over the checkout or receipt',()=>{
  const f=fixture('draft'),{failed,previousMerge,prior}=f.review.s;
  assert.equal(previousMerge,'ebc174a9d3d7061aea30a94c9a54df745d48a8b7');
  assert.equal(failed.merge,'a69215f69592cc747e3bc909dcc1cb3c6f19c01d');
  assert.equal(failed.head,'652ffb5a784a13cbc474587987383fbe988f4be2');
  assert.equal(failed.run,'53023393443');
  const pr=f.event.pull_request;
  delete pr.merge_commit_sha;
  const b=bind(f);
  assert.equal(b.merge,f.env.GITHUB_SHA);
  assert.equal(b.prior,failed.head);
  for(const hint of [null,f.frame.merge,failed.merge]){
    pr.merge_commit_sha=hint;
    assert.deepEqual(bind(f),b);
    const receipt=make(f);
    gate.receiptMatches(receipt,b,f.now);
    assert.throws(()=>gate.receiptMatches({...receipt,commit:failed.merge},b,f.now));
    assert.throws(()=>gate.receiptMatches({...receipt,verification:{...b,merge:failed.merge}},b,f.now));
  }
  for(const hint of [previousMerge,prior,failed.head,f.frame.head,f.frame.tree,f.review.s.base,
    '1'.repeat(40),failed.merge.slice(0,12),failed.merge.toUpperCase(),'',false,0,[failed.merge],{}]){
    pr.merge_commit_sha=hint;
    assert.throws(()=>bind(f),/Unrecognized #453 merge hint/);
  }
});
test('A preceding hint cannot excuse any drift in a synchronize event',()=>{
  const f=fixture('draft'),{failed,prior}=f.review.s;
  f.event.pull_request.merge_commit_sha=failed.merge;
  const b=bind(f);
  assert.equal(b.merge,f.frame.merge);
  for(const patch of [
    x=>x.env.GITHUB_SHA=failed.merge,x=>x.env.GITHUB_WORKFLOW_SHA=failed.merge,
    x=>x.event.before=prior,x=>x.event.after=failed.head,x=>x.frame.headParents=[prior],
    x=>x.frame.parents.reverse(),x=>x.frame.headTree=failed.tree,x=>x.frame.tree=failed.tree,
    x=>x.event.pull_request.head.sha=failed.head,x=>x.event.pull_request.head.repo.id++,
    x=>x.event.action='opened',x=>x.event.pull_request.draft=false,x=>x.event.number=452,
    x=>x.env.GITHUB_RUN_ATTEMPT='2',x=>x.now=Date.parse(x.review.s.expiresAt)]){
    const x=structuredClone(f);patch(x);assert.throws(()=>bind(x),patch.toString());
  }
});
test('Both phases refuse historical runs, commits, and test merges even with consistent event fields',()=>{
  for(const phase of ['draft','main']){
    const f=fixture(phase),{prior,previousRun,previousMerge,failed}=f.review.s;
    assert.equal(bind(f).prior,failed.head);
    assert(gate.commitBody(f.frame.tree,f.review.a.checkedAt).includes('\nparent '+failed.head+'\n'));
    for(const run of [previousRun,failed.run]){
      const x=structuredClone(f);x.env.GITHUB_RUN_ID=run;assert.throws(()=>bind(x));
    }
    for(const id of [prior,previousMerge,failed.head,failed.merge]){
      const x=structuredClone(f);
      x.frame.merge=x.env.GITHUB_SHA=x.env.GITHUB_WORKFLOW_SHA=id;
      if(phase==='main')x.event.after=x.event.head_commit.id=id;
      else x.event.pull_request.merge_commit_sha=id;
      assert.throws(()=>bind(x));
      const y=structuredClone(f);
      y.frame.head=y.frame.parents[1]=id;
      if(phase==='draft')y.event.after=y.event.pull_request.head.sha=id;
      assert.throws(()=>bind(y));
    }
    const z=structuredClone(f);z.frame.headParents=[prior];assert.throws(()=>bind(z));
    if(phase==='main'){
      z.frame.headParents=[failed.head];
      z.event.pull_request={merge_commit_sha:failed.merge};
      assert.throws(()=>bind(z));
    }
  }
});
for(const phase of ['draft','main']){
  test(phase+' requires exact first-attempt execution, reviewed ancestry and current evidence',()=>{
    const f=fixture(phase),b=bind(f);
    assert.equal(b.phase,phase);
    assert.equal(b.schema,gate.schemas[phase]);
    for(const key of Object.keys(f.env)){
      const x=structuredClone(f);delete x.env[key];assert.throws(()=>bind(x),key);
    }
    const common=[x=>x.env.GITHUB_EVENT_NAME='workflow_dispatch',x=>x.env.GITHUB_RUN_ATTEMPT='2',
      x=>x.env.GITHUB_RUN_ID=x.review.s.previousRun,x=>x.env.GITHUB_JOB='attest-export',
      x=>x.env.GITHUB_WORKFLOW_SHA=x.frame.head,x=>x.env.GITHUB_SHA=x.frame.tree,x=>x.env.GITHUB_REF='other',
      x=>x.event.repository.id++,x=>x.event.repository.owner.id++,x=>x.event.repository.full_name='fork',
      x=>x.event.before=x.frame.head,x=>x.event.after=x.frame.tree,x=>x.frame.parents.reverse(),x=>x.frame.parents.pop(),
      x=>x.frame.headTree=x.frame.head,x=>x.frame.headParents.push(x.review.s.base),
      x=>x.frame.headParents[0]=x.review.s.base,x=>x.now=Date.parse(x.review.s.expiresAt),x=>x.now-=3001];
    const specific=phase==='draft'?[x=>x.event.action='opened',x=>x.event.action='ready_for_review',
      x=>x.event.number=452,x=>x.event.pull_request.draft=false,x=>x.event.pull_request.merged=true,
      x=>x.event.pull_request.head.ref='other',x=>x.event.pull_request.base.sha=x.frame.tree,
      x=>x.event.pull_request.head.repo.id++,x=>x.event.pull_request.merge_commit_sha=x.frame.tree]:
      [x=>x.event.forced=true,x=>x.event.created=true,x=>x.event.deleted=true,x=>x.event.ref='other',
        x=>x.event.head_commit.id=x.frame.head,x=>x.event.head_commit.message='other',
        x=>x.frame.subject='Merge pull request #452',x=>x.env.GITHUB_HEAD_REF='other'];
    for(const patch of [...common,...specific]){
      const x=structuredClone(f);patch(x);assert.throws(()=>bind(x),patch.toString());
    }
  });
  test(phase+' cannot consume another receipt, waive the keyboard or turn a hold into release',()=>{
    const f=fixture(phase),r=make(f),b=bind(f),input={...baseline,evaluatedAt:r.completedAt};
    const check=(x,data=input)=>gate.evaluate(data,x,b,assess,policy,baseline,f.now);
    const result=check(r);
    assert.equal(result.status,'hold');assert.equal(result.validation,'passed');
    assert(!result.checks&&!result.publicationAllowed&&!result.signed&&!result.transfer&&!result.exportCredit);
    assert.throws(()=>check(make(fixture(phase==='draft'?'main':'draft'))));
    for(const k of Object.keys(b))assert.throws(()=>check({...r,verification:{...r.verification,[k]:null}}));
    for(const patch of [x=>x.draft=b,x=>x.checks={},x=>x.signed=true,x=>x.publicationAllowed=true,
      x=>x.schemaVersion=1,x=>x.schemaVersion='milestone-b-header-draft-pr-v1',x=>x.runId='1234',
      x=>x.tree=x.commit,x=>x.commit=b.head,x=>x.startedAt=x.completedAt,x=>x.completedAt=b.expiresAt,
      x=>x.startedAt='2026-01-01T00:00:00Z',x=>delete x.navigation.cases[1].headerDisclosure,
      x=>x.cases.pop(),x=>x.cases[52].keyboard.downloadActivation='click',x=>delete x.cases[52].keyboard]){
      const x=structuredClone(r);patch(x);assert.throws(()=>check(x),patch.toString());
    }
    assert.throws(()=>gate.receiptMatches(r,b,Date.parse(b.expiresAt)));
    assert.throws(()=>check(r,{...input,findings:[{observed:'new gap'}]}));
  });
}
