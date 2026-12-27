const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const history = require('../scripts/lib/editorial-history.cjs');
const coverage = require('../scripts/lib/automation-coverage.cjs');
const frozen = 'beb90c15415d241de90db8fbf12cbfd6a0364e6b';
const records = ['238750020653654','92070270219091','86106599308364'].map(id =>
  'docs/audits/2026-12-20-version-guidance-audit-review-'+id+'-coverage.json');
const sources = records.map(f => f.replace('-coverage.json','-sources.json'));
const products = 'content/datasets/products.json';
const routes = 'tools/export-verification/routes.json';
const registry = 'content/automation-registries/1.5.6.json';
const files = [...records,...sources,products,routes,registry,'content/automation-registries/1.5.5.json',
  'content/datasets/editions.json','content/datasets/platform.json','dist/comparison.js','dist/decision-support.js','dist/app.js','content/datasets/forwarders.json','docs/source-annotations.json','docs/forwarder-source-mappings.json','tools/export-verification/owner-questions.json'];
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'vc-editorial-fixture-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const git = (...args) => execFileSync('git',args,{cwd:dir,stdio:['ignore','pipe','pipe'],maxBuffer:16000000});
  git('clone','--shared','--quiet','--no-checkout',process.cwd(),'.');
  git('update-ref','--no-deref','HEAD',frozen);
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
    fs.writeFileSync(path.join(dir,file),git('show',frozen+':'+file));
  }
  function change(file,mutate,check) {
    const p = path.join(dir,file), prior = fs.readFileSync(p);
    const data = mutate ? JSON.parse(prior) : null;
    if (mutate) mutate(data);
    fs.writeFileSync(p,mutate ? JSON.stringify(data) : Buffer.concat([prior,Buffer.from(' ')]));
    try { check(); } finally { fs.writeFileSync(p,prior); }
  }
  return {dir,git,change};
}
test('retained ES records bind their actual parents and give no current approval', t => {
  const {dir,git,change} = fixture(t);
  const inv = () => history.inventory(dir,new Set(records));
  const result = inv();
  assert.equal(result.length,3);
  for (const {summary} of result) {
    assert(summary.historicalOnly && summary.datasetMatches && !summary.currentApproval);
    assert.equal(summary.approvedSha256,summary.currentSha256);
  }
  assert.throws(() => history.inventory(dir,new Set(records.slice(0,2))),/missing retained/);
  assert.equal(history.retained(dir,'docs/audits/copy-coverage.json'),null);
  for (const f of [records[2],sources[2],registry]) {
    change(f,null,() => assert.throws(inv,/changed retained bytes/));
  }
  change(products,d => { d.productTracks.itsi.label += ' extra'; },() => {
    const replay = history.retained(dir,records[2]);
    assert(!replay.summary.datasetMatches && !replay.summary.currentApproval);
    assert.deepEqual(history.outstanding(dir),[]);
  });
  git('update-ref','--no-deref','HEAD',result[2].summary.base);
  assert.throws(inv,/merge-base/);
});
test('fresh review cannot be waived for changed claims, routes, reader code or source bindings', t => {
  const {dir,change} = fixture(t);
  history.requireIndependentReview(dir);
  const reject = () => assert.throws(() => history.requireIndependentReview(dir),/fresh independent/);
  change(products,d => {d.productTracks.es.releasesData['8.9'].technicalChanges[0].supportingSource += '?changed';},reject);
  change(products,d => {d.productTracks.es.releasesData['8.8'].requirements[1][1] = 'changed';},reject);
  change('content/datasets/editions.json',d => { d.history['8.9'] = {}; },reject);
  change(routes,d => { d.find(r => r.id === 'es-89-investigation-retention').query += '&changed'; },reject);
  change('dist/comparison.js',null,reject);
  change('dist/decision-support.js',null,reject);
  const r = history.retained(process.cwd(),records[2]);
  // Even a caller supplying an extra argument cannot select the historical path.
  const forged = structuredClone(r.audit);
  forged.editorialAssessment.engineeringBase = 'a78a0d23105d4b6cb15577e0cb59098553da5a4b';
  assert.throws(() => coverage.validateProspectiveEditorialReview(r.run,r.registry,[forged],process.cwd(),r),/exact engineering dataset/);
  if (!r.summary.datasetMatches) assert.throws(() =>
    coverage.validateProspectiveEditorialReview(r.run,r.registry,[r.audit],process.cwd(),r),/exact engineering dataset/);
});
