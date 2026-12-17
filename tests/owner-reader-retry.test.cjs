'use strict';
const {test,before,after}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process'),{reviewDigest}=require('../scripts/lib/native-issue-feed.cjs');
const {ownerReaderTimes}=require('../scripts/lib/owner-reader-evidence.cjs');
const registry=require('../content/automation-registries/1.5.4.json'),catalog=require('../tools/export-verification/owner-questions.json');
const id='ai.regional-platform',watchId='csp-fedramp-watch',start='2026-12-16T09:58:46.221245Z',scheduled='2026-12-16T10:00:00Z';
const begin='2026-12-16T10:02:00Z',checked='2026-12-16T10:03:00Z',resultAt='2026-12-16T10:03:01Z',finish='2026-12-16T10:04:00Z';
const file='docs/audits/2026-12-16-csp-fedramp-watch-review-123-sources.json',hosts=['https://versioncompass.com','https://www.versioncompass.com'];
const digest='d'.repeat(64), rev='content-abcd',hash=x=>createHash('sha256').update(x).digest('hex');
const execution={taskId:'test-csp-task',schedulerRunId:'synthetic-same-attempt',startedAt:start,scheduledFor:scheduled,completedAt:null};
let root,originalCommit,originalDigest;
const write=(f,x)=>{const b=JSON.stringify(x);fs.writeFileSync(path.join(root,f),b);return hash(b)};
before(()=>{
 root=fs.mkdtempSync(path.join(os.tmpdir(),'vc-reader-select-'));fs.mkdirSync(path.join(root,'docs/audits'),{recursive:true});
 const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
 git('init','-q'); const original={execution,scope:'original'};originalDigest=reviewDigest(original);original.issueFeed={reviewDigest:originalDigest};write(file,original);
 git('add',file);git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','Original source assessment');originalCommit=git('rev-parse','HEAD').trim();
});
after(()=>fs.rmSync(root,{recursive:true,force:true}));
function fixture({change,mutateRun,mutateSource,drop,hostHistory}={}) {
 const q=catalog.find(x=>x.capabilityId===id&&x.routeId==='ai-high'&&x.additionalCitationUrls?.length),cap=registry.capabilities.find(x=>x.id===id);
 const check={routeId:q.routeId,checkedAt:checked,htmlSha256:'1'.repeat(64),pdfSha256:'2'.repeat(64)};
 const refs=hosts.map((origin,i)=>{
  const f=file.replace('-sources.json',i?'-reader-platform-www.json':'-reader-platform-apex.json');
  const expectation={...q,registryVersion:registry.registryVersion,sourceUrl:cap.sources.find(s=>s.id===q.sourceId).url};
  const data={schemaVersion:1,kind:'owner-public-platform-reader-retry',watchId,capabilityId:id,execution:{...execution},sourceAudit:file,
    originalSourceAssessmentDigest:originalDigest,originalSourceReceiptCommit:originalCommit,startedAt:begin,completedAt:finish,
    result:{origin,revision:rev,digest,checkedAt:resultAt,checks:[{...check,status:'passed',sections:[id],expectations:[expectation]}]}};
  change?.(data,i);const receiptSha256=write(f,data);
  if(drop===i)fs.unlinkSync(path.join(root,f));
  return {origin,receipt:f,receiptSha256,revision:rev,checkedAt:checked,checks:[{...check}]};
 });
 const row={capabilityId:id,disposition:'assessed-no-change',publicOriginEvidence:[],publicOriginReaderRetry:refs,readerReview:{...q,checkedAt:checked}};
 const source={execution,platformPublicRetry:{result:'passed',capabilityId:id,admittedRevision:rev,originalSourceCommit:originalCommit,startedAt:begin,completedAt:finish,origins:refs}};
 mutateSource?.(source);write(file,source);
 const run={watchId,registryVersion:'1.5.4',recordedAt:finish,execution:{...execution},auditBindings:[{file,reviewDigest:reviewDigest(source)}],coverage:[row]};
 mutateRun?.(run);return ownerReaderTimes(root,run,registry,new Map(),hostHistory);
}
test('same attempt, tracked source ancestor, both hosts, route and citation qualify',()=>a.deepEqual(fixture(),{[id]:[checked,checked]}));
test('same scheduler ID at a different exact start does not pass',()=>a.deepEqual(fixture({change:(r,i)=>{if(!i)r.execution.startedAt='2026-12-16T09:58:46.221246Z'}}),{}));
test('missing one raw receipt does not mix with its failed predecessor',()=>a.deepEqual(fixture({drop:0}),{}));
test('an unretained original audit commit does not pass',()=>a.deepEqual(fixture({mutateSource:s=>{s.platformPublicRetry.originalSourceCommit='5'.repeat(40)}}),{}));
test('an altered original audit semantic digest does not pass',()=>a.deepEqual(fixture({change:(r,i)=>{if(!i)r.originalSourceAssessmentDigest='5'.repeat(64)}}),{}));
test('refreshing the enclosing hash cannot hide a missing additional citation',()=>a.deepEqual(fixture({change:(r,i)=>{if(!i)delete r.result.checks[0].expectations[0].additionalCitationUrls}}),{}));
test('same revision with differing live content hashes does not pass',()=>a.deepEqual(fixture({change:(r,i)=>{if(i)r.result.digest='5'.repeat(64)}}),{}));
test('checks outside the source run and browser reports after bundle close fail',()=>{
 a.deepEqual(fixture({mutateRun:r=>{r.recordedAt=checked}}),{});
 a.deepEqual(fixture({change:(r,i)=>{if(i)r.result.checkedAt='2026-12-16T10:42:00Z'}}),{});
});
test('an artifact containing a different route claim is held',()=>a.deepEqual(fixture({change:(r,i)=>{if(!i)r.result.checks[0].expectations[0].question+=' different'}}),{}));
test('old source digest cannot silently admit a different retry declaration',()=>a.deepEqual(fixture({mutateRun:r=>{r.auditBindings[0].reviewDigest='5'.repeat(64)}}),{}));
