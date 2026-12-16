'use strict';
// Lossless private transport only. Must never be uploaded to a public release.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { sameAttemptStart } = require('./task-runtime.cjs');
const { reviewDigest } = require('./native-issue-feed.cjs');
const { validateBoundExecution } = require('./automation-coverage.cjs');

const prefix = /^docs\/audits\/\d{4}-\d{2}-\d{2}-(version-release-watch|es-editions-watch|csp-fedramp-watch)-review-\d+$/;
const suffixes = ['coverage', 'sources'];
const hash = b => createHash('sha256').update(b).digest('hex');
const maxArchive = 14 * 1024 * 1024;
const maxRaw = 10 * 1024 * 1024;
const fail = m => { throw Error(m); };
const same = (x, a) => x && x.taskId === a.taskId && x.schedulerRunId === a.runId &&
  sameAttemptStart(x.startedAt, a.startedAt);
const data = b => JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
function readBounded(path) {
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const s = fs.fstatSync(fd);
    if (!s.isFile() || s.size < 1 || s.size > maxArchive) fail('Invalid checkpoint file');
    const b = fs.readFileSync(fd);
    if (b.length !== s.size) fail('Checkpoint input changed during read');
    return b;
  } finally { fs.closeSync(fd); }
}
function verify(bundle) {
  const { schema, base, stem, attempt, entries } = bundle;
  const m = prefix.exec(stem);
  if (schema !== 'vc-private-owner-checkpoint-v1' || !m || !/^[a-f0-9]{40}$/.test(base) ||
    attempt?.watchId !== m[1] || !Array.isArray(entries) || entries.length < 2 || entries.length > suffixes.length)
    fail('Unexpected checkpoint contract');
  if (!/^[a-z0-9_]{12,64}$/i.test(attempt.taskId) || !/^[a-f0-9-]{36}$/i.test(attempt.runId) ||
    !sameAttemptStart(attempt.startedAt,attempt.startedAt)) fail('Invalid native attempt identity');
  const names = new Set();
  let total = 0, coverage, sources;
  for (const e of entries) {
    const s = suffixes.find(n => e.path === stem + '-' + n + '.json');
    if (!s || names.has(s) || typeof e.base64 !== 'string' || e.base64.length > maxArchive)
      fail('Unexpected or duplicate checkpoint path');
    names.add(s);
    const b = Buffer.from(e.base64,'base64');
    total += b.length;
    if (!b.length || total > maxRaw || b.length !== e.bytes || b.toString('base64') !== e.base64 || hash(b) !== e.sha256)
      fail('Checkpoint byte verification failed');
    const document = data(b);
    if (s === 'coverage') coverage = document;
    else if (s === 'sources') sources = document;
  }
  if (!coverage || !sources || coverage.kind !== 'saved-task-execution' ||
    coverage.watchId !== attempt.watchId || !same(coverage.execution,attempt) || !same(sources.execution,attempt))
    fail('Source or coverage does not match exact native attempt');
  validateBoundExecution(coverage,sources);
  if (sources.automationCoverage?.runFile !== stem + '-coverage.json' ||
    !coverage.auditBindings?.some(x => x.file === stem + '-sources.json' && x.reviewDigest === reviewDigest(sources)))
    fail('Source digest is not bound to the coverage receipt');
  return { status:'portable-checkpoint-only', base, watchId:attempt.watchId, receiptFiles:entries.length, rawBytes:total };
}
function pack(stem, base, attempt) {
  if (!prefix.test(stem)) fail('Expected a named owner attempt receipt prefix');
  const entries = [];
  for(const type of suffixes) {
    const path = stem + '-' + type + '.json';
    const b = readBounded(path);
    entries.push({path,bytes:b.length,sha256:hash(b),base64:b.toString('base64')});
  }
  const bundle = {schema:'vc-private-owner-checkpoint-v1',base,stem,attempt,entries};
  verify(bundle);
  return bundle;
}
function main([mode,...args]) {
  if (mode === 'verify' && args.length === 7) {
    const [file,sha,base,watchId,taskId,runId,startedAt] = args;
    const b = readBounded(file);
    if (!/^[a-f0-9]{64}$/.test(sha) || hash(b) !== sha) fail('Transferred checkpoint SHA-256 differs');
    const bundle = data(b);
    if (bundle.base !== base || bundle.attempt?.watchId !== watchId ||
      bundle.attempt.taskId !== taskId || bundle.attempt.runId !== runId ||
      !sameAttemptStart(bundle.attempt.startedAt,startedAt))
      fail('Transferred checkpoint does not match independently observed base and native attempt');
    return verify(bundle);
  }
  if (mode !== 'pack' || args.length !== 7) fail('Usage: owner-recovery-checkpoint.cjs pack STEM BASE WATCH TASK RUN START OUTPUT | verify FILE SHA256 BASE WATCH TASK RUN START');
  const [stem,base,watchId,taskId,runId,startedAt,output] = args;
  const bundle = pack(stem,base,{watchId,taskId,runId,startedAt});
  const bytes = Buffer.from(JSON.stringify(bundle));
  if (bytes.length > maxArchive) fail('Checkpoint archive is too large');
  fs.writeFileSync(output,bytes,{flag:'wx',mode:0o600});
  return { ...verify(bundle), checkpointSha256:hash(bytes), checkpointBytes:bytes.length };
}
if (require.main === module) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)))); }
  catch(e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = {pack,verify};
