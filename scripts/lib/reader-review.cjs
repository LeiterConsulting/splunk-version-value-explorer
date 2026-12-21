const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const eastern = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dayOf = value => eastern.format(new Date(value));
const completed = disposition => ['changed', 'assessed-no-change'].includes(disposition);
const passage = value => typeof value === 'string' && value.trim().length >= 12 && value.length <= 1000;
const dailyOwners = new Set(['version-release-watch', 'es-editions-watch', 'csp-fedramp-watch']);

function coversRoute(cap, route) {
  if (!route || route.invalid || route.exportsBlocked || route.readerEligible === false) return false;
  const selected = new URLSearchParams(route.query.split('#')[0]);
  const required = new URL(cap.interfaces[0], 'https://versioncompass.com').searchParams;
  return [...required].every(([key, value]) => selected.get(key) === value);
}

function coversExactReview(cap, route, proof) {
  const source = cap.sources.find(source => source.id === proof.sourceId);
  if (!source?.exactReview) return !route.exactReview;
  const claims = cap.claimFamilies.filter(family => family.sourceIds.includes(source.id));
  return route.id === source.exactReview.routeId && claims.length === 1 &&
    proof.claimIds?.length === 1 && proof.claimIds[0] === claims[0].id;
}

function readerChecks(row) {
  return row.readerReview ? [row.readerReview, ...(row.additionalReaderReviews || [])] : [];
}
function proofId(proof) {
  const fields = ['routeId','region','answer','reportAnswer','sourceId','sourceSection','question','checkedAt'];
  return createHash('sha256').update(JSON.stringify([fields.map(key => proof[key]), [...proof.claimIds].sort()])).digest('hex');
}
function validateProofScope(proof, row, cap, routes) {
  const route = routes.find(route => route.id === proof?.routeId);
  if (!coversRoute(cap, route) || !coversExactReview(cap, route, proof)) {
    throw Error('Missing or wrong reader report route: ' + cap.id);
  }
  if (!passage(proof.question) || !passage(proof.sourceSection) || !passage(proof.answer) ||
      (proof.reportAnswer !== undefined && !passage(proof.reportAnswer)) ||
      !/^[#.][a-zA-Z][a-zA-Z0-9_-]*$/.test(proof.region) ||
      !Array.isArray(proof.claimIds) || !proof.claimIds.length || new Set(proof.claimIds).size !== proof.claimIds.length ||
      !proof.claimIds.every(id => row.assessments.some(a => a.claimId === id && a.outcome !== 'unable-to-verify' && a.sourceIds.includes(proof.sourceId)))) {
    throw Error('Reader check needs a question, scoped visible answer, region and assessed source: ' + cap.id);
  }
}
function validateProof(proof, row, cap, run, routes, cutoff) {
  validateProofScope(proof, row, cap, routes);
  const start = Date.parse(run.execution?.startedAt), checked = Date.parse(proof.checkedAt);
  if (!Number.isFinite(start) || !Number.isFinite(checked) || checked < start || checked > cutoff ||
      !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(proof.checkedAt) ||
      (run.execution.completedAt && checked > Date.parse(run.execution.completedAt)) ||
      !Number.isFinite(Date.parse(row.assessedAt)) || dayOf(checked) !== dayOf(row.assessedAt) ||
      !row.assessments.every(a => dayOf(a.assessedAt) === dayOf(checked))) {
    throw Error('Reader check outside actual assessment day or attempt: ' + cap.id);
  }
}

function validateReader(row, cap, run, routes, cutoff) {
  if (!row.readerReview || (row.additionalReaderReviews !== undefined && !Array.isArray(row.additionalReaderReviews))) {
    throw Error('Primary review requires a reader question and answer: ' + cap.id);
  }
  const checks = readerChecks(row), covered = new Set();
  for (const proof of checks) {
    validateProof(proof, row, cap, run, routes, cutoff);
    for (const id of proof.claimIds) covered.add(id);
  }
  if (row.assessments.some(a => a.outcome === 'changed' && !covered.has(a.claimId))) {
    throw Error('Changed claim lacks a reader-facing assertion: ' + cap.id);
  }
}
function reviewedOn(row, date) {
  const onDay = value => Number.isFinite(Date.parse(value)) && dayOf(value) === date;
  return completed(row.disposition) && onDay(row.assessedAt) && row.assessments.length > 0 &&
    row.assessments.every(a => onDay(a.assessedAt));
}

// Candidate-only proof is a later render of an already assessed claim, not an
// owner execution, a new source observation, or an independent live receipt.
function supplementalProofs(readBytes, files, attempts, registry, routes) {
  const hex = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
  const iso = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) && Number.isFinite(Date.parse(value));
  const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
  const inputFiles = ['content/publication.json','dist/guidance-data.js','tools/export-verification/owner-questions.json','tools/export-verification/routes.json','tools/export-verification/reader-report.mjs'];
  const seen = new Set();
  return files.filter(file => file.endsWith('-reader-supplement.json')).map(file => {
    const receipt = 'docs/audits/' + file;
    const s = JSON.parse(readBytes(receipt));
    const fail = message => { throw Error('Invalid candidate reader supplement ' + file + ': ' + message); };
    const cap = registry.capabilities.find(c => c.id === s.capabilityId && c.mandatory);
    const base = attempts.find(r => r.file === s.ownerReceipt);
    const row = base?.run.coverage.find(r => r.capabilityId === cap?.id);
    if (s.schemaVersion !== 1 || s.kind !== 'candidate-reader-supplement' || !cap || !base ||
      cap.id !== 'ai.es-capabilities' || cap.primaryOwner !== 'es-editions-watch' ||
      base.run.watchId !== cap.primaryOwner || base.run.kind !== 'saved-task-execution' ||
      row?.disposition !== 'deferred' || !hex(s.ownerReceiptSha256) ||
      sha256(readBytes(base.file)) !== s.ownerReceiptSha256) {
      fail('must bind the immutable deferred primary-owner receipt');
    }
    const proof = s.proof;
    if (!Array.isArray(proof?.claimIds) || proof.claimIds.length !== 1 ||
      proof.claimIds[0] !== 'ai-es-assistant' || proof.routeId !== 'ai-overview' ||
      proof.region !== '#ai-es-assistant' || proof.sourceId !== 'aiEsEditions' ||
      !row.assessments.some(a => a.claimId === proof.claimIds[0] && a.outcome === 'changed' && a.sourceIds.includes(proof.sourceId)) ||
      !row.retrievals?.some(r => r.sourceId === proof.sourceId && r.outcome === 'retrieved')) fail('must bind one assessed changed claim and retrieved source');
    validateProofScope(proof, row, cap, routes);
    const evidence = s.candidateCheck;
    if (!/^docs\/audits\/\d{4}-\d{2}-\d{2}-es-assistant-candidate-preview\.json$/.test(evidence?.receipt || '') || !hex(evidence.receiptSha256)) {
      fail('must reference a bounded ES preview receipt and digest');
    }
    const raw = readBytes(evidence.receipt);
    if (sha256(raw) !== evidence.receiptSha256) fail('candidate preview receipt digest mismatch');
    const check = JSON.parse(raw), themes = check.themes;
    const {sourceSection, checkedAt, ...question} = proof;
    const expectedQuestion = {capabilityId:cap.id,...question};
    if (check.schemaVersion !== 1 || check.kind !== 'linux-candidate-preview' ||
      !require('node:util').isDeepStrictEqual(check.question,expectedQuestion) ||
      check.sourceUrl !== cap.sources.find(source => source.id === proof.sourceId)?.url ||
      !Array.isArray(check.inputs) || check.inputs.length !== inputFiles.length ||
      !inputFiles.every(file => check.inputs.some(i => i.file === file && hex(i.sha256)))) fail('candidate preview must bind the exact source, assertion and report input inventory');
    const current = JSON.parse(readBytes('content/publication.json'));
    if (current.revision === check.publication?.revision &&
      (current.digest !== check.publication.digest || current.engineRevision !== check.publication.engineRevision ||
      check.inputs.some(i => sha256(readBytes(i.file)) !== i.sha256))) fail('preview inputs do not match this named candidate revision');
    if (check.platform !== 'linux' || !/^[a-f0-9]{40}$/.test(check.commit || '') ||
      !/^[a-f0-9]{40}$/.test(check.tree || '') || !/^content-[a-f0-9]{24}$/.test(check.publication?.revision || '') ||
      !hex(check.publication?.digest) || !/^engine-[a-f0-9]{20}$/.test(check.publication?.engineRevision || '') || !iso(check.startedAt) || !iso(check.completedAt) ||
      !iso(proof.checkedAt) || !iso(row.assessedAt) || !iso(base.run.recordedAt) || Date.parse(row.assessedAt) > Date.parse(base.run.recordedAt) ||
      Date.parse(check.startedAt) < Date.parse(base.run.recordedAt) || Date.parse(check.completedAt) > Date.now() ||
      !Array.isArray(themes) || themes.length !== 2 || !['default','cisco'].every(theme => themes.some(t => t.theme === theme)) ||
      themes.some(t => !['screen','citation','offlineHtml','pdf'].every(surface => t[surface] === 'passed') || !iso(t.checkedAt) || Date.parse(t.checkedAt) < Date.parse(check.startedAt) ||
        Date.parse(t.checkedAt) > Date.parse(check.completedAt) || !hex(t.htmlSha256) || !hex(t.pdfSha256)) ||
      Date.parse(proof.checkedAt) !== Math.max(...themes.map(t => Date.parse(t.checkedAt)))) fail('must retain both timestamped Linux candidate renders');
    const key = JSON.stringify([base.file, cap.id, proof.routeId, proof.claimIds[0]]);
    if (seen.has(key)) fail('duplicate scoped candidate supplement');
    seen.add(key);
    return {cap, row, proof, receipt, inputReceipts:[base.file,evidence.receipt]};
  });
}

function inventory(root = process.cwd(), {readBytes = file => fs.readFileSync(path.join(root,file)), list = dir => fs.readdirSync(path.join(root,dir))} = {}) {
  const read = file => JSON.parse(readBytes(file));
  let registry = read('content/automation-coverage.json');
  const dir = 'docs/audits';
  const files = list(dir).sort();
  const attempts = files.filter(file => file.endsWith('-coverage.json'))
    .map(name => ({file: dir + '/' + name, run: read(dir + '/' + name)}))
    .filter(({run}) => run.kind === 'saved-task-execution' && run.execution?.startedAt && (dailyOwners.has(run.watchId) || run.watchId === 'version-guidance-audit'))
    .sort((a, b) => Date.parse(b.run.execution.startedAt) - Date.parse(a.run.execution.startedAt) ||
      Date.parse(b.run.recordedAt) - Date.parse(a.run.recordedAt) || a.file.localeCompare(b.file));
  const latestOwner = attempts.find(({run}) => dailyOwners.has(run.watchId));
  const date = latestOwner ? dayOf(latestOwner.run.execution.startedAt) : null;
  const seen = new Set();
  while (date && registry.readerReview?.registryTransition && date < registry.readerReview.registryTransition.effectiveOn) {
    const version = registry.readerReview.registryTransition.previousRegistryVersion;
    if (!/^\d+\.\d+\.\d+$/.test(version) || seen.has(version) || registry.registryVersion === version) throw Error('Invalid reader registry transition');
    seen.add(version);
    registry = read('content/automation-registries/' + version + '.json');
    if (registry.registryVersion !== version) throw Error('Reader registry transition version mismatch');
  }
  const proofs = [];
  const supplements = supplementalProofs(readBytes, files, attempts, registry,
    files.some(file => file.endsWith('-reader-supplement.json')) ? read('tools/export-verification/routes.json') : []);
  const sections = registry.capabilities.filter(cap => cap.mandatory && dailyOwners.has(cap.primaryOwner)).map(cap => {
    const records = attempts.filter(({run}) => run.watchId === cap.primaryOwner)
      .map(({file, run}) => ({file, run, row: run.coverage.find(r => r.capabilityId === cap.id)})).filter(r => r.row);
    const today = records.filter(r => dayOf(r.run.execution.startedAt) === date);
    const latest = today[0];
    const assessed = records.filter(({row}) => row.assessedAt && reviewedOn(row, dayOf(row.assessedAt)))
      .sort((a, b) => Date.parse(b.row.assessedAt) - Date.parse(a.row.assessedAt))[0];
    const byRoute = new Map();
    // Independent and partial reviews can update a scoped assertion without granting primary-owner completion.
    const assertionRecords = attempts.filter(({run}) => run.watchId === cap.primaryOwner || run.watchId === 'version-guidance-audit')
      .map(({file, run}) => ({file, run, row:run.coverage.find(r => r.capabilityId === cap.id)})).filter(r => r.row);
    for (const {row, file, run} of assertionRecords) {
      if (!row.readerReview) continue;
      for (const proof of readerChecks(row)) {
        if (!Array.isArray(proof.claimIds) || !proof.claimIds.length || !proof.claimIds.every(id => row.assessments.some(a => a.claimId === id && completed(a.outcome) && a.sourceIds.includes(proof.sourceId)))) continue;
        if (run.watchId === 'version-guidance-audit' || !completed(row.disposition)) {
          validateProof(proof, row, cap, run, read('tools/export-verification/routes.json'), Date.parse(run.recordedAt));
        }
        const source = cap.sources.find(s => s.id === proof.sourceId);
        // A registry transition may replace a source identifier while the
        // immutable historical run still carries its original proof. That
        // proof cannot satisfy the current inventory, but it must not prevent
        // a newer current-contract proof from being selected.
        if (!source && run.registryVersion && run.registryVersion !== registry.registryVersion) continue;
        if (!source) throw Error('Missing registered reader source for ' + cap.id);
        const assertion = {...proof, proofId:proofId(proof), capabilityId:cap.id, sourceUrl:source.url, receipt:file};
        for (const id of proof.claimIds) {
          const key = JSON.stringify([proof.routeId,id]);
          const time = Date.parse(row.assessedAt);
          const current = byRoute.get(key);
          if (!current || current.time < time) byRoute.set(key,{time, file, assertions:[assertion]});
          else if (current.file === file) current.assertions.push(assertion);
        }
      }
    }
    for (const {row, proof, receipt, inputReceipts} of supplements.filter(s => s.cap.id === cap.id)) {
      const key = JSON.stringify([proof.routeId, proof.claimIds[0]]);
      const time = Date.parse(row.assessedAt), current = byRoute.get(key);
      if (!current || current.time < time) {
        const sourceUrl = cap.sources.find(s => s.id === proof.sourceId)?.url;
        if (!sourceUrl) throw Error('Missing registered reader source for ' + cap.id);
        const assertion = {...proof, proofId:proofId(proof), capabilityId:cap.id, sourceUrl, receipt, inputReceipts, candidateOnly:true};
        byRoute.set(key,{time,file:receipt,assertions:[assertion]});
      }
    }
    proofs.push(...new Set([...byRoute.values()].flatMap(group => group.assertions)));
    const disposition = latest?.row.disposition || 'missing';
    return {id: cap.id, title: cap.title, owner: cap.primaryOwner,
      disposition: completed(disposition) && !reviewedOn(latest.row, date) ? 'prior-assessment' : disposition,
      reviewedOnDate: today.some(({row}) => reviewedOn(row, date)), receipt: latest?.file || null,
      followUp: latest?.row.followUp ? {owner:latest.row.followUp.owner, reviewBy:latest.row.followUp.reviewBy} : null,
      lastAssessedAt: assessed?.row.assessedAt || null,
      lastAssessmentReceipt: assessed?.file || null};
  });
  return {date, sections, proofs};
}
module.exports = {validateReader, readerChecks, proofId, inventory, coversRoute, coversExactReview, reviewedOn, dayOf};
