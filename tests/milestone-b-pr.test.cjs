'use strict';
require('./helpers/technical-history.cjs')(__filename);
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const pr=require('../scripts/lib/milestone-b-pr.cjs');
const {assess}=require('../scripts/check-soak.cjs');
const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
const policy=require('../content/soak-policy.json');
const root=process.cwd();
function fixture(){
  const review=pr.load(root),{base,branch}=review.s;
  const name='LeiterConsulting/splunk-version-value-explorer',repository={full_name:name};
  const number=9001,ref='refs/pull/9001/merge',head='a'.repeat(40),merge='b'.repeat(40),tree='c'.repeat(40);
  const event={action:'opened',number,repository,pull_request:{number,draft:true,state:'open',
    base:{repo:{...repository},ref:'main',sha:base},head:{repo:{...repository},ref:branch,sha:head},merge_commit_sha:null}};
  const env={GITHUB_ACTIONS:'true',GITHUB_JOB:'validate',GITHUB_EVENT_NAME:'pull_request',GITHUB_REPOSITORY:name,
    GITHUB_RUN_ATTEMPT:'1',GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main',GITHUB_RUN_ID:'909090',GITHUB_SHA:merge,
    GITHUB_REF:ref,GITHUB_WORKFLOW_REF:name+'/.github/workflows/validate.yml@'+ref};
  const frame={merge,head,tree,parents:[base,head],headTree:tree,headParents:[base]};
  const clock=Date.parse(review.a.checkedAt)+1;
  return {env,event,frame,review,clock};
}
const context=({env,event,frame,review,clock})=>pr.context(env,event,frame,review,clock);
function synthetic(f){
  const draft=context(f),{merge:commit,tree,runId,schema:schemaVersion,checkedAt:startedAt}=draft;
  return {draft,commit,tree,runId,schemaVersion,startedAt,completedAt:new Date(f.clock).toISOString(),
    publicationAllowed:false,outcome:'passed',navigation:{cases:Array.from({length:6},()=>({headerDisclosure:true}))},cases:Array.from({length:260},(_,i)=>i<52?{exportsBlocked:true}:
      {keyboard:{passed:true,printTabs:6,saveTabs:1,downloadActivation:'Enter'}})};
}
test('PR assessment binds the accepted local evidence and grants no release or hosted authority',()=>{
  const {s,a,c}=pr.load(root);
  assert.equal(s.localCommit,'f29cc34b2a9e3747269fb4d640e7c3b75450e608');
  assert.equal(s.expiresAt,c.expiresAt);
  assert.deepEqual(s.reader,{...c.reader,reader:'vc-2fc370f8e285d21e'});
  assert.notEqual(s.worker,c.worker);
  assert.equal(s.branch,'codex/milestone-b-header-2fc370f8e285');
  assert.notEqual(s.branch,pr.load(root).p.branch);
  assert.equal(s.expiresAt,'2027-01-01T15:12:53Z');
  assert.deepEqual(s.limits,a.limits);
  for(const field of Object.keys(a.limits)){
    assert(!a.limits[field]);
    assert.throws(()=>pr.audit(s,{...a,limits:{...a.limits,[field]:true}}));
  }
  for(const field of Object.keys(s))assert.throws(()=>pr.audit({...s,[field]:null},a));
  for(const change of [{checkedAt:s.expiresAt},{checkedAt:c.firstStarted},{role:'Owner'},{decision:'approve'},{findings:[]}]){
    assert.throws(()=>pr.audit(s,{...a,...change}));
  }
  const b=require('../scripts/lib/milestone-b-review.cjs');
  assert.throws(()=>pr.controls(root,b.load(root).scope,s.previousInputsSHA256));
  assert.throws(()=>pr.controls(root,{...b.load(root).scope,holds:[]},s.inputsSHA256));
});
test('Only an opened draft, first attempt and exact same-repository test merge can match',()=>{
  const f=fixture(),bound=context(f);
  assert.equal(bound.head,f.frame.head);
  for(const n of [451,452]){
    const prior=structuredClone(f),ref='refs/pull/'+n+'/merge';
    prior.event.number=prior.event.pull_request.number=n;
    prior.env.GITHUB_REF=ref;
    prior.env.GITHUB_WORKFLOW_REF=f.env.GITHUB_REPOSITORY+'/.github/workflows/validate.yml@'+ref;
    assert.throws(()=>context(prior));
  }
  for(const action of ['reopened','ready_for_review','synchronize'])
    assert.throws(()=>context({...f,event:{...f.event,action}}));
  assert.equal(bound.publicationAllowed,false);
  f.event.pull_request.merge_commit_sha=f.frame.merge;
  assert.deepEqual(context(f),bound);
  for(const key of Object.keys(f.env)){
    const x=structuredClone(f);delete x.env[key];assert.throws(()=>context(x),key);
  }
  for(const patch of [{GITHUB_ACTIONS:'false'},{GITHUB_EVENT_NAME:'push'},{GITHUB_EVENT_NAME:'pull_request_target'},
    {GITHUB_REPOSITORY:'fork'},{GITHUB_RUN_ATTEMPT:'2'},{GITHUB_JOB:'attest-export'},{GITHUB_RUN_ID:'0'},
    {GITHUB_SHA:f.frame.head},{GITHUB_REF:'refs/heads/main'},{GITHUB_WORKFLOW_REF:'elsewhere'}]){
    assert.throws(()=>context({...f,env:{...f.env,...patch}}));
  }
  for(const mutate of [x=>x.event.action='synchronize',x=>x.event.number=451,x=>x.event.pull_request.number=451,
    x=>x.event.pull_request.draft=false,x=>x.event.pull_request.state='closed',x=>x.event.pull_request.base.ref='other',
    x=>x.event.pull_request.head.repo.full_name='fork',x=>x.event.pull_request.base.repo.full_name='other',
    x=>x.event.pull_request.head.sha=x.frame.tree,x=>x.event.pull_request.head.ref='other',
    x=>x.event.pull_request.base.sha=x.frame.merge,x=>x.event.pull_request.merge_commit_sha=x.frame.head,
    x=>x.frame.headTree=x.frame.head,x=>x.frame.parents.reverse(),x=>x.frame.parents.pop(),
    x=>x.frame.headParents.push(x.frame.merge),x=>x.clock=Date.parse(x.review.s.expiresAt),x=>x.clock-=2]){
    const x=structuredClone(f);mutate(x);assert.throws(()=>context(x),mutate.toString());
  }
});
test('A PR receipt cannot borrow the local schema, ordinary CI result, another run, or stale evidence',()=>{
  const f=fixture(),bound=context(f),r=synthetic(f);
  pr.receiptMatches(r,bound,f.clock);
  for(const patch of [{schemaVersion:1},{schemaVersion:'milestone-b-draft-pr-v1'},{schemaVersion:'vc-local-milestone-b-header-diagnostic-1'},
    {navigation:{cases:[]}},{navigation:{cases:Array(6).fill({})}},{schemaVersion:'local-milestone-b-diagnostic-v1'},{outcome:'local-passed'},
    {outcome:'failed'},{runId:'9'},{runId:null},{draft:undefined},{commit:bound.head},{tree:bound.merge},
    {checks:{}},{publicationAllowed:true},{startedAt:f.review.s.acceptedAt},{completedAt:bound.expiresAt},
    {startedAt:'bad'},{startedAt:new Date(f.clock+1).toISOString()}]){
    assert.throws(()=>pr.receiptMatches({...r,...patch},bound,f.clock));
  }
  for(const key of Object.keys(bound)){
    assert.throws(()=>pr.receiptMatches({...r,draft:{...bound,[key]:null}},bound,f.clock));
  }
  assert.throws(()=>pr.receiptMatches(r,bound,Date.parse(bound.expiresAt)));
});
test('The old keyboard waiver cannot pass the draft or turn a hold into publication',()=>{
  const f=fixture(),r=synthetic(f),input={...baseline,evaluatedAt:r.completedAt};
  const check=(data,original=baseline)=>pr.evaluate(data,r,assess,policy,original,f.clock);
  assert.equal(input.checks.keyboard.outcome,'not-applicable');
  const out=check(input);
  assert.equal(out.status,'hold');assert.equal(out.draftValidation,'passed');
  assert(!out.publicationAllowed&&!out.checks&&!out.transfer);
  for(const mutate of [x=>x.checks.keyboard.outcome='failed',x=>x.checks['pdf-rendering'].outcome='failed',
    x=>x.checks['content-parity'].outcome='failed',x=>x.findings=[{observed:'blocked',securityRisk:true}]]){
    const changed=structuredClone(input);mutate(changed);
    assert.throws(()=>check(changed));assert.throws(()=>check(changed,changed));
  }
  assert.throws(()=>check({...input,evaluatedAt:r.startedAt}));
  for(const change of [x=>x.cases.pop(),x=>x.cases[52].exportsBlocked=true,x=>delete x.cases[52].keyboard,
    x=>x.cases[52].keyboard.printTabs=0,x=>x.cases[52].keyboard.downloadActivation='click',
    x=>x.cases[52].keyboard.passed=false]){
    const bad=structuredClone(r);change(bad);
    assert.throws(()=>pr.evaluate(input,bad,assess,policy,baseline,f.clock));
  }
});
test('Only untracked caches of known workflow modules are recognized',()=>{
  const line='?? tools/export-verification/__pycache__/pagination.cpython-312.pyc';
  assert.equal(pr.cacheSource(line),'tools/export-verification/pagination.py');
  assert.equal(pr.cacheSource('?? tests/__pycache__/test_prepare_export_attestation.cpython-312.pyc'),
    'tests/test_prepare_export_attestation.py');
  for(const bad of [' M '+line.slice(3),line+'x',line.replace('pagination','arbitrary'),line.replace('312',''),
    '?? ./other','?? scripts/__pycache__/other_attestation.cpython-312.pyc'])assert.throws(()=>pr.cacheSource(bad));
});
