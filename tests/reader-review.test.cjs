const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {validateReader, inventory, proofId} = require('../scripts/lib/reader-review.cjs');
const {validateRun} = require('../scripts/lib/automation-coverage.cjs');
const registry = require('../content/automation-coverage.json');
const cap = registry.capabilities.find(c => c.id === 'es-editions.history');
const routes = require('../tools/export-verification/routes.json');
const startedAt = '2026-11-25T09:00:00Z', checkedAt = '2026-11-25T09:12:00Z';
const cutoff = Date.parse('2026-11-25T09:15:00Z');
const proof = {claimIds:[cap.id],routeId:'editions', region:'.edition-highlights', checkedAt,
  question:'Which scope can use entity actions?', answer:'Entity actions automate configured follow-up',
  sourceId:'rn88', sourceSection:'Release notes for version 8.8, Exposure Analytics'};
const row = {capabilityId:cap.id, disposition:'changed', assessedAt:checkedAt, readerReview:proof,
  assessments:[{claimId:cap.id,outcome:'changed',assessedAt:checkedAt,sourceIds:['rn88']}]};
const run = {kind:'saved-task-execution',watchId:cap.primaryOwner,execution:{startedAt},recordedAt:checkedAt,coverage:[row]};

test('completed reader checks bind visible scope, actual source and actual attempt', () => {
  validateReader(row,cap,run,routes,cutoff);
  for (const change of [{routeId:'enterprise'},{region:'body'},{sourceId:'random'},{answer:'ok'},{checkedAt:'2026-11-24T10:00:00Z'}]) {
    assert.throws(() => validateReader({...row,readerReview:{...proof,...change}},cap,run,routes,cutoff));
  }
  assert.throws(() => validateReader({...row,assessments:[...row.assessments,{...row.assessments[0],claimId:'another-change'}]},cap,run,routes,cutoff), /Changed claim lacks/);
  assert.throws(() => validateRun({...run,registryVersion:'1.4.0'},registry),/current reader-review contract/);
});
test('a later blocked attempt preserves the previous source proof and historical assessment time', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'vc-reader-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'content'));fs.mkdirSync(path.join(root,'docs/audits'),{recursive:true});
  const write = (file,data) => fs.writeFileSync(path.join(root,file),JSON.stringify(data));
  write('content/automation-coverage.json', {capabilities:[cap]});
  write('docs/audits/first-coverage.json',run);
  write('docs/audits/second-coverage.json',{...run, execution:{startedAt:'2026-11-25T09:20:00Z'},coverage:[{...row,disposition:'blocked',readerReview:null,assessedAt:null,assessments:[]}]});
  let result = inventory(root);
  assert.equal(result.sections[0].disposition,'blocked');assert(result.sections[0].reviewedOnDate);
  assert.equal(result.proofs.length,1);assert.equal(result.sections[0].lastAssessedAt,checkedAt);
  write('docs/audits/carried-coverage.json',{...run,execution:{startedAt:'2026-11-26T09:00:00Z'},coverage:[{...row,readerReview:null}]});
  result=inventory(root);
  assert.equal(result.sections[0].disposition,'prior-assessment');assert.equal(result.sections[0].reviewedOnDate,false);
  assert.equal(result.proofs[0].checkedAt,checkedAt);
});
test('a replaced source identifier in an older registry does not block the current reader proof', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'vc-reader-transition-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'content')); fs.mkdirSync(path.join(root,'docs/audits'),{recursive:true});
  const write = (file,data) => fs.writeFileSync(path.join(root,file),JSON.stringify(data));
  const currentCap = {...cap,sources:[{...cap.sources[0],id:'current-source'}]};
  const currentProof = {...proof,sourceId:'current-source',checkedAt:'2026-12-10T09:12:00Z'};
  const currentRow = {...row,assessedAt:currentProof.checkedAt,readerReview:currentProof,
    assessments:[{...row.assessments[0],assessedAt:currentProof.checkedAt,sourceIds:['current-source']}]};
  write('content/automation-coverage.json',{registryVersion:'2.0.0',capabilities:[currentCap]});
  write('docs/audits/old-coverage.json',{...run,registryVersion:'1.9.0',coverage:[row]});
  write('docs/audits/current-coverage.json',{...run,registryVersion:'2.0.0',recordedAt:currentProof.checkedAt,
    execution:{startedAt:'2026-12-10T09:00:00Z'},coverage:[currentRow]});
  const result = inventory(root);
  assert.equal(result.proofs.length,1);
  assert.equal(result.proofs[0].sourceId,'current-source');
});
test('both actual public reports must match the same reviewed section and steward-selected SHA', async () => {
  const {summarizeReaderDelivery} = await import('../scripts/pipeline-status.mjs');
  const day = '2026-11-25', site = {status:'readback-matched',sourceCommit:'a'.repeat(40),publishedAt:'2026-11-25T14:01:00Z'};
  const entry = {reviewedToday:true, readerChecks:[{id:proofId(proof),routeId:proof.routeId,checkedAt}], receipt:'docs/audits/example.json'};
  const daily = {date:day,registered:1,sections:[{capabilityId:cap.id,history:[entry]}]};
  const check = {routeId:proof.routeId,screen:'passed',offlineHtml:'passed',pdf:'passed',status:'passed',sections:[{capabilityId:cap.id,proofId:proofId(proof),receipt:entry.receipt,checkedAt}]};
  const evidence = {registered:1,sha:site.sourceCommit,date:day,receiptDate:day,checkedAt:'2026-11-25T14:45:00Z',hosts:
    ['https://versioncompass.com','https://www.versioncompass.com'].map(host => ({host,checks:[structuredClone(check)],issues:[]}))};
  const review = report => summarizeReaderDelivery(report,site,daily,Date.parse('2026-11-25T15:00:00Z'));
  assert.equal(review(evidence).status,'verified');
  assert.equal(review(evidence).scheduledVerifiedSections,0);
  entry.matchesNativeAttempt = true;
  entry.freshSources = true;
  for (const host of evidence.hosts) Object.assign(host.checks[0],{htmlSha256:'a'.repeat(64),pdfSha256:'b'.repeat(64)});
  assert.equal(review(evidence).scheduledVerifiedSections,0);
  entry.readerCheckedDuringAttempt = true;
  const unboundRetry = {...entry,receipt:'different.json',matchesNativeAttempt:false};
  daily.sections[0].history.unshift(unboundRetry);
  assert.equal(review(evidence).scheduledVerifiedSections,1);
  const overdue = structuredClone(evidence);
  Object.assign(overdue.hosts[1].checks[0],{
    scopeOutcome:'overdue-deferral',sourceReviewCredit:false,followUpReviewBy:'2026-11-24',
  });
  assert.equal(review(overdue).verifiedSections,0);
  assert.equal(review(overdue).scheduledVerifiedSections,0);
  entry.supersededBy = 'new-owner-finding.json';
  assert.equal(review(evidence).scheduledVerifiedSections,0);
  delete entry.supersededBy;
  delete evidence.hosts[1].checks[0].pdfSha256;
  assert.equal(review(evidence).scheduledVerifiedSections,0);
  evidence.hosts[1].checks[0].pdfSha256 = 'b'.repeat(64);
  entry.freshSources = false;
  assert.equal(review(evidence).scheduledVerifiedSections,0);
  assert.equal(review({...evidence,sha:'b'.repeat(40)}).status,'unverified');
  assert.equal(review({...evidence,hosts:evidence.hosts.slice(0,1)}).status,'unverified');
  evidence.hosts[1].checks[0].pdf = 'failed';
  assert.equal(review(evidence).verifiedSections,0);
});

test('a current owner assessment can resolve a runner 403 only for the exact bound source and scope', async () => {
  const {assessedSources,sourceResolution} = await import('../tools/export-verification/owner-source-evidence.mjs');
  const source = {id:'official',url:'https://example.org/official',section:'Pricing table'};
  const cap = {id:'editions',sources:[source],claimFamilies:[{id:'licensing',sourceIds:['official']}]};
  const retrieval = {sourceId:'official',outcome:'retrieved',retrievedAt:checkedAt,evidence:source.url};
  const assessment = {claimId:'licensing',sourceIds:['official'],outcome:'assessed-no-change',assessedAt:checkedAt};
  const run = {watchId:'es',kind:'saved-task-execution',recordedAt:checkedAt,execution:{startedAt,schedulerRunId:'current'},
    coverage:[{capabilityId:cap.id,disposition:'assessed-no-change',assessedAt:checkedAt,retrievals:[retrieval],assessments:[assessment]}]};
  const receipt = {file:'coverage.json',blob:'a'.repeat(40),sourceAuditBindsAttempt:true};
  const get = () => assessedSources(run,[{file:'sources.json',blob:'b'.repeat(40)}],[cap],receipt);
  const check = {status:'blocked',http:403,url:source.url,requiredBy:[{capabilityId:cap.id,sourceId:source.id,section:source.section}]};
  const resolved = (day='2026-11-25') => sourceResolution(check,{watchId:'es',assessedSources:get()},day).method;
  assert.equal(resolved(),'owner-assessed');
  assert.equal(resolved('2026-11-26'),'unresolved');
  check.http=404; assert.equal(resolved(),'unresolved'); check.http=403;
  run.kind='implementation-review'; assert.equal(resolved(),'unresolved'); run.kind='saved-task-execution';
  receipt.sourceAuditBindsAttempt=false; assert.equal(resolved(),'unresolved'); receipt.sourceAuditBindsAttempt=true;
  retrieval.evidence='A different source'; assert.equal(resolved(),'unresolved'); retrieval.evidence=source.url;
  retrieval.retrievedAt='2026-11-25T08:59:00Z'; assert.equal(resolved(),'unresolved'); retrieval.retrievedAt=checkedAt;
  run.coverage[0].disposition='deferred'; assert.equal(resolved(),'owner-assessed');
  check.requiredBy.push({capabilityId:'another-section',sourceId:source.id,section:source.section});
  assert.equal(resolved(),'unresolved'); check.requiredBy.pop();
  assessment.sourceIds.push('other-support'); assert.equal(resolved(),'unresolved'); assessment.sourceIds.pop();
  assessment.outcome='unable-to-verify'; assert.equal(resolved(),'unresolved');
});

test('scheduled owner evidence binds the actual host receipts, attempt, selected answer and downloaded bytes', t => {
  const {ownerReaderTimes} = require('../scripts/lib/owner-reader-evidence.cjs');
  const {createHash} = require('node:crypto');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'vc-owner-reader-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'docs/audits'),{recursive:true});
  const attempt = {taskId:'owner',schedulerRunId:'occurrence',startedAt};
  const q = {...proof,capabilityId:cap.id,sourceUrl:cap.sources.find(s=>s.id===proof.sourceId).url};
  const revision = 'content-abc', digest = 'c'.repeat(64);
  const check = {routeId:proof.routeId,status:'passed',sections:[cap.id],expectations:[q],checkedAt,
    htmlSha256:'a'.repeat(64),pdfSha256:'b'.repeat(64)};
  function save(host, suffix, changes={}) {
    const receipt = 'docs/audits/owner-'+suffix+'.json';
    const report = {origin:host,revision,digest,checks:[check]};
    const data = typeof changes === 'function' ? changes(report) : {attempt,ownerReaderResult:report,...changes};
    const bytes = Buffer.from(JSON.stringify(data));
    fs.writeFileSync(path.join(root,receipt),bytes);
    return {origin:host,receipt,receiptSha256:createHash('sha256').update(bytes).digest('hex'),
      revision,digest,checkedAt,htmlSha256:check.htmlSha256,pdfSha256:check.pdfSha256};
  }
  const a = save('https://versioncompass.com','apex'), b = save('https://www.versioncompass.com','www');
  const accepted = (refs,extra={},runIdentity={}) => ownerReaderTimes(root,{execution:attempt,...runIdentity,
    coverage:[{...row,publicOriginEvidence:refs,...extra}]},{capabilities:[cap]});
  assert.deepEqual(accepted([a,b]),{[cap.id]:[checkedAt,checkedAt]});
  const pause = (suffix, fields) => save(b.origin,suffix,report => ({
    attempt,ownerReaderResult:{...report,checks:[{...check,...fields}]},
  }));
  const overdue = {scopeOutcome:'overdue-deferral',sourceReviewCredit:false,followUpReviewBy:'2026-11-24'};
  assert.deepEqual(accepted([a,pause('deferred',{status:'deferred',...overdue})]),{});
  assert.deepEqual(accepted([a,pause('relabeled',overdue)]),{});
  assert.deepEqual(accepted([a,pause('verified-pause',{scopeOutcome:'verified-pause',sourceReviewCredit:false})]),{});
  assert.deepEqual(accepted([a,pause('no-credit',{sourceReviewCredit:false})]),{});
  assert.deepEqual(accepted([a,a]),{});
  assert.deepEqual(accepted([a,{...b,pdfSha256:'d'.repeat(64)}]),{});
  assert.deepEqual(accepted([a,{...b,receiptSha256:'e'.repeat(64)}]),{});
  assert.deepEqual(accepted([a,b],{readerReview:{...proof,answer:'A different reader-facing answer.'}}),{});
  const malformed = save(b.origin,'malformed',{ownerReaderResult:{origin:b.origin,revision,digest,checks:[null,{...check,expectations:{}}]}});
  assert.deepEqual(accepted([a,malformed]),{});
  const {apex,www,ownerBinding,probePaths} = require('../scripts/lib/public-host-evidence.cjs');
  const status=307, history=[{at:startedAt,status}];
  const redirectEvidence={schemaVersion:1,purpose:'owner',binding:ownerBinding({revision,digest},attempt),startedAt:checkedAt,completedAt:checkedAt,
    probes:probePaths.map(p=>({requestedUrl:www+p,responseUrl:www+p,redirectMode:'manual',redirected:false,status,location:apex+p,checkedAt}))};
  const active=redirect=>save(apex,'redirect',{ownerReaderResult:{origin:apex,revision,digest,checkedAt,checks:[check],redirectEvidence:redirect}});
  const credit=refs=>ownerReaderTimes(root,{execution:attempt,coverage:[{...row,publicOriginEvidence:refs}]},{capabilities:[cap]},new Map(),history);
  assert.deepEqual(credit([active(redirectEvidence)]),{[cap.id]:[checkedAt,checkedAt]});
  assert.deepEqual(credit([active(redirectEvidence),b]),{});
  assert.deepEqual(credit([a,b]),{});
  for(const change of [e=>e.binding.schedulerRunId='other',e=>delete e.binding.startedAt,e=>e.probes.pop(),e=>e.probes[0].status=200]) {
    const wrong=structuredClone(redirectEvidence);change(wrong);assert.deepEqual(credit([active(wrong)]),{});
  }
  const other = save(b.origin,'foreign',{attempt:{...attempt,schedulerRunId:'foreign'}});
  assert.deepEqual(accepted([a,other]),{});
  const later = save(b.origin,'later',{ownerReaderResult:{origin:b.origin,revision:'content-def',digest,checks:[check]}});
  assert.deepEqual(accepted([a,{...later,revision:'content-def'}]),{});

  const identity = {watchId:'es-editions-watch',runId:'fixture-es-run'};
  const flat = (report, overrides={}) => ({...report,checkedAt,kind:'saved-task-execution',
    execution:{...attempt,completedAt:null},...identity,...overrides});
  const flatA = save(a.origin,'flat-apex',flat), flatB = save(b.origin,'flat-www',flat);
  assert.deepEqual(accepted([flatA,flatB],{},identity),{[cap.id]:[checkedAt,checkedAt]});
  const decision = {schemaVersion:1,origin:b.origin,routes:[{routeId:check.routeId,stage:'complete',outcome:'passed'}]};
  const withDecision = (suffix, status) => save(b.origin,suffix,report => ({
    attempt,ownerReaderResult:{...report,checks:[{...check,status}],decision},
  }));
  assert.deepEqual(accepted([a,withDecision('nested-decision','passed')]),{[cap.id]:[checkedAt,checkedAt]});
  assert.deepEqual(accepted([a,withDecision('failed-with-positive-decision','failed')]),{});
  const alteredFlat = save(b.origin,'flat-with-extra-field',report => flat(report,{decision}));
  assert.deepEqual(accepted([flatA,alteredFlat],{},identity),{});
  assert.deepEqual(accepted([flatA,flatB],{},{...identity,watchId:'csp-fedramp-watch'}),{});
  assert.deepEqual(accepted([flatA,flatA],{},identity),{});
  assert.deepEqual(accepted([flatA,{...flatB,receiptSha256:'e'.repeat(64)}],{},identity),{});
  for (const [i,mutation] of [
    {runId:'different-receipt'},
    {watchId:'csp-fedramp-watch'},
    {kind:'implementation-review'},
    {attempt},
    {ownerReaderResult:{origin:b.origin,revision,digest,checks:[check]}},
    {execution:{...attempt,startedAt:startedAt.replace('Z','.000001Z')}},
    {checks:[{...check,pdfSha256:'d'.repeat(64)}]},
    {checks:[{...check,expectations:[{...q,sourceUrl:'https://example.com/wrong'}]}]},
    {checks:[{...check,status:'failed'}]},
    {digest:'e'.repeat(64)}
  ].entries()) {
    const mutated = save(b.origin,'flat-rejected-'+i,report=>flat(report,mutation));
    assert.deepEqual(accepted([flatA,mutated],{},identity),{},'Rejected exact input mutation '+i);
  }
});

test('an independently assessed correction replaces stale assertions without completing the owner section', t => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'vc-independent-reader-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'content')); fs.mkdirSync(path.join(root,'docs/audits'),{recursive:true});
  const write=(name,data)=>fs.writeFileSync(path.join(root,name),JSON.stringify(data));
  write('content/automation-coverage.json',{capabilities:[cap]});
  fs.mkdirSync(path.join(root,'tools/export-verification'),{recursive:true});
  write('tools/export-verification/routes.json',routes);
  write('docs/audits/owner-coverage.json',{...run,coverage:[{...row,disposition:'deferred',readerReview:null,assessedAt:null,assessments:[]}]});
  const correction={...row,disposition:'deferred',assessedAt:'2026-11-25T10:12:00Z',readerReview:{...proof,answer:'A freshly supported corrected reader answer',checkedAt:'2026-11-25T10:12:00Z'}};
  write('docs/audits/independent-coverage.json',{...run,watchId:'version-guidance-audit',recordedAt:'2026-11-25T10:15:00Z',execution:{startedAt:'2026-11-25T10:00:00Z'},coverage:[correction]});
  let result=inventory(root);
  assert.equal(result.sections[0].disposition,'deferred'); assert.equal(result.sections[0].reviewedOnDate,false);
  assert.equal(result.proofs[0].answer,correction.readerReview.answer);
  correction.assessments=[{...row.assessments[0],outcome:'unable-to-verify'}];
  write('docs/audits/independent-coverage.json',{...run,watchId:'version-guidance-audit',recordedAt:'2026-11-25T10:15:00Z',execution:{startedAt:'2026-11-25T10:00:00Z'},coverage:[correction]});
  assert.equal(inventory(root).proofs.length,0);
});

test('an unchanged older selected package can pass visitor checks without formal Site or current-day credit', async () => {
  const {summarizeReaderDelivery,summarizeSelectedPackageReaderHealth} = await import('../scripts/pipeline-status.mjs');
  const today = '2026-11-26', date = '2026-11-25', sourceCommit = 'a'.repeat(40),
    now = Date.parse('2026-11-26T15:00:00Z'), receipt = 'docs/audits/example.json';
  const routeId = proof.routeId, item = {capabilityId:cap.id,proofId:proofId(proof),receipt,checkedAt};
  const check = {routeId,status:'passed',screen:'passed',offlineHtml:'passed',pdf:'passed',
    htmlSha256:'a'.repeat(64),pdfSha256:'b'.repeat(64),checkedAt:'2026-11-26T14:46:02Z',sections:[item]};
  const report = {sha:sourceCommit,date,receiptDate:date,checkedAt:'2026-11-26T14:46:01Z',registered:1,
    hosts:['https://versioncompass.com','https://www.versioncompass.com'].map(host => ({
      host,checks:[structuredClone(check)],issues:['Incomplete daily coverage'],
    }))};
  const inventory = {date,sections:[{id:cap.id}],proofs:[{routeId,...item}]};
  const reportHealth = data => summarizeSelectedPackageReaderHealth(data,{sourceCommit,deployedAt:'2026-11-25T14:00:00Z',selectedInventory:inventory,today,now});
  assert.equal(reportHealth(report).status,'passed');
  assert.equal(reportHealth(report).sameReviewDay,false);
  const overdue = structuredClone(report);
  overdue.hosts[1].checks[0].scopeOutcome = 'overdue-deferral';
  assert.equal(reportHealth(overdue).status,'incomplete');
  const history=[{at:'2026-11-26T14:46:03Z',status:307},{at:'2026-11-26T14:46:04Z',status:null}];
  const withPolicy=(data,hostHistory=history)=>summarizeSelectedPackageReaderHealth(data,{sourceCommit,deployedAt:'2026-11-25T14:00:00Z',selectedInventory:inventory,today,now,hostHistory});
  assert.equal(withPolicy({...report,completedAt:'2026-11-26T14:46:02Z'}).status,'passed');
  const across=withPolicy({...report,completedAt:'2026-11-26T14:46:05Z'});
  assert.equal(across.reason,'selected-package-reader-crossed-host-policy');
  assert.equal(withPolicy({...report,completedAt:'2026-11-26T16:00:00Z'}).status,'unverified');
  assert.equal(reportHealth({...report,sha:'b'.repeat(40)}).status,'unverified');
  assert.equal(reportHealth({...report,checkedAt:'2026-11-25T14:45:00Z'}).status,'unverified');
  assert.equal(reportHealth({...report,hosts:[report.hosts[0],report.hosts[0]]}).status,'unverified');
  const partial = structuredClone(report);
  partial.hosts[1].checks[0].sections[0].proofId = 'other-proof';
  assert.equal(reportHealth(partial).status,'incomplete');
  const failed = structuredClone(report);
  failed.hosts[1].issues = ['Published manifest differs from the selected commit'];
  assert.equal(reportHealth(failed).status,'incomplete');
  const daily = {date:today,registered:1,sections:[]};
  assert.equal(summarizeReaderDelivery(report,{status:'unverified',sourceCommit},daily,now).status,'unverified');
  assert.equal(summarizeReaderDelivery(report,{status:'readback-matched',sourceCommit,publishedAt:'2026-11-25T14:00:00Z'},daily,now).status,'unverified');
});

test('retired historical citation stays in its receipt without entering the active projection', () => {
  const current = {...cap, sources: [{id:'new-source',url:'https://example.org/current'}]};
  const documents = {
    'content/automation-coverage.json': {registryVersion:'1.5.4',capabilities:[current]},
    'content/automation-registries/1.5.3.json': {registryVersion:'1.5.3',capabilities:[cap]},
    'docs/audits/history-coverage.json': {...run,registryVersion:'1.5.3'}
  };
  const load = file => Buffer.from(JSON.stringify(documents[file]));
  const result = inventory('.', {readBytes:load,list:()=>['history-coverage.json']});
  assert.equal(result.proofs.length,0);
  assert.equal(documents['docs/audits/history-coverage.json'].coverage[0].readerReview.sourceId,proof.sourceId);
  assert.equal(documents['docs/audits/history-coverage.json'].coverage[0].readerReview.checkedAt,checkedAt);
});
