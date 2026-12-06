const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { reviewFollowUps, projectReviewFollowUps, admittedCheckout } = require('../scripts/lib/review-follow-ups.cjs');

const owner = 'version-release-watch';
const section = 'exact.identity', unrelated = 'prep11.operator';
const registry = { capabilities: [section, unrelated].map(id => ({ id, primaryOwner:owner, mandatory:true })) };
const receive = (n, rows, opts = {}) => {
  const date = '2026-12-' + String(n).padStart(2,'0');
  const time = (hhmm = '08:00') => date + 'T' + hhmm + ':00Z';
  const id = opts.id ?? n;
  return { result: { file:'docs/audits/' + id + '-coverage.json', boundAttempt:opts.bound ?? true },
    run: { kind: opts.kind ?? 'saved-task-execution', watchId:opts.owner ?? owner, runId:'run-' + id,
      execution:{ startedAt:opts.start ?? time(), completedAt:opts.finish ?? time('08:30') },
      recordedAt: opts.recorded ?? time('08:35'), coverage: rows(time) } };
};
const omit = () => [];
const defer = (date, action = 'Verify source', capabilityId = section) => () => [{
  capabilityId, disposition:'deferred', assessments:[{ claimId:'exact-build' }],
  followUp:{ owner, action, reviewBy:date },
}];
const pass = ({capabilityId = section, claimId = 'exact-build', stale = false} = {}) => time => [{
  capabilityId, disposition:'assessed-no-change', assessedAt:time('08:12'),
  assessments:[{ claimId, outcome:'assessed-no-change', assessedAt:time('08:10'), sourceIds:['release-notes'] }],
  retrievals:[{ sourceId:'release-notes', outcome:'retrieved',
    retrievedAt:stale ? '2026-11-30T08:02:00Z' : time('08:02') }],
}];
const show = (receipts, day = '2026-12-03', observedAt = day + 'T17:00:00Z') =>
  projectReviewFollowUps(registry, receipts, day, observedAt);

test('omission, another owner, implementation reviews and other sections do not close the original gap', () => {
  const r = show([receive(1,defer('2026-12-02')),receive(2,omit),
    receive(3,pass(),{owner:'es-editions-watch'}),receive(3,pass(),{kind:'implementation-review'}),
    receive(3,pass({capabilityId:unrelated}))]);
  assert.equal(r.openItems.length,1);
  assert.equal(r.openItems[0].id,owner + ':' + section);
  assert.equal(r.openItems[0].firstOpenedOn,'2026-12-01');
  assert.equal(r.openItems[0].due,'overdue');
  assert.equal(r.openItems[0].overdueDays,1);
  assert.equal(r.lastClosedByScope.length,0);
});

test('a postponed checkpoint updates the next action, not original due date', () => {
  const r = show([receive(2,defer('2026-12-06','Try alternate exact vendor source')),receive(1,defer('2026-12-02'))]);
  assert.equal(r.openItems[0].originalReviewBy,'2026-12-02');
  assert.equal(r.openItems[0].openingEvidence.runId,'run-1');
  assert.equal(r.openItems[0].nextAction.reviewBy,'2026-12-06');
  assert.match(r.openItems[0].nextAction.action,/alternate/);
  assert.equal(r.openItems[0].due,'overdue');
});

test('unbound, stale-source and unrelated-claim successes do not close a scope', () => {
  for (const alternate of [receive(2,pass(),{bound:false}),receive(2,pass({stale:true})),
    receive(2,pass({claimId:'different'})),receive(2,pass(),{finish:'2026-12-02T08:11:00Z'})]) {
    const r = show([receive(1,defer('2026-12-02')),alternate]);
    assert.equal(r.openItems.length,1);
    assert.equal(r.lastClosedByScope.length,0);
  }
});

test('a later admitted fresh assessment of the same scope and named claim records review closure', () => {
  const r = show([receive(2,pass()),receive(1,defer('2026-12-02'))]);
  assert.equal(r.openItems.length,0);
  assert.deepEqual(r.lastClosedByScope[0].closure,{ receipt:'docs/audits/2-coverage.json',
    runId:'run-2', attemptStartedAt:'2026-12-02T08:00:00Z', assessedAt:'2026-12-02T08:12:00Z' });
  assert.match(r.qualification,/does not close a product issue/);
});

test('same instant is not a later closing assessment; a genuinely later gap opens a new episode', () => {
  const opening = receive(1,defer('2026-12-02'));
  const tied = receive(2,defer('2026-12-07'),{id:'tied'});
  const r = show([opening, receive(2,pass(),{start:'2026-12-02T03:00:00-05:00'}), tied]);
  assert.equal(r.openItems[0].originalReviewBy,'2026-12-02');
  assert.equal(r.lastClosedByScope.length,0);
  const reopened = show([opening,receive(2,pass()),receive(3,defer('2026-12-10'))]);
  assert.equal(reopened.openItems[0].originalReviewBy,'2026-12-10');
  assert.equal(reopened.lastClosedByScope.length,1);
});

test('Eastern midnight decides due today; a receipt not yet recorded cannot change the queue', () => {
  const nearMidnight = receive(2,defer('2026-12-02'),{start:'2026-12-02T04:54:00Z',
    recorded:'2026-12-02T04:58:00Z', finish:'2026-12-02T04:57:00Z'});
  assert.equal(show([nearMidnight],'2026-12-01','2026-12-02T04:57:00Z').openItems.length,0);
  const before = show([nearMidnight],'2026-12-01','2026-12-02T04:59:00Z');
  assert.equal(before.openItems[0].firstOpenedOn,'2026-12-01');
  assert.equal(before.openItems[0].due,'upcoming');
  const after = show([nearMidnight],'2026-12-02','2026-12-02T05:00:00Z');
  assert.equal(after.openItems[0].due,'due-today');
});

test('the CLI admission layer refuses draft commits and modified or untracked evidence', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'vc-follow-up-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:'pipe'}).trim();
  git('init'); fs.mkdirSync(path.join(root,'docs','audits'),{recursive:true});
  const receipt = path.join(root,'docs','audits','opening-coverage.json');
  fs.writeFileSync(receipt,'{}');
  const commit = label => {
    git('add','.'); git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m',label);
    return git('rev-parse','HEAD');
  };
  const main = commit('admitted'); assert.equal(admittedCheckout(main,root),true);
  const draft = path.join(path.dirname(receipt),'draft-coverage.json');
  fs.writeFileSync(draft,'{}'); assert.equal(admittedCheckout(main,root),false);
  fs.unlinkSync(draft);
  fs.writeFileSync(receipt,'{"draft":true}'); assert.equal(admittedCheckout(main,root),false);
  commit('unmerged');
  const status = reviewFollowUps({ main, root, registry, receipts:[receive(1,defer('2026-12-02'))], today:'2026-12-03' });
  assert.equal(status.status,'unavailable');
  assert.equal(status.openItems,undefined);
});
