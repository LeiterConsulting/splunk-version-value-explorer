'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../scripts/lib/milestone-b-main.cjs');
const {assess}=require('../scripts/check-soak.cjs');
const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
const policy=require('../content/soak-policy.json');

function fixture(phase){
  const review=gate.load('.'),{branch,base,prior}=review.s;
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
  const {s,a}=gate.load('.');
  assert.equal(s.pr,453);
  assert.equal(s.prior,'8f07d5b3c1e4348629f2430a7753c4972faddcce');
  assert.deepEqual(s.reader,require('../scripts/export-evidence.cjs').exportReader());
  assert.equal(gate.delta.length,7);
  assert(gate.delta.every(f=>/^(scripts|tests|docs\/audits|tools\/export-verification)\//.test(f)));
  for(const key of Object.keys(s))assert.throws(()=>gate.audit({...s,[key]:null},a));
  for(const k of Object.keys(s.limits)){
    assert(!s.limits[k]);assert.throws(()=>gate.audit(s,{...a,limits:{...a.limits,[k]:true}}));
  }
  assert.throws(()=>gate.audit(s,{...a,checkedAt:s.expiresAt}));
  assert.throws(()=>gate.audit(s,{...a,decision:'approved'}));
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
