/* Read-only projection of unresolved primary-owner section reviews.
 * A section receipt has no product-issue ID; this is a review-evidence queue,
 * not a feature backlog, a proof of native completion, or a release gate. */
const { execFileSync } = require('node:child_process');
const { compareInstants } = require('./task-runtime.cjs');

const easternDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', dateStyle: 'short' });
const actualTime = v => compareInstants(v, v) === 0;
const dayOf = v => actualTime(v) ? easternDay.format(Date.parse(v)) : null;
const validDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && actualTime(v + 'T00:00:00Z');
const gap = new Set(['deferred', 'blocked', 'failed']);
const success = new Set(['changed', 'assessed-no-change']);
const reviewOwners = new Set(['version-release-watch', 'es-editions-watch', 'csp-fedramp-watch']);
const qualification = 'Primary-owner review evidence only. A matched scope assessment does not close a product issue, expand coverage, or prove native execution or delivery.';

// The coverage validator reads a checkout (including untracked candidates).
// Don't let any draft or locally modified evidence appear as admitted on main.
function admittedCheckout(main, root = process.cwd()) {
  if (typeof main !== 'string' || !/^[a-f0-9]{40}$/.test(main)) return false;
  const git = args => execFileSync('git', args, {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    env: {...process.env, GIT_NO_REPLACE_OBJECTS:'1'},
  }).trim();
  const evidence = ['docs/audits', 'content/automation-coverage.json', 'content/automation-amendments.json',
    'content/automation-registries', 'tools/export-verification/routes.json'];
  try {
    if (git(['rev-parse','HEAD']) !== main) return false;
    git(['diff','--quiet','--no-ext-diff','--no-textconv',main,'--',...evidence]);
    const untracked = git(['ls-files','--others','--exclude-standard','--',...evidence]);
    return !untracked;
  } catch {
    return false;
  }
}

// Compatible claim IDs protect known deferred scope across registry versions.
// Validate fresh actual clocks, not just a successful disposition or a retrieval.
function resolves(row, event, claimIds) {
  const { startedAt, cutoffAt, recordedAt } = event;
  const inAttempt = instant => actualTime(instant) &&
    compareInstants(instant, startedAt) >= 0 && compareInstants(instant, cutoffAt) <= 0 &&
    compareInstants(instant, recordedAt) <= 0;
  return success.has(row.disposition) && inAttempt(row.assessedAt) &&
    Array.isArray(row.assessments) && row.assessments.length > 0 &&
    [...claimIds].every(id => row.assessments.some(claim => claim.claimId === id)) &&
    row.assessments.every(claim => success.has(claim.outcome) && inAttempt(claim.assessedAt) &&
      compareInstants(claim.assessedAt, row.assessedAt) <= 0 &&
      Array.isArray(claim.sourceIds) && claim.sourceIds.length > 0 &&
      claim.sourceIds.every(id => row.retrievals?.some(r =>
        r.sourceId === id && r.outcome === 'retrieved' && inAttempt(r.retrievedAt) &&
        compareInstants(r.retrievedAt, claim.assessedAt) <= 0)));
}

function projectReviewFollowUps(registry, receipts, today, observedAt) {
  const primary = new Map(registry.capabilities.filter(c => c.mandatory && reviewOwners.has(c.primaryOwner))
    .map(c => [c.id, c.primaryOwner]));
  const groups = new Map();
  for (const { result, run } of receipts) {
    const startedAt = run.execution?.startedAt;
    const recordedAt = run.recordedAt;
    if (run.kind !== 'saved-task-execution' || !result.boundAttempt || !actualTime(startedAt) ||
      !actualTime(recordedAt) || compareInstants(startedAt, recordedAt) > 0 ||
      !actualTime(observedAt) || compareInstants(recordedAt, observedAt) > 0 ||
      dayOf(startedAt) > today || dayOf(recordedAt) > today) continue;
    const cutoffAt = run.execution.completedAt ?? recordedAt;
    for (const row of run.coverage) {
      if (primary.get(row.capabilityId) !== run.watchId) continue;
      const id = run.watchId + ':' + row.capabilityId;
      const list = groups.get(id) ?? [];
      list.push({ row, startedAt, recordedAt, cutoffAt, receipt: result.file, runId: run.runId });
      groups.set(id, list);
    }
  }
  const items = [];
  for (const [id, events] of groups) {
    let item, start, claimIds;
    // At tied starts prefer any reported gap over a successful row.
    events.sort((a,b) => compareInstants(a.startedAt,b.startedAt) ||
      Number(gap.has(a.row.disposition)) - Number(gap.has(b.row.disposition)) ||
      compareInstants(a.recordedAt,b.recordedAt) || a.receipt.localeCompare(b.receipt));
    for (const event of events) {
      const { row, startedAt, receipt, runId } = event;
      if (gap.has(row.disposition)) {
        const f = row.followUp;
        if (!validDay(f?.reviewBy)) continue;
        const evidence = { receipt, runId, attemptStartedAt: startedAt };
        if (!item) {
          start = startedAt;
          claimIds = new Set();
          item = { id, capabilityId: row.capabilityId, primaryOwner: primary.get(row.capabilityId),
            firstOpenedOn: dayOf(event.recordedAt), originalReviewBy: f.reviewBy, openingEvidence: evidence };
          items.push(item);
        }
        for (const claim of row.assessments ?? []) claimIds.add(claim.claimId);
        item.state = 'open';
        item.nextAction = { owner: f.owner, action: f.action, reviewBy: f.reviewBy };
        item.latestGap = { disposition: row.disposition, ...evidence };
        // A deferred attempt at a given instant cannot be resolved by
        // another receipt with that exact start (including a duplicated run).
        start = startedAt;
      } else if (item && compareInstants(startedAt, start) > 0 &&
        !events.some(other => gap.has(other.row.disposition) && compareInstants(other.startedAt, startedAt) === 0) &&
        resolves(row, event, claimIds)) {
        item.state = 'closed-by-scope-assessment';
        item.closure = { receipt, runId, attemptStartedAt: startedAt, assessedAt: row.assessedAt };
        item = undefined;
      }
    }
  }
  const openItems = items.filter(i => i.state === 'open').map(i => ({
    ...i, overdueDays: Math.max(0, (Date.parse(today) - Date.parse(i.originalReviewBy)) / 86400000),
    due: i.originalReviewBy < today ? 'overdue' : i.originalReviewBy === today ? 'due-today' : 'upcoming',
  })).sort((a,b) => a.originalReviewBy.localeCompare(b.originalReviewBy) || a.id.localeCompare(b.id));
  // Keep only the most recent closed episode for each scope in this report.
  const closed = new Map(items.filter(i => i.closure).map(i => [i.id, i]));
  return { status: 'observed', date: today, openItems, lastClosedByScope: [...closed.values()], qualification };
}

function reviewFollowUps({ main, registry, receipts, today, observedAt, root }) {
  if (!admittedCheckout(main, root)) return { status: 'unavailable', date: today,
    reason: 'Canonical main checkout or admitted evidence did not match', qualification };
  return { ...projectReviewFollowUps(registry, receipts, today, observedAt), mainCommit: main };
}

module.exports = { reviewFollowUps, projectReviewFollowUps, admittedCheckout };
