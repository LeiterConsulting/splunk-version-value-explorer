const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const {inventory} = require('../scripts/lib/reader-review.cjs');

const supplementFile = 'docs/audits/2026-12-04-es-assistant-reader-supplement.json';
const supplement = require('../' + supplementFile);
const evidenceFile = supplement.candidateCheck.receipt;
const evidence = require('../' + evidenceFile);
const oldFile = 'docs/audits/2026-12-02-es-editions-watch-review-64883449772167-coverage.json';
const rootRepo = path.resolve(__dirname,'..');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'vc-es-supplement-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const registries = ['content/automation-coverage.json'];
  let registry = require('../' + registries[0]);
  while (registry.readerReview?.registryTransition) {
    const file='content/automation-registries/'+registry.readerReview.registryTransition.previousRegistryVersion+'.json';
    assert(!registries.includes(file),'Fixture registry transition must be acyclic');
    registries.push(file);
    registry=require('../'+file);
  }
  for (const name of [supplement.ownerReceipt, oldFile, ...registries, evidenceFile, ...evidence.inputs.map(i=>i.file)]) {
    fs.mkdirSync(path.join(root,path.dirname(name)),{recursive:true});
    fs.copyFileSync(path.join(rootRepo,name),path.join(root,name));
  }
  return {root, write:(name,data)=>fs.writeFileSync(path.join(root,name),JSON.stringify(data))};
}
const assistant = r => r.proofs.find(p=>p.routeId==='ai-overview'&&p.claimIds.includes('ai-es-assistant'));

test('ES candidate supplement replaces the stale expectation, without reporting native, daily, or live evidence', t => {
  const {root,write} = fixture(t), before = inventory(root);
  assert.match(assistant(before).answer,/Cloud only/);
  write(supplementFile,supplement);
  const after = inventory(root), proof = assistant(after);
  assert.equal(proof.answer,supplement.proof.answer);
  assert.equal(proof.candidateOnly,true);
  assert.equal(proof.receipt,supplementFile);
  assert.deepEqual(after.sections,before.sections);
  assert.equal(after.sections.find(r=>r.id===supplement.capabilityId).disposition,'deferred');
  assert.equal(after.sections.find(r=>r.id===supplement.capabilityId).reviewedOnDate,false);
  assert.deepEqual(after.proofs.filter(p=>!p.claimIds.includes('ai-es-assistant')),before.proofs.filter(p=>!p.claimIds.includes('ai-es-assistant')));
});

test('invalid source binding, claim scope, and incomplete candidate evidence fail closed', t => {
  const {root,write} = fixture(t);
  for (const mutate of [
    s => s.ownerReceiptSha256='0'.repeat(64),
    s => s.proof.sourceId='not-assessed',
    s => s.proof.claimIds.push('ai-es-detection'),
    s => s.candidateCheck.receiptSha256='0'.repeat(64),
  ]) {
    const s=structuredClone(supplement); mutate(s);
    write(supplementFile,s);
    assert.throws(()=>inventory(root),/candidate reader supplement|assessed source/);
  }
  // The byte-binding checks apply to the exact revision named in an evidence
  // receipt. Bind this synthetic negative fixture to the current checkout so
  // a later publication does not accidentally test the historical path.
  const sameRevisionEvidence=structuredClone(evidence);
  sameRevisionEvidence.publication=JSON.parse(fs.readFileSync(path.join(root,'content/publication.json'),'utf8'));
  for (const input of sameRevisionEvidence.inputs) {
    input.sha256=createHash('sha256').update(fs.readFileSync(path.join(root,input.file))).digest('hex');
  }
  const writePreview = e => {
    const s=structuredClone(supplement);
    write(evidenceFile,e);
    s.candidateCheck.receiptSha256=createHash('sha256').update(fs.readFileSync(path.join(root,evidenceFile))).digest('hex');
    write(supplementFile,s);
  };
  writePreview(sameRevisionEvidence);
  assert.equal(assistant(inventory(root)).candidateOnly,true);

  for (const mutate of [
    e => e.themes.pop(),
    e => delete e.themes[0].pdfSha256,
    e => e.themes[1].checkedAt='2026-12-04T09:09:01Z',
    e => e.themes[0].offlineHtml='failed',
    e => e.themes[0].citation='failed',
    e => e.inputs[1].sha256='0'.repeat(64),
    e => e.question.answer='unbound expectation',
    e => delete e.publication,
  ]) {
    const e=structuredClone(sameRevisionEvidence); mutate(e);
    writePreview(e);
    assert.throws(()=>inventory(root),/candidate reader supplement/);
  }
});

test('a newer primary-owner assertion wins over an earlier supplemental candidate render', t => {
  const {root,write} = fixture(t);
  write(supplementFile,supplement);
  const base=structuredClone(require('../'+supplement.ownerReceipt));
  const row=base.coverage.find(r=>r.capabilityId===supplement.capabilityId);
  base.execution.startedAt='2026-12-05T09:05:00Z';
  base.recordedAt='2026-12-05T09:15:00Z';
  Object.assign(row,{disposition:'changed',assessedAt:'2026-12-05T09:10:00Z',readerReview:{...supplement.proof,answer:'A newer native owner-reviewed expectation supersedes the supplemental one',checkedAt:'2026-12-05T09:10:00Z'}});
  for(const a of row.assessments)a.assessedAt=row.assessedAt;
  write('docs/audits/newer-coverage.json',base);
  assert.equal(assistant(inventory(root)).answer,row.readerReview.answer);
  assert.equal(assistant(inventory(root)).candidateOnly,undefined);
});
