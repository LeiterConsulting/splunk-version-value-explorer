const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {readerChecks} = require('./reader-review.cjs');
const {sameAttemptStart} = require('./task-runtime.cjs');
const {apex,www,redirectStatusAt,ownerBinding,matchesRedirect,isAffirmativeReaderPass} = require('./public-host-evidence.cjs');
const hosts = [apex,www];
const {select:selectPlatformRetry} = require('./owner-reader-retry.cjs');
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const evidenceObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const esLegacyKeys = ['checkedAt','checks','digest','execution','kind','origin','revision','runId','watchId'];

function receiptView(value, run) {
  if (!evidenceObject(value)) return null;
  if (Object.hasOwn(value,'attempt') || Object.hasOwn(value,'ownerReaderResult')) {
    if (Object.hasOwn(value,'execution') || Object.hasOwn(value,'checks')) return null;
    return value;
  }
  // ES saved actual two-origin receipts in a flat shape. Only map the exact
  // recorded envelope; the caller has already verified the unchanged bytes.
  if (run.watchId !== 'es-editions-watch' || value.watchId !== run.watchId ||
      value.kind !== 'saved-task-execution' || value.runId !== run.runId ||
      !evidenceObject(value.execution) || !Array.isArray(value.checks) ||
      Object.keys(value).length !== esLegacyKeys.length ||
      !esLegacyKeys.every(key => Object.hasOwn(value,key))) return null;
  return {attempt:value.execution, ownerReaderResult:value};
}

function artifact(root, filename, cache) {
  if (typeof filename !== 'string' || !/^docs\/audits\/[a-zA-Z0-9_-]+\.json$/.test(filename)) return null;
  if (!cache.has(filename)) {
    const full = path.join(root,filename);
    let record = null;
    if (fs.lstatSync(full,{throwIfNoEntry:false})?.isFile()) {
      const bytes = fs.readFileSync(full);
      try { record = {sha:createHash('sha256').update(bytes).digest('hex'),value:JSON.parse(bytes)}; }
      catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    }
    cache.set(filename,record);
  }
  return cache.get(filename);
}

function matches(origin, proof, row, run, cap, record) {
  if (!record || record.sha !== origin.receiptSha256 || !hash(origin.htmlSha256) || !hash(origin.pdfSha256) ||
      !hash(origin.digest) || !/^content-[0-9a-f]+$/.test(origin.revision || '')) return false;
  const {attempt,ownerReaderResult:report} = receiptView(record.value,run) || {};
  if (!attempt?.schedulerRunId || attempt.schedulerRunId !== run.execution?.schedulerRunId || !attempt.taskId ||
      attempt.taskId !== run.execution.taskId || !sameAttemptStart(attempt.startedAt,run.execution.startedAt)) return false;
  if (report?.origin !== origin.origin || report.revision !== origin.revision || report.digest !== origin.digest) return false;
  const source = cap.sources.find(s => s.id === proof.sourceId);
  return !!source && Array.isArray(report.checks) && report.checks.some(check => isAffirmativeReaderPass(check) &&
    check.routeId === proof.routeId && check.checkedAt === origin.checkedAt && check.htmlSha256 === origin.htmlSha256 &&
    check.pdfSha256 === origin.pdfSha256 && Array.isArray(check.sections) && check.sections.includes(row.capabilityId) &&
    Array.isArray(check.expectations) && check.expectations.some(q => q?.capabilityId === row.capabilityId && q.routeId === proof.routeId &&
      q.region === proof.region && q.sourceId === proof.sourceId && q.sourceUrl === source.url &&
      q.answer === proof.answer && (q.reportAnswer || q.answer) === (proof.reportAnswer || proof.answer) &&
      Array.isArray(q.claimIds) && proof.claimIds.every(id => q.claimIds.includes(id))));
}

// The caller also checks every accepted observation against the terminal native clock.
function ownerReaderTimes(root,run,registry,cache = new Map(),hostHistory) {
  const bySection = {};
  const start = Date.parse(run.execution?.startedAt);
  if (!Number.isFinite(start)) return bySection;
  const status = redirectStatusAt(start,hostHistory);
  for (const row of run.coverage) {
    if (!row.readerReview || !Array.isArray(row.publicOriginEvidence)) continue;
    const cap = registry.capabilities.find(c => c.id === row.capabilityId);
    if (!cap || (status !== null && row.publicOriginEvidence.some(ref => ref?.origin === www))) continue;
    const times = [];
    for (const proof of readerChecks(row)) {
      const candidates = row.publicOriginEvidence.filter(origin => hosts.includes(origin?.origin) &&
        Number.isFinite(Date.parse(origin.checkedAt)) && redirectStatusAt(Date.parse(origin.checkedAt),hostHistory) === status &&
        matches(origin,proof,row,run,cap,artifact(root,origin.receipt,cache)));
      if (status !== null) {
        const candidate = candidates.find(origin => {
          if (origin.origin !== apex) return false;
          const report = artifact(root,origin.receipt,cache).value.ownerReaderResult;
          const end = Date.parse(report.checkedAt);
          return Date.parse(origin.checkedAt) <= end && redirectStatusAt(end,hostHistory) === status &&
            matchesRedirect(report.redirectEvidence,'owner',ownerBinding(origin,run.execution),status,start,end);
        });
        if (!candidate) break;
        const {redirectEvidence} = artifact(root,candidate.receipt,cache).value.ownerReaderResult;
        times.push(candidate.checkedAt,redirectEvidence.completedAt);
        continue;
      }
      const a = candidates.find(x => x.origin === hosts[0] && candidates.some(y =>
        y.origin === hosts[1] && y.digest === x.digest && y.revision === x.revision));
      if (!a) break;
      const b = candidates.find(y => y.origin === hosts[1] && y.digest === a.digest && y.revision === a.revision);
      times.push(a.checkedAt,b.checkedAt);
    }
    if (times.length === 2*readerChecks(row).length) bySection[row.capabilityId] = times;
    else if (status === null) {
      const retry = selectPlatformRetry(root,run,row,cap,file=>artifact(root,file,cache),
        time=>redirectStatusAt(Date.parse(time),hostHistory) === null);
      if (retry) bySection[row.capabilityId] = retry;
    }
  }
  return bySection;
}
module.exports = {ownerReaderTimes};
