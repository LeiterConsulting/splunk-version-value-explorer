'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const assert = require('node:assert/strict');
const { pack, verify } = require('../scripts/lib/owner-recovery-checkpoint.cjs');

const stem = 'docs/audits/2026-12-13-version-release-watch-review-90319230103';
const coverage = JSON.parse(fs.readFileSync(stem + '-coverage.json'));
const base = 'e1cb6d893767a40a371e3312496beee326daa7bb';
const attempt = { watchId:coverage.watchId, taskId:coverage.execution.taskId,
  runId:coverage.execution.schedulerRunId, startedAt:coverage.execution.startedAt };
const sha = b => createHash('sha256').update(b).digest('hex');
const command = (op, ...args) => spawnSync(process.execPath,
  ['scripts/lib/owner-recovery-checkpoint.cjs',op,...args], {encoding:'utf8'});
const tail = [base, attempt.watchId, attempt.taskId, attempt.runId, attempt.startedAt];

test('historical genuine owner receipt round trips as original bytes and earns no review credit', () => {
  const bundle = pack(stem, base, attempt);
  assert.equal(verify(bundle).status, 'portable-checkpoint-only');
  assert.equal(bundle.entries.length, 2);
  for (const entry of bundle.entries) assert.deepEqual(Buffer.from(entry.base64,'base64'),fs.readFileSync(entry.path));
});
test('reused native run ID with a different attempt start is rejected', () => {
  assert.throws(() => pack(stem, base,{...attempt, startedAt:'2026-12-13T09:03:19.230104Z'}),/does not match exact native attempt/);
});
test('tampered bytes and paths are independently rejected', () => {
  const bad = pack(stem,base,attempt);
  bad.entries[0].sha256 = '0'.repeat(64);
  assert.throws(() => verify(bad),/byte verification failed/);
  const unsafe = pack(stem,base,attempt);
  unsafe.entries[0].path = '../outside.json';
  assert.throws(() => verify(unsafe),/Unexpected or duplicate/);
});
test('receiving CLI requires independently pinned digest, base and exact attempt; pack does not overwrite', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(),'vc-owner-recovery-test-'));
  try {
    const original = path.join(folder,'saved.json'), copy = path.join(folder,'received.json');
    const saved = command('pack',stem,...tail,original);
    assert.equal(saved.status,0,saved.stderr);
    assert.equal(fs.statSync(original).mode & 0o777,0o600);
    assert.notEqual(command('pack',stem,...tail,original).status,0);
    fs.copyFileSync(original,copy);
    const digest = sha(fs.readFileSync(original));
    const recheck = command('verify',copy,digest,...tail);
    assert.equal(recheck.status,0,recheck.stderr);
    assert.equal(JSON.parse(recheck.stdout).status,'portable-checkpoint-only');
    assert.notEqual(command('verify',copy,digest,'a'.repeat(40),...tail.slice(1)).status,0);
    fs.appendFileSync(copy,' ');
    assert.match(command('verify',copy,digest,...tail).stderr,/SHA-256 differs/);
  } finally { fs.rmSync(folder,{recursive:true,force:true}); }
});
