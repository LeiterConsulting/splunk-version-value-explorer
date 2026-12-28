'use strict';
// Unsigned, exact successor to C2. A historical wording assessment cannot
// advance verification dates, approve sources or authorize publication.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const rc2=require('./rc2-review.cjs'),c2=require('./c2-review.cjs');
const record='docs/audits/enterprise-104-assessment.json';
const pin='f880f1c284ea346813006969ef13c574a91d709a6de06a6f415e38ed8dbf1da9';
const gate='scripts/lib/enterprise-104-review.cjs';
const bindings='docs/audits/enterprise-104-bindings.json';
const inputs=[bindings,'scripts/lib/technical-evidence.cjs','scripts/sync-technical-evidence.cjs',
  'scripts/lib/c2-review.cjs','scripts/lib/rc2-review.cjs','tests/technical-evidence.test.cjs',
  'tests/rc2-review.test.cjs','tests/export-evidence.test.cjs','tests/webmcp.test.cjs',
  'tools/export-verification/enterprise-104.mjs','tools/export-verification/verify.mjs'];
const hash=data=>createHash('sha256').update(data).digest('hex');
const fingerprint=x=>hash(JSON.stringify(x));
const guidance='accept-qualified-enterprise-104';
function bytes(root,name){
  const file=path.join(root,name);
  assert(fs.lstatSync(file).isFile() && fs.realpathSync(file)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(file);
}
function validateAudit(scope,audit){
  const fields={role:'Independent Codex Guidance Audit',scopeSHA256:fingerprint(scope),
    subjectSHA256:scope.subjectSHA256,ownerDecisionSHA256:scope.ownerDecisionSHA256,
    canonical:scope.canonical,reader:scope.reader.reader,guidance,
    sourceApproval:false,reviewCredit:0,publicationAllowed:false,holds:8,signed:false};
  const {checkedAt,findings,...actual}=audit;
  assert.deepEqual(actual,fields);
  assert(Array.isArray(findings) && findings.length && findings.every(f=>typeof f==='string' && f.trim()));
  assert.equal(checkedAt,new Date(checkedAt).toISOString().replace('.000Z','Z'));
  assert(Date.parse(checkedAt)>=Date.parse(scope.preparedAt) &&
         Date.parse(checkedAt)<Date.parse(scope.expiresAt) && Date.parse(checkedAt)<=Date.now());
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(hash(raw),pin,'Enterprise independent assessment changed');
  const {scope,audit}=JSON.parse(raw);
  validateAudit(scope,audit);
  return {scope,audit};
}
function validateScope(root,differences,s){
  const historical=rc2.load(root);
  const prior=bytes(root,c2.record);
  assert.equal(hash(prior),'fc7e842cf5baeb457722dc8ea49ec3eb6a52eef6963ce6ea938036c1005edb89');
  const {scope:c,audit}=JSON.parse(prior);
  assert.equal(audit.scopeSHA256,fingerprint(c));
  assert.equal(c.previousScope,historical.scopeSHA256);
  assert.equal(s.previousScope,audit.scopeSHA256);
  assert.equal(s.base,'c537de32851326b1c40666a4e9ad0652d17f0870');
  assert.equal(s.subjectSHA256,'9e706671077cbb0f19aae825bb673f30dbd24eff08ce44dc9223da30e4ea0855');
  assert.equal(s.ownerDecisionSHA256,'e53b4b7d58b85b5e42e03420fc831352102645243f735ca78f06afa48ee8b609');
  assert.equal(s.decision,'approve-private-preparation-only');
  assert.equal(s.inputsSHA256,rc2.inputDigest(root,historical.receipts),'Enterprise reader or evidence changed');
  assert.deepEqual([...differences].sort(),Object.keys(historical.surfaces).sort());
  assert.deepEqual(Object.keys(s.surfaces).sort(),Object.keys(c.surfaces).sort());
  for(const file of differences)assert.equal(hash(bytes(root,file)),s.surfaces[file],file);
  assert.deepEqual(differences.filter(f=>c.surfaces[f]!==s.surfaces[f]).sort(),[
    'content/datasets/platform.json','dist/app.js','dist/comparison.js','dist/decision-support.js']);
  assert.equal(s.surfaces['content/datasets/platform.json'],'5941568112114cb487054926e5817281d815087beabdf49cac51e2da5e5b4508');
  assert.equal(s.surfaces['dist/comparison.js'],'0df667947e5ed6716e0c6b2860a7d46211560e6c7743ec204cd8779679394ce4');
  assert.equal(hash(bytes(root,'dist/route-brief.js')),'4b39f974a0eb4f9083538404e79389deb51fb694c8a018b1a438cd6a24d803b9');
  assert.deepEqual(Object.keys(s.additionalInputs).sort(),[...inputs].sort());
  for(const file of inputs)assert.equal(hash(bytes(root,file)),s.additionalInputs[file],file);
  const binding=JSON.parse(bytes(root,bindings));
  assert.equal(binding.changeSHA256,s.subjectSHA256);
  assert.equal(binding.ownerDecisionSHA256,s.ownerDecisionSHA256);
  assert.equal(binding.independentAssessmentSHA256,s.technicalAuditSHA256);
  assert.equal(binding.registerAfter,hash(bytes(root,'dist/source-register.js')));
  assert.equal(s.expiresAt,[c.expiresAt,binding.validBefore].sort()[0]);
  assert(Date.parse(s.preparedAt)>=Date.parse(binding.assessedAt) &&
         Date.parse(s.preparedAt)>=Date.parse(s.latestEvidence));
  // Only the literal assessment pin is inserted after independent review.
  const code=bytes(root,gate).toString('utf8');
  const token="const pin='"+pin+"';";
  assert.equal(code.split(token).length,2);
  assert.equal(hash(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.gateTemplateSHA256);
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[historical.holds,historical.limitedUses]);
  assert.equal(hash(bytes(root,'tools/export-verification/rc2-questions.json')),historical.questionsSHA256);
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  validateScope(root,differences,s);
  return {scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:s.ownerDecisionSHA256,
    guidanceAuditSHA256:fingerprint(audit),decision:guidance,priorScope:s.previousScope,
    rc2Scope:rc2.load(root).scopeSHA256,answers:11,surfaces:differences.length,pauses:14,holds:8,
    restrictedArchives:2,sourceDatesAdvanced:0,sourceApproval:false,reviewCredit:0,
    publicationAllowed:false,signed:false};
}
function project(root,original,reader){
  const {scope}=load(root);
  assert.deepEqual(reader,scope.reader);
  // Reproduce both prior readers before rebinding the same 11 qualified
  // answers. C2 validates its own original scope and the RC2 inventory.
  const {reader:oldReader,revision,engineRevision}=JSON.parse(bytes(root,c2.record)).scope.reader;
  const history=c2.project(root,original,{reader:oldReader,revision,engineRevision});
  const changes=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  assert.deepEqual(Object.keys(scope.answers).sort(),Object.keys(changes).sort());
  const proofs=history.map(p=>{
    if(!p.priorProofId)return p;
    const {priorProofId}=p;
    const proofId=fingerprint({reader,priorProofId,change:changes[priorProofId]});
    assert.notEqual(proofId,p.proofId);
    assert.equal(scope.answers[priorProofId],proofId);
    assert.equal(p.checkedAt,null);assert.equal(p.receipt,null);
    return {...p,proofId};
  });
  assert.equal(proofs.length,78);
  assert.equal(proofs.filter(p=>p.priorProofId).length,11);
  assert.equal(new Set(proofs.map(p=>p.proofId)).size,proofs.length);
  return proofs;
}
module.exports={record,gate,inputs,guidance,recognize,project,validateScope,validateAudit};
