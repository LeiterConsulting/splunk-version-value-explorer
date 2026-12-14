/* Reviewed, private configuration evidence. Not native run or publication evidence. */
const assert = require('node:assert/strict');
const { compareInstants } = require('./task-runtime.cjs');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value, expected) => object(value) && Object.keys(value).sort().join() === [...expected].sort().join();
const digest = value => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value);
const order = (a, b) => compareInstants(a, b);

function withReviewedBaselines(evidence, { registry, ledger, operational, observedAt }) {
  assert(keys(evidence, ['schemaVersion', 'registryVersion', 'tasks']) && evidence.schemaVersion === 1 &&
    Array.isArray(evidence.tasks) && evidence.tasks.length > 0,
  'Invalid reviewed configuration evidence envelope');
  assert(Number.isFinite(order(observedAt, observedAt)), 'Native observation time required for reviewed baseline');
  const nextLedger = structuredClone(ledger), nextOperational = structuredClone(operational);
  const amendment = nextLedger.amendments.find(item => item.registryVersion === registry.registryVersion);
  assert(amendment, 'Reviewed baseline registry has no matching amendment');
  // This overlay concerns exact saved configuration, not new-version claim,
  // run or activation credit. Only the immediate declared predecessor is
  // eligible, with the same full owner-to-task map and original timestamps.
  if (evidence.registryVersion !== registry.registryVersion) {
    const previous = registry.readerReview?.registryTransition?.previousRegistryVersion;
    const prior = nextLedger.amendments.find(item => item.registryVersion === previous);
    const identities = entry => entry.savedTasks.map(t => JSON.stringify([t.id,t.taskId])).sort();
    assert(typeof previous === 'string' && evidence.registryVersion === previous && prior &&
      JSON.stringify(identities(prior)) === JSON.stringify(identities(amendment)),
      'Invalid reviewed configuration evidence envelope');
  }
  const watchIds = new Map(amendment.savedTasks.map(watch => [watch.taskId, watch]));
  const roleIds = new Map(nextOperational.roles.map(role => [role.taskId, role]));
  const consumed = new Set();
  assert(watchIds.size === amendment.savedTasks.length && roleIds.size === nextOperational.roles.length &&
    [...watchIds.keys()].every(id => !roleIds.has(id)), 'Ambiguous reviewed task identities');
  assert(evidence.tasks.length <= watchIds.size + roleIds.size, 'Too many reviewed task baselines');
  for (const entry of evidence.tasks) {
    assert(keys(entry, ['id', 'taskId', 'first', 'second', 'callerOwnershipAtReadback']) &&
      typeof entry.callerOwnershipAtReadback === 'boolean' && !consumed.has(entry.taskId), 'Invalid or duplicate reviewed task evidence');
    const watch = watchIds.get(entry.taskId), role = roleIds.get(entry.taskId);
    assert((watch || role) && entry.id === (watch?.id ?? role.roleId), 'Reviewed task identity does not match the declared role');
    consumed.add(entry.taskId);
    for (const read of [entry.first, entry.second]) {
      assert(keys(read, ['observedAt', 'digest', 'updatedAt']) && digest(read.digest) &&
        order(read.updatedAt, read.observedAt) <= 0, 'Incomplete or inconsistent reviewed configuration readback');
    }
    assert(order(entry.first.observedAt, entry.second.observedAt) < 0 &&
      entry.first.digest === entry.second.digest && entry.first.updatedAt === entry.second.updatedAt,
    'Reviewed configuration requires two independent matching readbacks');
    // A prior observation cannot use a readback it had not yet seen.
    if (order(entry.second.observedAt, observedAt) > 0) continue;
    const baseline = { taskId: entry.taskId, afterDigest: entry.second.digest, readbackAt: entry.second.observedAt,
      callerOwnershipAtReadback: entry.callerOwnershipAtReadback };
    if (watch) {
      const history = watch.configurationHistory ?? [];
      assert(Array.isArray(history), 'Invalid existing owner history');
      const same = history.find(item => order(item.readbackAt, baseline.readbackAt) === 0);
      if (same) {
        assert(same.afterDigest === baseline.afterDigest &&
          (same.callerOwnershipAtReadback === undefined || same.callerOwnershipAtReadback === baseline.callerOwnershipAtReadback),
        'Conflicting same-time reviewed owner baseline');
      } else {
        watch.configurationHistory = [...history, { ...baseline, watchId: watch.id }].sort((a, b) => order(a.readbackAt, b.readbackAt));
      }
    } else if (!role.configuration || order(role.configuration.readbackAt, baseline.readbackAt) < 0) {
      role.configuration = baseline;
    } else if (order(role.configuration.readbackAt, baseline.readbackAt) === 0) {
      assert(role.configuration.afterDigest === baseline.afterDigest &&
        (role.configuration.callerOwnershipAtReadback === undefined || role.configuration.callerOwnershipAtReadback === baseline.callerOwnershipAtReadback),
      'Conflicting same-time reviewed role baseline');
    }
  }
  return { ledger: nextLedger, operational: nextOperational };
}
// Select scope before applying it; a distant predecessor is never borrowed.
function selectReviewedBaselines(evidence, registry) {
  const candidates = new Map();
  for (const value of evidence) {
    assert(keys(value, ['schemaVersion', 'registryVersion', 'tasks']) &&
      value.schemaVersion === 1 && /^\d+\.\d+\.\d+$/.test(value.registryVersion) &&
      Array.isArray(value.tasks) && value.tasks.length && !candidates.has(value.registryVersion),
      'Invalid or duplicate reviewed configuration evidence envelope');
    candidates.set(value.registryVersion, value);
  }
  const previous = registry.readerReview?.registryTransition?.previousRegistryVersion;
  return candidates.get(registry.registryVersion) ?? candidates.get(previous) ?? null;
}
module.exports = { withReviewedBaselines, selectReviewedBaselines };
