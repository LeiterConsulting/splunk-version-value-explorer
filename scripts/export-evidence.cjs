/* Verify downloaded CI artifacts against the current report inputs, not the date. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual: equal } = require('node:util');
const rc2 = require('./lib/rc2-review.cjs');
const c2 = require('./lib/c2-review.cjs');
const enterprise = require('./lib/enterprise-104-review.cjs');
const stage = require('./lib/stage1-review.cjs');
const successor = require('./lib/stage2-review.cjs');
const milestone = require('./lib/milestone-b-review.cjs');
const draft = require('./lib/milestone-b-pr.cjs');
const historical = require('./lib/milestone-b-main.cjs');
const followup = require('./lib/milestone-b-cloud.cjs');
const qualified = require('./lib/qualified-review.cjs');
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
  if (!Array.isArray(observed) || observed.some(row=>!row || !Object.hasOwn(row,'receipt') || !Object.hasOwn(row,'checkedAt')) ||
      JSON.stringify(keys(expected)) !== JSON.stringify(keys(observed))) {
    throw Error('Export reader assertions differ from the registered source receipts');
  }
}
function target(root = process.cwd(), proofs = readerExpectations(root)) {
  const readerFiles = new Set(proofs.flatMap(proof => [proof.receipt, ...(proof.inputReceipts || [])]));
  if (hasReaderContract(root)) {
    readerFiles.add('content/automation-coverage.json');
    for (const file of ['scripts/lib/reader-review.cjs','scripts/lib/editorial-history.cjs','scripts/lib/rc2-review.cjs',
      'scripts/lib/c2-review.cjs',c2.record,enterprise.gate,enterprise.record,...enterprise.inputs,
      'content/source-health/policy.json','content/source-health/observations.json']) readerFiles.add(file);
  }
  if (fs.existsSync(path.join(root,milestone.record))) {
    const {scope}=milestone.load(root);
    for (const file of [milestone.record,milestone.gate,...milestone.inputs,...draft.additions,...historical.additions,...followup.delta,draft.candidate,...Object.keys(scope.application),
      ...Object.keys(scope.protected)]) readerFiles.add(file);
  }
  if (fs.existsSync(path.join(root,'docs/audits/cloud-technical-local.json')))
    for (const f of require('./lib/cloud-technical-local.cjs').additions) readerFiles.add(f);
  if (fs.existsSync(path.join(root,'docs/audits/cloud-technical-draft.json')))
    for (const f of require('./lib/cloud-technical-draft.cjs').additions) readerFiles.add(f);
  if (fs.existsSync(path.join(root,'docs/audits/links-technical.json')))
    for (const f of require('./lib/links-technical.cjs').additions) readerFiles.add(f);
  const technical='docs/audits/technical-link-local.json';
  if (fs.existsSync(path.join(root,technical))) {
    if (fs.existsSync(path.join(root,'docs/audits/technical-draft.json')))
      for (const f of require('./lib/technical-draft.cjs').additions) readerFiles.add(f);
    const {scope} = JSON.parse(fs.readFileSync(path.join(root,technical)));
    for (const f of [technical,'scripts/lib/technical-local.cjs',...Object.keys(scope.controls)]) readerFiles.add(f);
  }
  if (fs.existsSync(path.join(root,qualified.record))) {
    const {scope}=qualified.load(root);
    for (const file of [qualified.record,qualified.gate,...qualified.inputs,...Object.keys(scope.application)]) readerFiles.add(file);
  }
  if (fs.existsSync(path.join(root,successor.record))) {
    const {scope}=successor.load(root);
    for (const file of [successor.record,successor.gate,...successor.inputs,...Object.keys(scope.files)]) readerFiles.add(file);
  }
  if (fs.existsSync(path.join(root,stage.record))) {
    for (const file of [stage.record,stage.gate,...stage.inputs]) readerFiles.add(file);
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
function reviewedInputs(root = process.cwd()) {
  // Check the application manifest before consulting review history. Keep
  // every historical receipt in the target even for a revised assertion.
  const original = readerExpectations(root);
  const expected = target(root,original);
  const assessment = require('./lib/editorial-history.cjs').requireIndependentReview(root);
  if (!assessment) throw Error('Missing RC2 assessment');
  const reviewer = assessment.decision===milestone.guidance ? milestone : assessment.decision===qualified.guidance ? qualified : assessment.decision===successor.guidance ? successor : assessment.decision===stage.guidance ? stage : assessment.decision===enterprise.guidance ? enterprise :
    assessment.decision==='accept-qualified-warning-only' ? c2 : rc2;
  const proofs = reviewer===milestone ? milestone.projectHeader(root,original,exportReader(root)) :
    reviewer.project(root,original,exportReader(root));
  const revised = proofs.filter(p=>p.priorProofId).map(({proofId,priorProofId,routeId})=>({proofId,priorProofId,routeId}));
  return {proofs,editorial:{...assessment,revised},expected};
}
function assertInteractions(receipt,review) {
  for (const key of ['navigation','rippleScroll','advisor']) {
    const group = receipt[key];
    const widths = key==='rippleScroll' ? ['1220x900','1440x560','768x900','390x844'] : ['390','768','1220'];
    const ids = ['default','cisco'].flatMap(theme=>widths.map(w=>theme+'-'+w));
    if (group?.outcome!=='passed' || !Array.isArray(group.cases) || !group.cases.every(c=>c.passed===true) ||
        !equal(group.cases.map(c=>c.id).sort(),ids.sort())) throw Error('Missing interaction evidence for '+key);
  }
  const advisor = receipt.advisor;
  if (!equal(advisor.modelControls,review.modelControls) || !advisor.cases.every(c=>
      c.keyboard && c.privacy && c.handoffBlocked && c.conflictHeld && c.evidenceChangeFailClosed &&
      c.overdueEvidenceFailClosed && equal(c.scopedPauses,review.interactionPauses)))
    throw Error('Missing Advisor source, changed or overdue evidence controls');
}
function verify(directory, root = process.cwd()) { return validate(directory,root,false); }
function verifyLocal(directory, root = process.cwd()) { return validate(directory,root,true); }
function verifyDraft(directory, root = process.cwd()) {
  return validate(directory,root,false,draft.current(root));
}
function executionGate(root) {
  if (fs.existsSync(path.join(root,'docs/audits/links-technical.json'))) return require('./lib/links-technical.cjs');
  if (fs.existsSync(path.join(root,'docs/audits/cloud-technical-draft.json'))) return require('./lib/cloud-technical-draft.cjs');
  return fs.existsSync(path.join(root,'docs/audits/technical-draft.json')) ? require('./lib/technical-draft.cjs') : followup;
}
// The event and the reviewed checkout select the phase. Never select it from uploaded bytes.
function assertCloudExecution(header, execution) {
  const next=!!header?.linksTechnical;
  const {schemas}=next ? require('./lib/links-technical.cjs') : require('./lib/cloud-technical-draft.cjs');
  const number=next ? 455 : 454;
  if(next && (execution?.pr!==455||header.linksTechnical!==header.cloudDraft||
      header.reader?.reader!=='vc-05e8a856683ddb8f'))throw Error('Incorrect Technical verification binding');
  const {GITHUB_EVENT_NAME:event,GITHUB_REF:ref,GITHUB_RUN_ID:run,GITHUB_SHA:sha}=process.env;
  const phase=event==='pull_request'?'draft':event==='push'?'main':null;
  if(next){
    const gate=require('./lib/links-technical.cjs');
    if(execution.base!==gate.base || execution.before!==(phase==='draft'?gate.previousHead:gate.base))
      throw Error('Incorrect #455 history');
  }
  if (!phase || !header?.cloudDraft || !header.cloudLocal || header.technicalDraft ||
      execution?.pr!==number || execution.phase!==phase || execution.schema!==schemas[phase] ||
      execution.ref!==ref || ref!==(phase==='draft'?'refs/pull/'+number+'/merge':'refs/heads/main') ||
      execution.merge!==sha || execution.runId!==run || execution.attempt!==1 ||
      execution.scopeSHA256!==header.verifier || execution.checkedAt!==header.checkedAt ||
      execution.expiresAt!==header.cutoff || execution.publicationAllowed!==false)
    throw Error('Incorrect Cloud verification binding');
}
function verifyFollowup(directory, root = process.cwd()) {
  return validate(directory,root,false,null,executionGate(root).current(root));
}
function validate(directory, root, local, binding = null, execution = null) {
  const receipt = JSON.parse(fs.readFileSync(path.join(directory, 'evidence.json')));
  const {proofs,editorial,expected} = reviewedInputs(root);
  const scope = rc2.load(root);
  const identity = execFileSync('git',['--no-replace-objects','show','-s','--format=%H %T','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const diagnostic = editorial.decision===milestone.guidance;
  const mode = execution ? diagnostic && receipt.schemaVersion===execution.schema :
    binding ? diagnostic && receipt.schemaVersion===draft.schema :
    local ? receipt.schemaVersion===(diagnostic ? milestone.schema : 'local-rc2-v1') && receipt.outcome==='local-passed' && receipt.runId===null :
    receipt.schemaVersion===1 && receipt.outcome==='passed' && typeof receipt.runId==='string' && /^[1-9][0-9]*$/.test(receipt.runId);
  if (!mode || (!execution && Object.hasOwn(receipt,'verification')) || (!binding && Object.hasOwn(receipt,'draft')) || receipt.publicationAllowed!==false || receipt.error || !equal(receipt.target,expected) ||
      !equal(receipt.editorial,editorial) || identity!==receipt.commit+' '+receipt.tree)
    throw Error('Export evidence does not cover these report inputs or execution identity');
  if (execution) executionGate(root).receiptMatches(receipt,execution,Date.now());
  else if (binding) draft.receiptMatches(receipt,binding,Date.now());
  else if (diagnostic) milestone.requireDiagnostic(editorial,local,receipt);
  if (editorial.decision===qualified.guidance) qualified.requireCurrent(editorial,receipt);
  if (editorial.decision===successor.guidance) successor.requireCurrent(editorial,receipt);
  if (editorial.decision===stage.guidance) stage.requireCurrent(editorial,receipt);
  if (editorial.header?.cloudDraft && execution) {
    if (local || binding) throw Error('Mixed Cloud verification modes');
    assertCloudExecution(editorial.header,execution);
  } else if (editorial.header?.technicalDraft && execution) {
    if (local || binding || execution.phase!=='draft' || execution.schema!==executionGate(root).schema ||
        execution.scopeSHA256!==editorial.header.verifier) throw Error('Incorrect technical draft binding');
  } else if (editorial.header?.technicalRecord) {
    if (!local || execution || binding) throw Error('Technical link review is local only');
    require('./lib/technical-local.cjs').requireLocal(editorial.header,receipt);
    if (editorial.header.cloudLocal) require('./lib/cloud-technical-local.cjs').requireLocal(editorial.header,receipt);
  }
  assertInteractions(receipt,scope);
  if (diagnostic) {
    if (!(Date.parse(receipt.startedAt)>=Date.parse(editorial.header.checkedAt)) ||
        !receipt.navigation.cases.every(c=>c.headerDisclosure===true))
      throw Error('Missing current header disclosure or verification interval');
  }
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
    if (editorial.header?.linksTechnical) {
      require('./lib/links-landing.cjs').check(c,route,reader);
      require('./lib/forwarder-contrast.cjs').check(c,route,reader);
    }
    else if (editorial.header?.cloudLocal) require('./lib/cloud-technical-local.cjs').checkCloudLanding(c,reader);
    if (editorial.header?.technicalRecord && ['cloud-107','cloud-108-service-table','observability-october','observability-november'].includes(route.id)) {
      const l=c.technicalLanding;
      if (!l || l.hash!=='#technical-title' || l.activeVisible!==true || l.frames!==8 || l.height!==1000 ||
          ![l.bar,l.label,l.title,l.bottom].every(Number.isFinite) ||
          !(0<l.bar && l.bar<=l.label && l.label<=l.title && l.title<l.bottom && l.bottom<=l.height))
        throw Error('Missing or obscured Technical landing');
    }
    assertReaderAssertions(proofs.filter(proof => proof.routeId === route.id), c.readerChecks);
    const invalid = route?.invalid || route?.exportsBlocked;
    if (!c.narrow?.passed || !verifiedArtifacts.has(c.screen) || !verifiedArtifacts.has(c.narrow.file)) throw Error('Missing rendered viewport evidence');
    if (invalid) { if (c.exportsBlocked !== true) throw Error('Invalid route exports were not blocked (including deliberate non-reporting views)'); continue; }
    const s = c.snapshotComparison;
    if (!Number.isInteger(s?.units) || s.units<1 || !Number.isInteger(s.uses) || !Number.isInteger(s.entries) ||
        s.entries<0 || s.uses<s.entries) throw Error('Missing snapshot comparison');
    if (!c.html?.offlineReopened || !c.html.complete || !c.html.networkRequestsBlocked || !verifiedArtifacts.has(c.html.file)) throw Error('Saved HTML was not independently verified');
    if (!c.pdf?.passed || c.pdf.pageCount < 1 || c.pdf.pages?.length !== c.pdf.pageCount || !verifiedArtifacts.has(c.pdf.file)
      || !c.pdf.pages.every(p => p.passed && verifiedArtifacts.has(p.file)) || !verifiedArtifacts.has(c.pdf.inspection)) throw Error('Missing PDF page verification');
    if (route.id.startsWith('advisor')) {
      const pause = route.id==='advisor-evidence-changed' ? scope.interactionPauses.at(-1) : scope.pauses[route.id]?.fixture;
      if (!pause || !equal(c.advisorPause,pause)) throw Error('Mismatched Advisor evidence pause');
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
  if (execution) {
    followup.frames(receipt,directory);
    draft.keyboard(receipt.cases);
    executionGate(root).receiptMatches(receipt,executionGate(root).current(root),Date.now());
    return {receipt,execution,diagnosticOnly:true,publicationAllowed:false};
  }
  if (binding) {
    draft.keyboard(receipt.cases);
    draft.receiptMatches(receipt,draft.current(root),Date.now());
    return {receipt,draftOnly:true,diagnosticOnly:true,publicationAllowed:false};
  }
  if (diagnostic) return {receipt,localOnly:true,diagnosticOnly:true,publicationAllowed:false};
  if (local) return {receipt,localOnly:true,publicationAllowed:false};
  return { receipt, checks: Object.fromEntries(gates.map(g => [g, { outcome: 'passed', checkedAt: receipt.completedAt,
    evidence: { type: 'ci-rendered-export-verification', commit: receipt.commit, tree: receipt.tree, runId: receipt.runId,
      reportFingerprint: expected.fingerprint, artifactDirectory: directory, cases: cases.length,
      visualReview: 'Automated geometry/text checks and retained page images; human visual inspection recorded separately.' } }])) };
}
if (require.main === module) {
  try { const args = process.argv.slice(2); console.log(JSON.stringify(args[0] === 'target' ? target() : verify(args[0]), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { target, verify, verifyLocal, verifyDraft, verifyFollowup, assertCloudExecution, reviewedInputs, hash, gates, assertReaderAssertions, exportReader, deliverySteps, assertDelivery };
