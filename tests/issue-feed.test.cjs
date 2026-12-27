const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { build, validateLedger, sha256, key, sync, encodeProductionIndex, verifyRetainedObjects } = require('../scripts/lib/issue-feed.cjs');
const { readIssueFeed } = require('../scripts/read-issue-feed.cjs');
const real = JSON.parse(fs.readFileSync('content/issue-feed.json'));
const example = JSON.parse(fs.readFileSync('content/issue-feed-examples.json'));
const clone = value => structuredClone(value);
const commit = 'a'.repeat(40);
function transport(ledger, mutate) {
  const { files } = build(ledger);
  return async url => {
    assert.match(url, new RegExp(`^https://raw\\.githubusercontent\\.com/LeiterConsulting/splunk-version-value-explorer/${commit}/feeds/issues/v1/(?:examples/)?`));
    const file = url.split('/feeds/issues/v1/')[1].replace(/^examples\//, '');
    let bytes = files.get(file);
    if (mutate) bytes = mutate(file, bytes);
    return new Response(bytes || '', { status: bytes ? 200 : 404 });
  };
}
test('generated production and synthetic feeds are synchronized and isolated', () => {
  assert(sync(process.cwd(), true).findings >= 12);
  assert.equal(build(real).index.synthetic, false);
  assert.equal(build(example).index.synthetic, true);
  for (const { files } of [build(real), build(example)]) for (const [file, bytes] of files) if (file !== 'index.json') assert.equal(file.split('/')[1], sha256(bytes) + '.json');
});
test('expanded records preserve scoped concerns, original audit labels and revision uncertainty', () => {
  assert(real.records.filter(r => r.kind === 'assessment').length >= 23);
  assert(real.records.every(r => r.provenance.every(p => ['published-audit-normalization', 'direct-public-review'].includes(p.basis))));
  assert(real.records.some(r => r.evidence.some(e => e.documentRevision.type === 'unavailable')));
  assert(real.records.some(r => r.evidence.some(e => e.documentRevision.type === 'sha256')));
  for (const record of real.records) for (const p of record.provenance) {
    // The current mutable audit file is not the authority for an older pinned
    // observation. Its label may legitimately change in a later public review.
    assert.match(p.url, /\/blob\/[a-f0-9]{40}\/docs\//);
    assert(p.pointer.startsWith('/') && p.originalLabel.length > 0);
  }
});
test('producer rejects changed history, duplicates, missing assessed findings and silent removal', () => {
  const changed = clone(real); changed.records[0].title += ' changed';
  assert.throws(() => validateLedger(changed, real), /immutable/);
  const duplicate = clone(real); duplicate.records.push(clone(duplicate.records[0]));
  assert.throws(() => validateLedger(duplicate), /Duplicate record/);
  const missing = clone(real); missing.publications[0].recordKeys = missing.publications[0].recordKeys.filter(k => k !== key(missing.records[0]));
  assert.throws(() => validateLedger(missing), /omits assessed finding/);
  const removed = clone(real); removed.publications.at(-1).recordKeys.pop();
  assert.throws(() => validateLedger(removed), /Unpublished|retain all/);
});
test('coverage-gap producer requires a finite retrieved corpus, not retrieval failure', () => {
  const bad = clone(example), gap = bad.records.find(r => r.concernType === 'coverage-gap');
  gap.evidence[0].availability = 'unavailable';
  assert.throws(() => validateLedger(bad), /finite retrieved corpus/);
});
test('editorial withdrawal is distinct from an addressed assessment', () => {
  const next = clone(real), history = real.records.filter(r => r.kind === 'finding' && r.findingId === real.records[0].findingId).sort((a, b) => a.revision - b.revision), withdrawn = clone(history.at(-1));
  withdrawn.revision++; withdrawn.lifecycle = { disposition: 'withdrawn', reason: 'Synthetic test of editorial withdrawal; no public correction asserted.' };
  next.records.push(withdrawn); next.publications.push({ ...clone(next.publications.at(-1)), sequence: next.publications.length + 1, recordKeys: [...next.publications.at(-1).recordKeys, key(withdrawn)] });
  validateLedger(next, real);
  assert.equal(next.records.filter(r => r.outcome === 'addressed-in-reviewed-scope').length, real.records.filter(r => r.outcome === 'addressed-in-reviewed-scope').length);
});
test('producer rejects wrong finding links and unsupported outcomes', () => {
  const bad = clone(real); bad.records.find(r => r.kind === 'assessment').findingId = 'vci-absent-finding';
  assert.throws(() => validateLedger(bad), /unknown finding/);
  const status = clone(real); status.records.find(r => r.kind === 'assessment').outcome = 'closed';
  assert.throws(() => validateLedger(status), /outcome/);
});
test('reference consumer bootstraps, repeats idempotently and replays the same identities', async () => {
  const fetchImpl = transport(example);
  const first = await readIssueFeed({ commit, synthetic: true, fetchImpl });
  const repeated = await readIssueFeed({ commit, synthetic: true, fetchImpl });
  assert.equal(first.records.length, 9); assert.deepEqual(first.records, repeated.records);
  const recovery = await readIssueFeed({ commit, synthetic: true, checkpoint: first.index.publications[0].publicationId, fetchImpl });
  assert.equal(recovery.publications.length, 1);
  assert(recovery.records.some(r => r.record.outcome === 'partially-addressed'));
  const noop = await readIssueFeed({ commit, synthetic: true, checkpoint: first.checkpoint, fetchImpl });
  assert.equal(noop.records.length, 0);
  assert(first.records.filter(r => r.record.kind === 'assessment').every(r => !['closed', 'fixed'].includes(r.record.outcome)));
});
test('consumer fails on tampering, unknown checkpoints, schema majors and path traversal', async () => {
  await assert.rejects(readIssueFeed({ commit, fetchImpl: transport(real, (file, bytes) => file.startsWith('records/') ? bytes + ' ' : bytes) }), /integrity/);
  await assert.rejects(readIssueFeed({ commit, checkpoint: 'vci-' + 'b'.repeat(64), fetchImpl: transport(real) }), /Checkpoint is absent/);
  await assert.rejects(readIssueFeed({ commit, fetchImpl: transport(real, (file, bytes) => file === 'index.json' ? bytes.replace('"1.0.0"', '"2.0.0"') : bytes) }), /Unsupported schema/);
  await assert.rejects(readIssueFeed({ commit, fetchImpl: transport(real, (file, bytes) => file === 'index.json' ? bytes.replace(/snapshots\/[a-f0-9]+\.json/g, '../secrets.json') : bytes) }), /descriptor/);
});
test('additive unknown fields survive consumer readback', async () => {
  const additive = clone(real); additive.records[0].futureHint = { description: 'Preserve me without inferring meaning.' };
  const read = await readIssueFeed({ commit, fetchImpl: transport(additive) });
  assert.deepEqual(read.records.find(r => r.record.kind === 'finding').record.futureHint, additive.records[0].futureHint);
});
test('synthetic records cannot enter the production stream', async () => {
  await assert.rejects(readIssueFeed({ commit, fetchImpl: transport(example) }), /mixed synthetic/);
});
test('consumer retains an unknown outcome for review without interpreting it', async () => {
  const { files, index } = build(real);
  const snapshot = JSON.parse(files.get(index.latest.path));
  const future = clone(real.records.find(r => r.kind === 'assessment'));
  future.assessmentId = 'vcia-future-outcome'; future.outcome = 'future-unknown-result';
  future.schemaVersion = '1.1.0'; future.futureEvidence = { retained: true };
  const bytes = JSON.stringify(future, null, 2) + '\n', digest = sha256(bytes);
  const file = `records/${digest}.json`; files.set(file, bytes);
  snapshot.records.push({ kind: 'assessment', id: future.assessmentId, revision: 1, path: file, sha256: digest, byteLength: Buffer.byteLength(bytes) });
  const snapshotBytes = JSON.stringify(snapshot, null, 2) + '\n', snapshotDigest = sha256(snapshotBytes);
  const next = { ...index.latest, publicationId: 'vci-' + snapshotDigest, sha256: snapshotDigest, path: `snapshots/${snapshotDigest}.json`, byteLength: Buffer.byteLength(snapshotBytes) };
  files.set(next.path, snapshotBytes); index.latest = next; index.publications[index.publications.length - 1] = next;
  files.set('index.json', JSON.stringify(index));
  const read = await readIssueFeed({ commit, fetchImpl: async url => new Response(files.get(url.split('/feeds/issues/v1/')[1])) });
  assert.equal(read.quarantined.length, 1);
  assert.equal(read.quarantined[0].record.outcome, 'future-unknown-result');
  assert.deepEqual(read.quarantined[0].record.futureEvidence, { retained: true });
});
test('CI history check rejects an already-committed rewrite against the parent', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-issue-history-'));
  const git = args => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  const write = ledger => {
    fs.mkdirSync(path.join(root, 'content'), { recursive: true });
    fs.writeFileSync(path.join(root, 'content/issue-feed.json'), JSON.stringify(ledger));
    fs.writeFileSync(path.join(root, 'content/issue-feed-examples.json'), JSON.stringify(example));
  };
  try {
    git(['init', '--initial-branch', 'main']); write(real);
    git(['add', '.']); git(['-c', 'user.name=Feed test', '-c', 'user.email=feed@example.invalid', 'commit', '-m', 'Original ledger']);
    const changed = clone(real); changed.records[0].title += ' rewritten'; write(changed);
    git(['add', '.']); git(['-c', 'user.name=Feed test', '-c', 'user.email=feed@example.invalid', 'commit', '-m', 'Invalid rewritten ledger']);
    assert.throws(() => sync(root, true), /immutable/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('fork snapshot reuse preserves exact coverage, ordering and branch ancestry', () => {
  const { reconcileForks } = require('../scripts/lib/issue-feed.cjs');
  const first = clone(example);
  for (const sequence of [3, 4]) first.publications.push({ ...clone(example.publications.at(-1)), sequence });
  const order = clone(first), coverage = clone(first), time = clone(first);
  order.publications[2].recordKeys.reverse();
  coverage.publications[2].coverage.futureField = { note: 'Additional scope · 東京' };
  time.publications[2].publishedAt = '2026-10-02T13:00:00Z';
  for (const fork of [first, order, coverage, time]) fork.publications[3].publishedAt = '2026-10-02T14:00:00Z';
  const forks = [first, order, coverage, time, clone(first)];
  const outputs = reconcileForks(first, forks.map(fork => ({fork, baseline:example})));
  outputs.forEach(({built}, i) => assert.deepEqual(built, build(forks[i])));
  for (const i of [0, 1, 2, 3]) {
    const ids = outputs.map(x => x.built.index.publications[i].publicationId);
    assert.equal(new Set(ids).size, i < 2 ? 1 : 4);
    assert.equal(ids[0], ids.at(-1));
  }
  // Consumers can change their own result without mutating another result.
  outputs[0].built.index.latest.path = 'local edit';
  outputs[0].built.files.clear();
  assert.deepEqual(outputs.at(-1).built, build(first));
});
test('fork snapshot reuse rejects changed records and rechecks every baseline', () => {
  const { reconcileForks } = require('../scripts/lib/issue-feed.cjs');
  const original = clone(example), changed = clone(original);
  changed.records[0].title += ' changed';
  const start = { fork: original, baseline: original };
  assert.throws(() => reconcileForks(original, [start, {fork:changed, baseline:null}]), /Fork record history/);
  assert.throws(() => reconcileForks(original, [start, {fork:original, baseline:changed}]), /immutable/);
  const invalid = clone(original); invalid.records[0].evidence = [];
  assert.throws(() => reconcileForks(original, [start, {fork:invalid, baseline:original}]), /evidence/);
  const separate = reconcileForks(changed, [{fork:changed, baseline:changed}])[0].built;
  assert.deepEqual(separate, build(changed));
  assert.notEqual(separate.index.latest.publicationId, build(original).index.latest.publicationId);
  const moving = clone(original);
  function* swap() {
    yield start;
    moving.records = changed.records;
    yield {fork:original, baseline:null};
  }
  assert.throws(() => reconcileForks(moving, swap()), /Canonical record history changed/);
});
test('immutable feed batches verify exact paths, ordered identities and raw UTF-8 bytes', () => {
  const objects = ['{\n  "label": "café"\n}\n', '{"snapshot":1}\n'].map((value, i) => {
    const file = (i ? 'snapshots/' : 'records/') + sha256(value) + '.json';
    const oid = (i ? 'b' : 'a').repeat(40);
    const row = '100644 blob ' + oid + '\tfeeds/issues/v1/' + file + '\0';
    const frame = oid + ' blob ' + Buffer.byteLength(value) + '\n' + value + '\n';
    return { value, file, oid, row, frame };
  });
  const [a, b] = objects, tree = a.row + b.row, response = a.frame + b.frame;
  const generated = new Map(objects.map(o => [o.file, o.value]));
  const check = (entries, data, files = generated) => verifyRetainedObjects(Buffer.from(entries), files, input => {
    assert.deepEqual(input, Buffer.from(a.oid + '\n' + b.oid + '\n'));
    return Buffer.from(data);
  });
  check(tree, response);
  for (const bad of ['', tree.slice(0, -1), a.row + a.row, tree.replace('100644', '120000'),
    tree.replace('records/', 'records/other/'), tree.replace(' blob ', ' tree ')]) {
    assert.throws(() => check(bad, response), /immutable feed tree/);
  }
  assert.throws(() => check(tree, response, new Map([[a.file, a.value]])), /retain every immutable/);
  for (const bad of ['', a.frame, b.frame + a.frame, a.frame + b.oid + ' missing\n',
    response.replace(a.oid, b.oid), response.replace(' blob ', ' tree '),
    response.replace(' blob ', ' blob 0'), response.replace('café', 'cafè'),
    response.slice(0, -2), response.slice(0, -1), response + b.frame]) {
    assert.throws(() => check(tree, bad), /immutable/);
  }
});
test('immutable feed batches split large histories without dropping any object', () => {
  const rows = [], frames = new Map(), files = new Map();
  for (let i = 0; i < 5; i++) {
    const value = i + 'x'.repeat(2 * 1024 * 1024 - 1), file = 'records/' + sha256(value) + '.json';
    const oid = String(i + 1).repeat(40);
    rows.push('100644 blob ' + oid + '\tfeeds/issues/v1/' + file + '\0');
    files.set(file, value);
    frames.set(oid, oid + ' blob ' + value.length + '\n' + value + '\n');
  }
  const reads = [];
  verifyRetainedObjects(Buffer.from(rows.join('')), files, input => {
    const ids = input.toString().trim().split('\n');
    const result = Buffer.from(ids.map(id => frames.get(id)).join(''));
    assert(result.length <= 8 * 1024 * 1024);
    reads.push(ids);
    return result;
  });
  assert(reads.length > 1);
  assert.deepEqual(reads.flat(), [...frames.keys()]);
});
test('malformed parent recovery requires exact incident bytes, a valid immediate baseline and every public object', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-issue-repair-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = args => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  const write = (file, value) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), typeof value === 'string' ? value : JSON.stringify(value)); };
  const commit = () => { git(['add', '.']); git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-m', 'Synthetic recovery fixture']); return git(['rev-parse', 'HEAD']); };
  const first = new Set(real.publications[0].recordKeys), baseline = { ...clone(real), records: real.records.filter(r => first.has(key(r))), publications: real.publications.slice(0, 1) };
  git(['init', '--initial-branch', 'main']); write('content/issue-feed.json', baseline); write('content/issue-feed-examples.json', example); sync(root); const good = commit();
  write('content/issue-feed.json', real); sync(root); const damaged = 'Warning: truncated output\nTotal output lines: fixture\n'; write('content/issue-feed.json', damaged); const bad = commit();
  write('content/issue-feed.json', real); assert.throws(() => sync(root, true), /audited byte-pinned repair/);
  const repair = { source: 'content/issue-feed.json', corruptedCommit: bad, corruptedSha256: sha256(damaged), baselineCommit: good, baselineSha256: sha256(fs.readFileSync(path.join(root, 'content/issue-feed.json'))), reason: 'Synthetic corrupted-parent fixture.', auditFile: 'docs/audits/synthetic-repair.json' };
  repair.baselineSha256 = sha256(execFileSync('git', ['show', good + ':content/issue-feed.json'], { cwd: root }));
  write(repair.auditFile, { synthetic: true }); const save = () => write('content/issue-feed-repairs.json', { schemaVersion: 1, repairs: [repair] }); save();
  assert.doesNotThrow(() => sync(root, true));
  write('content/issue-feed.json', baseline); assert.throws(() => sync(root, true), /retain every immutable/); write('content/issue-feed.json', real);
  repair.corruptedSha256 = '0'.repeat(64); save(); assert.throws(() => sync(root, true), /audited byte-pinned repair/);
  repair.corruptedSha256 = sha256(damaged); repair.baselineSha256 = '0'.repeat(64); save(); assert.throws(() => sync(root, true), /baseline byte digest mismatch/);
});
test('pilot checkpoint recovers expanded coverage without replacing prior records', async () => {
  assert.equal(real.publications[0].recordKeys.length, 4);
  assert.equal(real.publications[1].recordKeys.length, 6);
  const pilotKeys = new Set(real.publications[1].recordKeys);
  assert.equal(real.records.filter(r => pilotKeys.has(key(r))).length, 6);
  const index = build(real).index;
  assert.equal(index.publications[1].publicationId, 'vci-e1be5a90eb89a51c1af75f167631ed0beceec8f7b4dd1374b8cf1bd6d4e81a0b');
  const read = await readIssueFeed({ commit, checkpoint: index.publications[1].publicationId, fetchImpl: transport(real) });
  assert.equal(read.publications.length, index.publications.length - 2);
  assert(read.records.filter(r => r.record.kind === 'finding').length >= 12);
  assert(read.records.filter(r => r.record.kind === 'assessment').length >= 23);
  assert(read.records.filter(r => !pilotKeys.has(key(r.record))).length >= 29);
  const noop = await readIssueFeed({ commit, checkpoint: read.checkpoint, fetchImpl: transport(real) });
  assert.equal(noop.records.length, 0);
  const security = read.records.find(r => r.record.findingId === 'vci-svd-2026-1015-applicability' && r.record.kind === 'assessment').record;
  assert.equal(security.assessedAt, '2026-10-29');
  assert.equal(security.evidence[0].sourceCheckedAt, '2026-10-30');
});

test('concurrent owner streams retain original snapshots and reject changed records or shared history', () => {
 const { reconcileFork } = require('../scripts/lib/issue-feed.cjs');
 const pin=JSON.parse(fs.readFileSync('content/issue-feed-forks.json')).forks.find(f=>f.commit==='fcc08c7283f5bf47f5d7676586813eb16cebffe5');
 const original=JSON.parse(execFileSync('git',['show',pin.commit+':'+pin.source],{maxBuffer:16*1024*1024}));
 const baseline=JSON.parse(execFileSync('git',['show',pin.baseCommit+':'+pin.source],{maxBuffer:16*1024*1024}));
 const built=reconcileFork(real, original, baseline);
 for(const [file,bytes] of built.files) if(file!=='index.json') assert.equal(fs.readFileSync('feeds/issues/v1/'+file,'utf8'),bytes);
 const altered=clone(real); altered.records.find(r=>r.assessmentId==='vcia-es-20261125-c588d42e-1').rationale+=' changed';
 assert.throws(()=>reconcileFork(altered, original, baseline),/Fork record history/);
 const dropped=clone(real);const id='vcia-es-20261125-c588d42e-1';
 dropped.records=dropped.records.filter(r=>r.assessmentId!==id);
 for(const p of dropped.publications)p.recordKeys=p.recordKeys.filter(k=>k!=='assessment:'+id+'@1');
 assert.throws(()=>reconcileFork(dropped, original, baseline),/Fork record history|Compared assessment must belong to the same finding and precede this review/);
 const rewritten=clone(original);rewritten.publications[0].coverage.completeness+=' changed';
 assert.throws(()=>reconcileFork(real, rewritten, baseline),/immutable/);
});

test('production issue index checks final retained-fork size in UTF-8 bytes', () => {
  const index = { kind: 'index', retainedForks: [{ publications: [] }] };
  assert.deepEqual(JSON.parse(encodeProductionIndex(index)), index);
  // Below the threshold in UTF-16 characters but over as emitted UTF-8.
  const oversized = { ...index, retainedForks: [{ publications: ['é'.repeat(1024 * 1024)] }] };
  assert.throws(() => encodeProductionIndex(oversized), /Final issue feed index exceeds 2 MiB/);
});

test('reference reader resumes or no-ops with the published production index size', async () => {
  const base = 'feeds/issues/v1/';
  const index = JSON.parse(fs.readFileSync(base + 'index.json'));
  const latest = index.publications.at(-1);
  const previous = index.publications.at(-2);
  const calls = [];
  const fetchImpl = async url => {
    const file = url.split('/feeds/issues/v1/')[1];
    calls.push(file);
    return new Response(fs.readFileSync(base + file));
  };
  const step = await readIssueFeed({ commit, checkpoint: previous.publicationId, fetchImpl });
  assert.deepEqual(step.publications.map(x => x.descriptor.publicationId), [latest.publicationId]);
  assert.equal(step.checkpoint, latest.publicationId);
  calls.length = 0;
  const noOp = await readIssueFeed({ commit, checkpoint: latest.publicationId, fetchImpl });
  assert.equal(noOp.checkpoint, latest.publicationId);
  assert.equal(noOp.records.length + noOp.publications.length, 0);
  assert.deepEqual(calls, ['index.json']);
});
