'use strict';
// In-memory event and receipt fragments for the draft verifier only.
const test=require('node:test'), assert=require('node:assert/strict');
const gate=require('../scripts/lib/cloud-technical-draft.cjs');
const previous=require('../scripts/lib/technical-draft.cjs');
const base='93dd195a0deddcd80af0ea0153be86120b19ed2e';
const prior='56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19';
const local='79d99493e654207db5ee30000017f8d3760eb751';
const oldMerge='33493dbea9e4b0e03b7b8eee862837ae9af872a7', oldRun='53083859148';
const repo='LeiterConsulting/splunk-version-value-explorer', branch='codex/technical-link-6d04da73e29c';
const ref='refs/pull/454/merge', schema='cloud-technical-draft-update-v1';
const forbidden={publicationAllowed:false,releaseApproval:false,exportCredit:false,reviewCredit:0,
  sourceDatesAdvanced:0,transfer:false,signed:false,editorialAuthority:false,hostedRunAuthorized:false,
  mainAllowed:false,attestationAllowed:false};
function fixture(){
  const head='a'.repeat(40),merge='b'.repeat(40),tree='c'.repeat(40);
  const repository=()=>({id:1366223729,full_name:repo,owner:{id:152733483}});
  const env={GITHUB_ACTIONS:'true',CI:'true',GITHUB_EVENT_NAME:'pull_request',GITHUB_RUN_ID:'9200454',
    GITHUB_RUN_ATTEMPT:'1',GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main',GITHUB_JOB:'validate',
    GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',GITHUB_REPOSITORY_OWNER_ID:'152733483',
    GITHUB_SHA:merge,GITHUB_REF:ref,GITHUB_WORKFLOW_SHA:merge,
    GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,GITHUB_EVENT_PATH:'offline-event-in-memory'};
  const pr={number:454,state:'open',draft:true,merged:false,auto_merge:null,merge_commit_sha:null,
    base:{repo:repository(),ref:'main',sha:base},head:{repo:repository(),ref:branch,sha:head}};
  const event={action:'synchronize',number:454,repository:repository(),before:prior,after:head,pull_request:pr};
  const frame={merge,tree,parents:[base,head],head,headParents:[prior],headTree:tree};
  const review=gate.load(process.cwd());
  const context=(at=Date.now())=>gate.context(env,event,frame,review,at);
  return {env,event,pr,frame,review,context,head,merge,tree};
}
test('Only draft #454 can synchronize from the exact earlier head on the first validation attempt',()=>{
  const {env,event,pr,frame,review,context,head,merge,tree}=fixture();
  const bound=context();
  assert.deepEqual([gate.schema,gate.base,gate.previousHead,gate.repo,gate.branch],[schema,base,prior,repo,branch]);
  assert.deepEqual([bound.schema,bound.phase,bound.repository,bound.pr,bound.ref,bound.base,bound.before,
    bound.head,bound.merge,bound.tree,bound.runId,bound.attempt,bound.scopeSHA256,bound.expiresAt],
    [schema,'draft',repo,454,ref,base,prior,head,merge,tree,env.GITHUB_RUN_ID,1,review.a.scopeSHA256,'2027-01-01T15:12:53Z']);
  for(const [k,v] of Object.entries(forbidden))assert.equal(bound[k],v,k);
  pr.merge_commit_sha=merge;
  assert.deepEqual(context(),bound);
  pr.merge_commit_sha=null;
  for(const [obj,key,bad] of [
    [env,'GITHUB_EVENT_NAME',['push','pull_request_target','workflow_dispatch']],
    [env,'GITHUB_RUN_ATTEMPT',['0','2',undefined]],[env,'GITHUB_JOB',['attest-export','publish']],
    [env,'GITHUB_ACTIONS',['false']],[env,'CI',['false']],
    [env,'GITHUB_SHA',[head,base,oldMerge]],[env,'GITHUB_WORKFLOW_SHA',[head,oldMerge]],
    [env,'GITHUB_WORKFLOW_REF',[repo+'/.github/workflows/validate.yml@refs/heads/main']],
    [env,'GITHUB_REF',['refs/pull/453/merge','refs/heads/main']],
    [env,'GITHUB_HEAD_REF',['main']],[env,'GITHUB_BASE_REF',[branch]],
    [env,'GITHUB_REPOSITORY_ID',['1']],[env,'GITHUB_REPOSITORY_OWNER_ID',['1']],
    [env,'GITHUB_RUN_ID',[oldRun,'0','01','1.5',undefined,...(review.s.priorRuns||[])]],
    [event,'action',['opened','reopened','ready_for_review','closed']],
    [event,'number',[453,455,'454']],[event,'before',[undefined,local,base,oldMerge,head]],
    [event,'after',[undefined,prior,merge,local]],[pr,'number',[453,455]],
    [pr,'state',['closed']],[pr,'draft',[false,undefined]],[pr,'merged',[true]],
    [pr,'auto_merge',[{}]],[pr,'merge_commit_sha',[head,local]],
    [pr.base,'ref',[branch]],[pr.base,'sha',[prior,head]],[pr.head,'ref',['main']],
    [pr.head,'sha',[prior,local]],[frame,'parents',[[head,base],[base,prior],[head],[base,head,head]]],
    [frame,'headParents',[[base],[local],[prior,base],[]]],[frame,'headTree',[review.s.accepted.tree]]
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
  frame.merge=env.GITHUB_SHA=env.GITHUB_WORKFLOW_SHA=oldMerge;
  assert.throws(()=>context());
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
  const changed=structuredClone(review);
  changed.s.reader.reader='vc-6d04da73e29cb24c';
  assert.throws(()=>gate.context(env,event,frame,changed,Date.now()));
});
test('Draft evidence cannot be replayed, mixed with local receipts or assigned approval or release credit',()=>{
  const {context,merge,tree}=fixture(),bound=context();
  const now=Date.parse(bound.checkedAt)+2000;
  const r={schemaVersion:schema,outcome:'passed',runId:bound.runId,commit:merge,tree,verification:bound,
    publicationAllowed:false,startedAt:bound.checkedAt,completedAt:new Date(now-1).toISOString(),
    navigation:{outcome:'passed',cases:['default','cisco'].flatMap(t=>[390,768,1220].map(w=>
      ({id:t+'-'+w,passed:true,headerDisclosure:true})))},
    cases:[],artifacts:[],target:{},editorial:{},rippleScroll:{},advisor:{}};
  const match=(fields,at=now)=>gate.receiptMatches({...r,...fields},bound,at);
  match({});
  for(const key of Object.keys(r)){
    const copy={...r};
    delete copy[key];
    assert.throws(()=>gate.receiptMatches(copy,bound,now),key);
  }
  for(const fields of [
    {schemaVersion:previous.schema},{schemaVersion:'local-milestone-b-diagnostic-v1'},
    {schemaVersion:1},{outcome:'local-passed'},{outcome:'failed'},{runId:null},{runId:oldRun},
    {commit:oldMerge},{commit:prior},{commit:bound.head},{commit:local},{tree:merge},
    {admission:{}},{checks:{}},{draft:{}},{error:'failed'},{simulated:true},{synthetic:true},
    {unrecognized:false},{approval:false},{execution:null},
    {verification:{...bound,attempt:2}},{verification:{...bound,phase:'main'}},
    {verification:{...bound,scopeSHA256:'0'.repeat(64)}},{verification:{...bound,pr:455}},
    {verification:{...bound,before:local}},{verification:{...bound,head:prior}},
    {startedAt:r.completedAt},{startedAt:new Date(Date.parse(r.startedAt)-1).toISOString()},
    {navigation:{cases:[]}},{navigation:{cases:r.navigation.cases.map(x=>({...x,headerDisclosure:false}))}}
  ])assert.throws(()=>match(fields),JSON.stringify(fields));
  for(const [key,value] of Object.entries(forbidden)){
    const grant=value===false?true:1;
    assert.throws(()=>match({[key]:grant}),key);
    const forged={...bound,[key]:grant};
    assert.throws(()=>gate.receiptMatches({...r,verification:forged},forged,now),key);
  }
  for(const phase of ['main','publication']){
    const forged={...bound,phase};
    assert.throws(()=>gate.receiptMatches({...r,verification:forged},forged,now));
  }
  assert.throws(()=>match({},Date.parse(bound.expiresAt)));
  assert.throws(()=>match({},now-2));
});
test('The new draft reader keeps the same holds, uncredited proof dates and historical refusals',()=>{
  const root=process.cwd(),api=require('../scripts/export-evidence.cjs');
  const {s,a}=gate.load(root);
  const {editorial:e,expected,proofs}=api.reviewedInputs();
  assert.equal(s.accepted.commit,local);
  assert.equal(e.header.verifier,a.scopeSHA256);
  assert.equal(e.header.reader.reader,'vc-3dda4ea72eed8223');
  assert.deepEqual(e.header.reader,api.exportReader());
  const fs=require('node:fs');
  assert.equal(e.header.cloudDraft,api.hash(fs.readFileSync(gate.record)));
  const historical=require('../scripts/lib/cloud-technical-local.cjs');
  assert.equal(e.header.cloudLocal,api.hash(fs.readFileSync(historical.record)));
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.expiresAt,e.header.cutoff],['2026-12-30T14:18:51Z','2027-01-01T15:12:53Z']);
  assert.deepEqual([e.hostedAllowed,e.signed,e.transfer,e.exportCredit,e.reviewCredit,e.sourceDatesAdvanced,
    e.releaseApproval,e.publicationAllowed,e.editorialAuthority],[false,false,false,false,0,0,false,false,false]);
  const updated=proofs.filter(p=>p.priorProofId);
  assert.equal(proofs.length,78);
  assert.equal(updated.length,12);
  assert(updated.every(p=>p.checkedAt===null&&p.receipt===null));
  for(const f of gate.additions)assert(expected.inputs.some(i=>i.file===f),f);
  assert.throws(()=>previous.load(root));
  assert.throws(()=>historical.load(root));
  assert.throws(()=>require('../scripts/lib/milestone-b-review.cjs').requireDiagnostic(e,false));
});
