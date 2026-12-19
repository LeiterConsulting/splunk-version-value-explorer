const fs=require('node:fs'), vm=require('node:vm'), crypto=require('node:crypto'), assert=require('node:assert/strict'),{test}=require('node:test');
const read=f=>fs.readFileSync(f,'utf8');
const at='2026-12-19T22:30:00.000Z';
const canonicalGuidance=JSON.parse(read('content/datasets/guidance.json'));
const checks=['aiSaiaAbout','aiSaiaAbout240','aiSaiaInstall'];
const record={schemaVersion:1,scope:'advisor.itsi-versions',reviewedAt:'2026-12-19T19:00:00.000Z',
 sourceChecks:checks.map(id=>({id,url:canonicalGuidance.sources[id].url,checkedAt:'2026-12-19T18:00:00.000Z'}))};
const digest=row=>crypto.createHash('sha256').update(JSON.stringify(row)).digest('hex');
function factory({row=record,accepted,polluted=false,canonical=false}={}){
 const guidance=JSON.parse(read('content/datasets/guidance.json'));
 if(row)guidance.advisorScopedReviews={'itsi-versions':row};
 if(polluted)guidance.sources.aiSaiaAbout240.section='Altered old claim';
 const window={SPLUNK_DATA:{guidance},shadowItsiReview:record};
 const ctx=vm.createContext({window,TextEncoder});
 for(const name of ['content-hash.js','environment-data.js','ai-availability.js','advisor-admission.js','advisor-goals.js'])
   vm.runInContext(read('dist/'+name),ctx);
 // A synthetic acceptance pin exercises the change. No real approval is asserted or saved here.
 if(accepted)window.VersionCompassAdvisorAdmission={...window.VersionCompassAdvisorAdmission,scopedReviewDigests:{'itsi-versions':accepted}};
 vm.runInContext(read(canonical?'baseline/advisor.js':'dist/advisor.js'),ctx);
 vm.runInContext(read(canonical?'baseline/advisor-report.js':'dist/advisor-report.js'),ctx);
 return window;
}
const review=(w,goal='itsi-versions',now=at)=>w.VersionCompassAdvisor.review(goal,now);
const run=(w,goal='itsi-versions')=>w.VersionCompassAdvisor.evaluate({goal,itsiVersion:'5.0.0',saiaVersion:'2.2.0',mcpVersion:'1.2.1'},{now:at});
test('no accepted pin, no data, and any shadow global cannot reopen the live brief',()=>{
 for(const w of [factory(),factory({row:null}),factory({accepted:'b'.repeat(64)})])assert.equal(run(w).status,'needs_review');
});
test('normal bundled dataset with synthetic exact acceptance reopens only the minimum check',()=>{
 const w=factory({accepted:digest(record)}),a=w.VersionCompassAdvisor,b=run(w);
 assert.equal(b.status,'no_change');assert.match(a.report(b),/ITSI minimums reviewed/);
 assert.match(a.report(b),/Earlier citation record/);
 assert(!a.report(b).includes(digest(record)));assert.equal(b.authorization,'not_established');
 assert.deepEqual(Array.from(b.checks,x=>x.minimum),['5.0.0','2.2.0','1.2.1']);
});
test('changed approved bytes cannot be substituted',()=>{
 const row=structuredClone(record);row.reviewedAt='2026-12-19T20:00:00.000Z';
 assert.equal(run(factory({row,accepted:digest(record)})).status,'needs_review');
});
test('even a matching pin cannot accept a future, wrong-source, duplicate, wrong-scope or privacy-bearing schema',()=>{
 for(const mutate of [r=>r.reviewedAt='2026-12-20T00:00:00.000Z',r=>r.reviewedAt='2026-11-31T00:00:00.000Z',
 r=>r.sourceChecks[0].url='https://help.splunk.com/wrong',r=>r.sourceChecks[1].id=r.sourceChecks[0].id,
 r=>r.sourceChecks.pop(),r=>r.scope='advisor.agent-mode',r=>r.rawAutomationPrompt='not allowed',
 r=>r.sourceChecks[0].checkedAt='2026-12-19T23:00:00.000Z']){
 const row=structuredClone(record);mutate(row);
 assert.equal(run(factory({row,accepted:digest(row)})).status,'needs_review');
 }
});
test('existing exact claim gates still reject a changed canonical record',()=>{
 assert.equal(review(factory({accepted:digest(record),polluted:true})).status,'changed');
});
test('Agent Mode and SOC reports remain exactly equal to canonical baseline',()=>{
 const w=factory({accepted:digest(record)}),base=factory({row:null,canonical:true});
 for(const goal of ['agent-mode','soc-workflow'])assert.equal(w.VersionCompassAdvisor.report(run(w,goal)),base.VersionCompassAdvisor.report(run(base,goal)));
});
test('source expires under existing policy; no new timer or permanent grandfathering',()=>{
 const w=factory({accepted:digest(record)});
 assert.equal(review(w,'itsi-versions','2027-01-02T12:00:00.000Z').status,'recorded');
 assert.equal(review(w,'itsi-versions','2027-01-03T00:00:00.000Z').status,'overdue');
});
