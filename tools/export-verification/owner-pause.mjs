import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import taskRuntime from '../../scripts/lib/task-runtime.cjs';

const {sameAttemptStart} = taskRuntime;

// Only these versioned Advisor decisions have a fail-closed reader contract.
// A pause is delivery evidence for this query, never fresh source coverage.
const scoped = {
  'advisor.agent-mode': ['advisor-agent-gap', 'agent-mode', 'version-release-watch', 'Model Runtime policy'],
  'advisor.itsi-versions': ['advisor-prerequisites', 'itsi-versions', 'version-release-watch', 'Splunk MCP Server versions'],
  'advisor.soc-workflow': ['advisor-conflict', 'soc-workflow', 'es-editions-watch', 'Verify component access and any SOAR pairing']
};
const ET = new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York'});
const isoDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
const maxAgeDays = 2;
const receiptPath = /^docs\/audits\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+-coverage\.json$/;
export function validatePauseShape(proof,p,now=new Date()) {
  const [route,goal,owner,next] = scoped[proof.capabilityId] ?? [];
  const overdue = p.expires < ET.format(now);
  assert(route && proof.routeId===route && p.goal===goal && p.owner===owner && p.next===next &&
    isoDay(p.expires) && p.overdue === (overdue ? true : undefined) && receiptPath.test(p.receipt),
    'Unrecognized scoped Advisor pause or incorrect follow-up status');
}
export function ownerPause(template, latest, now = new Date()) {
  const [routeId, goal, owner, next] = scoped[template.capabilityId] ?? [];
  if (!routeId || template.routeId !== routeId || !latest?.bound || latest.watchId !== owner) return null;
  const {row, recordedAt} = latest, {followUp} = row;
  if (row.capabilityId !== template.capabilityId || row.disposition !== 'deferred' ||
      row.readerReview || row.additionalReaderReviews?.length ||
      row.assessments?.some(assessment => assessment.outcome === 'changed') ||
      followUp?.owner !== owner || !followUp.action?.trim() || !isoDay(followUp.reviewBy) ||
      !Number.isFinite(Date.parse(recordedAt)) || Date.parse(recordedAt) > +now) return null;
  const date = ET.format(new Date(recordedAt)), today = ET.format(now);
  if (followUp.reviewBy < date ||
      Date.parse(followUp.reviewBy)-Date.parse(date) > maxAgeDays * 86400000) return null;
  const p={goal, owner, next, expires:followUp.reviewBy, receipt:latest.file};
  if (p.expires < today) p.overdue = true;
  validatePauseShape(template,p,now);
  return p;
}
// Resolve missed follow-ups only from the same two scopes, complete source
// bindings and historical dates already eligible for a public deferral.
// This function reads local files only. Candidate pauses stay loopback-only.
export async function overdueEvidence(proof, due) {
  const {default:{inventory}} = await import('../../scripts/lib/reader-review.cjs');
  const {default:{publicReaderDeferrals}} = await import('../../scripts/lib/public-reader-deferrals.cjs');
  const {default:fs} = await import('node:fs');
  const root = new URL('../../',import.meta.url);
  const files = {readBytes:file => fs.readFileSync(new URL(file,root)),list:dir => fs.readdirSync(new URL(dir,root))};
  const selected = inventory(undefined,files);
  const plan = publicReaderDeferrals(selected,new Date().toISOString(),files).get(proof.routeId);
  const d = plan?.deferral, {pause} = proof;
  assert(d && d.capabilityId === proof.capabilityId && d.receipt === pause.receipt &&
    d.goal === pause.goal && d.owner === pause.owner && d.followUpReviewBy === pause.expires &&
    due === 'Advisor’s review was due by '+d.reviewDue+' (UTC date).',
    'Overdue pause differs from the current source-bound deferral');
  return ['Recorded source checks '+d.sourceChecks.join(', '),
    'Recorded claim / section assessments '+d.claimAssessments.join(', ')];
}

export async function verifyPause(page, pause) {
  // Independently read the admission result instead of expecting a generic
  // pause for any exception, data drift or missing source.
  const actual = await page.evaluate(goal => {
    const a = window.VersionCompassAdvisor;
    const r = a.review(goal);
    return {status:r.status, due:r.due, day:r.day, title:a.definition(goal).title,
      outcome:document.querySelector('#advisor-result .advisor-result')?.dataset.outcome};
  }, pause.goal);
  assert.equal(actual.outcome, 'needs_review');
  assert.equal(actual.status, 'overdue', 'Only an otherwise intact, overdue admission may defer');
  assert(isoDay(actual.due) && actual.due < actual.day, 'Missing original review deadline');
  return {title:actual.title+' is paused', due:'Advisor’s review was due by '+actual.due+' (UTC date).',
    next:pause.next, none:'No current recommendation is available for this decision.'};
}

// A combined handoff can include yesterday's copy of the same registered
// reader assertion. A reused scheduler ID can also carry an older, bound
// deferred obligation. Neither case may swallow a distinct question,
// completed review, or a different same-day run.
export function obsoletePauseDuplicate(question, recordedAt, registered, latest, prior) {
  const old = Date.parse(recordedAt);
  if (!latest?.bound || !Number.isFinite(old) || !(old < latest.time)) return false;
  // An overdue follow-up can describe the current safe screen, but cannot
  // supersede an affirmative assertion from a historical receipt.
  if (registered.pause?.overdue) return false;
  const priorDay = ET.format(new Date(old)) < ET.format(new Date(latest.time));
  const a = Date.parse(prior?.startedAt), b = Date.parse(latest.startedAt);
  const retry = prior?.bound && prior.disposition === 'deferred' &&
    prior.watchId === latest.watchId && prior.taskId && prior.taskId === latest.taskId &&
    prior.runId && prior.runId === latest.runId &&
    Number.isFinite(a) && Number.isFinite(b) && a < b && a <= old && b >= old && b <= latest.time &&
    !sameAttemptStart(prior.startedAt,latest.startedAt);
  if (!priorDay && !retry) return false;
  const shape = q => [
    q.capabilityId,q.routeId,q.region,q.question,q.sourceId,q.claimIds,q.answer,
    q.reportAnswer,q.additionalCitationUrls
  ];
  return !!registered.pause && isDeepStrictEqual(shape(question),shape(registered));
}
