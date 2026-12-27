'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateLedger,key}=require('../scripts/lib/issue-feed.cjs');
const example=require('../content/issue-feed-examples.json');

test('checks the actual snapshot even when the finding appears later in history',()=>{
  const ledger=structuredClone(example);
  const [initial,latest]=ledger.publications;
  const first=initial.recordKeys.shift();
  assert(latest.recordKeys.includes(first));
  assert.throws(()=>validateLedger(ledger),/Snapshot omits assessed finding/);
  initial.recordKeys.push(first);
  assert.equal(validateLedger(ledger),ledger);
  latest.recordKeys.splice(latest.recordKeys.indexOf(first),1);
  assert.throws(()=>validateLedger(ledger),/Snapshots must retain/);
});

test('comparisons search all dated revisions of the same assessment only',()=>{
  const ledger=structuredClone(example);
  const original=ledger.records[1],review=ledger.records[2];
  const later={...structuredClone(original),revision:2,assessedAt:'2026-10-02T11:00:00Z'};
  ledger.records.unshift(later);
  ledger.publications[1].recordKeys.push(key(later));
  assert.equal(validateLedger(ledger),ledger);
  review.assessedAt='2026-10-01T09:00:00Z';
  assert.throws(()=>validateLedger(ledger),/precede this review/);
  review.assessedAt='2026-10-02T10:00:00Z';
  later.findingId=ledger.records[4].findingId;
  assert.throws(()=>validateLedger(ledger),/cannot move between findings/);
});

test('unknown, self and foreign comparisons remain rejected without retaining state',()=>{
  const ledger=structuredClone(example),follow=ledger.records[2];
  for(const id of ['vcia-not-recorded',follow.assessmentId,ledger.records[4].assessmentId]){
    follow.comparedAssessmentIds=[id];
    assert.throws(()=>validateLedger(ledger),/Compared assessment/);
  }
  assert.equal(validateLedger(example),example);
});
