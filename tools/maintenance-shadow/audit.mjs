// Reopen the original attempt in another job. No approval, activation or publication path.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {releaseTargets} from '../export-verification/splunk-issue-tables.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const get=(dir,name)=>JSON.parse(readFileSync(path.join(dir,name+'.json')));
const plan=get(here,'plan'),ref=get(here,'reference');
const {planDigest,...basis}=plan;
assert.equal(createHash('sha256').update(JSON.stringify(basis)).digest('hex'),planDigest);
const [dir,output]=process.argv.slice(2);
const input=f=>get(dir,f), run=input('collection'), checkpoint=input('checkpoint'), index=input('index');
const apex=input('apex'), issues=input('issues');
assert(run.id && run.id===index.run && run.id===checkpoint.id && run.planDigest===planDigest);
assert(run.runId && run.runId===process.env.GITHUB_RUN_ID && run.attempt==='1' && run.attempt===process.env.GITHUB_RUN_ATTEMPT);
assert.equal(run.head,process.env.GITHUB_SHA);
assert.equal(run.reviewCredit,0);assert.equal(run.publicationAllowed,false);
const initial=input('initial'),{rows:baseRows,...base}=initial;
const {rows:finalRows,...end}=checkpoint;
const {rows,received,completed,recovery,...start}=run;
assert.deepEqual(base,end);assert.deepEqual(end,start);
assert.equal(run.base,plan.basis.commit);
assert.deepEqual(finalRows,rows);
assert.equal(baseRows.length,31);
assert.deepEqual(baseRows,rows.slice(0,31));
assert.equal(recovery.preserved,31);assert.equal(recovery.remaining,66);
assert.equal(recovery.initialSha256,createHash('sha256').update(readFileSync(path.join(dir,'initial.json'))).digest('hex'));
const partial=input('initial-index');
assert(recovery.freshWorkspace===true && partial.run===run.id);
assert.equal(recovery.initialIndexSha256,createHash('sha256').update(readFileSync(path.join(dir,'initial-index.json'))).digest('hex'));
assert.deepEqual(partial.entries,index.entries.filter(e=>e.i<31));
assert(baseRows.every(r=>r.observedAt<=recovery.resumedAt));
assert(rows.slice(31).every(r=>r.started>=recovery.resumedAt));
assert(apex.routeCount===37 && apex.questions===78 && apex.sections===42);
assert(run.completed<=apex.started && apex.started<=apex.completed);
assert.equal(apex.publicationTarget,'https://versioncompass.com');
assert.equal(run.rows.length,97);assert.equal(ref.length,97);
assert.equal(plan.sections.length,42);
const digest=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
const held=[],different=[];
for (const [i,row] of run.rows.entries()){
 assert(row.i===i && row.url===plan.fetches[i].url && run.start<=row.started && row.started<=row.observedAt && row.observedAt<=run.completed);
 if(row.state!=='received'){assert.equal(row.state,'held');held.push(i);continue;}
 assert(row.http===200 && row.bytes>0 && digest(row.sha256));
 const entries=index.entries.filter(e=>e.i===i);
 assert.equal(entries.length,1);
 const [e]=entries;
 assert(e.url===row.url && row.sha256===e.sha256 && e.finalUrl===row.finalUrl && e.checkedAt===row.observedAt && digest(e.textHash));
 assert(row.finalUrl===row.url || (i===25 && row.finalUrl===row.url+'/overview-of-splunk-enterprise-security-editions' && row.redirect?.to===row.finalUrl));
 if(!digest(e.focusHash)||e.focusHash!==ref[i]||e.chars===0)different.push(i);
}
assert.equal(run.received,97-held.length);assert.equal(index.entries.length,run.received);
const targets=releaseTargets(),missingTables=[];
assert.equal(targets.length,4);assert.equal(issues.length,targets.length);
for(const target of targets){
 const rows=issues.filter(i=>i.id===target.id);
 assert.equal(rows.length,1);
 const [r]=rows;
 assert(r.started>=run.completed && r.completed>=r.started && r.completed<=apex.started);
 assert(r.url===target.url && r.release===target.release && r.widget===target.widget);
 if(!r.read || !r.expectedRowsPresent || r.introductionConflict)missingTables.push(r.id);
 else assert(r.articleStatus===200 && r.rowCount>0 && digest(r.hash));
}
const h=apex.hosts[0];
assert(apex.publicationAllowed===false && apex.deliveryVerified===false && apex.reviewCredit===0);
assert(apex.input==='cf95e8ba8e2d516f26f92d08f4dc75ddfe407f6c' && apex.hosts.length===1 && h.origin==='https://versioncompass.com');
const routes=[...new Set(plan.sections.flatMap(s=>s.checks.map(c=>c.route)))];
const failed=[],paused=[];
for(const id of routes){
 const rows=h.checks.filter(c=>c.routeId===id);
 const [r]=rows;
 if(rows.length!==1||!['screen','pdf','offlineHtml'].every(k=>r[k]==='passed')||!digest(r.pdfSha256)||!digest(r.htmlSha256))failed.push(id);
 else if(r.status==='deferred' && r.sourceReviewCredit===false && r.scopeOutcome==='overdue-deferral' && ['advisor-conflict','advisor-agent-gap'].includes(id))paused.push(id);
 else if(r.status!=='passed'||r.scopeOutcome!==undefined||r.sourceReviewCredit===false)failed.push(id);
}
const displayed=h.stable && h.sampledFilesMatch && !h.issues.length && h.render.state==='displayed-with-deferrals' && !failed.length && paused.length===2 && routes.length===37 && h.checks.length===routes.length;
const scopes=plan.sections.map(s=>{
 const wanted=plan.fetches.flatMap((f,i)=>[...f.consumers,...f.admissionConsumers,...f.supplementalConsumers].some(c=>c.scope===s.scope)?[i]:[]);
 assert(wanted.length>0);
 const filter=arr=>wanted.filter(i=>arr.includes(i));
 const matches=arr=>arr.filter(id=>s.checks.some(c=>c.route===id));
 const missing=targets.filter(t=>missingTables.includes(t.id)&&wanted.some(i=>plan.fetches[i].url===t.url)).map(t=>t.id);
 return {scope:s.scope,owner:s.owner,claims:s.claimIds,blocked:filter(held),changed:filter(different),
  unreadTables:missing,failed:matches(failed),paused:matches(paused),assessment:'requires-owner-review',reviewCredit:0};
});
const exceptions=scopes.filter(s=>s.failed.length||s.blocked.length||s.changed.length||s.unreadTables.length);
const disposition={requestCount:rows.length,scopes:scopes.length,exceptionScopes:exceptions.length,
 pendingEditorialReview:scopes.length-exceptions.length,firstAttemptOnly:true,reviewCredit:0};
assert.equal(new Set(scopes.map(s=>s.scope)).size,42);
const report={disposition,kind:'engineering-observation',runId:run.runId,attempt:run.attempt,recovery,commit:run.head,planDigest,
 start:run.start,completed:new Date().toISOString(),received:run.received,held,different,missingTables,displayed,failed,paused,
 scopes,publicationAllowed:false,reviewCredit:0,qualified:false};
writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({received:run.received,held,different,missingTables,displayed,failed,paused,scopes:scopes.length,qualified:false}));
if(!displayed || held.length || missingTables.length || different.length)process.exitCode=1;
