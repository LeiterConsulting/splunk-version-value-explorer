'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {inspect} = require('./shadow-collection-checkpoint.cjs');
const {decideRetry} = require('./shadow-collection-retry.cjs');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const decode = bytes => JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
const owners = ['version-release-watch','es-editions-watch','csp-fedramp-watch'];
const required = {claimAndReaderProof:false,signedCurrentCandidate:false,independentReviewOfThoseArtifacts:false};

// All files must come from the original, independently verified artifact ZIPs.
// This verifier checks the receipt chain and has no collection or write capability.
function verifyReceiptChain(plan, run, read) {
  const source = read('collector/checkpoint.json');
  const original = read('initial/checkpoint.json');
  const batchBytes = read('initial/batch.json');
  const afterBytes = read('processor/after-cutoff.json');
  const auditBytes = read('audit/audit.json');
  const [checkpoint, initial, batch, after, audit] = [source, original, batchBytes, afterBytes, auditBytes].map(decode);
  const before = decode(read('processor/before-cutoff.json'));
  const admission = decode(read('admission/admission.json'));
  const control = decode(read('collector/control.json'));
  const firstControl = decode(read('initial/control.json'));
  const retries = decode(read('collector/retry-transitions.json'));
  const {attempt} = checkpoint;
  assert(batch.schema===1 && retries.schema===1,'Unsupported retry receipt schema');
  assert.equal(run.conclusion,'success');
  assert.equal(run.run_attempt,1);
  assert.equal(attempt.runId,String(run.id),'GitHub run mismatch');
  assert.equal(attempt.runAttempt,String(run.run_attempt),'GitHub attempt mismatch');
  assert.equal(attempt.commit,run.head_sha,'GitHub commit mismatch');
  assert(Date.parse(run.run_started_at)<=Date.parse(attempt.startedAt) &&
    Date.parse(admission.observedAt)<=Date.parse(run.updated_at)+999,'GitHub run clock mismatch');
  for (const receipt of [initial, batch, before, after, audit, admission, control, firstControl, retries]) {
    assert.deepEqual(receipt.attempt,attempt,'Receipt attempt mismatch');
  }
  for (const receipt of [batch, before, after, audit, admission, control, firstControl, retries]) {
    assert.equal(receipt.publicationAllowed,false,'Shadow receipt granted publication');
  }
  const start = Date.parse(attempt.startedAt), cutoff = Date.parse(control.cutoff);
  assert.equal(cutoff-start,80000,'Shadow cutoff changed');
  assert.equal(firstControl.cutoff,control.cutoff);
  assert.equal(batch.cutoffMs,cutoff);
  const clocks = [attempt.startedAt, firstControl.capturedAt, control.capturedAt, before.observedAt, after.observedAt, audit.observedAt, admission.observedAt].map(Date.parse);
  assert(clocks.every((clock,i)=>Number.isFinite(clock) && (i===0 || clocks[i-1]<=clock)) &&
    clocks[3]<cutoff && clocks[4]>=cutoff,'Missing real clock on either side of cutoff');
  assert(batch.plannedAt>=clocks[1] && batch.plannedAt<=clocks[2],'Retry plan outside checkpoint window');
  assert.equal(control.digest,sha256(source),'Final checkpoint digest mismatch');
  assert.equal(firstControl.digest,sha256(original),'Initial checkpoint digest mismatch');
  assert.equal(batch.checkpointDigest,firstControl.digest);
  assert.equal(batch.planDigest,plan.planDigest);
  assert.equal(retries.claimDigest,sha256(batchBytes),'Retry claim digest mismatch');
  assert.deepEqual(read('collector/initial-checkpoint.json'),original,'Initial checkpoint lost on restart');
  assert.deepEqual(read('collector/initial-control.json'),read('initial/control.json'));
  assert.deepEqual(read('collector/batch.json'),batchBytes,'Retry claim changed on restart');

  const originalRows = new Map(initial.rows.map(row=>[row.url,row]));
  const expectedRetries = initial.rows.filter(row=>row.retrySignal).map(row=>({url:row.url,initial:row.retrySignal,
    ...decideRetry(row.retrySignal,{nowMs:batch.plannedAt,cutoffMs:cutoff,minimumBackoffMs:900,reserveMs:14000})}));
  assert.deepEqual(batch.decisions,expectedRetries,'Retry decisions differ from original signals');
  assert.deepEqual(batch.claims,expectedRetries.filter(row=>['request-claim','wait'].includes(row.action)));
  const claims = new Map(batch.claims.map(claim=>[claim.url,claim]));
  const processed = new Set();
  const expectedRows = new Map(originalRows);
  let retryDispatches = 0;
  for (const record of retries.records) {
    const claim = claims.get(record.url);
    assert(claim && !processed.has(record.url),'Duplicate or unclaimed retry');
    processed.add(record.url);
    if (!record.dispatchedAt) {
      assert(['insufficient-time-after-checkpoint','reserve-exhausted'].includes(record.reason));
      continue;
    }
    retryDispatches++;
    const dispatch = Date.parse(record.dispatchedAt);
    const result = record.result;
    assert(record.notBeforeMs===claim.notBeforeMs && dispatch>=claim.notBeforeMs && dispatch<claim.lastDispatchMs,
      'Retry dispatched outside the admitted window');
    assert(result.url===record.url && result.tries===2 && Date.parse(result.observedAt)>=dispatch &&
      Date.parse(result.observedAt)<=clocks[2],
      'Retry result is unbound');
    const accepted = result.status==='received' && Date.parse(result.observedAt)<cutoff;
    assert.equal(record.accepted,accepted);
    if (accepted) expectedRows.set(record.url,{...result,firstAttempt:originalRows.get(record.url)});
  }
  assert.equal(processed.size,claims.size,'A retry claim has no disposition');
  assert(initial.rows.every(row=>row.tries===1),'Initial collection contains a retry');
  assert.deepEqual(new Map(checkpoint.rows.map(row=>[row.url,row])),expectedRows,'Checkpoint lost or replaced rows');

  const replay = (cp,digest,observedAt,directory) => inspect({plan,attempt,checkpoint:cp,checkpointDigest:digest,
    observedAt,cutoff:control.cutoff,readBody:hash=>read(`${directory}/bytes/${hash}`)});
  replay(initial,firstControl.digest,firstControl.capturedAt,'initial');
  assert.deepEqual(replay(checkpoint,control.digest,before.observedAt,'collector'),before,'Pre-cutoff receipt mismatch');
  assert.deepEqual(replay(checkpoint,control.digest,after.observedAt,'collector'),after,'Post-cutoff receipt mismatch');
  const collected = Object.fromEntries(owners.map(owner=>[owner,0]));
  const held = [];
  const scopes = new Set();
  for (const {scope,owner,state,gaps} of after.dispositions) {
    assert(Object.hasOwn(collected,owner) && !scopes.has(scope),'Unknown owner or duplicate scope');
    scopes.add(scope);
    if (state==='collected') collected[owner]++;
    else {
      assert(state==='deferred' && gaps.length,'Unresolved disposition after cutoff');
      held.push({scope,owner,gaps});
    }
  }
  assert(owners.every(owner=>after.dispositions.some(row=>row.owner===owner)),'Missing daily owner');
  const stages = {attempt,sourceDigest:control.digest,processorDigest:sha256(afterBytes),
    sourceDispositionCount:scopes.size,collected,held};
  assert.deepEqual(audit,{...stages,role:'audit',observedAt:audit.observedAt,reviewCredit:0,publicationAllowed:false});
  for (const [key,value] of Object.entries(stages)) assert.deepEqual(admission[key],value);
  assert.equal(admission.role,'admission');
  assert.equal(admission.auditDigest,sha256(auditBytes));
  assert.deepEqual(admission.required,required);
  assert(admission.decision==='hold' && admission.qualifyingCycle===false &&
    admission.externalWrites===0 && admission.nativeReviewCredit===0,'False admission or review credit');
  return {attempt,sourceDispositionCount:scopes.size,collected,held,retryDispatches,
    processorDigest:stages.processorDigest,auditDigest:admission.auditDigest,admissionDigest:sha256(read('admission/admission.json')),
    reviewCredit:0,qualifyingCycle:false,publicationAllowed:false};
}

if (require.main === module) {
  const [planFile,runFile,artifactDirectory,...extra] = process.argv.slice(2);
  assert(planFile && runFile && artifactDirectory && !extra.length,'Usage: node shadow-collection-receipts.cjs PLAN RUN ARTIFACT_DIRECTORY');
  const plan = decode(fs.readFileSync(planFile));
  const run = decode(fs.readFileSync(runFile));
  const result = verifyReceiptChain(plan,run,file=>fs.readFileSync(path.join(artifactDirectory,file)));
  console.log(JSON.stringify(result,null,2));
}

module.exports = {verifyReceiptChain};
