'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const b=require('../scripts/lib/milestone-b-review.cjs');
const q=require('../scripts/lib/qualified-review.cjs');
const history=require('../scripts/lib/editorial-history.cjs');
const root=process.cwd();
test('B binds the exact interface, historical qualifications and independent decision without owner authority',()=>{
  const {scope:s,audit:a}=b.load(root);
  const old=q.load(root);
  assert.equal(s.base,'202b19c77fe83f639c9038b3554e56ca4565199e');
  assert.equal(s.patchSHA256,'55ed7bb81ffd56d19817e6798f22c3bc6dd84ee3a4cc7e7c161dbcd69971e897');
  assert.equal(s.qualifiedScope,old.audit.scopeSHA256);
  assert.equal(s.historicalOwnerDecisionSHA256,old.scope.ownerDecisionSHA256);
  assert.equal(s.expiresAt,'2026-12-30T14:18:51Z');
  assert.equal(s.deferred,'SPL-313801');
  assert.deepEqual([s.holds.length,s.limitedUses.length,Object.keys(s.pauses).length],[8,2,14]);
  for(const patch of [{role:'owner'},{editorialAuthority:true},{reviewCredit:1},{scopeSHA256:''},
    {checkedAt:s.expiresAt},{transfer:true},{hostedAllowed:true},{exportCredit:true},{sourceApproval:true},
    {technicalApproval:true},{publicationAllowed:true},{evidenceRenewed:true},{releaseApproval:true},
    {signed:true},{sourceDatesAdvanced:1},{findings:[]},{guidance:old.audit.guidance}]){
    assert.throws(()=>b.validateAudit(s,{...a,...patch}));
  }
  for(const mutate of [x=>x.holds.pop(),x=>x.limitedUses.pop(),x=>x.deferred=null,
    x=>x.expiresAt=a.checkedAt,x=>x.heldSection.alternativeAccepted=true,x=>x.answers.pop(),x=>x.discovery.region="main",
    x=>x.reader.reader=old.scope.reader.reader,x=>x.controls={},x=>x.application={},x=>x.protected={},
    x=>x.limits.hostedAllowed=true,x=>x.historicalOwnerDecisionSHA256='',x=>x.qualifiedScope='']){
    const changed=structuredClone(s);mutate(changed);
    assert.throws(()=>b.validateAudit(changed,a));
    assert.throws(()=>b.validateScope(root,Object.keys(require('../tools/export-verification/rc2-review.json').surfaces),changed));
  }
});
test('The 11 revised answers and one relocated statement do not transfer dates or credit from the previous 78 proofs',()=>{
  const original=require('../scripts/lib/reader-review.cjs').inventory(root).proofs;
  const old=q.load(root),prior=q.project(root,original,old.scope.reader);
  const {scope}=b.load(root);
  assert.throws(()=>b.project(root,original,old.scope.reader));
  const current=b.project(root,original,scope.reader);
  assert.equal(new Set(current.map(x=>x.proofId)).size,78);
  assert.equal(current.filter(x=>x.priorProofId&&x.capabilityId!=='prep11.discovery').length,11);
  assert.equal(current.filter(x=>x.priorProofId).length,12);
  current.forEach((p,i)=>{
    if(!p.priorProofId)return assert.deepEqual(p,prior[i]);
    assert.notEqual(p.proofId,prior[i].proofId);
    assert.deepEqual([p.receipt,p.checkedAt],[null,null]);
    if(p.capabilityId==='prep11.discovery'){
      assert.equal(p.priorProofId,prior[i].proofId);
      assert.equal(prior[i].region,'.prep11-status');
      assert.deepEqual(p,{...prior[i],priorProofId:prior[i].proofId,proofId:p.proofId,
        status:'local-diagnostic-only',region:'#prep11-content > .prep11-boundary > p:first-of-type',
        receipt:null,checkedAt:null});
    }else assert.deepEqual({...p,proofId:prior[i].proofId},prior[i]);
  });
});
test('The expired predecessor stays expired and no hosted receipt can use the diagnostic assessment',()=>{
  const e=history.requireIndependentReview(root);
  const old=q.load(root);
  assert.throws(()=>q.requireCurrent({decision:q.guidance,checkedAt:old.audit.checkedAt,expiresAt:e.expiresAt}),/outside current/);
  assert.throws(()=>q.requireCurrent(e));
  assert.throws(()=>b.requireDiagnostic(e,false),/diagnostic only/);
  assert.throws(()=>b.requireDiagnostic({...e,publicationAllowed:true},true));
  assert.throws(()=>b.requireDiagnostic(e,true,{startedAt:e.expiresAt,completedAt:e.checkedAt}));
  assert.doesNotThrow(()=>b.requireDiagnostic(e,true,{startedAt:e.checkedAt,completedAt:e.checkedAt}));
});

test('A standalone all-green soak cannot promote the diagnostic reader',()=>{
  const {assess}=require('../scripts/check-soak.cjs');
  const policy=require('../content/soak-policy.json');
  const input={baseline:{deployedAt:'2026-12-31T06:00:00Z'},evaluatedAt:'2026-12-31T06:10:00Z',
    checks:Object.fromEntries(policy.requiredGates.map(g=>[g,{outcome:'passed',checkedAt:'2026-12-31T06:01:00Z',
      evidence:'Synthetic diagnostic guard test only '+g}]))};
  assert.equal(assess(input,policy).status,'eligible-to-advance');
  const active=history.requireIndependentReview(root);
  for(const result of [assess(input,policy,null,active),assess(input,policy,{diagnosticOnly:true})]){
    assert.equal(result.status,'hold');
    assert.equal(result.diagnosticOnly,true);
    assert.match(result.reason,/evidence window is closed/);
  }
  const fs=require('node:fs'),path=require('node:path');
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vc-b-soak-'));
  const file=path.join(tmp,'synthetic.json');
  fs.writeFileSync(file,JSON.stringify(input));
  const cli=require('node:child_process').spawnSync(process.execPath,['scripts/check-soak.cjs',file],{encoding:'utf8'});
  fs.rmSync(tmp,{recursive:true,force:true});
  assert.equal(cli.status,2,cli.stderr);
  assert.equal(JSON.parse(cli.stdout).status,'hold');
});
