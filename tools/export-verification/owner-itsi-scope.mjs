// Narrow the Release PR preview only when exact Git inputs prove an ITSI-only editorial correction.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {isDeepStrictEqual} from 'node:util';

const require = createRequire(import.meta.url);
const coverage = require('../../scripts/lib/automation-coverage.cjs');
const native = require('../../scripts/lib/native-issue-feed.cjs');
const {validateReader} = require('../../scripts/lib/reader-review.cjs');
const {compareInstants} = require('../../scripts/lib/task-runtime.cjs');
const {model} = require('../../scripts/advisor-maintenance.cjs');

const watch = 'version-release-watch';
const goal = 'itsi-versions';
const capabilityId = 'advisor.itsi-versions';
const claimId = 'ai-itsi-subagent';
const guidanceFile = 'content/datasets/guidance.json';
const admissionFile = 'content/advisor-admission.json';
const derived = new Set([guidanceFile,admissionFile,'content/publication.json','dist/guidance-data.js',
  'dist/advisor-admission.js','dist/content-bundle.json','dist/content-manifest.json','dist/content-revision.js']);
// The rehearsed #435 → #436 → #432 carrier tree is the only supported prefix
// for the initial consolidated PR. Along that prefix allow only owner gate
// tooling, its narrow tests, and the operating note before the review commit.
const rehearsedCarrier = '31146d1ab7a34b143331aebaf4bebd7a4ed8b226';
const ownerGatePaths = new Set(['.github/workflows/owner-review.yml','docs/daily-surface-reviews.md',
  'tests/owner-itsi-source-scope.test.cjs','tools/export-verification/owner-handoff.mjs',
  'tools/export-verification/owner-itsi-scope.mjs','tools/export-verification/owner-sources.mjs']);

function changedPaths(git, base, head) {
  return git('diff','--no-renames','--name-only','-z',base,head).toString().split('\0').filter(Boolean);
}

function requireEditorialDelta(git, comparison, head, changes, file, auditFile, engineeringBase) {
  const isEditorial = path => path === file || path === auditFile || derived.has(path);
  if (changes.every(isEditorial)) return;
  assert(/^[0-9a-f]{40}$/.test(engineeringBase || '') &&
    git('merge-base',comparison,engineeringBase).toString().trim() === comparison &&
    git('merge-base',engineeringBase,head).toString().trim() === engineeringBase,
  'The consolidated ITSI editorial change needs an exact engineering ancestor');
  const ancestor = git('log','--first-parent','--format=%H %T',comparison+'..'+engineeringBase)
    .toString().trim().split('\n').map(line => line.split(' ')).find(([,tree]) => tree === rehearsedCarrier)?.[0];
  assert(ancestor && changedPaths(git,ancestor,engineeringBase).every(path => ownerGatePaths.has(path)) &&
    changedPaths(git,engineeringBase,head).every(isEditorial),
  'ITSI editorial scope overlaps other candidate changes');
}

export function itsiSourceRequirements(registry, guidance, admission) {
  const admitted = admission.claims.find(claim => claim.id === claimId);
  const ids = admitted?.sources;
  const cap = registry.capabilities.find(cap => cap.id === capabilityId && cap.primaryOwner === watch && cap.mandatory);
  const family = cap?.claimFamilies.find(family => family.id === claimId);
  assert(admission.goals[goal]?.includes(claimId) && ids?.length === 3 && new Set(ids).size === 3 &&
    family?.sourceIds.length && family.sourceIds.every(id => ids.includes(id)), 'Uncertain ITSI claim source mapping');
  const assigned = registry.capabilities.filter(cap => cap.mandatory && cap.primaryOwner === watch);
  const sources = ids.map(sourceId => {
    const source = guidance.sources[sourceId];
    const registered = cap.sources.find(source => source.id === sourceId);
    assert(source?.url && (registered?.section || source.section) &&
      assigned.every(cap => cap.sources.every(other => other.id !== sourceId || other.url === source.url)),
    'Uncertain ITSI source identity: ' + sourceId);
    return {url:source.url,capabilityId,sourceId,section:registered?.section || source.section};
  });
  assert(new Set(sources.map(source => source.url)).size === sources.length, 'Ambiguous ITSI source overlap');
  return sources;
}

function withoutScope(input, key) {
  const copy = structuredClone(input);
  if (copy[key]) {
    delete copy[key][goal];
    if (!Object.keys(copy[key]).length) delete copy[key];
  }
  return copy;
}

export function hasSourceProvenance(audit, pin, source) {
  const rows = audit.sourceChecks?.[capabilityId];
  if (!Array.isArray(rows)) return false;
  const matches = rows.filter(row => row.id === pin.id && row.url === pin.url);
  return matches.length === 1 && matches[0].section === source.section && matches[0].outcome === 'retrieved' &&
    matches[0].attempts?.some(attempt => attempt.httpStatus === 200 && attempt.finalUrl === pin.url &&
      compareInstants(attempt.completedAt,pin.checkedAt) === 0 && /^[a-f0-9]{64}$/.test(attempt.sha256) &&
      Number.isSafeInteger(attempt.bytes) && attempt.bytes > 0 && !attempt.error);
}

export function itsiEditorialScope(watchId, base, head) {
  if (watchId !== watch || !base) return null;
  assert([base,head].every(sha => /^[a-f0-9]{40}$/.test(sha)), 'Exact ITSI comparison commits required');
  const git = (...args) => execFileSync('git',args,{maxBuffer:32*1024*1024});
  const comparison = git('merge-base',base,head).toString().trim();
  const changes = changedPaths(git,comparison,head);
  if (!changes.includes(guidanceFile) && !changes.includes(admissionFile)) return null;
  const readBytes = file => git('show',head+':'+file);
  const read = file => JSON.parse(readBytes(file));
  const before = file => JSON.parse(git('show',comparison+':'+file));
  const guidance = read(guidanceFile), oldGuidance = before(guidanceFile);
  const admission = read(admissionFile), oldAdmission = before(admissionFile);
  const review = guidance.advisorScopedReviews?.[goal];
  const pin = admission.scopedReviewDigests?.[goal];
  if (isDeepStrictEqual(review,oldGuidance.advisorScopedReviews?.[goal]) &&
      pin === oldAdmission.scopedReviewDigests?.[goal]) return null;

  assert(isDeepStrictEqual(withoutScope(guidance,'advisorScopedReviews'),withoutScope(oldGuidance,'advisorScopedReviews')) &&
    isDeepStrictEqual(withoutScope(admission,'scopedReviewDigests'),withoutScope(oldAdmission,'scopedReviewDigests')),
  'ITSI scoped review overlaps other guidance or admission changes');
  const runtime = model(readBytes).VersionCompassAdvisor.review(goal);
  assert(runtime.ok && runtime.itsiReview, 'ITSI scoped review is missing, stale, altered or unaccepted');
  const files = changes.filter(file => /^docs\/audits\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+-coverage\.json$/.test(file));
  assert(files.length === 1, 'ITSI scoped review requires exactly one bound editorial coverage receipt');
  const [file] = files, run = read(file);
  const registry = read('content/automation-coverage.json');
  coverage.validateRun(run,registry);
  coverage.validateTaskOwner(run);
  const cap = registry.capabilities.find(cap => cap.id === capabilityId && cap.primaryOwner === watch);
  assert(cap && [watch,...cap.independentVerification].includes(run.watchId) &&
    run.registryVersion === registry.registryVersion && run.auditBindings?.length === 1,
    'ITSI scoped review requires its exact registered editorial source audit');
  const [binding] = run.auditBindings;
  assert(native.watchFor(binding.file) === run.watchId, 'Wrong ITSI source audit owner');
  const audit = read(binding.file);
  assert(audit.automationCoverage?.runFile === file && native.reviewDigest(audit) === binding.reviewDigest &&
    coverage.editorialReplay(run,audit), 'ITSI source audit lacks exact editorial provenance');
  assert(changes.includes(binding.file), 'ITSI scoped review requires its changed bound source audit');
  requireEditorialDelta(git,comparison,head,changes,file,binding.file,audit.editorialAssessment?.engineeringBase);
  const row = run.coverage.find(row => row.capabilityId === capabilityId);
  assert(row && compareInstants(row.assessedAt,review.reviewedAt) === 0 &&
    row.assessments.some(a => a.claimId === claimId && a.outcome !== 'unable-to-verify' &&
      compareInstants(a.assessedAt,review.reviewedAt) === 0), 'ITSI coverage does not bind the approved claim time');
  assert(run.coverage.every(row => row.capabilityId === capabilityId ||
    (!['changed','assessed-no-change'].includes(row.disposition) && !row.readerReview && !row.additionalReaderReviews?.length &&
    row.assessments.every(a => a.claimId === claimId || a.outcome === 'unable-to-verify'))),
  'ITSI editorial review overlaps other active claims or reader checks');
  if (row.readerReview || row.additionalReaderReviews?.length) {
    validateReader(row,cap,{...run,execution:{startedAt:run.execution.workStartedAt}},
      read('tools/export-verification/routes.json'),Date.parse(run.recordedAt));
  }
  const sources = itsiSourceRequirements(registry,guidance,admission);
  assert(sources.every(source => {
    const pin = review.sourceChecks.find(pin => pin.id === source.sourceId);
    if (!pin || pin.url !== source.url || !hasSourceProvenance(audit,pin,source)) return false;
    return !cap.sources.some(source => source.id === pin.id) ||
      row.retrievals.some(retrieval => retrieval.sourceId === pin.id && retrieval.outcome === 'retrieved' &&
        compareInstants(retrieval.retrievedAt,pin.checkedAt) === 0);
  }), 'ITSI scoped source provenance is missing or differs from the accepted input');
  return {capabilityId,sources,receiptFile:file,reviewWatchId:run.watchId};
}
