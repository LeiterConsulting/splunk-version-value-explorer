/* Verify downloaded CI artifacts against the current report inputs, not the date. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const gates = ['html-reopen', 'pdf-rendering', 'themes-and-narrow-screens'];
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function hasReaderContract(root) {
  const file = path.join(root, 'content/automation-coverage.json');
  return fs.existsSync(file) && Boolean(JSON.parse(fs.readFileSync(file)).readerReview);
}
function readerExpectations(root) {
  return hasReaderContract(root) ? require('./lib/reader-review.cjs').inventory(root).proofs : [];
}
function assertReaderAssertions(expected, observed = []) {
  const keys = rows => rows.map(({capabilityId, proofId, receipt, checkedAt}) => JSON.stringify([capabilityId, proofId, receipt, checkedAt])).sort();
  if (!Array.isArray(observed) || JSON.stringify(keys(expected)) !== JSON.stringify(keys(observed))) {
    throw Error('Export reader assertions differ from the registered source receipts');
  }
}
function target(root = process.cwd(), proofs = readerExpectations(root)) {
  const readerFiles = new Set(proofs.flatMap(proof => [proof.receipt, ...(proof.inputReceipts || [])]));
  if (hasReaderContract(root)) {
    readerFiles.add('content/automation-coverage.json');
    readerFiles.add('scripts/lib/reader-review.cjs');
  }
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).trim().split('\n')
    .filter(f => readerFiles.has(f) || /^drizzle\/[^/]+\.sql$/.test(f) || /^(dist\/(?:ripple\/)?[^/]+\.(?:html|js|css|json|svg)|client\/.*\.js|worker\/.*\.mjs|content\/(?:advisor-(?:admission|goals)\.json|datasets\/.*\.json|publication\.json)|tools\/export-verification\/[^/]+\.(?:mjs|cjs|py|json)|tools\/ripple\/.*\.(?:tsx|ts|css|html|json|svg)|scripts\/(?:export-evidence|preview|local-content-db|build-worker|sync-advisor|advisor-maintenance|build-ripple|check-ripple)\.cjs)$/.test(f)).sort();
  const inputs = [...new Set(files)].map(file => ({ file, sha256: hash(fs.readFileSync(path.join(root, file))) }));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'content/publication.json')));
  return { fingerprint: hash(JSON.stringify(inputs)), contentRevision: manifest.revision, engineRevision: manifest.engineRevision, inputs };
}
// The API target and the app actually used for a report are separate checks.
function exportReader(root = process.cwd()) {
  const text = fs.readFileSync(path.join(root,'dist/content-revision.js'),'utf8').trim();
  const prefix = 'window.VersionCompassRevision = ';
  if (!text.startsWith(prefix) || !text.endsWith(';')) throw Error('Missing reader pin');
  const {id: reader, pin, readerDigest} = JSON.parse(text.slice(prefix.length,-1));
  const manifest = JSON.parse(fs.readFileSync(path.join(root,'content/publication.json')));
  if (!/^vc-[a-f0-9]{16}$/.test(reader) || !/^[a-f0-9]{64}$/.test(readerDigest) ||
      !/^content-[a-f0-9]{24}$/.test(pin?.revision) || !/^engine-[a-f0-9]{20}$/.test(pin.engineRevision) ||
      !['schemaVersion','revision','engineRevision','digest','recordCount'].every(k=>pin[k]===manifest[k])) {
    throw Error('Inconsistent export reader and publication');
  }
  return {reader,revision:pin.revision,engineRevision:pin.engineRevision};
}
function deliverySteps(route) {
  if (route.id === 'ai-overview') return ['home','menu','selection'];
  if (route.id === 'editions-history-environment-recovery') return ['selection','recovery'];
  if (route.id.startsWith('exact-') && !route.invalid) return ['selection','reload'];
  return ['selection'];
}
function assertDelivery(entry, route, expected) {
  const steps = deliverySteps(route);
  if (!Array.isArray(entry.publications) || entry.publications.length !== steps.length ||
      !steps.every((step,i) => {
        const p=entry.publications[i];
        return p?.step === step && p.caseId === entry.id && p.reader === expected.reader &&
          p.revision === expected.revision && p.engineRevision === expected.engineRevision &&
          p.delivery === 'bundled' && p.representation === 'compact' && Object.keys(p).length === 7;
      })) throw Error('Missing or mismatched browser publication evidence');
}
function verify(directory, root = process.cwd()) {
  const receipt = JSON.parse(fs.readFileSync(path.join(directory, 'evidence.json')));
  const proofs = readerExpectations(root);
  const expected = target(root,proofs);
  if (receipt.schemaVersion !== 1 || receipt.outcome !== 'passed' || receipt.target?.fingerprint !== expected.fingerprint
    || receipt.target?.contentRevision !== expected.contentRevision || receipt.target?.engineRevision !== expected.engineRevision) throw Error('Export evidence does not cover these report inputs');
  if (!/^[a-f0-9]{40}$/.test(receipt.commit || '') || !/^[a-f0-9]{40}$/.test(receipt.tree || '')
    || !Number.isFinite(Date.parse(receipt.completedAt)) || Date.parse(receipt.completedAt) > Date.now()) throw Error('Invalid export evidence provenance');
  const routes = JSON.parse(fs.readFileSync(path.join(root, 'tools/export-verification/routes.json')));
  const cases = routes.flatMap(r => ['default', 'cisco'].map(theme => r.id + '-' + theme));
  if (!Array.isArray(receipt.cases) || receipt.cases.length !== cases.length || new Set(receipt.cases.map(c => c.id)).size !== cases.length
    || !cases.every(id => receipt.cases.some(c => c.id === id && c.outcome === 'passed'))) throw Error('Missing or failed export route');
  const verifiedArtifacts = new Set();
  for (const artifact of receipt.artifacts || []) {
    if (typeof artifact.file !== 'string' || path.isAbsolute(artifact.file) || artifact.file.split(/[\\/]/).includes('..') || verifiedArtifacts.has(artifact.file)) throw Error('Invalid artifact path');
    const full = path.resolve(directory, artifact.file), real = fs.realpathSync(full), base = fs.realpathSync(directory) + path.sep;
    if (!real.startsWith(base) || hash(fs.readFileSync(full)) !== artifact.sha256) throw Error('Export artifact digest mismatch');
    verifiedArtifacts.add(artifact.file);
  }
  const reader = exportReader(root);
  for (const c of receipt.cases) {
    const route = routes.find(r => c.id === r.id + '-default' || c.id === r.id + '-cisco');
    assertDelivery(c, route, reader);
    assertReaderAssertions(proofs.filter(proof => proof.routeId === route.id), c.readerChecks);
    const invalid = route?.invalid || route?.exportsBlocked;
    if (!c.narrow?.passed || !verifiedArtifacts.has(c.screen) || !verifiedArtifacts.has(c.narrow.file)) throw Error('Missing rendered viewport evidence');
    if (invalid) { if (c.exportsBlocked !== true) throw Error('Invalid route exports were not blocked (including deliberate non-reporting views)'); continue; }
    if (!c.html?.offlineReopened || !c.html.complete || !c.html.networkRequestsBlocked || !verifiedArtifacts.has(c.html.file)) throw Error('Saved HTML was not independently verified');
    if (!c.pdf?.passed || c.pdf.pageCount < 1 || c.pdf.pages?.length !== c.pdf.pageCount || !verifiedArtifacts.has(c.pdf.file)
      || !c.pdf.pages.every(p => p.passed && verifiedArtifacts.has(p.file)) || !verifiedArtifacts.has(c.pdf.inspection)) throw Error('Missing PDF page verification');
    if (route.id.startsWith('advisor')) {
      const coverage=c.advisorPaginationCoverage;
      if (!coverage?.passed || coverage.sections!==4 || !Number.isInteger(coverage.pairs) || coverage.pairs<5
        || c.pdf.pagination?.length!==coverage.pairs || !c.pdf.pagination.every(p=>p.passed)
        || !c.paginationRegression?.passed || !verifiedArtifacts.has(c.paginationRegression.oldNativePdf)) throw Error('Missing Advisor pagination verification');
      if (route.id==='advisor-agent-known') {
        const stress=c.advisorOversized;
        if (!stress?.passed || !stress.complete || !stress.firstPageHasContent || stress.syntheticUnits!==2 || stress.syntheticParagraphs!==96 || stress.endMarkers!==2
          || !stress.printThemeParity?.passed || stress.pageCount<3 || stress.pages?.length!==stress.pageCount
          || !stress.pages.every(p=>p.passed&&verifiedArtifacts.has(p.file)) || !verifiedArtifacts.has(stress.file) || !verifiedArtifacts.has(stress.inspection)) throw Error('Missing oversized Advisor fragmentation verification');
      }
    }
  }
  return { receipt, checks: Object.fromEntries(gates.map(g => [g, { outcome: 'passed', checkedAt: receipt.completedAt,
    evidence: { type: 'ci-rendered-export-verification', commit: receipt.commit, tree: receipt.tree, runId: receipt.runId,
      reportFingerprint: expected.fingerprint, artifactDirectory: directory, cases: cases.length,
      visualReview: 'Automated geometry/text checks and retained page images; human visual inspection recorded separately.' } }])) };
}
if (require.main === module) {
  try { const args = process.argv.slice(2); console.log(JSON.stringify(args[0] === 'target' ? target() : verify(args[0]), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { target, verify, hash, gates, assertReaderAssertions, exportReader, deliverySteps, assertDelivery };
