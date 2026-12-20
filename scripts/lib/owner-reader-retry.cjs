'use strict';
// The Platform AI owner preserves failed navigation and a subsequent good pair
// separately. This selector never rewrites either receipt or grants review credit.
const {execFileSync}=require('node:child_process');
const {isDeepStrictEqual}=require('node:util');
const {compareInstants,sameAttemptStart}=require('./task-runtime.cjs');
const {reviewDigest}=require('./native-issue-feed.cjs');
const {readerChecks}=require('./reader-review.cjs');
const {isAffirmativeReaderPass}=require('./public-host-evidence.cjs');
const questions=require('../../tools/export-verification/owner-questions.json');
const capability='ai.regional-platform', owner='csp-fedramp-watch';
const hosts=['https://versioncompass.com','https://www.versioncompass.com'];
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const range=(t,a,b)=>compareInstants(t,a)>=0&&compareInstants(t,b)<=0;
const pathOk=s=>typeof s==='string'&&/^docs\/audits\/\d{4}-\d{2}-\d{2}-csp-fedramp-watch-review-[0-9]+-sources\.json$/.test(s);
function originalAt(root, sha, file) {
  if (!/^[a-f0-9]{40}$/.test(sha||'')||!pathOk(file)) return null;
  const git=(...args)=>execFileSync('git',args,{
    cwd:root,stdio:['ignore','pipe','ignore'],timeout:5000,maxBuffer:1024*1024,
    env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1'}
  });
  git('merge-base','--is-ancestor',sha,'HEAD');
  return JSON.parse(git('show',sha+':'+file));
}
function select(root,run,row,cap,getFile,directAt) {
  if (run.watchId!==owner||row.capabilityId!==capability||cap.primaryOwner!==owner||
      !['changed','assessed-no-change'].includes(row.disposition)||!Array.isArray(row.publicOriginReaderRetry)) return null;
  try {
    const refs=row.publicOriginReaderRetry, proofs=readerChecks(row);
    if (refs.length!==2||!proofs.length||!Array.isArray(run.auditBindings)||run.auditBindings.length!==1) return null;
    const [{file,reviewDigest:boundDigest}]=run.auditBindings;
    if (!pathOk(file)) return null;
    const current=getFile(file)?.value, retry=current?.platformPublicRetry;
    const attempt=run.execution, end=attempt.completedAt||run.recordedAt;
    const matchesAttempt=x=>x?.taskId===attempt.taskId&&x?.schedulerRunId===attempt.schedulerRunId&&
       sameAttemptStart(x?.scheduledFor,attempt.scheduledFor)&&sameAttemptStart(x?.startedAt,attempt.startedAt);
    if (!retry||retry.result!=='passed'||retry.capabilityId!==capability||reviewDigest(current)!==boundDigest||!matchesAttempt(current.execution)||
        !range(retry.startedAt,attempt.startedAt,end)||!range(retry.completedAt,retry.startedAt,end)||
        !directAt(retry.startedAt)||!directAt(retry.completedAt)||!isDeepStrictEqual(retry.origins,refs)) return null;
    const original=originalAt(root,retry.originalSourceCommit,file);
    if (!original||!matchesAttempt(original.execution)) return null;
    const originalDigest=reviewDigest(original);
    if (original.issueFeed?.reviewDigest!==originalDigest) return null;
    const results=[];
    for (const host of hosts) {
      const ref=refs.filter(x=>x.origin===host);
      if (ref.length!==1) return null;
      const [r]=ref, expectedFile=file.replace(/-sources\.json$/,host===hosts[0]?'-reader-platform-apex.json':'-reader-platform-www.json');
      if (r.receipt!==expectedFile||!hash(r.receiptSha256)) return null;
      const raw=getFile(r.receipt), receipt=raw?.value, report=receipt?.result;
      if (raw?.sha!==r.receiptSha256||receipt?.schemaVersion!==1||receipt.kind!=='owner-public-platform-reader-retry'||
          receipt.watchId!==owner||receipt.capabilityId!==capability||!matchesAttempt(receipt.execution)||
          !sameAttemptStart(receipt.startedAt,retry.startedAt)||!sameAttemptStart(receipt.completedAt,retry.completedAt)||
          receipt.sourceAudit!==file||receipt.originalSourceReceiptCommit!==retry.originalSourceCommit||
          receipt.originalSourceAssessmentDigest!==originalDigest||
          report?.origin!==host||report.revision!==r.revision||r.revision!==retry.admittedRevision||
          !/^content-[a-f0-9]+$/.test(r.revision||'')||!hash(report.digest)||
          !range(r.checkedAt,retry.startedAt,retry.completedAt)||!range(report.checkedAt,r.checkedAt,retry.completedAt)||
          !directAt(report.checkedAt)||!Array.isArray(report.checks)||!Array.isArray(r.checks)) return null;
      const times=[];
      for (const proof of proofs) {
        const fields=['question','routeId','region','sourceId','answer'];
        const match=q=>q?.capabilityId===capability&&fields.every(k=>q[k]===proof[k]);
        const expected=questions.find(match), source=cap.sources.find(s=>s.id===proof.sourceId);
        const rows=r.checks.filter(x=>x.routeId===proof.routeId);
        if (!expected||!source||!range(proof.checkedAt,attempt.startedAt,end)||rows.length!==1) return null;
        const [x]=rows;
        if (!range(x.checkedAt,retry.startedAt,r.checkedAt)||!directAt(x.checkedAt)||!hash(x.htmlSha256)||!hash(x.pdfSha256)) return null;
        const item=report.checks.find(c=>isAffirmativeReaderPass(c)&&c.routeId===x.routeId&&sameAttemptStart(c.checkedAt,x.checkedAt)&&
            c.htmlSha256===x.htmlSha256&&c.pdfSha256===x.pdfSha256&&c.sections?.includes(capability));
        if (!item?.expectations?.some(q=>match(q)&&q.registryVersion===run.registryVersion&&q.sourceUrl===source.url&&
          (q.reportAnswer||q.answer)===(proof.reportAnswer||proof.answer)&&proof.claimIds.every(id=>q.claimIds?.includes(id))&&
          (expected.additionalCitationUrls??[]).every(url=>q.additionalCitationUrls?.filter(x=>x===url).length===1))) return null;
        times.push(x.checkedAt);
      }
      results.push({times,digest:report.digest});
    }
    if (results[0].digest!==results[1].digest) return null;
    return results[0].times.flatMap((time,i)=>[time,results[1].times[i]]);
  } catch {
    return null; // Missing ancestry, malformed/changed proof, or unavailable history.
  }
}
module.exports={select};
