const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync('dist/'+p,'utf8');
const window={},ctx=vm.createContext({window,document:{addEventListener(){}}});
for(const file of ['editions-data.js','source-register.js','evidence.js'])vm.runInContext(read(file),ctx);
const {agentic88:agent,detectionTask88:task}=window.VersionCompassEditions.sources;
const html=window.VersionCompassEvidence.html;
test('Detection Builder has scoped citations without relabeling a different workflow',()=>{
 const opts={claim:'Detection Builder',scope:'ES 8.8',urls:[agent.u,task.u]};
 const before=html(opts);
 const body=html({...opts,citations:[{url:agent.u,title:agent.t,section:agent.section,separateWorkflow:'advisor.soc-workflow'},{url:task.u,title:task.t,section:task.section}]});
 assert.ok(body.includes(agent.section)&&body.includes(task.section));
 assert.doesNotMatch(body,/named Triage|Exact section not yet recorded/);
 assert.match(body,/separate SOC workflow/);
 for(const tag of ['Needs reconciliation','Review overdue','Check incomplete','Not separately recorded'])assert.ok(body.includes(tag));
 assert.match(before,/named Triage/);
 assert.equal(before,html(opts));
 assert.match(html({...opts,citations:[{url:task.u,title:'<bad>',section:'<bad>'}]}),/&lt;bad&gt;/);
});
test('SOAR 8.7 service dates keep the historical discrepancy and verification date',()=>{
 const rec=window.VersionCompassSources.sources.find(r=>r.url.endsWith('/the-splunk-soar-service/splunk-soar-cloud-introduction'));
 assert.equal(rec.reviewed,'2026-10-02');
 const ui=read('soar-ui.js');
 assert.doesNotMatch(ui+rec.section+rec.verificationScope,/retains an inconsistent April|still labels 8.7.0/);
 assert.match(ui,/October 22 review/);assert.match(rec.verificationScope,/April label for 8.7.0 is historical/);
});
