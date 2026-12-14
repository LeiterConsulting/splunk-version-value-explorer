const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { verifyPrePush } = require('../scripts/maintenance.cjs');

const gate = js => [[process.execPath, '-e', js]];
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-prepush-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
  const commit = () => {
    git('add', '--all');
    git('-c', 'user.name=Prepush test', '-c', 'user.email=prepush@example.invalid',
      '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'Candidate');
  };
  git('init', '--quiet');
  write('generated.js', 'original\n');
  commit();
  return { root, git, write, commit };
}

test('returns exact clean candidate SHA/tree and checks a different checkout', t => {
  const f = fixture(t);
  const result = verifyPrePush(f.root, gate(`
    if (process.env.GIT_NO_LAZY_FETCH !== '1') throw Error('lazy fetch must be disabled');
    if (process.cwd() === ${JSON.stringify(f.root)}) throw Error('must isolate candidate');
    const fs = require('node:fs');
    if (fs.readFileSync('generated.js', 'utf8') !== 'original\\n') throw Error('wrong bytes');
  `));
  assert.equal(result.status, 'pre-push-structural-checks-passed');
  assert.equal(result.commit, f.git('rev-parse', 'HEAD'));
  assert.equal(result.tree, f.git('rev-parse', 'HEAD^{tree}'));
  assert.equal(f.git('status', '--porcelain'), '');
});

test('dirty, staged, and untracked working trees fail before structural checks', t => {
  const f = fixture(t), noRun = gate('throw Error("unexpected gate call")');
  f.write('generated.js', 'dirty\n');
  assert.throws(() => verifyPrePush(f.root, noRun), /clean committed candidate/);
  f.git('add', '--all');
  assert.throws(() => verifyPrePush(f.root, noRun), /clean committed candidate/);
  f.git('reset', '--hard', 'HEAD');
  f.write('new.txt', 'untracked\n');
  assert.throws(() => verifyPrePush(f.root, noRun), /clean committed candidate/);
});

test('stale derived output reports the failing gate and does not auto-repair', t => {
  const f = fixture(t);
  assert.throws(() => verifyPrePush(f.root, gate('throw Error("Daily public review status is stale")')),
    /Daily public review status is stale[\s\S]*npm run maintenance:sync[\s\S]*--prepush/);
  assert.equal(fs.readFileSync(path.join(f.root, 'generated.js'), 'utf8'), 'original\n');
  assert.equal(f.git('status', '--porcelain'), '');
});

test('a clean new HEAD created during checks invalidates the verified candidate', t => {
  const f = fixture(t);
  const earlier = f.git('rev-parse', 'HEAD');
  assert.throws(() => verifyPrePush(f.root, gate(`
    const root = ${JSON.stringify(f.root)}, fs = require('node:fs'), cp = require('node:child_process');
    fs.writeFileSync(root + '/generated.js', 'other commit');
    cp.execFileSync('git', ['add', '--all'], {cwd:root});
    cp.execFileSync('git', ['-c','user.name=Prepush test','-c','user.email=prepush@example.invalid',
      '-c','core.hooksPath=/dev/null','commit','-qm','Other commit'], {cwd:root});
  `)), /Candidate changed during pre-push verification/);
  assert.notEqual(f.git('rev-parse', 'HEAD'), earlier);
  assert.equal(f.git('status', '--porcelain'), '');
});

test('a misbehaving structural check cannot change the source candidate', t => {
  const f = fixture(t);
  assert.throws(() => verifyPrePush(f.root, gate('require("node:fs").writeFileSync("generated.js","unexpected")')), /clean committed candidate/);
  assert.equal(fs.readFileSync(path.join(f.root, 'generated.js'), 'utf8'), 'original\n');
  assert.equal(f.git('status', '--porcelain'), '');
});

test('missing historical Git inputs are not a generated-file repair', t => {
  const f = fixture(t);
  assert.throws(() => verifyPrePush(f.root, gate('throw Error("fatal: bad object deadbeef:content/issue-feed.json")')),
    error => /Historical Git inputs are incomplete/.test(error.message) && !/npm run maintenance:sync/.test(error.message));
});
