/* Read-only reconciliation of supported native snapshots. Never schedules or mutates tasks. */
const crypto = require('node:crypto');
const operationalContract = require('./operational-roles.cjs');
const digest = text => crypto.createHash('sha256').update(text).digest('hex');
const headings = new Map([
  ['version-release-watch', 'Version Release Watch'], ['version-guidance-audit', 'Version Guidance Audit'],
  ['es-editions-watch', 'ES Editions Watch'], ['csp-fedramp-watch', 'CSP FedRAMP Watch']
]);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const safeId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value) ? value : null;
const nativeStatuses = ['completed','failed','running','in_progress','pending','cancelled','no_update'];
const validDigest = value => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value);
function time(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return NaN;
  const [year, month, day, hour, minute, second] = value.slice(0, 19).split(/[-T:]/).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate() || hour > 23 || minute > 59 || second > 59) return NaN;
  return Date.parse(value);
}
function compareInstants(left, right) {
  const difference = time(left) - time(right);
  if (difference !== 0) return difference;
  // Date.parse keeps milliseconds. Native attempts can differ below that precision.
  const fraction = value => Number((value.match(/\.(\d+)/)?.[1] || '').padEnd(9, '0'));
  return fraction(left) - fraction(right);
}
function sameAttemptStart(left, right) {
  return compareInstants(left,right) === 0;
}
// Unwrap supported native get/peek transports BEFORE inspecting/hashing saved objects.
// No rendered text parsing, runtime merge, field projection or recursive key sorting.
function nativeTasks(value, depth = 0) {
  if (depth > 8 || !object(value)) throw Error('Unsupported native task transport');
  if (Object.hasOwn(value, 'id')) {
    if (['structuredContent', 'automation', 'automations'].some(key => Object.hasOwn(value, key))) throw Error('Ambiguous native task transport');
    return [value];
  }
  if (object(value.structuredContent)) return nativeTasks(value.structuredContent, depth + 1);
  if (object(value.automation)) return nativeTasks(value.automation, depth + 1);
  if (Array.isArray(value.automations)) return value.automations.flatMap(task => nativeTasks(task, depth + 1));
  // Retain malformed raw entries for explicit missing-identity diagnostics.
  if (!['structuredContent', 'automation', 'automations'].some(key => Object.hasOwn(value, key))) return [value];
  throw Error('Unsupported native task transport');
}
function savedConfigurationDigest(native) {
  if (!object(native) || ['structuredContent', 'automation', 'automations', 'configurationDigest'].some(key => Object.hasOwn(native, key))) throw Error('Raw native saved object required before derived digest');
  const excluded = new Set(['run_details', 'last_run_time', 'next_run_time', 'updated_at']);
  const saved = Object.fromEntries(Object.keys(native).filter(key => !excluded.has(key)).sort().map(key => [key, native[key]]));
  return 'sha256:' + digest(JSON.stringify(saved));
}
function configuration(task, baseline, observedAt) {
  const { configurationDigest: asserted, ...native } = task;
  const actual = savedConfigurationDigest(native), issues = [];
  const required = ['id', 'title', 'prompt', 'schedule', 'timing_mode', 'is_enabled', 'default_timezone', 'environment_selection', 'environments'];
  if (required.some(key => !Object.hasOwn(native, key)) || ['id', 'title', 'prompt', 'schedule', 'timing_mode', 'default_timezone'].some(key => typeof native[key] !== 'string') || typeof native.is_enabled !== 'boolean') issues.push('native-saved-configuration-incomplete');
  if (asserted !== undefined && asserted !== actual) issues.push('supplied-configuration-digest-mismatch');
  let comparison = null;
  if (!validDigest(baseline?.afterDigest)) issues.push('saved-configuration-baseline-unavailable');
  else {
    if (actual === baseline.afterDigest) comparison = { method: 'legacy-exact-v1', digest: actual };
    else if (Object.hasOwn(native, 'is_self_owned_automation') && typeof native.is_self_owned_automation === 'boolean' &&
        Number.isFinite(time(baseline.readbackAt)) && compareInstants(baseline.readbackAt, observedAt) <= 0) {
      // Caller-relative transport metadata only. Never change the historical hash,
      // supplied-digest check, retained baseline or any other saved native field.
      const { is_self_owned_automation, ...withoutOwnership } = native;
      const compatible = savedConfigurationDigest(withoutOwnership);
      if (compatible === baseline.afterDigest) comparison = { method: 'native-caller-ownership-compat-v1', digest: compatible };
      else if (typeof baseline.callerOwnershipAtReadback === 'boolean' && baseline.callerOwnershipAtReadback !== is_self_owned_automation) {
        // The same saved owner can be inspected from its own chat or a separate observer.
        // Require the exact original full digest after substituting only that caller-relative flag.
        const priorCaller = savedConfigurationDigest({...native, is_self_owned_automation:baseline.callerOwnershipAtReadback});
        if (priorCaller === baseline.afterDigest) comparison = {method:'native-caller-ownership-perspective-v1',digest:priorCaller};
      }
    }
    if (!comparison) issues.push('saved-configuration-not-matched');
  }
  if (!Number.isFinite(time(baseline?.readbackAt))) issues.push('saved-configuration-readback-unavailable');
  else if (compareInstants(baseline.readbackAt, observedAt) > 0) issues.push('saved-configuration-readback-after-observation');
  return { status: issues.length ? 'unverified' : 'matched', digest: actual, comparison, issues };
}
function claimIdentity(content, identities) {
  const first = (typeof content === 'string' ? content : '').split('\n').find(line => line.trim()) || '';
  const heading = first.trim().replace(/^#{1,6}\s*/, '').replace(/^\*\*/, '');
  return identities.find(identity => identity.aliases.some(alias => {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('^' + escaped + '(?=$|[\\s:*—–-])', 'i').test(heading);
  }) || (identity.id === 'ripple-refresh' && /^Ripple[’']s (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2} refresh\b/i.test(heading)))?.id || null;
}
function attemptResult(task, observedAt, readbackAt, identity, identities, duplicates) {
  const last = task.run_details?.last_run, result = task.run_details?.latest_result;
  const running = ['running','in_progress'].includes(last?.recorded_status);
  const attemptIssues = [], resultIssues = [];
  const readback = time(readbackAt);
  const checkTime = (value, key, issues, actualEvent = true) => {
    const parsed = time(value);
    if (!Number.isFinite(parsed)) issues.push(key + '-time-unavailable');
    else if (actualEvent && compareInstants(value, observedAt) > 0) issues.push(key + '-clock-after-observation');
    return parsed;
  };
  let started, completed, scheduled;
  if (!object(last)) attemptIssues.push('no-recorded-run');
  else {
    if (!safeId(last.id)) attemptIssues.push('recorded-run-identity-unavailable');
    if (last.recorded_status !== 'completed') attemptIssues.push(last.recorded_status === 'no_update' ? 'recorded-run-output-suppressed' : nativeStatuses.includes(last.recorded_status) ? 'recorded-run-' + last.recorded_status : 'recorded-run-not-completed');
    started = checkTime(last.started_at, 'run-start', attemptIssues);
    if (!running || last.completed_at != null) completed = checkTime(last.completed_at, 'run-completion', attemptIssues);
    scheduled = checkTime(last.scheduled_for, 'run-scheduled', attemptIssues, false);
    if (compareInstants(last.completed_at, last.started_at) < 0) attemptIssues.push('run-time-order-invalid');
    if (!Number.isFinite(readback)) attemptIssues.push('run-configuration-readback-unavailable');
    else if (compareInstants(last.started_at, readbackAt) < 0) attemptIssues.push('run-predates-saved-amendment');
  }
  if (running && safeId(last?.id) && safeId(result?.run_id) && result.run_id !== last.id &&
      compareInstants(result.completed_at,last.started_at) <= 0) resultIssues.push('prior-result-displayed-during-current-run');
  else if (!object(result) || !safeId(last?.id) || result.run_id !== last.id) resultIssues.push('current-run-result-unavailable');
  else {
    checkTime(result.created_at, 'result-created', resultIssues);
    checkTime(result.completed_at, 'result-completion', resultIssues);
    const due = checkTime(result.scheduled_for, 'result-scheduled', resultIssues, false);
    if (compareInstants(result.created_at, last.started_at) < 0 || compareInstants(result.completed_at, last.started_at) < 0) resultIssues.push('result-predates-current-attempt');
    if (compareInstants(result.completed_at, last.completed_at) < 0) resultIssues.push('result-predates-current-attempt-completion');
    if (Number.isFinite(due) && Number.isFinite(scheduled) && !sameAttemptStart(result.scheduled_for, last.scheduled_for)) resultIssues.push('result-schedule-does-not-match-attempt');
    const content = typeof result.content_text === 'string' ? result.content_text : '';
    const claimed = claimIdentity(content, identities);
    if (claimed !== identity.id) resultIssues.push('result-lacks-own-' + identity.kind + '-identity');
    if (claimed && claimed !== identity.id) resultIssues.push('result-names-another-' + identity.kind + ':' + claimed);
    if (result.content_truncated !== false) resultIssues.push('result-truncated-or-unconfirmed');
    if (!content.trim() || result.is_failure_message !== false) resultIssues.push('result-not-success-evidence');
    if (result.requires_user_action === true) resultIssues.push('result-requires-user-action');
    if (/^\s*(?:no_update|\[no_update\])\s*$/i.test(content) || last.recorded_status === 'no_update') resultIssues.push('result-output-suppressed');
    const peers = duplicates.get(digest(content)) || [];
    if (peers.some(peer => peer.taskId !== task.id)) resultIssues.push(identity.kind === 'watch' && peers.some(peer => peer.taskId !== task.id && peer.kind === 'watch') ? 'duplicate-result-across-watches' : 'duplicate-result-across-roles');
  }
  return {
    attempt: { status: attemptIssues.length ? 'unverified' : 'completed', schedulerRunId: safeId(last?.id),
      startedAt: Number.isFinite(started) ? last.started_at : null, completedAt: Number.isFinite(completed) ? last.completed_at : null,
      recordedStatus: nativeStatuses.includes(last?.recorded_status) ? last.recorded_status : null, issues: attemptIssues },
    result: { status: resultIssues.length ? 'unverified' : 'matched', issues: resultIssues },
    // The native transport currently exposes no independent delivery receipt.
    delivery: { status: 'unknown', claimedDelivered: false }
  };
}
function validateOperationalContract(contract) {
  const validRole = role => object(role) && safeId(role.roleId) && safeId(role.taskId);
  if (!object(contract) || typeof contract.contractVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(contract.contractVersion) ||
      !Array.isArray(contract.roles) || !contract.roles.length || !Array.isArray(contract.optionalTasks) ||
      contract.roles.some(role => !validRole(role) || !Array.isArray(role.reportAliases) || !role.reportAliases.length || role.reportAliases.some(alias => typeof alias !== 'string' || !alias.trim() || /[\r\n]/.test(alias)) || (role.configuration !== null && !object(role.configuration))) ||
      contract.optionalTasks.some(role => !validRole(role))) throw Error('Invalid operational role contract');
  const entries = [...contract.roles, ...contract.optionalTasks];
  if (new Set(entries.map(role => role.roleId)).size !== entries.length || new Set(entries.map(role => role.taskId)).size !== entries.length) throw Error('Duplicate operational role/task identity');
}
// A new schedule can be saved and independently read before its first service day.
// Keep earlier observations on the baseline in effect when they were captured.
function watchBaseline(saved, observedAt) {
  let previous = saved.currentConfiguration || saved;
  let lastRead;
  // A same-day retry can use a new saved clock. Choose its baseline by observation
  // time before comparing any hashes. Preserve every earlier independent read.
  if (saved.configurationHistory !== undefined && !Array.isArray(saved.configurationHistory)) throw Error('Invalid dated owner configuration');
  for (const entry of saved.configurationHistory || []) {
    if (!object(entry)) throw Error('Invalid dated owner configuration');
    const at = time(entry.readbackAt);
    if (entry.watchId !== saved.id || entry.taskId !== saved.taskId || !validDigest(entry.afterDigest) ||
        !Number.isFinite(at) || compareInstants(entry.readbackAt, lastRead) <= 0) throw Error('Invalid dated owner configuration');
    if (compareInstants(entry.readbackAt, observedAt) <= 0 && !(compareInstants(previous.readbackAt, entry.readbackAt) > 0)) previous = entry;
    lastRead = entry.readbackAt;
  }
  const next = saved.scheduledConfiguration;
  if (next === undefined) return previous;
  const effective = time(next?.effectiveFrom), captured = time(next?.readbackAt);
  if (!Number.isFinite(effective) || !Number.isFinite(captured) || compareInstants(next.readbackAt, next.effectiveFrom) > 0 || !validDigest(next?.afterDigest)) {
    throw Error('Invalid prospective watch configuration');
  }
  if (compareInstants(observedAt, next.effectiveFrom) < 0 || (compareInstants(previous.readbackAt, next.readbackAt) > 0 &&
      compareInstants(previous.readbackAt, observedAt) <= 0)) return previous;
  return next;
}
function inspect(snapshot, { registry, ledger, runs, operational = operationalContract }) {
  validateOperationalContract(operational);
  if (!snapshot || !Number.isFinite(time(snapshot.observedAt)) || compareInstants(snapshot.observedAt, new Date().toISOString()) > 0 || !Array.isArray(snapshot.tasks)) throw Error('Actual observed task snapshot required');
  const tasks = snapshot.tasks.flatMap(task => nativeTasks(task));
  const amendment = ledger.amendments.find(a => a.registryVersion === registry.registryVersion);
  if (!amendment) throw Error('Matching amendment required');
  const identities = [
    ...amendment.savedTasks.map(saved => ({ id: saved.id, taskId: saved.taskId, kind: 'watch', aliases: [saved.id, headings.get(saved.id)].filter(Boolean), baseline: watchBaseline(saved, snapshot.observedAt) })),
    ...operational.roles.map(role => ({ id: role.roleId, taskId: role.taskId, kind: 'role', aliases: [role.roleId, ...role.reportAliases], baseline: role.configuration }))
  ];
  if (new Set(identities.map(i => i.taskId)).size !== identities.length || new Set(identities.map(i => i.id)).size !== identities.length) throw Error('Duplicate declared role/task identity');
  const outputs = new Map(), byId = new Map();
  for (const task of tasks) {
    const matches = byId.get(task.id) || []; matches.push(task); byId.set(task.id, matches);
    const identity = identities.find(i => i.taskId === task.id), last = task.run_details?.last_run, result = task.run_details?.latest_result;
    if (!identity || task.is_enabled !== true || !object(last) || !object(result) || !safeId(last.id) || last.id !== result.run_id || typeof result.content_text !== 'string' || !result.content_text.trim()) continue;
    const key = digest(result.content_text), peers = outputs.get(key) || [];
    peers.push(identity); outputs.set(key, peers);
  }
  const reconcile = identity => {
    const matches = byId.get(identity.taskId) || [], task = matches[0];
    const label = identity.kind === 'watch' ? { watchId: identity.id } : { roleId: identity.id };
    if (matches.length !== 1) return { ...label, taskId: identity.taskId, accepted: false, configuration: { status: 'unverified' }, attempt: { status: 'unverified' }, result: { status: 'unverified' }, delivery: { status: 'unknown', claimedDelivered: false }, issues: [matches.length ? 'duplicate-actual-task' : 'missing-actual-task'] };
    const config = configuration(task, identity.baseline, snapshot.observedAt), evidence = attemptResult(task, snapshot.observedAt, identity.baseline?.readbackAt, identity, identities, outputs);
    const issues = [...config.issues, ...evidence.attempt.issues];
    if (task.is_enabled !== true) issues.push('participating-task-disabled');
    let matchingReceiptIds = [], ownerReceiptIds = [], verifiedReviewReceiptIds = [];
    if (identity.kind === 'watch') {
      const matchingRuns = runs.filter(r => r.kind === 'saved-task-execution' && r.watchId === identity.id && r.registryVersion === registry.registryVersion && r.execution?.taskId === task.id && evidence.attempt.schedulerRunId && r.execution.schedulerRunId === evidence.attempt.schedulerRunId);
      const matchingAttempts = matchingRuns.filter(r => sameAttemptStart(r.execution.startedAt, task.run_details?.last_run?.started_at));
      ownerReceiptIds = matchingAttempts.map(r => r.runId).filter(Boolean);
      // Report identity and product review are independently meaningful during a registry transition.
      // Qualification for activation still requires the current version and its saved configuration.
      const lastStart = task.run_details?.last_run?.started_at;
      const traceable = runs.filter(r => {
        if (!r.boundAttempt || !r.runId || r.kind !== 'saved-task-execution' || r.watchId !== identity.id ||
            r.execution?.taskId !== task.id || !evidence.attempt.schedulerRunId ||
            r.execution.schedulerRunId !== evidence.attempt.schedulerRunId || !sameAttemptStart(r.execution.startedAt,lastStart)) return false;
        const version = ledger.amendments.find(a => a.registryVersion === r.registryVersion);
        return version?.savedTasks.some(t => t.id === identity.id && t.taskId === task.id) &&
          compareInstants(version.recordedAt, lastStart) <= 0;
      });
      // Attribute an original that another watch echoed only with an independent owner receipt.
      // A foreign heading, shared attempt ID, missing receipt or other result error stays unverified.
      const resultIssues = evidence.result.issues;
      const last = task.run_details?.last_run, content = task.run_details?.latest_result?.content_text;
      const ownRunId = last?.id;
      const sharedAttempt = ownRunId && tasks.some(other => other.id !== task.id && other.run_details?.last_run?.id === ownRunId);
      if (sharedAttempt) {
        resultIssues.push('native-attempt-shared-across-tasks');
        evidence.result.status = 'unverified';
      } else if (traceable.length && resultIssues.length === 1 && resultIssues[0] === 'duplicate-result-across-watches' &&
          outputs.get(digest(content)).every(peer => peer.kind === 'watch') && claimIdentity(content, identities) === identity.id) {
        evidence.result = {status:'matched', issues:[], copiedToOtherWatch:true};
      }
      if (task.is_enabled === true && evidence.attempt.status === 'completed' && evidence.result.status === 'matched') {
        matchingReceiptIds = ownerReceiptIds;
      }
      if (task.is_enabled === true && evidence.result.status === 'matched' &&
          evidence.attempt.issues.every(issue => issue === 'run-configuration-readback-unavailable')) {
        verifiedReviewReceiptIds = traceable.map(r => r.runId);
      }
      if (!matchingRuns.length) issues.push('no-matching-current-coverage-receipt');
      else if (!matchingAttempts.length) issues.push('coverage-attempt-start-not-matched');
      else if (!matchingAttempts.some(r => r.coverageComplete && r.deliveryComplete && r.claimedComplete && r.publication?.claimedDelivered)) issues.push('coverage-or-delivery-incomplete');
    }
    issues.push(...evidence.result.issues);
    return { ...label, taskId: identity.taskId, schedulerRunId: evidence.attempt.schedulerRunId, recordedStatus: evidence.attempt.recordedStatus,
      isEnabled: typeof task.is_enabled === 'boolean' ? task.is_enabled : null,
      ...(identity.kind === 'watch' && { matchingReceiptIds, ownerReceiptIds, verifiedReviewReceiptIds }),
      configuration: config, ...evidence, accepted: issues.length === 0, issues };
  };
  const watches = identities.filter(i => i.kind === 'watch').map(reconcile), roles = identities.filter(i => i.kind === 'role').map(reconcile);
  const inventory = {
    checked: identities.filter(i => byId.has(i.taskId)).map(i => ({ roleId: i.id, taskId: i.taskId })),
    missingRoles: identities.filter(i => !byId.has(i.taskId)).map(i => i.id),
    duplicateTaskIds: [...byId].filter(([, matches]) => matches.length > 1).map(([id]) => safeId(id)),
    missingTaskIdentities: tasks.flatMap((task, index) => safeId(task.id) ? [] : [index]),
    optional: tasks.filter(task => operational.optionalTasks.some(optional => optional.taskId === task.id)).map(task => ({ taskId: task.id, isEnabled: typeof task.is_enabled === 'boolean' ? task.is_enabled : null, status: 'not-recurring-participant' })),
    unregistered: tasks.filter(task => !identities.some(i => i.taskId === task.id) && !operational.optionalTasks.some(optional => optional.taskId === task.id)).map(task => ({ taskId: safeId(task.id), status: 'unregistered' }))
  };
  return { observedAt: snapshot.observedAt, status: watches.every(w => w.accepted) ? 'evidence-matched' : 'unverified', watches, inventory,
    operational: { contractVersion: operational.contractVersion, status: roles.every(role => role.accepted) ? 'evidence-matched' : 'unverified', roles, claimedDelivered: false,
      qualification: 'Operational configuration/attempt/result reconciliation only. No content coverage, pilot activation, scheduler repair or notification delivery is established.' },
    claimedDelivered: false, qualification: 'Read-only identity/configuration/receipt reconciliation; matching evidence does not independently establish source truth, actual permissions, future dispatch or production delivery. Null next_run_time is unknown, not proof a task is disabled. No task, timer, retry or activation is created.' };
}
module.exports = { inspect, savedConfigurationDigest, nativeTasks, sameAttemptStart, compareInstants };
