import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';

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
  assert(route && proof.routeId===route && p.goal===goal && p.owner===owner && p.next===next &&
    isoDay(p.expires) && p.expires >= ET.format(now) && receiptPath.test(p.receipt),
    'Unrecognized or expired scoped Advisor pause');
}
export function ownerPause(template, latest, now = new Date()) {
  const [routeId, goal, owner, next] = scoped[template.capabilityId] ?? [];
  if (!routeId || template.routeId !== routeId || !latest?.bound || latest.watchId !== owner) return null;
  const {row, recordedAt} = latest, {followUp} = row;
  if (row.capabilityId !== template.capabilityId || row.disposition !== 'deferred' ||
      row.readerReview || row.additionalReaderReviews?.length ||
      followUp?.owner !== owner || !followUp.action?.trim() || !isoDay(followUp.reviewBy) ||
      !Number.isFinite(Date.parse(recordedAt)) || Date.parse(recordedAt) > +now) return null;
  const date = ET.format(new Date(recordedAt)), today = ET.format(now);
  if (followUp.reviewBy < today || followUp.reviewBy < date ||
      Date.parse(followUp.reviewBy)-Date.parse(date) > maxAgeDays * 86400000) return null;
  const p={goal, owner, next, expires:followUp.reviewBy, receipt:latest.file};
  validatePauseShape(template,p,now);
  return p;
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
// reader assertion. The newer bound deferral owns current availability, but
// must not swallow a different claim, source, answer, or same-day obligation.
export function obsoletePauseDuplicate(question, recordedAt, registered, latest) {
  const old = Date.parse(recordedAt);
  if (!latest || !Number.isFinite(old) || !(old < latest.time) ||
      !(ET.format(new Date(old)) < ET.format(new Date(latest.time)))) return false;
  const shape = q => [
    q.capabilityId,q.routeId,q.region,q.question,q.sourceId,q.claimIds,q.answer,
    q.reportAnswer,q.additionalCitationUrls
  ];
  return !!registered.pause && isDeepStrictEqual(shape(question),shape(registered));
}
