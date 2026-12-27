const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const {createHash} = require('node:crypto');
const history = require('./editorial-history.cjs');
const native = require('./native-issue-feed.cjs');
const {validateReader, readerChecks, coversRoute, dayOf} = require('./reader-review.cjs');
const {ownerReaderTimes} = require('./owner-reader-evidence.cjs');
const { sameAttemptStart, compareInstants } = require('./task-runtime.cjs');
const statuses = ['changed', 'assessed-no-change', 'deferred', 'blocked', 'failed', 'out-of-scope'];
const successful = new Set(statuses.slice(0, 2));
const clocks = ['discoveredAt', 'retrievedAt', 'assessedAt', 'publishedAt', 'liveVerifiedAt'];
const assert = (value, message) => { if (!value) throw Error(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const strings = value => Array.isArray(value) && value.length > 0 && value.every(text) && new Set(value).size === value.length;
const timestamp = value => typeof value === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
const read = (root, file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const registryContract = registry => JSON.stringify(Object.fromEntries(Object.entries(registry).filter(([key]) => key !== 'activation')));
const reviewDigest = run => native.reviewDigest({ ...Object.fromEntries(Object.entries(run).filter(([key]) => key !== 'reviewDigest')), coverage: run.coverage?.map(o => Object.fromEntries(Object.entries(o).filter(([key]) => !['publishedAt', 'liveVerifiedAt'].includes(key)))) });
function pointer(value, location) {
  assert(typeof location === 'string' && location.startsWith('/'), 'Claim needs a JSON pointer');
  return location.slice(1).split('/').reduce((v, part) => v?.[part.replace(/~1/g, '/').replace(/~0/g, '~')], value);
}
function mappedSource(dataset, source) {
  return source.urlPointer === undefined ? dataset.sources?.[source.id] : pointer(dataset, source.urlPointer);
}
function validateRegistry(registry, root = process.cwd(), historical = false) {
  assert(registry.schemaVersion === 1 && /^\d+\.\d+\.\d+$/.test(registry.registryVersion), 'Invalid coverage registry version');
  assert(registry.activation === 'pending-first-executions' || registry.activation === 'active', 'Invalid activation state');
  assert(Array.isArray(registry.owners) && strings(registry.owners.map(o => o.id)), 'Invalid owner identities');
  const owners = new Set(registry.owners.map(o => o.id));
  assert(Array.isArray(registry.capabilities) && strings(registry.capabilities.map(c => c.id)), 'Duplicate/missing capability identities');
  const guidance = read(root, 'content/datasets/guidance.json');
  assert(registry.capabilities.some(c => c.id === 'prep11.discovery' && c.claimFamilies?.some(f => f.id === 'prep11.release-scope' && f.dataset === 'guidance' && f.pointer === '/preparation11/questions')), 'Unregistered Prep11 announcement discovery');
  for (const record of historical ? [] : [...guidance.preparation11.baseline, ...guidance.preparation11.contextUpdates]) {
    assert(registry.capabilities.some(c => c.claimFamilies?.some(f => f.id === record.id && pointer(guidance, f.pointer)?.id === record.id)), 'Unregistered Prep11 claim family: ' + record.id);
  }
  let readerRoutes;
  if (registry.readerReview && !historical) {
    const contract = registry.readerReview;
    assert(contract.schemaVersion === 1 && /^\d{4}-\d{2}-\d{2}$/.test(contract.effectiveOn) &&
      /^\d+\.\d+\.\d+$/.test(contract.previousRegistryVersion), 'Invalid reader-review contract');
    if (contract.recoveryVersions) assert(strings(contract.recoveryVersions) && contract.recoveryVersions.every(v => /^\d+\.\d+\.\d+$/.test(v) && v !== registry.registryVersion && fs.existsSync(path.join(root, 'content/automation-registries', v + '.json'))), 'Invalid historical recovery registry');
    const transition = contract.registryTransition;
    if (transition) {
      assert(/^\d{4}-\d{2}-\d{2}$/.test(transition.effectiveOn) &&
        dayOf(transition.effectiveOn + 'T17:00:00Z') === transition.effectiveOn &&
        transition.effectiveOn > contract.effectiveOn &&
        /^\d+\.\d+\.\d+$/.test(transition.previousRegistryVersion) &&
        transition.previousRegistryVersion !== registry.registryVersion,
        'Invalid registry transition');
      const previous = resolveRegistry(transition.previousRegistryVersion, registry, root);
      assert(previous.registryVersion === transition.previousRegistryVersion &&
        (!previous.readerReview?.registryTransition || previous.readerReview.registryTransition.effectiveOn < transition.effectiveOn),
        'Invalid predecessor registry');
    }
    readerRoutes = read(root, 'tools/export-verification/routes.json');
  }
  const advisorGoals = read(root, 'content/advisor-goals.json').goals;
  for (const goal of historical ? [] : advisorGoals) assert(registry.capabilities.some(c => c.id === 'advisor.' + goal.id && c.claimFamilies?.some(f => f.id === goal.record && f.dataset === 'guidance' && pointer(guidance, f.pointer)?.id === goal.record)), 'Unregistered/mismatched Advisor decision: ' + goal.id);
  for (const c of registry.capabilities) {
    assert(c.mandatory === true && c.requiredDisposition === 'every-participating-run', 'Pilot scope cannot silently become optional: ' + c.id);
    assert(owners.has(c.primaryOwner), 'Missing primary owner: ' + c.id);
    assert(strings(c.independentVerification) && c.independentVerification.every(o => owners.has(o) && o !== c.primaryOwner), 'Missing independent owner: ' + c.id);
    assert(strings(c.participatingWatches) && c.participatingWatches.every(o => owners.has(o)), 'Unknown participating watch: ' + c.id);
    assert(c.participatingWatches.includes(c.primaryOwner) && c.independentVerification.every(o => c.participatingWatches.includes(o)), 'Owner omitted from run coverage: ' + c.id);
    assert(strings(c.interfaces) && strings(c.exports) && strings(c.requiredChecks), 'Missing interfaces/exports/checks: ' + c.id);
    if (readerRoutes) assert(readerRoutes.some(route => coversRoute(c, route)), 'Missing tested reader route: ' + c.id);
    assert([c.freshness.sourceCheckDays, c.freshness.claimAssessmentDays].every(n => Number.isSafeInteger(n) && n > 0) && c.freshness.onDependencyChange === 'reassess-affected-scope', 'Missing freshness rules: ' + c.id);
    assert(owners.has(c.escalation.owner) && text(c.escalation.trigger) && text(c.escalation.action), 'Missing escalation: ' + c.id);
    assert(Array.isArray(c.sources) && strings(c.sources.map(s => s.id)), 'Missing source ownership: ' + c.id);
    for (const s of c.sources) {
      if (!historical) {
        const dataset = read(root, 'content/datasets/' + s.dataset + '.json');
        const mapped = mappedSource(dataset, s);
        const canonicalUrl = s.urlPointer === undefined ? mapped?.url : mapped;
        assert(canonicalUrl === s.url, 'Missing/stale canonical public source: ' + s.id);
      }
      assert(text(s.section), 'Missing public source section: ' + s.id);
      const url = new URL(s.url);
      assert(url.protocol === 'https:' && !url.username && !url.password && registry.publicSourceHosts.includes(url.hostname), 'Non-public source: ' + s.id);
      if (s.exactReview && !historical) {
        const route = readerRoutes?.find(route => route.id === s.exactReview.routeId);
        assert(coversRoute(c, route) && route.exactReview === true && route.sourceReadback?.urls?.includes(s.url) &&
          c.claimFamilies?.filter(family => family.sourceIds.includes(s.id)).length === 1,
        'Exact source needs one mapped claim and citation on its registered route: ' + s.id);
      }
    }
    assert(Array.isArray(c.claimFamilies) && strings(c.claimFamilies.map(f => f.id)), 'Missing assessed claim families: ' + c.id);
    for (const f of c.claimFamilies) {
      const record = historical ? undefined : pointer(f.dataset === 'guidance' ? guidance : read(root, 'content/datasets/' + f.dataset + '.json'), f.pointer);
      assert(text(f.scope) && (historical || record !== undefined), 'Unresolved claim scope: ' + f.id);
      if (!historical && f.recordId) assert(record?.id === f.recordId, 'Claim points to a different canonical record: ' + f.id);
      assert(strings(f.sourceIds) && f.sourceIds.every(id => c.sources.some(s => s.id === id)), 'Claim without mapped sources: ' + f.id);
    }
  }
  if (!historical && registry.requiredClaimInventories) {
    for (const inventory of registry.requiredClaimInventories) {
      const records = pointer(guidance, inventory.pointer);
      const families = registry.capabilities.filter(c => c.id.startsWith(inventory.capabilityPrefix)).flatMap(c => c.claimFamilies);
      assert(Array.isArray(records) && records.length > 0, 'Missing required claim inventory: ' + inventory.pointer);
      for (const [index, record] of records.entries()) {
        assert(families.some(f => f.dataset === 'guidance' && f.recordId === record.id && f.pointer === inventory.pointer + '/' + index), 'Unregistered canonical claim: ' + record.id);
      }
    }
  }
  return registry;
}
function resolveRegistry(version, registry, root) {
  assert(/^\d+\.\d+\.\d+$/.test(version || ''), 'Invalid retained registry version');
  return version === registry.registryVersion ? registry : read(root, 'content/automation-registries/' + version + '.json');
}
// A later coverage-schema revision must not relabel, erase or reject an
// authentic occurrence from a prior contract window.
function registryForDay(registry, day, root = process.cwd()) {
  const seen = new Set();
  while (registry.readerReview?.registryTransition && day < registry.readerReview.registryTransition.effectiveOn) {
    const version = registry.readerReview.registryTransition.previousRegistryVersion;
    assert(!seen.has(version) && version !== registry.registryVersion, 'Cyclic registry transition');
    seen.add(version);
    registry = resolveRegistry(version, registry, root);
    assert(registry.registryVersion === version, 'Registry transition version mismatch');
  }
  return registry;
}
function validateRun(run, registry, root = process.cwd(), now = Date.now()) {
  const activeVersion = registry.registryVersion;
  const started = run.execution?.startedAt || run.recordedAt;
  if (run.kind === 'saved-task-execution' && timestamp(started)) {
    const day = dayOf(started), effective = registryForDay(registry, day, root);
    const readerContract = effective.readerReview;
    if (readerContract && day >= readerContract.effectiveOn && run.registryVersion !== effective.registryVersion) {
      throw Error('New scheduled assessments require the current reader-review contract');
    }
  }
  registry = resolveRegistry(run.registryVersion, registry, root);
  validateRegistry(registry, root, registry.registryVersion !== activeVersion);
  assert(run.schemaVersion === 1 && run.registryVersion === registry.registryVersion && text(run.runId), 'Run needs the exact registry version and identity');
  assert(registry.owners.some(o => o.id === run.watchId) && timestamp(run.recordedAt), 'Invalid run owner/time');
  const observations = run.execution?.observations || [];
  assert(Array.isArray(observations) && observations.every(o => timestamp(o.observedAt) && Date.parse(o.observedAt) <= now), 'Invalid/future execution observation');
  const cutoff = Math.max(Date.parse(run.recordedAt), ...observations.map(o => Date.parse(o.observedAt)));
  assert(cutoff <= now, 'Future run time');
  assert(run.kind === 'saved-task-execution' || run.kind === 'implementation-review', 'Invalid run kind');
  assert(typeof run.claimedComplete === 'boolean' && typeof run.publication?.claimedDelivered === 'boolean', 'Run must explicitly declare coverage and delivery completeness');
  assert(run.reviewDigest === reviewDigest(run), 'Stale coverage review-input digest');
  const required = registry.capabilities.filter(c => c.participatingWatches.includes(run.watchId));
  assert(required.length > 0 && Array.isArray(run.coverage), 'No mandatory coverage declared');
  assert(new Set(run.coverage.map(o => o.capabilityId)).size === run.coverage.length, 'Duplicate capability disposition');
  assert(run.coverage.length === required.length && required.every(c => run.coverage.some(o => o.capabilityId === c.id)), 'Missing mandatory capability disposition');
  const routes = registry.readerReview ? read(root, 'tools/export-verification/routes.json') : [];
  for (const o of run.coverage) {
    const c = required.find(c => c.id === o.capabilityId);
    assert(c && statuses.includes(o.disposition) && text(o.qualification), 'Invalid capability disposition');
    assert(clocks.every(k => Object.hasOwn(o, k) && (o[k] === null || timestamp(o[k]))), 'Keep all five clocks explicit: ' + c.id);
    assert(clocks.slice(0, 3).every(k => o[k] === null || Date.parse(o[k]) <= cutoff) && clocks.slice(3).every(k => o[k] === null || Date.parse(o[k]) <= now), 'Future capability clock: ' + c.id);
    assert(Array.isArray(o.retrievals) && Array.isArray(o.assessments), 'Separate retrievals and assessed claims: ' + c.id);
    assert(new Set(o.retrievals.map(r => r.sourceId)).size === o.retrievals.length, 'Duplicate source retrieval');
    for (const r of o.retrievals) {
      assert(c.sources.some(s => s.id === r.sourceId) && ['retrieved', 'blocked', 'failed'].includes(r.outcome) && text(r.evidence), 'Invalid retrieval evidence');
      assert(r.retrievedAt === null || timestamp(r.retrievedAt), 'Invalid retrieval time');
      assert(timestamp(r.retrievedAt) || /^\d{4}-\d{2}-\d{2}$/.test(r.observedOn || ''), 'Retrieval needs actual time or qualified observation date');
      assert(Date.parse(r.retrievedAt || r.observedOn) <= cutoff, 'Future source retrieval: ' + c.id);
    }
    assert(new Set(o.assessments.map(a => a.claimId)).size === o.assessments.length, 'Duplicate assessed claim family');
    for (const a of o.assessments) {
      const family = c.claimFamilies.find(f => f.id === a.claimId);
      assert(family && ['changed', 'assessed-no-change', 'unable-to-verify'].includes(a.outcome) && timestamp(a.assessedAt) && text(a.evidence) && text(a.qualification), 'Invalid scoped assessment');
      assert(Date.parse(a.assessedAt) <= cutoff, 'Future claim assessment: ' + c.id);
      assert(strings(a.sourceIds) && family.sourceIds.every(id => a.sourceIds.includes(id)) && a.sourceIds.every(id => family.sourceIds.includes(id)), 'Assessment needs exact mapped claim sources');
      if (a.outcome !== 'unable-to-verify') assert(a.sourceIds.every(id => o.retrievals.some(r => r.sourceId === id && r.outcome === 'retrieved')), 'Assessed claim lacks retrieved supporting source');
    }
    if (successful.has(o.disposition)) {
      if (registry.readerReview && run.kind === 'saved-task-execution' && c.primaryOwner === run.watchId) {
        validateReader(o, c, run, routes, cutoff);
      }
      assert(timestamp(o.assessedAt) && c.claimFamilies.every(f => o.assessments.some(a => a.claimId === f.id && a.outcome !== 'unable-to-verify')), 'Fetched sources are not assessed claim coverage: ' + c.id);
      assert(o.disposition === 'changed' ? o.assessments.some(a => a.outcome === 'changed') : o.assessments.every(a => a.outcome === 'assessed-no-change'), 'Disposition disagrees with claim assessments');
      assert(Date.parse(o.assessedAt) <= cutoff && cutoff - Date.parse(o.assessedAt) <= c.freshness.claimAssessmentDays * 86400000 && o.assessments.every(a => cutoff - Date.parse(a.assessedAt) <= c.freshness.claimAssessmentDays * 86400000), 'Stale claim assessment: ' + c.id);
      for (const a of o.assessments) for (const id of a.sourceIds) {
        const r = o.retrievals.find(r => r.sourceId === id && r.outcome === 'retrieved');
        const retrieved = Date.parse(r.retrievedAt || r.observedOn);
        assert(retrieved <= Date.parse(a.assessedAt) && cutoff - retrieved <= c.freshness.sourceCheckDays * 86400000, 'Stale or later-than-assessment source retrieval: ' + c.id);
      }
    } else {
      assert(registry.owners.some(w => w.id === o.followUp?.owner) && text(o.followUp?.action) && /^\d{4}-\d{2}-\d{2}$/.test(o.followUp?.reviewBy || ''), 'Incomplete coverage needs accountable finite follow-up: ' + c.id);
    }
  }
  const gaps = run.coverage.filter(o => !successful.has(o.disposition)).map(o => ({ capabilityId: o.capabilityId, disposition: o.disposition }));
  assert(!run.claimedComplete || gaps.length === 0, 'Broad success hides incomplete mandatory coverage');
  assert(!['success', 'succeeded', 'passed', 'complete', 'completed'].includes(run.outcome) || gaps.length === 0, 'Broad success hides incomplete mandatory coverage');
  const changed = run.coverage.filter(o => o.disposition === 'changed');
  const checkIds = [...new Set(required.flatMap(c => c.requiredChecks))];
  const deliveryComplete = gaps.length === 0 && checkIds.every(id => run.validation?.checks?.some(c => c.id === id && c.outcome === 'passed' && text(c.evidence))) && changed.every(o => timestamp(o.publishedAt) && timestamp(o.liveVerifiedAt) && Date.parse(o.publishedAt) >= Date.parse(o.assessedAt) && Date.parse(o.liveVerifiedAt) >= Date.parse(o.publishedAt));
  assert(!run.publication?.claimedDelivered || deliveryComplete, 'Publication/live delivery is incomplete');
  return { runId: run.runId, watchId: run.watchId, coverageComplete: gaps.length === 0, deliveryComplete, gaps, qualification: 'Structural coverage accounting only; source truth and independent judgment require actual review.' };
}
function validateAmendments(ledger, registry, root = process.cwd()) {
  assert(ledger.schemaVersion === 1 && Array.isArray(ledger.amendments), 'Invalid amendment ledger');
  for (const a of ledger.amendments) {
    const amendmentRegistry = resolveRegistry(a.registryVersion, registry, root);
    assert(text(a.id) && a.registryVersion === amendmentRegistry.registryVersion && text(a.authorization?.evidence), 'Amendment needs version and authorization');
    for (const field of ['claims', 'interfaces', 'exports', 'owners', 'privacy', 'authority', 'budgets', 'schedules']) assert(text(a.impact?.[field]), 'Missing amendment impact: ' + field);
    assert(strings(a.implementation?.files) && Array.isArray(a.savedTasks) && a.savedTasks.length > 0, 'Missing implementation/task reconciliation');
    const reconciled = a.savedTasks.every(t => t.status === 'read-back-verified' && /^sha256:[a-f0-9]{64}$/.test(t.beforeDigest || '') && /^sha256:[a-f0-9]{64}$/.test(t.afterDigest || '') && text(t.readbackEvidence) && (t.cadencePreserved === true || (a.authorizedCadenceChanges?.[t.id] && t.verifiedCadence === a.authorizedCadenceChanges[t.id])) && t.permissionsPreserved === true);
    const executed = a.savedTasks.every(t => {
      const first = t.firstExecution;
      if (first?.status !== 'verified') return false;
      assert(text(first.runId) && timestamp(first.verifiedAt) && Date.parse(first.verifiedAt) <= Date.now() && text(first.evidence) && /^docs\/audits\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+-coverage\.json$/.test(first.runFile || ''), 'Verified first execution needs a retained coverage run');
      const run = read(root, first.runFile);
      assert(run.registryVersion === a.registryVersion, 'First execution needs the exact amendment registry version');
      const result = validateRun(run, registry, root);
      assert(run.kind === 'saved-task-execution' && run.runId === first.runId && run.watchId === t.id && result.coverageComplete && result.deliveryComplete && run.claimedComplete && run.publication.claimedDelivered, 'Manual/incomplete review or delivery cannot verify first saved-task execution');
      assert(text(t.taskId) && run.execution?.taskId === t.taskId && text(run.execution.schedulerRunId) && first.schedulerRunId === run.execution.schedulerRunId && Date.parse(first.verifiedAt) >= Date.parse(run.recordedAt), 'First execution needs matching task and scheduler identity');
      return true;
    });
    assert(a.activation?.status === 'pending' || a.activation?.status === 'active', 'Invalid amendment activation');
    // An active version needs its own complete amendment. Pending prior/future
    // contracts remain history; any explicitly active amendment still validates.
    if (a.activation.status === 'active' || registry.activation === 'active' && a.registryVersion === registry.registryVersion) assert(reconciled && executed && timestamp(a.activation.activatedAt) && Date.parse(a.activation.activatedAt) <= Date.now(), 'Activation requires saved readback and real verified first executions');
    if (!reconciled || !executed) assert(a.activation.status === 'pending' && a.activation.activatedAt === null, 'Unverified amendment must stay pending');
  }
  if (registry.activation === 'active') assert(ledger.amendments.some(a => a.registryVersion === registry.registryVersion && a.activation?.status === 'active'), 'Active registry needs a matching active amendment');
  return ledger;
}
function validateBoundExecution(run, audit) {
  const receipt = run.execution || {};
  const source = audit.execution || {};
  for (const field of ['taskId', 'schedulerRunId']) {
    if (source[field] != null && receipt[field] != null) {
      assert(source[field] === receipt[field], 'Source audit and coverage receipt disagree on ' + field);
    }
  }
  if (source.startedAt != null && receipt.startedAt != null) {
    assert(sameAttemptStart(source.startedAt, receipt.startedAt), 'Source audit and coverage receipt disagree on native attempt start');
  }
}
// An editorial replay can hand off a correction without claiming a native attempt.
function editorialReplay(run, audit) {
  const execution = run.execution || {};
  const source = audit.execution || {};
  return run.kind === 'implementation-review' && run.claimedComplete === false &&
    run.publication?.claimedDelivered === false && text(execution.taskId) &&
    source.taskId === execution.taskId && timestamp(execution.workStartedAt) &&
    execution.workStartedAt === source.workStartedAt && Date.parse(execution.workStartedAt) <= Date.parse(run.recordedAt) &&
    [execution, source].every(row => row.startedAt == null && row.schedulerRunId == null && row.completedAt == null);
}

function validateProspectiveEditorialReview(run, registry, audits, root = process.cwd()) {
  return validateEditorial(run,registry,audits,root);
}
// The public recorder always validates current bytes. Only the fixed, immutable
// historical inventory may use its original dataset and reader routes.
function validateEditorial(run,registry,audits,root,retained) {
  validateRegistry(registry, root);
  const scoped = registry.capabilities.filter(cap => cap.sources.some(source => source.exactReview));
  const [cap] = scoped;
  const [audit] = audits;
  assert(run.registryVersion === registry.registryVersion && scoped.length === 1 && audits.length === 1 && editorialReplay(run,audit) &&
    cap.independentVerification.includes(run.watchId), 'Prospective registry requires one registered independent editorial review');
  const sources = cap.sources.filter(source => source.exactReview);
  const families = cap.claimFamilies.filter(family => family.sourceIds.some(id => sources.some(source => source.id === id)));
  const [family] = families;
  const row = run.coverage.find(row => row.capabilityId === cap.id);
  const [assessment] = row?.assessments || [];
  const approval = audit.editorialAssessment;
  assert(registry.activation === 'pending-first-executions' && families.length === 1 &&
    family.sourceIds.length === sources.length && row?.disposition === 'deferred' && row.assessments.length === 1 &&
    assessment.claimId === family.id && assessment.outcome === 'changed' && approval?.disposition === 'approved' &&
    timestamp(approval.assessedAt) && compareInstants(approval.assessedAt,assessment.assessedAt) === 0 &&
    compareInstants(row.assessedAt,assessment.assessedAt) === 0 &&
    compareInstants(assessment.assessedAt,run.execution.workStartedAt) >= 0 &&
    run.coverage.every(other => other === row || (!successful.has(other.disposition) && !other.assessments.length &&
      !other.readerReview && !other.additionalReaderReviews?.length)), 'Prospective registry requires approval of exactly one changed claim');
  const file = 'content/datasets/' + family.dataset + '.json';
  assert(/^[a-f0-9]{40}$/.test(approval.engineeringBase || '') &&
    execFileSync('git',['merge-base',approval.engineeringBase,'HEAD'],{cwd:root,encoding:'utf8'}).trim() === approval.engineeringBase &&
    execFileSync('git',['show',approval.engineeringBase + ':' + file],{cwd:root}).equals(retained ? retained.approved : fs.readFileSync(path.join(root,file))),
  'Editorial approval must bind the exact engineering dataset');
  const checks = audit.sourceChecks?.[cap.id];
  assert(Array.isArray(checks) && checks.length === sources.length && sources.every(source => {
    const matching = checks.filter(check => check.id === source.id);
    const [check] = matching;
    const retrieval = row.retrievals.find(retrieval => retrieval.sourceId === source.id);
    return matching.length === 1 && check.url === source.url && check.section === source.section && check.outcome === 'retrieved' &&
      retrieval?.outcome === 'retrieved' && (check.attempts || []).some(attempt =>
        attempt.httpStatus === 200 && attempt.finalUrl === source.url && attempt.redirects === 0 &&
        !attempt.error && /^[a-f0-9]{64}$/.test(attempt.sha256 || '') && Number.isSafeInteger(attempt.bytes) && attempt.bytes > 0 &&
        timestamp(attempt.completedAt) && compareInstants(attempt.completedAt,retrieval.retrievedAt) === 0 &&
        compareInstants(attempt.completedAt,assessment.assessedAt) <= 0 &&
        Date.parse(run.recordedAt) - Date.parse(attempt.completedAt) <= cap.freshness.sourceCheckDays * 86400000);
  }), 'Prospective review requires fresh evidence from every exact source without redirects');
  validateReader(row,cap,{...run,execution:{startedAt:run.execution.workStartedAt}},
    retained ? retained.routes : read(root,'tools/export-verification/routes.json'),Date.parse(run.recordedAt));
  assert(sources.every(source => readerChecks(row).some(proof => proof.sourceId === source.id)),
    'Prospective review requires reader proof for every exact source');
}

function validateTaskOwner(run, root = process.cwd(), ledger) {
  if (run.execution?.taskId == null || (run.kind !== 'saved-task-execution' && !run.execution.workStartedAt)) return;
  const amendments = ledger || read(root, 'content/automation-amendments.json');
  const amendment = amendments.amendments.find(entry => entry.registryVersion === run.registryVersion);
  const owner = amendment?.savedTasks.find(task => task.id === run.watchId);
  assert(text(owner?.taskId) && run.execution.taskId === owner.taskId, 'Native task identity does not belong to ' + run.watchId);
}
// A scheduler attempt belongs to one saved task. Multiple receipts can document its progress.
function receiptPaths(run) {
  const e = run.execution || {};
  const at = e.startedAt || e.workStartedAt || run.workStartedAt;
  assert(timestamp(at) && ['saved-task-execution','implementation-review'].includes(run.kind), 'Supply the actual review start and kind');
  const key = e.schedulerRunId || run.runId;
  assert(text(key) && /^[a-z0-9-]+$/.test(run.watchId), 'Supply this watch and its own attempt or review ID');
  // Native retries can expose the same ID with a different precise start.
  const instant = [Date.parse(at),(at.match(/\.(\d+)/)?.[1] || '').padEnd(9,'0')];
  const hash = createHash('sha256').update(JSON.stringify([run.watchId,run.kind,key,instant])).digest('hex');
  const prefix = 'docs/audits/'+dayOf(at)+'-'+run.watchId+'-review-'+(parseInt(hash.slice(0,12),16)+1);
  const source = prefix+'-sources.json';
  assert(native.watchFor(source) === run.watchId, 'Unknown source owner');
  return {source,coverage:prefix+'-coverage.json'};
}
function sameReceiptIdentity(prior, run) {
  const before = prior.execution || {}, after = run.execution || {};
  return prior.watchId === run.watchId && prior.kind === run.kind && prior.runId === run.runId &&
    ['taskId','schedulerRunId'].every(key => !before[key] || before[key] === after[key]) &&
    ['startedAt','workStartedAt'].every(key => !before[key] || sameAttemptStart(before[key],after[key]));
}
function preserveReceiptIdentity(prior, run, file, retained) {
  // A merge may give a colliding branch receipt its own path. The original identity
  // must still resolve to a separately validated receipt in the resulting tree.
  assert(sameReceiptIdentity(prior,run) || (retained && sameReceiptIdentity(prior,retained)),
    'Receipt path belongs to another review or attempt: '+file+'. Keep both and use --paths for the new one.');
}
function bindSchedulerAttempt(owners, run) {
  const {taskId, schedulerRunId} = run.execution || {};
  if (run.kind !== 'saved-task-execution' || !schedulerRunId) return;
  assert(text(taskId), 'Native attempt requires its saved task identity');
  const previous = owners.get(schedulerRunId);
  assert(!previous || previous === taskId, 'Scheduler attempt is claimed by different saved tasks: ' + schedulerRunId);
  owners.set(schedulerRunId, taskId);
}
function check(root = process.cwd()) {
  const registry = validateRegistry(read(root, 'content/automation-coverage.json'), root);
  const ledger = validateAmendments(read(root, 'content/automation-amendments.json'), registry, root);
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').filter(Boolean);
  const parents = git(['rev-list', '--parents', '-n', '1', 'HEAD'])[0].split(/\s+/).slice(1);
  for (const revision of ['HEAD', ...parents]) for (const file of git(['ls-tree', '-r', '--name-only', revision, 'docs/audits']).filter(f => f.endsWith('-coverage.json'))) assert(fs.existsSync(path.join(root, file)), 'Do not delete coverage history: ' + file);
  const candidates = new Set([...git(['ls-files', 'docs/audits/*-coverage.json']), ...git(['ls-files', '--others', '--exclude-standard', 'docs/audits/*-coverage.json'])]);
  const archives = history.inventory(root,candidates,registry.registryVersion);
  const entries = [...candidates].map(file => [file,read(root,file)]);
  const retained = new Map(entries.map(([,run]) => [run.runId,run]));
  for (const revision of ['HEAD', ...parents]) {
    for (const file of git(['diff','--name-only','--no-renames','--diff-filter=M',revision,'--','docs/audits/*-coverage.json'])) {
      const previous = JSON.parse(execFileSync('git',['show',revision+':'+file],{cwd:root,encoding:'utf8'}));
      preserveReceiptIdentity(previous,read(root,file),file,retained.get(previous.runId));
    }
  }
  const owners = new Map();
  const readerArtifacts = new Map();
  const results = entries.map(([file,run]) => {
    const result = validateRun(run, registry, root);
    validateTaskOwner(run, root, ledger);
    bindSchedulerAttempt(owners, run);
    let boundAttempt = false;
    for (const binding of run.auditBindings || []) {
      assert(native.watchFor(binding.file) === run.watchId, 'Source audit belongs to a different watch: ' + file);
      const audit = read(root, binding.file);
      if (audit.automationCoverage?.runFile === file) {
        assert(binding.reviewDigest === native.reviewDigest(audit), 'Coverage is not bound to the actual review: ' + file);
        validateBoundExecution(run, audit);
        if (run.kind === 'saved-task-execution' && run.execution?.schedulerRunId && run.execution.taskId === audit.execution?.taskId &&
            run.execution.schedulerRunId === audit.execution.schedulerRunId && sameAttemptStart(run.execution.startedAt,audit.execution.startedAt)) boundAttempt = true;
      }
    }
    const contract = resolveRegistry(run.registryVersion, registry, root);
    if (contract.capabilities.some(cap => cap.sources.some(source => source.exactReview))) {
      const audits = (run.auditBindings || []).map(binding => {
        const audit = read(root, binding.file);
        assert(audit.automationCoverage?.runFile === file, 'Prospective editorial audit does not bind its coverage receipt');
        return audit;
      });
      const archived = archives.find(record => record.summary.file === file);
      if (archived) {
        assert(JSON.stringify(archived.run) === JSON.stringify(run) &&
          JSON.stringify(archived.audit) === JSON.stringify(audits[0]) &&
          JSON.stringify(archived.registry) === JSON.stringify(contract), 'Retained assessment changed during validation');
        validateEditorial(run, contract, audits, root, archived);
      } else validateProspectiveEditorialReview(run, contract, audits, root);
    }
    return { file, ...result, boundAttempt, ownerReaderTimes:boundAttempt ? ownerReaderTimes(root,run,registry,readerArtifacts) : {} };
  });
  assert(new Set(results.map(row => row.runId)).size === results.length, 'Duplicate public coverage run ID across receipt files');
  // Match the native-feed changed-review gate; historical unchanged runs do not
  // acquire a retrospective assessment or an invented task execution.
  const snapshots = new Set([...git(['ls-files', 'content/automation-registries/*.json']), ...git(['ls-files', '--others', '--exclude-standard', 'content/automation-registries/*.json'])]);
  assert(snapshots.has('content/automation-registries/' + registry.registryVersion + '.json'), 'Current registry needs an immutable version snapshot');
  for (const file of snapshots) {
    const snapshot = read(root, file);
    assert(file === 'content/automation-registries/' + snapshot.registryVersion + '.json', 'Registry snapshot identity mismatch');
    validateRegistry(snapshot, root, snapshot.registryVersion !== registry.registryVersion);
    // Activation is an operational state verified against the amendment ledger
    // above. It can advance without inventing another contract version/run cycle.
    if (snapshot.registryVersion === registry.registryVersion) assert(registryContract(snapshot) === registryContract(registry), 'Registry changes require a new version and snapshot');
    for (const revision of ['HEAD', ...parents]) {
      let previous;
      try { previous = execFileSync('git', ['show', revision + ':' + file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { continue; }
      assert(previous === fs.readFileSync(path.join(root, file), 'utf8'), 'Registry snapshot is immutable: ' + file);
    }
  }
  for (const revision of ['HEAD', ...parents]) for (const file of git(['ls-tree', '-r', '--name-only', revision, 'content/automation-registries'])) assert(snapshots.has(file), 'Do not delete registry history: ' + file);
  const changed = new Set([...git(['diff', '--name-only', 'HEAD']), ...git(['ls-files', '--others', '--exclude-standard'])]);
  for (const parent of parents) git(['diff', '--name-only', parent, 'HEAD']).forEach(f => changed.add(f));
  for (const file of [...changed].filter(f => registry.capabilities.some(c => c.participatingWatches.includes(native.watchFor(f))))) {
    assert(fs.existsSync(path.join(root, file)), 'Do not delete watch history: ' + file);
    const audit = read(root, file);
    const reviewChanged = ['HEAD', ...parents].some(rev => {
      try { return native.reviewDigest(JSON.parse(execFileSync('git', ['show', rev + ':' + file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))) !== native.reviewDigest(audit); }
      catch { return true; }
    });
    if (!reviewChanged) continue;
    // The expanded ES/CSP binding rule applies to new reviews. Preserve their
    // pre-repair audit inputs without inventing a retrospective task execution.
    if (!['version-release-watch', 'version-guidance-audit'].includes(native.watchFor(file))) {
      try {
        const baseline = JSON.parse(execFileSync('git', ['show', '52375081184ae679779fbce57969e20fc588af88:' + file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
        if (native.reviewDigest(baseline) === native.reviewDigest(audit)) continue;
      } catch {}
    }
    const binding = audit.automationCoverage;
    assert(binding && candidates.has(binding.runFile), 'Changed watch review lacks mandatory coverage: ' + file);
    const run = read(root, binding.runFile);
    assert((run.kind === 'saved-task-execution' || editorialReplay(run, audit)) && run.watchId === native.watchFor(file) && run.auditBindings?.some(b => b.file === file && b.reviewDigest === native.reviewDigest(audit)), 'Watch coverage is not bound to the actual review: ' + file);
  }
  const editorial = archives.length ? history.reviewStatus(root) : {pending:[],assessment:null};
  return { registryVersion: registry.registryVersion, activation: registry.activation, runs: results,
    retainedAssessments:archives.map(a => a.summary), independentReviewPending:editorial.pending,
    qualifiedEditorialReview:editorial.assessment };
}
module.exports = { receiptPaths, preserveReceiptIdentity, bindSchedulerAttempt, editorialReplay, statuses, clocks, pointer, mappedSource, reviewDigest, resolveRegistry, registryForDay, validateRegistry, validateRun, validateAmendments, validateBoundExecution, validateProspectiveEditorialReview, validateTaskOwner, check };
