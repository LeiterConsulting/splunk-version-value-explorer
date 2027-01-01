'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const historical=require('../scripts/lib/cloud-technical-local.cjs');
const gate=require('../scripts/lib/cloud-technical-draft.cjs');
const api=require('../scripts/export-evidence.cjs');
const root=process.cwd();
test('Only the independently reviewed Cloud reader is eligible for draft diagnostics',()=>{
  const {proofs,editorial:e,expected}=api.reviewedInputs();
  const {s,a}=gate.load(root);
  assert.deepEqual(e.header.reader,api.exportReader());
  assert.equal(e.header.reader.reader,'vc-3dda4ea72eed8223');
  assert.equal(e.header.previous.reader.reader,'vc-6d04da73e29cb24c');
  assert.equal(e.header.verifier,a.scopeSHA256);
  assert.equal(e.header.cloudLocal,api.hash(fs.readFileSync(historical.record)));
  assert.equal(e.header.cloudDraft,api.hash(fs.readFileSync(gate.record)));
  assert.throws(()=>historical.load(root));
  assert.equal(e.header.technicalDraft,undefined);
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.sourceDatesAdvanced,e.reviewCredit,e.exportCredit,e.signed,e.releaseApproval,e.hostedAllowed,e.publicationAllowed],[0,0,false,false,false,false,false]);
  assert.equal(e.expiresAt,'2026-12-30T14:18:51Z');
  assert.equal(s.refresh.priorCutoff,'2027-01-01T15:12:53Z');
  assert.equal(e.header.cutoff,'2027-01-02T06:26:21Z');
  assert.equal(Date.parse(e.header.cutoff)-Date.parse(s.refresh.firstObserved),86400000);
  assert.equal(proofs.length,78);
  const revised=proofs.filter(p=>p.priorProofId);
  assert.equal(revised.length,12);
  assert(revised.every(x=>!s.previousProofs.includes(x.proofId)&&x.checkedAt===null&&x.receipt===null));
  for(const f of s.delta)assert.deepEqual(expected.inputs.filter(i=>i.file===f),[{file:f,sha256:api.hash(fs.readFileSync(f))}],f);
  assert.throws(()=>require('../scripts/lib/milestone-b-review.cjs').requireDiagnostic(e,false));
  assert.throws(()=>require('../scripts/lib/technical-local.cjs').validate(root,[]));
  assert.throws(()=>require('../scripts/lib/technical-draft.cjs').load(root));
  assert.throws(()=>require('../scripts/lib/technical-draft.cjs').current(root));
});
test('Each isolated runner marker blocks local evidence and cannot supply a hosted event',()=>{
  // The complete runner may already be valid. Supply only the marker under test.
  const original=process.env;
  for(const key of ['CI','GITHUB_ACTIONS','GITHUB_SHA','GITHUB_RUN_ID','ACTIONS_RUNTIME_TOKEN','SITES_MANAGED_LINUX_CONTAINER']){
    try{
      process.env={[key]:'1'};
      assert.throws(()=>historical.load(root),/Local verification only/,key);
      assert.throws(()=>historical.requireLocal({},{}),/Local verification only/,key);
      assert.throws(()=>gate.current(root),/Only #454 validation/,key);
    }finally{process.env=original;}
    assert.equal(process.env,original);
  }
});
test('Reject expired or future observations and changes to either audit or the reader',t=>{
  const {a,s}=gate.load(root);
  const rollover=t.mock.method(Date,'now',()=>Date.parse(s.refresh.priorCutoff)+1);
  try{
    assert.equal(gate.load(root).s.expiresAt,s.refresh.recheckBy);
    assert.throws(()=>require('../scripts/lib/technical-draft.cjs').load(root),/Outside technical draft window/);
  }finally{rollover.mock.restore();}
  for(const ms of [Date.parse(a.checkedAt)-1,Date.parse(s.expiresAt)]){
    const clock=t.mock.method(Date,'now',()=>ms);
    try{assert.throws(()=>gate.load(root),/Outside local technical/);}finally{clock.mock.restore();}
  }
  for(const f of [...s.delta,'docs/audits/technical-draft.json','docs/audits/technical-link-local.json']){
    const p=path.resolve(f),read=fs.readFileSync;
    let seen=false;
    const mock=t.mock.method(fs,'readFileSync',(name,opts)=>{
      if(name!==p)return read(name,opts);
      seen=true;
      const b=Buffer.concat([read(p),Buffer.from(' ')]);
      return typeof opts==='string'?b.toString(opts):b;
    });
    try{assert.throws(()=>gate.load(root),f);assert(seen,f);}finally{mock.mock.restore();}
  }
  assert.doesNotThrow(()=>gate.load(root));
});
