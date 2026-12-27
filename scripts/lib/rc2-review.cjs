// One owner-authorized assessment of the exact RC2 inputs. This is not a
// watch execution, a fresh source date, an admission pin or a signing key.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const sha = data => createHash('sha256').update(data).digest('hex');
const record = 'tools/export-verification/rc2-review.json';
const questions = 'tools/export-verification/rc2-questions.json';
const pin = '6aae96915c4d630ae3a5d37f6b3f3dea577f92ebcc70c2e66138a6cfde532e5a';
function bytes(root, file) {
  const p = path.resolve(root,file);
  assert(fs.lstatSync(p).isFile() && fs.realpathSync(p) === path.join(fs.realpathSync(root),file), file);
  return fs.readFileSync(p);
}
// The reviewed material can be integrated on another commit. Require the
// same application, evidence, controls and verifier bytes in that checkout.
function inputDigest(root, receipts) {
  const paths = ['content','dist','client','worker','drizzle','.openai','tools/export-verification',
    'package.json','package-lock.json','scripts/export-evidence.cjs','scripts/build-worker.cjs',
    'scripts/check-soak.cjs','scripts/preview.cjs','scripts/lib/reader-review.cjs',
    'scripts/lib/editorial-history.cjs','scripts/lib/automation-coverage.cjs',
    'docs/source-annotations.json','docs/forwarder-source-mappings.json'];
  const listed = execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard','--',...paths],
    {cwd:root, encoding:'utf8'}).split('\0').filter(f=>f && f!==record && !f.endsWith('.pyc'));
  const files = [...new Set([...listed,...receipts])].sort();
  return sha(JSON.stringify(files.map(file=>[file,sha(bytes(root,file))])));
}
function load(root) {
  const raw = bytes(root,record);
  assert.equal(sha(raw),pin,'RC2 decision record differs from the authorized assessment');
  return JSON.parse(raw);
}
function recognize(root, differences) {
  const r = load(root);
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort(),'reviewed surfaces changed');
  assert.equal(inputDigest(root,r.receipts),r.inputsSHA256,'reviewed inputs changed');
  for (const file of differences) assert.equal(sha(bytes(root,file)),r.surfaces[file].digest,file);
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.equal(sha(bytes(root,questions)),r.questionsSHA256);
  return {scopeSHA256:r.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:r.ownerDecisionSHA256,
    guidanceAuditSHA256:r.guidanceAuditSHA256,decision:'accept-qualified',answers:11,
    surfaces:10,pauses:14,holds:8,restrictedArchives:2,sourceDatesAdvanced:0,publicationAllowed:false};
}
function project(root,original,reader) {
  const review=load(root);
  assert.deepEqual(reader,review.reader);
  assert.equal(sha(JSON.stringify(original)),review.historicalProofsSHA256,'changed original proof inventory');
  const raw=bytes(root,questions);
  assert.equal(sha(raw),review.questionsSHA256);
  const changes=JSON.parse(raw);
  assert.deepEqual(Object.keys(changes).sort(),Object.keys(review.answers).sort());
  const proofs=original.map(old=>{
    const change=changes[old.proofId];
    if(!change)return old;
    const {capabilityId,question,routeId,proofId:priorProofId}=old;
    const proofId=sha(JSON.stringify({reader,priorProofId,change}));
    assert.equal(review.answers[priorProofId].proofId,proofId);
    return {capabilityId,question,routeId,priorProofId,...change,proofId,
      previousSourceUrl:old.sourceUrl,checkedAt:null,receipt:null,status:'qualified-wording'};
  });
  assert.equal(proofs.filter(p=>p.priorProofId).length,11);
  assert.equal(proofs.filter(p=>p.previousSourceUrl && p.previousSourceUrl!==p.sourceUrl).length,3);
  return proofs;
}
module.exports={record,recognize,project,inputDigest,load};
