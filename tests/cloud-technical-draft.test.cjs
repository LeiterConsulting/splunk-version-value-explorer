'use strict';
// In-memory event and receipt fragments. Never run a workflow or grant approval.
const test=require('node:test'), assert=require('node:assert/strict');
const gate=require('../scripts/lib/cloud-technical-draft.cjs');
const previous=require('../scripts/lib/technical-draft.cjs');
const base='93dd195a0deddcd80af0ea0153be86120b19ed2e';
const opening='56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19';
const openingTree='69896747da7d2e2e4e56241e735e2809c4563aed';
const earlier={head:'b6538b40499afefdb58af5eb997b2858088a2729',tree:'dbe16f375adfc35a9a2443122e1fcefa43d9adff',
  merge:'5cb5ee793f5b5a5ea7d754d91f474cb20170ac98',run:'53097552392'};
const prior='673b459c2d6cb903ba5d2d93421466a5a384f12b';
const failed={head:prior,tree:'b9f5247019b4c23e19de25ffbbf82f754f8b372a',
  merge:'93c1443ba797f7f9d8823c64b21096c30f5d9ccd',run:'53141730575'};
const local='79d99493e654207db5ee30000017f8d3760eb751';
const oldMerge='33493dbea9e4b0e03b7b8eee862837ae9af872a7', oldRun='53083859148';
const repo='LeiterConsulting/splunk-version-value-explorer', branch='codex/technical-link-6d04da73e29c';
const ref='refs/pull/454/merge',mainRef='refs/heads/main';
const title='Merge pull request #454 from LeiterConsulting/'+branch;
const schema='cloud-technical-454-draft-v4',mainSchema='cloud-technical-454-main-v4';
const combinedDraft='cloud-technical-454-draft-v3',combinedMain='cloud-technical-454-main-v3';
const hintSchema='cloud-technical-draft-update-v2';
const hintHead='823255c8edfca60fa256f4cb49a5258a33ba9b6a',hintTree='8da5696a55d9f87b67301309d9779c846056353b';
const history=[base,'fda6797214aefa0425b3a834a58e93ddb0724904',opening,openingTree,oldMerge,
  earlier.head,earlier.tree,earlier.merge,prior,failed.tree,failed.merge,local,'8299c1a154d8dc66f72964e9f5a57c226265427e',hintHead,hintTree];
const superseded='cloud-technical-draft-update-v1';
const forbidden={holds:8,restrictedArchives:2,diagnosticOnly:true,publicationAllowed:false,releaseApproval:false,exportCredit:false,reviewCredit:0,
  sourceDatesAdvanced:0,transfer:false,signed:false,editorialAuthority:false,hostedRunAuthorized:false,
  mainAllowed:false,attestationAllowed:false,sourceApproval:false,technicalApproval:false,
  hostedAllowed:false,evidenceRenewed:false};
function fixture(phase='draft'){
  const draft=phase==='draft';
  const head='a'.repeat(40),merge=(draft?'b':'d').repeat(40),tree='c'.repeat(40);
  const repository=()=>({id:1366223729,full_name:repo,owner:{id:152733483}});
  const env={GITHUB_ACTIONS:'true',CI:'true',GITHUB_EVENT_NAME:'pull_request',GITHUB_RUN_ID:'9200454',
    GITHUB_RUN_ATTEMPT:'1',GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main',GITHUB_JOB:'validate',
    GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',GITHUB_REPOSITORY_OWNER_ID:'152733483',
    GITHUB_SHA:merge,GITHUB_REF:ref,GITHUB_WORKFLOW_SHA:merge,
    GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,GITHUB_EVENT_PATH:'offline-event-in-memory'};
  const pr={number:454,state:'open',draft:true,merged:false,auto_merge:null,merge_commit_sha:null,
    base:{repo:repository(),ref:'main',sha:base},head:{repo:repository(),ref:branch,sha:head}};
  if(!draft){
    delete env.GITHUB_HEAD_REF;
    delete env.GITHUB_BASE_REF;
    Object.assign(env,{GITHUB_EVENT_NAME:'push',GITHUB_RUN_ID:'9200455',GITHUB_REF:mainRef,
      GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+mainRef});
  }
  const event=draft?{action:'synchronize',number:454,repository:repository(),before:prior,after:head,pull_request:pr}:
    {repository:repository(),ref:mainRef,before:base,after:merge,created:false,deleted:false,forced:false,
      head_commit:{id:merge,message:title+'\n\nReviewed changes'}};
  const frame={merge,tree,parents:[base,head],head,headParents:[prior],headTree:tree};
  if(!draft)frame.subject=title;
  const review=gate.load(process.cwd());
  const now=Date.parse(review.a.checkedAt)+2000;
  const context=(at=now)=>gate.context(env,event,frame,review,at);
  return {env,event,pr,frame,review,context,head,merge,tree,now};
}
test('Only draft #454 can synchronize from the exact earlier head on the first validation attempt',()=>{
  const {env,event,pr,frame,review,context,head,merge,tree}=fixture();
  const bound=context();
  assert.deepEqual([gate.schema,gate.base,gate.previousHead,gate.repo,gate.branch],[schema,base,prior,repo,branch]);
  assert.deepEqual([bound.schema,bound.phase,bound.repository,bound.pr,bound.ref,bound.base,bound.before,
    bound.head,bound.merge,bound.tree,bound.runId,bound.attempt,bound.scopeSHA256,bound.expiresAt],
    [schema,'draft',repo,454,ref,base,prior,head,merge,tree,env.GITHUB_RUN_ID,1,review.a.scopeSHA256,review.s.expiresAt]);
  for(const [k,v] of Object.entries(forbidden))assert.equal(bound[k],v,k);
  pr.merge_commit_sha=merge;
  assert.deepEqual(context(),bound);
  // Repeat every original identity, repository and clock refusal with a lagging hint.
  for(const hint of [null,failed.merge]){
    pr.merge_commit_sha=hint;
    rejectDrift();
  }
  function rejectDrift(){
    for(const [obj,key,bad] of [
      [env,'GITHUB_EVENT_NAME',['push','pull_request_target','workflow_dispatch']],
      [env,'GITHUB_RUN_ATTEMPT',['0','2',undefined,1]],[env,'GITHUB_JOB',['attest-export','publish']],
      [env,'GITHUB_ACTIONS',['false']],[env,'CI',['false']],
      [env,'GITHUB_SHA',[head,base,oldMerge,earlier.merge,failed.merge]],[env,'GITHUB_WORKFLOW_SHA',[head,oldMerge,earlier.merge,failed.merge]],
      [env,'GITHUB_WORKFLOW_REF',[repo+'/.github/workflows/validate.yml@refs/heads/main']],
      [env,'GITHUB_REF',['refs/pull/453/merge','refs/heads/main']],
      [env,'GITHUB_HEAD_REF',['main']],[env,'GITHUB_BASE_REF',[branch]],
      [env,'GITHUB_REPOSITORY_ID',['1']],[env,'GITHUB_REPOSITORY_OWNER_ID',['1']],
      [env,'GITHUB_RUN_ID',[oldRun,earlier.run,failed.run,'0','01','1.5',undefined,...(review.s.priorRuns||[])]],
      [event,'action',['opened','reopened','ready_for_review','closed']],
      [event,'number',[453,455,'454']],[event,'before',[undefined,local,base,oldMerge,head,opening,earlier.head,earlier.merge,failed.merge]],
      [event,'after',[undefined,earlier.head,prior,opening,merge,local]],[pr,'number',[453,455]],
      [pr,'state',['closed']],[pr,'draft',[false,undefined]],[pr,'merged',[true]],
      [pr,'auto_merge',[{}]],[pr,'merge_commit_sha',[head,local]],
      [pr.base,'ref',[branch]],[pr.base,'sha',[earlier.head,prior,head]],[pr.head,'ref',['main']],
      [pr.head,'sha',[earlier.head,prior,opening,local]],[frame,'parents',[[head,base],[base,earlier.head],[base,prior],[head],[base,head,head]]],
      [frame,'headParents',[[base],[opening],[local],[earlier.head],[prior,base],[]]],[frame,'headTree',[review.s.accepted.tree]]
    ]){
      const original=obj[key];
      try{
        for(const x of bad){
          obj[key]=x;
          assert.throws(()=>context(),key+' accepted '+String(x));
        }
      }finally{obj[key]=original;}
    }
    for(const r of [event.repository,pr.head.repo,pr.base.repo]){
      for(const [o,k,v] of [[r,'id',1],[r,'full_name','fork/other'],[r.owner,'id',1]]){
        const original=o[k];
        try{o[k]=v;assert.throws(()=>context(),k);}finally{o[k]=original;}
      }
    }
    // A stale checkout must fail even when both workflow SHAs point to it.
    for(const stale of [oldMerge,earlier.merge,failed.merge]){
      frame.merge=env.GITHUB_SHA=env.GITHUB_WORKFLOW_SHA=stale;
      assert.throws(()=>context());
    }
    frame.merge=env.GITHUB_SHA=env.GITHUB_WORKFLOW_SHA=merge;
    // A different PR is invalid even if its event, checkout and workflow references agree.
    event.number=pr.number=455;
    env.GITHUB_REF='refs/pull/455/merge';
    env.GITHUB_WORKFLOW_REF=repo+'/.github/workflows/validate.yml@'+env.GITHUB_REF;
    assert.throws(()=>context());
    event.number=pr.number=454;
    env.GITHUB_REF=ref;
    env.GITHUB_WORKFLOW_REF=repo+'/.github/workflows/validate.yml@'+ref;
    assert.throws(()=>context(Date.parse(bound.expiresAt)));
    assert.throws(()=>context(Date.parse(bound.checkedAt)-1));
    assert.deepEqual(context(),bound);
  }
  const changed=structuredClone(review);
  changed.s.reader.reader='vc-6d04da73e29cb24c';
  assert.throws(()=>gate.context(env,event,frame,changed,Date.parse(bound.checkedAt)+2000));
});
function receipt(bound,now){
  return {schemaVersion:bound.schema,outcome:'passed',runId:bound.runId,commit:bound.merge,tree:bound.tree,verification:bound,
    publicationAllowed:false,startedAt:bound.checkedAt,completedAt:new Date(now-1).toISOString(),
    navigation:{outcome:'passed',cases:['default','cisco'].flatMap(t=>[390,768,1220].map(w=>
      ({id:t+'-'+w,passed:true,headerDisclosure:true})))},
    cases:[],artifacts:[],target:{},editorial:{},rippleScroll:{},advisor:{}};
}

test('Only the immediate preceding test merge can lag the current #454 checkout',()=>{
  const {context,env,pr,frame,review}=fixture();
  assert.deepEqual(review.s.failed,failed);
  assert.equal(review.s.before,prior);
  for(const run of [oldRun,earlier.run,failed.run])assert(review.s.priorRuns.includes(run));
  delete pr.merge_commit_sha;
  const bound=context(), now=Date.parse(bound.checkedAt)+2000;
  assert.equal(bound.merge,env.GITHUB_SHA);
  assert.equal(bound.before,prior);
  assert(gate.commitBody(frame.tree,bound.checkedAt).includes('\nparent '+prior+'\n'));
  const r=receipt(bound,now);
  gate.receiptMatches(r,bound,now);
  for(const hint of [null,frame.merge,failed.merge]){
    pr.merge_commit_sha=hint;
    const actual=context();
    assert.deepEqual(actual,bound);
    gate.receiptMatches(r,actual,now);
    for(const stale of [oldMerge,earlier.merge,failed.merge]){
      assert.throws(()=>gate.receiptMatches({...r,commit:stale},actual,now));
      assert.throws(()=>gate.receiptMatches({...r,verification:{...actual,merge:stale}},actual,now));
    }
  }
  for(const hint of [oldMerge,opening,openingTree,earlier.head,earlier.merge,earlier.tree,prior,failed.tree,frame.head,frame.tree,base,local,hintHead,hintTree,
    '1'.repeat(40),failed.merge.slice(0,12),failed.merge.toUpperCase(),failed.merge+' ','',false,0,[failed.merge],{}]){
    pr.merge_commit_sha=hint;
    assert.throws(()=>context(),/Unrecognized #454 merge hint/);
  }
});

test('Main requires the exact #454 merge on an ordinary first-attempt push from the reviewed base',()=>{
  const {context,env,event,frame,review,head,merge,tree,now}=fixture('main');
  const b=context();
  assert.deepEqual([gate.schemas,gate.mainSchema,gate.title],[{draft:schema,main:mainSchema},mainSchema,title]);
  assert.deepEqual([b.schema,b.phase,b.repository,b.pr,b.ref,b.base,b.before,b.head,b.merge,b.tree,
    b.runId,b.attempt,b.scopeSHA256,b.checkedAt,b.expiresAt],
    [mainSchema,'main',repo,454,mainRef,base,base,head,merge,tree,env.GITHUB_RUN_ID,1,
      review.a.scopeSHA256,review.a.checkedAt,review.s.expiresAt]);
  for(const [key,value] of Object.entries(forbidden))assert.equal(b[key],value,key);
  assert.deepEqual(gate.context({...env,GITHUB_HEAD_REF:'',GITHUB_BASE_REF:''},event,frame,review,now),b);
  for(const key of Object.keys(env).filter(k=>k!=='GITHUB_EVENT_PATH')){
    const x={...env};
    delete x[key];
    assert.throws(()=>gate.context(x,event,frame,review,now),key);
  }
  for(const [obj,key,values] of [
    [env,'GITHUB_EVENT_NAME',['pull_request','workflow_dispatch','pull_request_target']],
    [env,'GITHUB_RUN_ATTEMPT',['0','2',1]],[env,'GITHUB_JOB',['attest-export','publish']],
    [env,'CI',['false']],[env,'GITHUB_ACTIONS',['false']],[env,'GITHUB_REPOSITORY',['fork/other']],
    [env,'GITHUB_REPOSITORY_ID',['1']],[env,'GITHUB_REPOSITORY_OWNER_ID',['1']],
    [env,'GITHUB_REF',[ref,'refs/heads/'+branch]],[env,'GITHUB_HEAD_REF',[branch]],[env,'GITHUB_BASE_REF',['main']],
    [env,'GITHUB_WORKFLOW_REF',[repo+'/.github/workflows/validate.yml@'+ref,repo+'/.github/workflows/publish-content.yml@'+mainRef]],
    [env,'GITHUB_SHA',[head,tree,earlier.merge,failed.merge]],[env,'GITHUB_WORKFLOW_SHA',[head,tree,earlier.merge,failed.merge]],
    [env,'GITHUB_RUN_ID',['0','01','1.5','1'.repeat(21),123]],
    [event.repository,'id',[1]],[event.repository,'full_name',['fork/other']],[event.repository.owner,'id',[1]],
    [event,'ref',[ref,undefined]],[event,'before',[undefined,earlier.head,prior,head,merge]],[event,'after',[undefined,head,base]],
    [event,'created',[true,undefined]],[event,'deleted',[true,undefined]],[event,'forced',[true,undefined]],
    [event,'pull_request',[{merge_commit_sha:earlier.merge},{merge_commit_sha:failed.merge}]],[event,'number',[454]],[event,'action',['synchronize']],
    [event.head_commit,'id',[head,base,earlier.merge,failed.merge]],[event.head_commit,'message',[title+'-other','Other\n'+title]],
    [frame,'subject',[undefined,title+'-other']],[frame,'parents',[[head,base],[base,earlier.head],[base,prior],[head],[base,head,head]]],
    [frame,'headParents',[[base],[opening],[hintHead],[earlier.head],[prior,base],[]]],[frame,'headTree',[review.s.accepted.tree]]
  ]){
    const present=Object.hasOwn(obj,key),old=obj[key];
    try{
      for(const value of values){
        obj[key]=value;
        assert.throws(()=>context(),key+' accepted '+String(value));
      }
    }finally{if(present)obj[key]=old;else delete obj[key];}
  }
  // A matching push message and Git subject still cannot name another PR or branch.
  for(const subject of [title.replace('#454','#453'),title+'-other',title.replace('LeiterConsulting','fork')]){
    const push={...event,head_commit:{id:merge,message:subject}};
    assert.throws(()=>gate.context(env,push,{...frame,subject},review,now));
  }
  assert.throws(()=>context(Date.parse(b.expiresAt)));
  assert.throws(()=>context(Date.parse(b.checkedAt)-1));
  assert.deepEqual(context(),b);
});

for(const phase of ['draft','main']){
test(phase+' rejects historical checkouts, heads, trees and runs even with consistent events or receipts',()=>{
  const {context,env,event,pr,frame,review,now}=fixture(phase);
  if(phase==='draft')pr.merge_commit_sha=failed.merge;
  const bound=context();
  // Extra runner markers do not invalidate an otherwise complete event.
  for(const key of ['ACTIONS_RUNTIME_TOKEN','SITES_MANAGED_LINUX_CONTAINER']){
    assert.deepEqual(gate.context({...env,[key]:'1'},event,frame,review,now),bound);
    const incomplete={...env,[key]:'1'};
    delete incomplete.GITHUB_SHA;
    assert.throws(()=>gate.context(incomplete,event,frame,review,now));
  }
  const forged=change=>{
    const binding={...bound,...change};
    assert.throws(()=>gate.receiptMatches(receipt(binding,now),binding,now),JSON.stringify(change));
  };
  gate.receiptMatches(receipt(bound,now),bound,now);
  for(const id of new Set([oldRun,earlier.run,failed.run,...review.s.priorRuns])){
    assert.throws(()=>gate.context({...env,GITHUB_RUN_ID:id},event,frame,review,now));
    forged({runId:id});
  }
  for(const id of history){
    // The actual checkout, workflow and event identities agree with each other.
    // The historical identities still cannot substitute for a new attempt.
    const checkout={...env,GITHUB_SHA:id,GITHUB_WORKFLOW_SHA:id};
    const push=phase==='draft'?event:{...event,after:id,head_commit:{...event.head_commit,id}};
    assert.throws(()=>gate.context(checkout,push,{...frame,merge:id},review,now));
    const update=phase==='main'?event:{...event,after:id,pull_request:{...pr,head:{...pr.head,sha:id}}};
    assert.throws(()=>gate.context(env,update,{...frame,head:id,parents:[base,id]},review,now));
    assert.throws(()=>gate.context(env,event,{...frame,tree:id,headTree:id},review,now));
    for(const field of ['head','tree','merge'])forged({[field]:id});
  }
  forged({schema:superseded});
  forged({schema:hintSchema});
  forged({schema:combinedDraft});
  forged({schema:combinedMain});
  // An old run cannot be repackaged by replacing the schema and run ID alone.
  for(const stale of [earlier,failed]){
    forged({head:stale.head,tree:stale.tree,merge:stale.merge});
    forged({before:stale.merge});
  }
  forged({schema:phase==='draft'?mainSchema:schema});
  forged({ref:phase==='draft'?mainRef:ref});
  forged({before:phase==='draft'?base:prior});
  forged({attempt:2});
  for(const pair of [{head:bound.merge},{merge:bound.tree},{tree:bound.head}])forged(pair);
  assert.deepEqual(context(),bound);
});

test(phase+' evidence cannot be replayed, mixed with local receipts or assigned approval or release credit',()=>{
  const {context,merge,now}=fixture(phase),bound=context();
  const other=fixture(phase==='draft'?'main':'draft').context();
  const r=receipt(bound,now);
  const match=(fields,at=now)=>gate.receiptMatches({...r,...fields},bound,at);
  match({});
  assert.throws(()=>match(receipt(other,now)));
  assert.throws(()=>match({verification:other}));
  for(const key of Object.keys(r)){
    const copy={...r};
    delete copy[key];
    assert.throws(()=>gate.receiptMatches(copy,bound,now),key);
  }
  for(const fields of [
    {schemaVersion:superseded},{schemaVersion:hintSchema},{schemaVersion:combinedDraft},{schemaVersion:combinedMain},{schemaVersion:other.schema},
    {schemaVersion:previous.schema},{schemaVersion:'local-milestone-b-diagnostic-v1'},
    {schemaVersion:1},{outcome:'local-passed'},{outcome:'failed'},{runId:null},{runId:oldRun},{runId:earlier.run},{runId:failed.run},
    {commit:oldMerge},{commit:opening},{commit:earlier.merge},{commit:earlier.head},{commit:failed.merge},{commit:prior},{commit:bound.head},{commit:local},{tree:merge},
    {admission:{}},{checks:{}},{draft:{}},{error:'failed'},{simulated:true},{synthetic:true},
    {unrecognized:false},{approval:false},{execution:null},
    {verification:{...bound,attempt:2}},{verification:{...bound,phase:other.phase}},
    {verification:{...bound,scopeSHA256:'0'.repeat(64)}},{verification:{...bound,pr:455}},
    {verification:{...bound,before:local}},{verification:{...bound,head:earlier.head}},{verification:{...bound,head:prior}},
    {startedAt:r.completedAt},{startedAt:new Date(Date.parse(r.startedAt)-1).toISOString()},
    {navigation:{cases:[]}},{navigation:{cases:r.navigation.cases.map(x=>({...x,headerDisclosure:false}))}}
  ])assert.throws(()=>match(fields),JSON.stringify(fields));
  for(const [key,value] of Object.entries(forbidden)){
    const grant=typeof value==='boolean'?!value:1;
    assert.throws(()=>match({[key]:grant}),key);
    const forged={...bound,[key]:grant};
    assert.throws(()=>gate.receiptMatches({...r,verification:forged},forged,now),key);
  }
  for(const failedPhase of [other.phase,'publication']){
    const forged={...bound,phase:failedPhase};
    assert.throws(()=>gate.receiptMatches({...r,verification:forged},forged,now));
  }
  assert.throws(()=>match({},Date.parse(bound.expiresAt)));
  assert.throws(()=>match({},now-2));
});
test(phase+' validation preserves the publication hold and requires complete keyboard and disclosure evidence',()=>{
  const {assess}=require('../scripts/check-soak.cjs');
  const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
  const policy=require('../content/soak-policy.json');
  const {context,now}=fixture(phase),bound=context(),r=receipt(bound,now);
  r.cases=Array.from({length:260},(_,i)=>i<52?{exportsBlocked:true}:
    {keyboard:{passed:true,printTabs:6,saveTabs:1,downloadActivation:'Enter'}});
  const input={...baseline,evaluatedAt:r.completedAt};
  const check=(data,x=input)=>gate.evaluate(x,data,bound,assess,policy,baseline,now);
  const result=check(r);
  assert.deepEqual([result.status,result.validation,result.verification],['hold','passed',bound]);
  assert.equal(Object.hasOwn(result,'checks'),false);
  for(const [key,value] of Object.entries(forbidden))assert.equal(result[key],value,key);
  for(const patch of [
    x=>x.cases.pop(),x=>delete x.cases[52].keyboard,x=>x.cases[53].keyboard.downloadActivation='click',
    x=>x.cases[54].keyboard.printTabs=0,x=>x.cases[55].keyboard.saveTabs=0,x=>x.cases[56].keyboard.passed=false,
    x=>x.navigation.cases.pop(),x=>x.navigation.cases[0].headerDisclosure=false,x=>x.navigation.cases[1].passed=false]){
    const changed=structuredClone(r);
    patch(changed);
    assert.throws(()=>check(changed),patch.toString());
  }
  assert.throws(()=>check(r,{...input,findings:[{observed:'New unresolved issue'}]}));
  assert.throws(()=>check(r,{...input,evaluatedAt:r.startedAt}));
  assert.throws(()=>check(r,{...input,evaluatedAt:new Date(now+1).toISOString()}));
});
}

test('The combined reader keeps the same holds, uncredited proof dates and historical refusals',()=>{
  const root=process.cwd(),api=require('../scripts/export-evidence.cjs');
  const {s,a}=gate.load(root);
  const {editorial:e,expected,proofs}=api.reviewedInputs();
  assert.equal(s.accepted.commit,local);
  assert.equal(e.header.verifier,a.scopeSHA256);
  assert.equal(e.header.reader.reader,'vc-3dda4ea72eed8223');
  assert.deepEqual(e.header.reader,api.exportReader());
  const fs=require('node:fs');
  assert.equal(gate.record,'docs/audits/cloud-technical-successor.json');
  const original='docs/audits/cloud-technical-draft.json';
  assert.equal(api.hash(fs.readFileSync(original)),'e26ac0eee6683273ffaa1ddfd2e405239cbc160e7b33b1263ffb5cfbb95d6a83');
  const parent=JSON.parse(fs.readFileSync(original)).scope;
  assert.equal(parent.before,opening);
  assert.equal(parent.schema,superseded);
  assert.deepEqual(s.accepted,parent.accepted);
  const hint='docs/audits/cloud-technical-hint.json';
  assert.equal(api.hash(fs.readFileSync(hint)),'6363f07cc8044645341e2eab7990bec91ea5d3d7f28ad0079e3def4394fcfc5b');
  assert.equal(s.hint,api.hash(fs.readFileSync(hint)));
  const reviewed=JSON.parse(fs.readFileSync(hint)).scope;
  const verifier='scripts/lib/cloud-technical-draft.cjs',testFile='tests/cloud-technical-draft.test.cjs';
  assert.deepEqual([reviewed.before,reviewed.schema,reviewed.accepted,reviewed.expiresAt],
    [earlier.head,hintSchema,s.accepted,'2027-01-01T15:12:53Z']);
  assert.deepEqual(reviewed.patch,[hint,verifier,testFile]);
  assert.deepEqual(reviewed.delta,[...parent.delta,hint].sort());
  const combined='docs/audits/cloud-technical-combined.json';
  assert.equal(api.hash(fs.readFileSync(combined)),'ee268bbaad950afe8f33db62524ec2e97c8bd35f8b2dd785fec68b3fb7d6ad1a');
  assert.equal(s.combined,api.hash(fs.readFileSync(combined)));
  const v3=JSON.parse(fs.readFileSync(combined)).scope;
  assert.deepEqual([v3.before,v3.failed,v3.schema,v3.mainSchema],[earlier.head,earlier,combinedDraft,combinedMain]);
  assert.deepEqual(v3.patch,[combined,hint,'scripts/export-evidence.cjs',verifier,testFile,
    'tests/cloud-technical-local.test.cjs','tests/helpers/cloud-history.cjs','tools/export-verification/verify.mjs'].sort());
  assert.deepEqual(v3.delta,[...new Set([...parent.delta,...v3.patch])].sort());
  for(const k of ['accepted','reader','worker','limits','previousProofs','refresh','observations','expiresAt'])
    assert.deepEqual(s[k],v3[k],k);
  assert.deepEqual(s.priorRuns,[...v3.priorRuns,failed.run]);
  const tests=[testFile,'tests/cloud-technical-local.test.cjs'];
  assert.deepEqual(s.patch,[gate.record,verifier,...tests].sort());
  assert.deepEqual(s.delta,[...v3.delta,gate.record].sort());
  assert.deepEqual(Object.keys(s.replaced).sort(),tests);
  assert.deepEqual(Object.keys(s.updated).sort(),tests);
  for(const f of tests){
    assert.equal(s.replaced[f],v3.updated[f]);
    assert.equal(s.updated[f],api.hash(fs.readFileSync(f)));
    assert.notEqual(s.updated[f],s.replaced[f]);
  }
  for(const [f,hash] of Object.entries(v3.updated))
    if(!tests.includes(f))assert.equal(api.hash(fs.readFileSync(f)),hash,f);
  assert.equal(s.test,s.updated[testFile]);
  assert.equal(e.header.cloudDraft,api.hash(fs.readFileSync(gate.record)));
  const historical=require('../scripts/lib/cloud-technical-local.cjs');
  assert.equal(e.header.cloudLocal,api.hash(fs.readFileSync(historical.record)));
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.expiresAt,e.header.cutoff,s.expiresAt],['2026-12-30T14:18:51Z','2027-01-02T06:26:21Z','2027-01-02T06:26:21Z']);
  assert.deepEqual([s.schema,s.mainSchema,e.header.observations],[schema,mainSchema,s.observations]);
  assert.deepEqual(s.limits,forbidden);
  const fresh=s.refresh;
  assert.deepEqual([fresh.priorComparisonsSHA256,fresh.priorCutoff,fresh.comparisonsSHA256,fresh.recheckBy],
    [reviewed.observations,reviewed.expiresAt,s.observations,s.expiresAt]);
  assert.notEqual(fresh.comparisonsSHA256,fresh.priorComparisonsSHA256);
  assert.deepEqual([fresh.holds,fresh.deferred,fresh.unresolved,fresh.reviewCredit,fresh.sourceDatesAdvanced],
    [8,'SPL-313801',0,0,0]);
  assert.deepEqual([e.hostedAllowed,e.signed,e.transfer,e.exportCredit,e.reviewCredit,e.sourceDatesAdvanced,
    e.releaseApproval,e.publicationAllowed,e.editorialAuthority],[false,false,false,false,0,0,false,false,false]);
  const updated=proofs.filter(p=>p.priorProofId);
  assert.equal(proofs.length,78);
  assert.equal(updated.length,12);
  assert(updated.every(p=>p.checkedAt===null&&p.receipt===null));
  for(const f of new Set([...gate.additions,...s.patch])){
    assert.deepEqual(expected.inputs.filter(i=>i.file===f),[{file:f,sha256:api.hash(fs.readFileSync(f))}],f);
  }
  assert.throws(()=>previous.load(root));
  assert.throws(()=>historical.load(root));
  assert.throws(()=>require('../scripts/lib/milestone-b-review.cjs').requireDiagnostic(e,false));
});
