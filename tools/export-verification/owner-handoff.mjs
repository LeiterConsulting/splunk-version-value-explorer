// Locate exact changed owner receipts for this validation. Read Git blobs only through the checked-out PR head.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {requireFeedCheckpoint} from './owner-feed-checkpoint.mjs';
import {obsoletePauseDuplicate,ownerPause} from './owner-pause.mjs';
import {assessedSources} from './owner-source-evidence.mjs';
import {itsiEditorialScope} from './owner-itsi-scope.mjs';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const coverage = require('../../scripts/lib/automation-coverage.cjs');
const native = require('../../scripts/lib/native-issue-feed.cjs');
const {sameAttemptStart} = require('../../scripts/lib/task-runtime.cjs');
const registry = require('../../content/automation-coverage.json');
const [watchId,base] = process.argv.slice(2);
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const head = git('rev-parse','HEAD');
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const caps = registry.capabilities.filter(c => c.mandatory && c.primaryOwner === watchId);
assert(caps.length,'Unknown primary owner');
const itsiScope = itsiEditorialScope(watchId,base,head);
const templates = require('./owner-questions.json').filter(q => caps.some(c => c.id === q.capabilityId))
  .map(q => ({...q,registryVersion:registry.registryVersion}));
let files = [];
if (base) {
  assert(/^[a-f0-9]{40}$/.test(base),'Exact comparison commit required');
  files = git('diff','--name-only','--diff-filter=AM',base+'...'+head,'--','docs/audits')
    .split('\n').filter(f => /^docs\/audits\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+-coverage\.json$/.test(f));
}
const receipts = [], observations = [];
const feedChecks = new Map();
let feedIndex;
function checkFeed(file,audit){
  if (feedChecks.has(file)) return;
  try {
    feedIndex ??= read('feeds/issues/v1/index.json');
    requireFeedCheckpoint(feedIndex,audit.issueFeed?.publicationId,file=>fs.readFileSync('feeds/issues/v1/'+file));
    feedChecks.set(file,{file,status:'passed'});
  } catch(error) {
    feedChecks.set(file,{file,status:'held',reason:error.message});
  }
}
const receiptQuestions = [], newest = new Map();
for (const file of files) {
  const run = read(file);
  if (run.watchId !== watchId && !(itsiScope?.receiptFile === file && itsiScope.reviewWatchId === run.watchId)) continue;
  coverage.validateRun(run,registry);
  coverage.validateTaskOwner(run);
  assert(run.auditBindings?.length,'Missing source audit');
  const execution = run.execution || {};
  let bound = run.kind === 'saved-task-execution' && !!execution.schedulerRunId && !!execution.taskId;
  const sourceAudits = [];
  for (const binding of run.auditBindings) {
    assert(native.watchFor(binding.file) === run.watchId,'Source audit belongs to a different watch');
    const audit = read(binding.file);
    assert(audit.automationCoverage?.runFile === file && native.reviewDigest(audit) === binding.reviewDigest,'Source binding differs');
    coverage.validateBoundExecution(run,audit);
    checkFeed(binding.file,audit);
    sourceAudits.push({file:binding.file,blob:git('rev-parse',head+':'+binding.file),reviewDigest:binding.reviewDigest});
    bound &&= audit.execution?.taskId === execution.taskId && audit.execution?.schedulerRunId === execution.schedulerRunId &&
      sameAttemptStart(audit.execution?.startedAt,execution.startedAt);
  }
  const receipt = {file,blob:git('rev-parse',head+':'+file),kind:run.kind,sourceAuditBindsAttempt:bound,
    sourceAudits, nativeAttempt:bound ? {watchId,taskId:execution.taskId,runId:execution.schedulerRunId,
      startedAt:execution.startedAt} : null};
  receipts.push(receipt);
  observations.push(...assessedSources(run,sourceAudits,caps,receipt));
  const attempt = {bound, watchId, taskId:execution.taskId, runId:execution.schedulerRunId, startedAt:execution.startedAt};
  for (const row of run.coverage.filter(r => caps.some(c => c.id === r.capabilityId))) {
    const last = newest.get(row.capabilityId);
    const time = Date.parse(run.recordedAt);
    if (!last || time > last.time) newest.set(row.capabilityId,{row,file,...attempt,recordedAt:run.recordedAt,time});
    else if (time === last.time) newest.set(row.capabilityId,{time,bound:false});
  }
  for (const row of run.coverage.filter(r => caps.some(c => c.id === r.capabilityId) && r.readerReview)) {
    for (const proof of [row.readerReview,...(row.additionalReaderReviews || [])]) {
      const {question,routeId,region,sourceId,claimIds,answer,reportAnswer} = proof;
      receiptQuestions.push({recordedAt:run.recordedAt, attempt:{...attempt, disposition:row.disposition}, question:{capabilityId:row.capabilityId,question,routeId,region,sourceId,claimIds,answer,reportAnswer,registryVersion:run.registryVersion}});
    }
  }
}
const feedDeclarations = Array.from(feedChecks.values());
const feedReady = feedDeclarations.every(row=>row.status==='passed');
console.log(JSON.stringify({watchId,head,base:base || null,receipts,assessedSources:observations,feedDeclarations,
  ...(itsiScope ? {itsiScope} : {})},null,2));
// Attach bounded alternatives only to registered templates, never to an
// affirmative question from a completed source receipt.
const registered = templates.map(question => {
  const pause = ownerPause(question,newest.get(question.capabilityId));
  return pause ? {...question,pause} : question;
});
const selectedQuestions = [...registered,...receiptQuestions
  .filter(({question,recordedAt,attempt}) => !registered.some(template =>
    obsoletePauseDuplicate(question,recordedAt,template,newest.get(question.capabilityId),attempt)))
  .map(({question}) => question)];
const activeQuestions = itsiScope ? selectedQuestions.filter(question => question.capabilityId === itsiScope.capabilityId) : selectedQuestions;
if (itsiScope) activeQuestions.push({
  capabilityId:itsiScope.capabilityId, registryVersion:registry.registryVersion, routeId:'advisor-prerequisites',
  question:'What are the documented minimum versions for the built-in ITSI subagent?',
  region:'.advisor-brief-section', sourceId:'aiSaiaAbout', claimIds:['ai-itsi-subagent'],
  answer:'The assessed ITSI integration documents ITSI 5.0.0+, SAIA 2.2.0+ and Splunk MCP Server 1.2.1+.',
});
fs.writeFileSync('owner-review/questions.json',JSON.stringify(activeQuestions,null,2)+'\n');
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,'selected='+(!base || !!receipts.length)+'\nfeed_ready='+feedReady+'\n');
