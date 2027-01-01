'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),fs=require('node:fs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const digest=x=>sha(JSON.stringify(x));
const gate=require('../scripts/check-milestone-b-candidate.cjs');
const record='docs/audits/milestone-b-candidate.json';
const {scope:s,audit:a}=require('../'+record);
test('Local candidate binds independent scope, verifier, tests and original refusal',()=>{
  gate.review(s,a);
  assert.equal(sha(fs.readFileSync('tests/milestone-b-candidate.test.cjs')),s.tests);
  assert.equal(gate.template(),s.checker);
  assert(fs.readFileSync('scripts/check-milestone-b-candidate.cjs','utf8')
    .includes("const pin = '"+sha(fs.readFileSync(record))+"';"));
  const prior=require('../docs/audits/milestone-b-assessment.json');
  assert.equal(prior.audit.scopeSHA256,s.originalScope);
  assert.equal(prior.audit.guidance,'accept-milestone-b-local-only');
  assert.deepEqual(s.reader,prior.scope.reader);
  for(const field of ['plan','capture','comparisons','retained','acceptance','acceptedFiles',
      'checker','tests','worker','originalInputs','evidenceAudit','expiresAt']){
    assert.throws(()=>gate.review({...s,[field]:''},a));
  }
  for(const x of [{role:'Owner'},{decision:'publish'},{scopeSHA256:''},{checkedAt:s.expiresAt},
      {limits:{...a.limits,transfer:true}},{findings:[]}]){
    assert.throws(()=>gate.review(s,{...a,...x}));
  }
});
test('The candidate interval cannot be extended or backdated',t=>{
  t.mock.method(Date,'now',()=>Date.parse(a.checkedAt)+10);
  const receipt={startedAt:a.checkedAt,completedAt:a.checkedAt,runId:null,publicationAllowed:false};
  gate.current(s,a,receipt);
  for(const bad of [{startedAt:s.firstStarted},{completedAt:s.firstStarted},{runId:'1'},
    {completedAt:s.expiresAt},{startedAt:'bad time'},{publicationAllowed:true}]){
    assert.throws(()=>gate.current(s,a,{...receipt,...bad}));
  }
  assert.throws(()=>gate.current({...s,expiresAt:'2027-02-01T00:00:00Z'},a));
  t.mock.method(Date,'now',()=>Date.parse(s.expiresAt));
  assert.throws(()=>gate.current(s,a),/outside local evidence window/);
});
test('A diagnostic rendered before review, another head or a replaced receipt cannot qualify',()=>{
  const id={commit:'a'.repeat(40),tree:'b'.repeat(40)};
  const r={startedAt:a.checkedAt,completedAt:a.checkedAt};
  const start={...id,scope:a.scopeSHA256,startedAt:a.checkedAt};
  const hash='c'.repeat(64),end={intent:digest(start),exit:0,receiptSHA256:hash,completedAt:a.checkedAt};
  gate.witness(id,a,r,start,end,hash);
  assert.throws(()=>gate.witness(id,a,{...r,startedAt:s.completedAt},start,end,hash));
  assert.throws(()=>gate.witness(id,a,r,start,end,'d'.repeat(64)));
  for(const bad of [{commit:s.accepted},{tree:'x'},{scope:'x'}]){
    assert.throws(()=>gate.witness(id,a,r,{...start,...bad},end,hash));
  }
  assert.throws(()=>gate.witness(id,a,r,start,{...end,exit:1},hash));
});
