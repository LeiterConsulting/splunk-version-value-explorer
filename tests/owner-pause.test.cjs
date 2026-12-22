const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../tools/export-verification/owner-pause.mjs');
const now=new Date('2026-12-06T16:30:00Z');
const template={capabilityId:'advisor.agent-mode',routeId:'advisor-agent-gap'};
const owner='version-release-watch';
const file='docs/audits/2026-12-06-version-release-watch-review-142432544408292-coverage.json';
const good=()=>({bound:true,watchId:owner,recordedAt:'2026-12-06T08:21:00Z',file,row:{
  capabilityId:template.capabilityId,disposition:'deferred',followUp:{owner,action:'Recheck this claim.',reviewBy:'2026-12-07'}}});
test('only the exact deferred primary-owner route gets a bounded alternative',async()=>{
  const {ownerPause}=await load(), r=good();
  assert.deepEqual(ownerPause(template,r,now),{goal:'agent-mode',owner,next:'Model Runtime policy',expires:'2026-12-07',receipt:file});
  assert.equal(ownerPause({...template,routeId:'unrelated'},r,now),null);
  assert.equal(ownerPause(template,{...r,watchId:'es-editions-watch'},now),null);
  assert.equal(ownerPause(template,{...r,bound:false},now),null);
  assert.equal(ownerPause(template,{...r,recordedAt:'2026-12-06T16:31:00Z'},now),null);
  assert.equal(ownerPause(template,{...r,recordedAt:'2026-12-01T16:30:00Z'},now),null);
  assert.equal(ownerPause(template,{...r,row:{...r.row,disposition:'changed'}},now),null);
  assert.equal(ownerPause(template,{...r,row:{...r.row,readerReview:{}}},now),null);
});
test('a missed follow-up keeps its original deadline and cannot supersede an exact assertion',async()=>{
  const {ownerPause,validatePauseShape,obsoletePauseDuplicate}=await load();
  const r=good(), tomorrow=new Date('2026-12-08T05:01:00Z');
  r.time=Date.parse(r.recordedAt);
  const current=ownerPause(template,r,now);
  const overdue=ownerPause(template,r,tomorrow);
  assert.equal(ownerPause(template,{...r,row:{...r.row,assessments:[{outcome:'changed'}]}},tomorrow),null);
  assert.deepEqual(overdue,{...current,overdue:true});
  assert.throws(()=>validatePauseShape(template,current,tomorrow),/incorrect follow-up status/);
  assert.throws(()=>validatePauseShape(template,overdue,now),/incorrect follow-up status/);
  assert.equal(obsoletePauseDuplicate(template,'2026-12-05T09:00:00Z',{...template,pause:overdue},r),false);
});
test('changed evidence, a false pause, or missing due date cannot pass',async()=>{
  const {verifyPause}=await load(), p={goal:'agent-mode',next:'Model Runtime policy'};
  const r={outcome:'needs_review',status:'overdue',day:'2026-12-06',due:'2026-12-04',title:'Plan for SAIA Agent Mode'};
  const page=x=>({evaluate:async()=>({...r,...x})});
  assert.match((await verifyPause(page({}),p)).due,/2026-12-04/);
  for(const x of [{status:'changed'},{status:'undated'},{outcome:'version_gap'},{due:null},{due:'2026-12-07'}])
    await assert.rejects(verifyPause(page(x),p));
});
test('only a strictly earlier review day and identical obligation can be superseded',async()=>{
  const {obsoletePauseDuplicate,ownerPause}=await load();
  const current=good(), old='2026-12-05T09:00:00Z';
  current.time=Date.parse(current.recordedAt);
  const q={...template,region:'#advisor-result',sourceId:'agent',claimIds:['claim'],answer:'Original registered answer'};
  const effective={...q,pause:ownerPause(q,current,now)};
  assert.equal(obsoletePauseDuplicate(q,old,effective,current),true);
  for(const x of [{answer:'New answer'},{sourceId:'other'},{claimIds:['other']},{reportAnswer:'New export answer'}])
    assert.equal(obsoletePauseDuplicate({...q,...x},old,effective,current),false);
  for(const t of ['2026-12-06T08:00:00Z',current.recordedAt,'unavailable'])
    assert.equal(obsoletePauseDuplicate(q,t,effective,current),false);
  assert.equal(obsoletePauseDuplicate(q,old,q,current),false);
});
test('a same-day replaced attempt drops only the identical unfulfilled obligation',async()=>{
  const {obsoletePauseDuplicate,ownerPause}=await load();
  const prior={bound:true,disposition:'deferred',watchId:owner,taskId:'task',runId:'shared',startedAt:'2026-12-06T08:05:00.000001Z'};
  const old='2026-12-06T08:10:00Z';
  const current={...good(),taskId:'task',runId:'shared',startedAt:'2026-12-06T08:18:00.000002Z'};
  current.time=Date.parse(current.recordedAt);
  const q={...template,region:'#advisor-result',sourceId:'agent',claimIds:['claim'],answer:'Original registered answer'};
  const effective={...q,pause:ownerPause(q,current,now)};
  assert.equal(obsoletePauseDuplicate(q,old,effective,current,prior),true);
  for(const v of [{bound:false},{disposition:'changed'},{watchId:'another'},{taskId:'another'},{runId:'another'},{startedAt:current.startedAt},{startedAt:null}])
    assert.equal(obsoletePauseDuplicate(q,old,effective,current,{...prior,...v}),false);
  assert.equal(obsoletePauseDuplicate(q,old,effective,{...current,bound:false},prior),false);
  assert.equal(obsoletePauseDuplicate({...q,answer:'Different answer'},old,effective,current,prior),false);
});
