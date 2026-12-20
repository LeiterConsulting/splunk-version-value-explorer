const fs = require('node:fs');
const { model } = require('../advisor-maintenance.cjs');
const { reviewDigest, validateTaskOwner } = require('./automation-coverage.cjs');
const native = require('./native-issue-feed.cjs');
const { dayOf } = require('./reader-review.cjs');
const { sameAttemptStart } = require('./task-runtime.cjs');

// The public exception covers only the two registered Advisor peer displays.
const scopes = [
  { capabilityId:'advisor.agent-mode', routeId:'advisor-agent-gap', goal:'agent-mode', owner:'version-release-watch' },
  { capabilityId:'advisor.soc-workflow', routeId:'advisor-conflict', goal:'soc-workflow', owner:'es-editions-watch' },
];
const receiptName = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+-coverage\.json$/;
const isoDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const dayMs = 86400000;

function boundToSource(run, file, read) {
  const execution = run.execution;
  if (!execution.taskId || !execution.schedulerRunId || run.reviewDigest !== reviewDigest(run) ||
      !run.auditBindings?.length) return false;
  validateTaskOwner(run, undefined, read('content/automation-amendments.json'));
  return run.auditBindings.every(binding => {
    if (native.watchFor(binding.file) !== run.watchId) return false;
    const audit = read(binding.file);
    return audit.automationCoverage?.runFile === file && binding.reviewDigest === native.reviewDigest(audit) &&
      execution.taskId === audit.execution?.taskId && execution.schedulerRunId === audit.execution?.schedulerRunId &&
      sameAttemptStart(execution.startedAt, audit.execution?.startedAt);
  });
}

// Resolve the exception from exact selected bytes. A bad newest receipt never
// falls back to an earlier deferral. Daily section dispositions stay untouched.
function publicReaderDeferrals(inventory, checkedAt, {
  readBytes = file => fs.readFileSync(file), list = dir => fs.readdirSync(dir),
} = {}) {
  const at = Date.parse(checkedAt);
  if (!Number.isFinite(at)) return new Map();
  const read = file => JSON.parse(readBytes(file));
  const dir = 'docs/audits';
  const records = list(dir).filter(name => name.endsWith('-coverage.json')).map(name => {
    const file = dir + '/' + name;
    return { name, file, run:read(file) };
  });
  const routes = read('tools/export-verification/routes.json');
  const registry = read('content/automation-coverage.json');
  const advisor = model(readBytes).VersionCompassAdvisor;
  const result = new Map();
  for (const scope of scopes) {
    const { capabilityId, routeId, goal, owner } = scope;
    const cap = registry.capabilities.find(row => row.id === capabilityId && row.mandatory && row.primaryOwner === owner);
    const route = routes.find(row => row.id === routeId);
    if (!Number.isInteger(cap?.freshness?.sourceCheckDays) || route?.query !== 'view=advisor&goal=' + goal) continue;

    const proofs = inventory.proofs.filter(proof => proof.routeId === routeId);
    if (!proofs.length || proofs.some(proof => proof.capabilityId !== capabilityId || proof.candidateOnly)) continue;
    const startOf = ({run}) => Date.parse(run.execution?.startedAt || run.recordedAt);
    const primary = records.filter(({run}) => run.watchId === owner && run.kind === 'saved-task-execution' &&
      run.coverage.some(row => row.capabilityId === capabilityId))
      .sort((a,b) => startOf(b) - startOf(a));
    if (!primary.length || primary.some(entry => !Number.isFinite(startOf(entry)))) continue;
    const [{ name, file, run }] = primary;
    const started = Date.parse(run.execution?.startedAt), recorded = Date.parse(run.recordedAt);
    if (!receiptName.test(name) || !(started <= recorded && recorded <= at) ||
        (primary[1] && startOf(primary[1]) === started)) continue;
    const rows = run.coverage.filter(row => row.capabilityId === capabilityId);
    if (rows.length !== 1) continue;
    const [row] = rows;
    const followUpReviewBy = row.followUp?.reviewBy;
    const recordedDay = dayOf(run.recordedAt);
    if (run.schemaVersion !== 1 || row.disposition !== 'deferred' || row.readerReview || row.additionalReaderReviews?.length ||
        (!Array.isArray(row.assessments) || row.assessments.some(assessment => assessment.outcome === 'changed')) ||
        row.followUp?.owner !== owner || !row.followUp.action?.trim() || !isoDay(followUpReviewBy) ||
        followUpReviewBy >= dayOf(checkedAt) || followUpReviewBy < recordedDay ||
        Date.parse(followUpReviewBy) - Date.parse(recordedDay) > 2 * dayMs) continue;

    // Current affirmative evidence (including an independent editorial review)
    // cannot be displaced by a pause, even if the latest primary row deferred.
    const firstDay = dayOf(run.execution.startedAt);
    const active = stamp => dayOf(stamp) >= firstDay || at - Date.parse(stamp) <= cap.freshness.sourceCheckDays * dayMs;
    if (proofs.some(proof => !Number.isFinite(Date.parse(proof.checkedAt)) || active(proof.checkedAt))) continue;
    if (records.some(({run:other}) => cap.independentVerification.includes(other.watchId) &&
        Number.isFinite(Date.parse(other.recordedAt)) && active(other.recordedAt) &&
        other.coverage.some(assessment => assessment.capabilityId === capabilityId &&
          (assessment.readerReview || assessment.additionalReaderReviews?.length || assessment.disposition === 'changed')))) continue;

    try { if (!boundToSource(run, file, read)) continue; }
    catch { continue; }

    const brief = advisor.evaluate({goal}, {now:checkedAt});
    const { status, due, day, checked, assessed } = brief.review;
    if (status !== 'overdue' || !isoDay(due) || due >= day) continue;
    const deferral = { ...scope, receipt:file, receiptDigest:run.reviewDigest, sourceAudits:run.auditBindings.map(binding => binding.file),
      recordedAt:run.recordedAt, followUpReviewBy, reviewDue:due,
      sourceChecks:Array.from(checked), claimAssessments:Array.from(assessed) };
    result.set(routeId, { deferral, brief });
  }
  return result;
}

module.exports = { publicReaderDeferrals };
