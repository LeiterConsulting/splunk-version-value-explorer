'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const gate = require('../scripts/lib/technical-local.cjs');
const history = require('../scripts/lib/editorial-history.cjs');
const api = require('../scripts/export-evidence.cjs');
const root = process.cwd();
test('Only this technical correction qualifies for local diagnostics without transferring review dates',()=>{
  const {proofs,editorial:e,expected} = api.reviewedInputs();
  const {scope:s} = require('../docs/audits/technical-link-local.json');
  assert.equal(e.header.reader.reader,'vc-6d04da73e29cb24c');
  assert.equal(e.header.previous.reader.reader,'vc-41bb5422d30a2b5d');
  assert.deepEqual(e.header.reader,api.exportReader());
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.sourceDatesAdvanced,e.reviewCredit,e.exportCredit,e.signed,e.releaseApproval,e.hostedAllowed,e.publicationAllowed],[0,0,false,false,false,false,false]);
  assert.equal(e.expiresAt,'2026-12-30T14:18:51Z');
  assert.equal(proofs.length,78);
  const revised=proofs.filter(x=>x.priorProofId);
  assert.equal(revised.length,12);
  assert(revised.every(x=>!s.previousProofs.includes(x.proofId) && x.checkedAt===null && x.receipt===null));
  for(const file of [gate.record,'scripts/lib/technical-local.cjs',...Object.keys(s.controls),...Object.keys(s.guidance.scope.changed)]) {
    assert.deepEqual(expected.inputs.filter(x=>x.file===file),[{file,sha256:api.hash(fs.readFileSync(file))}]);
  }
  assert.throws(()=>require('../scripts/lib/milestone-b-cloud.cjs').load(root));
  assert.throws(()=>require('../scripts/lib/milestone-b-pr.cjs').load(root));
  assert.throws(()=>require('../scripts/lib/milestone-b-review.cjs').requireDiagnostic(e,false));
});
test('Freshness, provenance and local execution are mandatory for the technical reader',()=>{
  const {header:h}=history.requireIndependentReview(root);
  for(const k of ['GITHUB_ACTIONS','GITHUB_SHA','CI','GITHUB_RUN_ID','ACTIONS_RUNTIME_TOKEN','SITES_MANAGED_LINUX_CONTAINER'])
    assert.throws(()=>gate.local({[k]:'present'}));
  const end=Date.parse(h.cutoff), start=Date.parse(h.checkedAt);
  const t=n=>new Date(n).toISOString();
  gate.interval(t(start),t(start+1),end-1,h.checkedAt,h.cutoff);
  for(const [a,b,n] of [[start-1,start,end-1],[start,start+1,end],[start,start-1,end-1],[start,end-1,start]])
    assert.throws(()=>gate.interval(t(a),t(b),n,h.checkedAt,h.cutoff));
});
test('Every replaced file and both local review inputs are checked on disk',t=>{
  const read=fs.readFileSync;
  const {scope:s}=require('../docs/audits/technical-link-local.json');
  for(const f of [gate.record,'scripts/lib/technical-local.cjs',...Object.keys(s.controls),...Object.keys(s.guidance.scope.changed)]){
    const p=path.resolve(f);
    let seen=false;
    const m=t.mock.method(fs,'readFileSync',(file,opts)=>{
      if(file!==p)return read(file,opts);
      seen=true;
      const b=Buffer.concat([read(p),Buffer.from(' ')]);
      return typeof opts==='string'?b.toString(opts):b;
    });
    try{assert.throws(()=>history.requireIndependentReview(root),f);assert(seen,f);}
    finally{m.mock.restore();}
  }
  assert.doesNotThrow(()=>history.requireIndependentReview(root));
});
