const {isDeepStrictEqual} = require('node:util');
const {apex,www,redirectStatusAt} = require('../../worker/public-host-routing.cjs');

const probePaths = [
  '/?product=itsi&platform=enterprise&host=10.2&from=5.0.2&to=5.0.3&category=All&reviewed=2026-11-29&perspective=overview',
  '/ripple/updates',
];
const maxProbeAgeMs = 15*60*1000;
const fullHosts = status => status === null ? [apex,www] : [apex];
const outcomeTime = receipt => Math.max(Date.parse(receipt.publishedAt) || 0, Date.parse(receipt.reconciledAt) || 0);

function isAffirmativeReaderPass(check) {
  // A successful pause render can retain file hashes and the original question.
  // Its disposition must take precedence over a copied aggregate pass status.
  return check?.status === 'passed' && check.scopeOutcome === undefined &&
    check.followUpReviewBy === undefined && (check.sourceReviewCredit === undefined || check.sourceReviewCredit === true);
}

function releaseBinding(receipt,projectId,publication) {
  return {projectId, sourceCommit:receipt.sourceCommit, validationRunId:receipt.validationRunId, validationRunAttempt:1,
    versionId:receipt.versionId, deploymentId:receipt.deploymentId, revision:publication.revision};
}

function ownerBinding(manifest,attempt) {
  const binding = {revision:manifest.revision,digest:manifest.digest};
  if (attempt) {
    for (const key of ['taskId','schedulerRunId','startedAt']) {
      if (!attempt[key]) throw Error('Owner redirect evidence requires the native task ID, occurrence and start');
      binding[key] = attempt[key];
    }
  }
  return binding;
}

// Input to both release collectors is the steward receipt plus the independent Sites read.
function collectorRelease(input,sha,projectId,publication) {
  const {steward, deployment} = input;
  if (!steward || !deployment || deployment.status !== 'succeeded' || deployment.type !== 'publish' ||
      deployment.project_id !== projectId || !steward.deploymentId || deployment.id !== steward.deploymentId ||
      !steward.versionId || deployment.version_id !== steward.versionId || steward.sourceCommit !== sha ||
      !Number.isSafeInteger(steward.validationRunId) || steward.validationRunId < 1) throw Error('Release collection identity mismatch');
  const time = outcomeTime(steward);
  const deployedAt = Date.parse(deployment.updated_at);
  if (!Number.isFinite(deployedAt) || !time || time < deployedAt || time > Date.now() ||
      (steward.publishedAt != null && Date.parse(steward.publishedAt) !== deployedAt) ||
      (steward.reconciledAt != null && !(Date.parse(steward.reconciledAt) >= deployedAt))) {
    throw Error('Invalid release observation time');
  }
  return {time,binding:releaseBinding(steward,projectId,publication)};
}

async function collectRedirect(purpose,binding,fetchImpl = fetch) {
  const startedAt = new Date().toISOString();
  const probes = [];
  for (const path of probePaths) {
    const requestedUrl = www+path;
    const response = await fetchImpl(requestedUrl,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
    try {
      probes.push({requestedUrl,responseUrl:response.url,status:response.status,location:response.headers.get('location'),
        redirectMode:'manual',redirected:response.redirected,checkedAt:new Date().toISOString()});
    } finally { await response.body?.cancel(); }
  }
  return {schemaVersion:1,purpose,binding,startedAt,completedAt:new Date().toISOString(),probes};
}

function matchesRedirect(receipt,purpose,binding,status,earliest,latest) {
  if (![307,308].includes(status) || receipt?.schemaVersion !== 1 || receipt.purpose !== purpose || !isDeepStrictEqual(receipt.binding,binding) ||
      !Array.isArray(receipt.probes) || receipt.probes.length !== probePaths.length) return false;
  const start = Date.parse(receipt.startedAt), end = Date.parse(receipt.completedAt);
  if (!(start >= earliest && start >= latest-maxProbeAgeMs && end >= start && end <= latest)) return false;
  return probePaths.every(path => receipt.probes.some(p => p?.requestedUrl === www+path && p.responseUrl === p.requestedUrl &&
    p.redirectMode === 'manual' && p.redirected === false && p.status === status && p.location === apex+path &&
    Date.parse(p.checkedAt) >= start && Date.parse(p.checkedAt) <= end));
}

module.exports = {apex,www,redirectStatusAt,fullHosts,probePaths,maxProbeAgeMs,outcomeTime,releaseBinding,ownerBinding,collectorRelease,collectRedirect,matchesRedirect,isAffirmativeReaderPass};
