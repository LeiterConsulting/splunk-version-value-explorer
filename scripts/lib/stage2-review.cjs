'use strict';
// An exact reader assessment. Review history remains replayable. A new export
// must also fit inside the evidence window. Neither grants delivery authority.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const rc=require('./rc2-review.cjs'),enterprise=require('./enterprise-104-review.cjs');
const record='docs/audits/stage2-assessment.json',gate='scripts/lib/stage2-review.cjs';
const pin='fc957beae4cc9e64f2b9ccafd4cfaad9cc96cf97711bc9abc915cc66675fd90f';
const guidance='accept-qualified-stage2';
const stage=require('./stage1-review.cjs');
const inputs=[...new Set([...stage.inputs,stage.record,stage.gate,enterprise.gate,...enterprise.inputs,
  enterprise.record,'docs/audits/c2-warning-assessment.json','scripts/lib/source-health.cjs',
  'docs/audits/source-assignment-bindings.json','scripts/lib/rc2-review.cjs','scripts/lib/c2-review.cjs',
  'tests/es89-prospective-review.test.cjs','tests/regional-support-bindings.test.cjs',
  'tests/stage2-review.test.cjs'])].sort();
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>sha(JSON.stringify(v));
function bytes(root,file){
  const f=path.resolve(root,file);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),file),file);
  return fs.readFileSync(f);
}
function time(v){
  const t=Date.parse(v);
  assert.equal(new Date(t).toISOString().replace('.000Z','Z'),v);
  return t;
}
function validateAudit(scope,audit){
  const {checkedAt,findings,...fields}=audit;
  assert.deepEqual(fields,{role:'Independent Codex Guidance Audit',scopeSHA256:digest(scope),guidance,
    subjectSHA256:scope.subjectSHA256,ownerDecisionSHA256:scope.ownerDecisionSHA256,reader:scope.reader.reader,
    holds:8,restrictedArchives:2,sourceApproval:false,sourceDatesAdvanced:0,reviewCredit:0,
    editorialAuthority:false,signed:false,publicationAllowed:false});
  assert(Array.isArray(findings)&&findings.length&&findings.every(f=>typeof f==='string'&&f.trim()));
  assert(time(checkedAt)>=time(scope.preparedAt)&&time(checkedAt)<time(scope.expiresAt)&&time(checkedAt)<=Date.now());
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Stage 2 assessment changed');
  const result=JSON.parse(raw);
  validateAudit(result.scope,result.audit);
  return result;
}
function requireCurrent(editorial,receipt){
  assert.equal(editorial.decision,guidance);
  const lower=time(editorial.checkedAt),end=time(editorial.expiresAt),now=Date.now();
  assert(lower<=now&&now<end,'Stage 2 evidence outside current window');
  if(receipt){
    const start=Date.parse(receipt.startedAt),finish=Date.parse(receipt.completedAt);
    assert(lower<=start&&start<=finish&&finish<=now&&finish<end,'Stage 2 export outside reviewed window');
  }
}
function observations(s,prior){
  const rows=s.evidence;
  assert.equal(rows.length,44);
  assert.equal(new Set(rows.map(r=>r.urlSHA256)).size,44);
  const roles=rows.flatMap(r=>r.roles);
  assert.equal(new Set(roles).size,roles.length);
  assert.equal(roles.filter(r=>r.startsWith('legacy/')).length,28);
  for(const row of rows){
    for(const h of [row.sha256,row.old,row.urlSHA256])assert.match(h,/^[a-f0-9]{64}$/);
    assert.equal(row.status,200);
    assert.equal(row.complete,true);
    assert.equal(row.sameSignal,true);
    assert(row.roles.length>0);
    assert(time(row.priorAt)<=time(row.started)&&time(row.started)<=time(row.at)&&time(row.at)<=time(s.preparedAt));
  }
  for(const r of prior.evidence){
    const current=rows.find(x=>x.roles.includes('legacy/'+r.key));
    assert.equal(current.urlSHA256,r.urlSHA256);
    assert(time(current.priorAt)>=time(r.at));
  }
  assert.deepEqual(s.heldSection,prior.heldSection);
  assert.equal(s.deferred,'SPL-313801');
  assert.equal(time(s.observationsExpireAt),Math.min(...rows.map(r=>time(r.started)))+86400000);
  assert.equal(s.packetExpiresAt,'2026-12-31T00:38:12Z');
  assert.equal(time(s.expiresAt),Math.min(time(s.packetExpiresAt),time(s.observationsExpireAt),time(prior.expiresAt)));
}
function validateScope(root,differences,s){
  const read=f=>bytes(root,f),history=rc.load(root),prior=stage.load(root);
  assert.equal(s.stage1Scope,prior.audit.scopeSHA256);
  assert.equal(s.previousScope,prior.scope.previousScope);
  assert.equal(s.c2Scope,prior.scope.c2Scope);
  assert.equal(s.rc2Scope,history.scopeSHA256);
  assert.equal(s.base,'4d917e2b04ab3f97b10ec5949047baa6d32286bc');
  assert.equal(s.subjectSHA256,'3f3bb6aafbff823265859f5ae000ddd5fb3e141df633f79080706ea50e979cf7');
  assert.equal(s.esSHA256,'962d6d480d1ce9862316e09a23fbeb1e4eac9203674010293e3a9b3f96c60c17');
  assert.equal(s.ownerDecisionSHA256,'e1cdf69e8119c49a666213a643a5163b2bb5188bc4f2ca7fc01b6dd90ee6819d');
  assert.equal(s.reader.reader,'vc-6f84011e7abaa141');
  assert.equal(s.approvedCorrections.length,7);
  assert.equal(s.reassessOnly.length,4);
  assert.deepEqual([...differences].sort(),Object.keys(history.surfaces).sort());
  observations(s,prior.scope);
  const policy=JSON.parse(read('content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[history.holds,history.limitedUses]);
  assert.equal(sha(read('tools/export-verification/rc2-questions.json')),history.questionsSHA256);
  assert.equal(Object.keys(s.files).length,32);
  assert.deepEqual(Object.keys(s.controls).sort(),inputs);
  for(const [file,h]of [...Object.entries(s.files),...Object.entries(s.controls)])assert.equal(sha(read(file)),h,file);
  for(const [file,h]of Object.entries({...prior.scope.files,...prior.scope.controls})){
    if(!(file in s.files)&&!(file in s.controls))assert.equal(sha(read(file)),h,file);
  }
  const token="const pin='"+pin+"';",code=read(gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.gateTemplateSHA256);
  assert.equal(rc.inputDigest(root,history.receipts),s.inputsSHA256,'Stage 2 report inputs changed');
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  validateScope(root,differences,s);
  return {scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:s.ownerDecisionSHA256,
    guidanceAuditSHA256:digest(audit),decision:guidance,stage1Scope:s.stage1Scope,
    proposals:7,reassessed:4,priorScope:s.previousScope,c2Scope:s.c2Scope,
    rc2Scope:s.rc2Scope,answers:11,pauses:14,surfaces:differences.length,holds:8,restrictedArchives:2,
    sourceDatesAdvanced:0,reviewCredit:0,sourceApproval:false,publicationAllowed:false,signed:false,
    checkedAt:audit.checkedAt,expiresAt:s.expiresAt};
}
function project(root,original,reader){
  const {scope:a}=load(root);assert.deepEqual(reader,a.reader);
  const previous=stage.load(root);
  const prior=stage.project(root,original,previous.scope.reader);
  const questions=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  assert.equal(a.answers.length,11);
  const proofs=prior.map(p=>{
    if(!p.priorProofId)return p;
    const answer=a.answers.find(x=>x.priorProofId===p.priorProofId);
    assert.equal(answer?.decision,'retain-qualified-local-only');
    assert.deepEqual([answer.historicalReaderProof,answer.routeId,answer.region,answer.sourceUrl,answer.screenSHA256,answer.offlineSHA256],
      [p.proofId,p.routeId,p.region,p.sourceUrl,sha(p.answer),sha(p.reportAnswer||p.answer)]);
    assert.equal(p.receipt,null);assert.equal(p.checkedAt,null);
    const proofId=digest({reader,priorProofId:p.priorProofId,change:questions[p.priorProofId]});
    assert.notEqual(proofId,p.proofId);
    return {...p,proofId};
  });
  const revised=proofs.filter(p=>p.priorProofId).map(({proofId,priorProofId,routeId})=>({proofId,priorProofId,routeId}));
  assert.deepEqual([proofs.length,new Set(proofs.map(p=>p.proofId)).size,revised.length],[78,78,11]);
  return proofs;
}
module.exports={record,gate,guidance,inputs,recognize,project,load,validateScope,validateAudit,requireCurrent};
