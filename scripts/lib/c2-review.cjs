'use strict';
// Exact, unsigned successor for the C2 warning only. It can qualify local
// wording, never make the underlying sources, operations or release eligible.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const prior=require('./rc2-review.cjs');
const record='docs/audits/c2-warning-assessment.json';
const pin='fc7e842cf5baeb457722dc8ea49ec3eb6a52eef6963ce6ea938036c1005edb89';
const hash=data=>createHash('sha256').update(data).digest('hex');
const fingerprint=x=>hash(JSON.stringify(x));
function bytes(root,name){
  const file=path.join(root,name);
  assert(fs.lstatSync(file).isFile() && fs.realpathSync(file)===path.join(fs.realpathSync(root),name));
  return fs.readFileSync(file);
}
function load(root){
  const b=bytes(root,record);
  assert.equal(hash(b),pin,'C2 independent assessment changed');
  const {scope,audit}=JSON.parse(b);
  assert.equal(audit.scopeSHA256,fingerprint(scope));
  assert.equal(audit.subjectSHA256,scope.subjectSHA256);
  assert.equal(audit.canonical,scope.canonical);
  assert.equal(audit.reader,scope.reader.reader);
  assert.equal(audit.guidance,'accept-qualified-warning-only');
  assert.equal(audit.sourceApproval,false);
  assert.equal(audit.reviewCredit,0);
  assert.equal(audit.publicationAllowed,false);
  assert.equal(audit.holds,8);
  assert.equal(audit.signed,false);
  assert.equal(audit.checkedAt.length,20);
  assert(Date.parse(audit.checkedAt)>=Date.parse(scope.latestEvidence) &&
         Date.parse(audit.checkedAt)<Date.parse(scope.expiresAt) && Date.parse(audit.checkedAt)<=Date.now());
  return {scope,audit};
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  const historical=prior.load(root);
  assert.equal(s.previousScope,historical.scopeSHA256);
  assert.equal(s.subjectSHA256,'2a399cd16aa7230d0741d0d567ad61926a3eb19e9354ede280b13683d12232b9');
  assert.equal(s.ownerDecisionSHA256,'120505ad2ad5478dee6e5b80a8d37ee22e81e64fde74a09515ddba209b47b057');
  assert.equal(s.decision,'approve-qualified');
  assert.equal(s.inputsSHA256,prior.inputDigest(root,historical.receipts),'C2 reader or evidence changed');
  assert.deepEqual([...differences].sort(),Object.keys(historical.surfaces).sort());
  for(const file of differences)assert.equal(hash(bytes(root,file)),s.surfaces[file]);
  for(const [file,digest] of Object.entries(s.additionalInputs))assert.equal(hash(bytes(root,file)),digest,file);
  // Only the literal receipt pin is inserted after the independent assessment.
  const gate=bytes(root,'scripts/lib/c2-review.cjs').toString('utf8');
  const token="const pin='"+pin+"';";
  assert.equal(gate.split(token).length,2);
  assert.equal(hash(gate.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.gateTemplateSHA256);
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[historical.holds,historical.limitedUses]);
  assert.equal(hash(bytes(root,'tools/export-verification/rc2-questions.json')),historical.questionsSHA256);
  return {scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:s.ownerDecisionSHA256,
    guidanceAuditSHA256:fingerprint(audit),decision:'accept-qualified-warning-only',priorScope:s.previousScope,
    answers:11,surfaces:differences.length,pauses:14,holds:8,restrictedArchives:2,
    sourceDatesAdvanced:0,sourceApproval:false,reviewCredit:0,publicationAllowed:false,signed:false};
}
function project(root,original,reader){
  const {scope}=load(root);
  assert.deepEqual(reader,scope.reader);
  const historical=prior.load(root);
  // Validate the original receipts against their own original reader. Rebind
  // only the 11 unchanged qualified expressions, without an observation date.
  // Historical JSON sorts its keys. Reproduce the original exportReader order
  // for its byte-exact receipt calculation before checking the successor.
  const {reader:oldReader,revision,engineRevision}=historical.reader;
  const history=prior.project(root,original,{reader:oldReader,revision,engineRevision});
  const changes=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  const proofs=history.map(p=>{
    if(!p.priorProofId)return p;
    const {priorProofId}=p;
    const proofId=fingerprint({reader,priorProofId,change:changes[priorProofId]});
    assert.notEqual(proofId,p.proofId);
    assert.equal(scope.answers[priorProofId],proofId);
    assert.equal(p.checkedAt,null);assert.equal(p.receipt,null);
    return {...p,proofId};
  });
  assert.equal(proofs.filter(p=>p.priorProofId).length,11);
  assert.equal(new Set(proofs.map(p=>p.proofId)).size,proofs.length);
  return proofs;
}
module.exports={record,recognize,project};
