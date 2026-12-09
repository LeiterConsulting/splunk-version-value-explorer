const test = require('node:test');
const assert = require('node:assert/strict');
const { withReviewedBaselines } = require('../scripts/lib/reviewed-task-baselines.cjs');
const D = 'sha256:' + 'a'.repeat(64);
const E = 'sha256:' + 'b'.repeat(64);
const earlier = '2026-12-04T19:30:00.125Z';
const first = '2026-12-04T19:31:00.012900Z';
const second = '2026-12-04T19:31:00.012901Z';
const later = '2026-12-04T19:31:00.012902Z';
const watch = { id: 'release', taskId: 'watch1', configurationHistory: [
  { watchId: 'release', taskId: 'watch1', afterDigest: E, readbackAt: earlier },
] };
const role = { roleId: 'steward', taskId: 'role1', configuration: null };
const context = {
  registry: { registryVersion: '1.5.2' },
  ledger: { amendments: [{ registryVersion: '1.5.2', savedTasks: [watch] }] },
  operational: { roles: [role] },
  observedAt: later,
};
const read = observedAt => ({ observedAt, digest: D, updatedAt: earlier });
const entry = (id, taskId) => ({ id, taskId, first: read(first), second: read(second), callerOwnershipAtReadback: false });
const evidence = () => ({ schemaVersion: 1, registryVersion: '1.5.2', tasks: [entry('release', 'watch1'), entry('steward', 'role1')] });

test('reviewed baselines append dated owner history and establish only the requested role baseline', () => {
  const old = structuredClone(context);
  const next = withReviewedBaselines(evidence(), context);
  assert.deepEqual(context, old);
  const history = next.ledger.amendments[0].savedTasks[0].configurationHistory;
  assert.equal(history.length, 2);
  assert.deepEqual(history[0], watch.configurationHistory[0]);
  assert.deepEqual(history[1], { taskId:'watch1',watchId:'release',afterDigest:D,readbackAt:second,callerOwnershipAtReadback:false });
  assert.equal(next.operational.roles[0].configuration.afterDigest,D);
  assert.equal(next.operational.roles[0].configuration.readbackAt,second);
});

test('a previous snapshot cannot be requalified with a baseline from after that observation', () => {
  assert.deepEqual(withReviewedBaselines(evidence(), { ...context, observedAt:first }),
    { ledger: context.ledger, operational: context.operational });
});

test('rejects wrong ownership, duplicate rows and changes between the reads', () => {
  for (const alter of [
    e => { e.tasks[0].id='steward'; },
    e => { e.tasks[1]=e.tasks[0]; },
    e => { e.tasks[0].second.digest=E; },
    e => { e.tasks[0].second.observedAt=first; },
    e => { e.tasks[0].second.updatedAt=first; },
    e => { e.tasks[0].first.updatedAt=later; },
    e => { e.tasks[0].prompt='not an allowed evidence field'; },
    e => { e.registryVersion='1.5.1'; },
  ]) {
    const e=evidence(); alter(e); assert.throws(() => withReviewedBaselines(e,context));
  }
});

test('fails closed when independent and existing baselines conflict at the same instant', () => {
  const c=structuredClone(context);
  c.ledger.amendments[0].savedTasks[0].configurationHistory.push({ watchId:'release',taskId:'watch1',afterDigest:E,readbackAt:second });
  assert.throws(() => withReviewedBaselines(evidence(),c), /Conflicting/);
});

test('a declared predecessor contributes settings evidence only for an unchanged task map', () => {
 const input=structuredClone(context);
 input.registry={registryVersion:'1.5.3',readerReview:{registryTransition:{previousRegistryVersion:'1.5.2'}}};
 input.ledger.amendments.push({registryVersion:'1.5.3',savedTasks:structuredClone(input.ledger.amendments[0].savedTasks)});
 assert.doesNotThrow(()=>withReviewedBaselines(evidence(),input));
 const changed=structuredClone(input);
 changed.ledger.amendments.at(-1).savedTasks[0].taskId='other';
 assert.throws(()=>withReviewedBaselines(evidence(),changed),/Invalid reviewed configuration evidence envelope/);
});

test('mixed-day review uses the exact version or its immediate predecessor only', () => {
 const { selectReviewedBaselines: select } = require('../scripts/lib/reviewed-task-baselines.cjs');
 const old=evidence(), next={...evidence(),registryVersion:'1.5.4'};
 const reg=(registryVersion,previousRegistryVersion)=>({registryVersion,readerReview:{registryTransition:{previousRegistryVersion}}});
 assert.equal(select([old,next],reg('1.5.3','1.5.2')),old);
 assert.equal(select([old,next],reg('1.5.4','1.5.3')),next);
 assert.equal(select([old],reg('1.5.4','1.5.3')),null);
 assert.equal(select([next],reg('1.5.3','1.5.2')),null);
 assert.throws(()=>select([old,old],reg('1.5.4','1.5.3')),/duplicate/);
});
