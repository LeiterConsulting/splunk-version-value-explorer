const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const fixtures=JSON.parse(fs.readFileSync('tools/export-verification/advisor-fixtures.json'));
const NOW=require('../tools/export-verification/advisor-fixture-date.cjs');
function model(){const context={window:{SPLUNK_DATA:{guidance:JSON.parse(fs.readFileSync('content/datasets/guidance.json'))},VersionCompassEnvironmentData:JSON.parse(fs.readFileSync('content/datasets/environment.json'))},URLSearchParams,TextEncoder};for(const file of ['content-hash.js','ai-availability.js','advisor-admission.js','advisor-goals.js','advisor.js','advisor-report.js'])vm.runInNewContext(fs.readFileSync('dist/'+file,'utf8'),context);return context.window;}
const agent={goal:'agent-mode',deployment:'enterprise',compliance:'commercial',region:'us-east-1',platformVersion:'10.4.0',saiaVersion:'2.3.6',access:'yes'};
const itsi={goal:'itsi-versions',itsiVersion:'5.0.0',saiaVersion:'2.2.0',mcpVersion:'1.2.1'};
const evaluate=(a,state,now=NOW)=>a.evaluate(state,{now});
test('every Advisor export fixture names visible inputs and reaches its intended model outcome before browser execution',()=>{
 const routes=JSON.parse(fs.readFileSync('tools/export-verification/routes.json')).filter(r=>r.id.startsWith('advisor')&&!r.invalid&&!r.exportsBlocked);
 assert.deepEqual(Object.keys(fixtures.cases).sort(),routes.map(r=>r.id).sort());
 for(const route of routes){
  const w=model(),a=w.VersionCompassAdvisor,fixture=fixtures.cases[route.id],goal=new URLSearchParams(route.query).get('goal'),context={goal,...fixture.input};
  const fields=a.fields(a.normalize(context));
  for(const key of Object.keys(fixture.input))assert(fields.includes(key),route.id+' fills a hidden field: '+key);
  if(fixture.evidenceChanged)w.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(r=>r.id==='ai-itsi-subagent').requirements[0]+=' [synthetic unreviewed fixture]';
  assert.equal(evaluate(a,context).status,fixture.outcome,route.id+' fixture no longer reaches its intended outcome');
 }
});
test('SAIA 2.4.0 Enterprise and legacy app versions get distinct sourced brief outcomes',()=>{
 const a=model().VersionCompassAdvisor;
 const current={...agent,saiaVersion:'2.4.0',cloudConnectVersion:'2.0.0'};
 const r=evaluate(a,current);assert.equal(r.status,'conditional');assert.equal(r.checks.length,3);
 assert(r.established.some(x=>/fresh setup/.test(x.text)));
 assert(r.history.some(x=>/2.1.1 fallback lacks Agent Mode/.test(x.text)));
 for(const id of ['aiSaiaRelease240','aiSaiaKnownIssues240','aiSaiaCloudConnected240'])assert(r.sources.some(s=>s.id===id));
 for(const saiaVersion of ['2.1.1','2.2.0','2.3.6'])assert.equal(evaluate(a,{...current,saiaVersion}).status,'version_gap');
 for(const [field,value] of [['platformVersion','10.3'],['cloudConnectVersion','1.9']]){
   const gap=evaluate(a,{...current,[field]:value});assert.equal(gap.status,'version_gap');
   assert.equal(gap.checks.find(row=>row.field===field).outcome,'below');
 }
 assert.equal(evaluate(a,{...current,cloudConnectVersion:''}).status,'needs_facts');
 const cloud=evaluate(a,{...agent,deployment:'cloud'});assert.equal(cloud.status,'conditional');assert.equal(cloud.checks.length,1);
});
test('Agent Mode feature locations, app floor and model-boundary disagreement survive the decision brief',()=>{
 const w=model(),a=w.VersionCompassAdvisor;
 for(const region of ['azure-ai-us-east','me-central-1']){
  const r=evaluate(a,{...agent,region});assert.equal(r.status,'not_established');assert(r.missingEvidence.some(x=>/feature’s AWS list/.test(x.text)));
 }
 assert.equal(evaluate(a,{...agent,deployment:'cloud',region:'eu-west-1'}).status,'conditional');
 const appGap=evaluate(a,{...agent,saiaVersion:'2.0.0'});assert.equal(appGap.status,'version_gap');assert.equal(appGap.checks.find(x=>x.field==='saiaVersion').minimum,'2.4.0');
 const cloudGap=evaluate(a,{...agent,deployment:'cloud',platformVersion:'10.0.0'});assert.equal(cloudGap.status,'version_gap');assert(!cloudGap.checks.some(x=>x.field==='saiaVersion'));
 const r=evaluate(a,agent),html=a.report(r);assert.match(html,/Model Runtime.*required/);assert.match(html,/no-third-party.*external-processing/);
 for(const id of ['aiSaiaAgentMode','aiSaiaModelRuntime','aiSaiaCloudConnected'])assert(r.sources.some(s=>s.id===id));
 w.SPLUNK_DATA.guidance.aiAvailability.agentModeRegions.push('azure-ai-us-east');
 const drift=evaluate(a,agent);assert.equal(drift.status,'needs_review');assert.equal(drift.record,null);assert.equal(drift.sources.length,0);
});
test('initial and retired choices never masquerade as an insufficient or no-change assessment',()=>{const a=model().VersionCompassAdvisor;assert.equal(evaluate(a,{}).status,'start');assert.equal(Object.keys(a.goals).length,3);for(const id of ['stay','ingest-pressure','itsi-assistant']){const result=evaluate(a,{goal:id});assert.equal(result.status,'not_covered');assert.equal(result.record,null);assert.equal(result.checks.length,0);}assert(a.read('?view=advisor&goal=itsi-assistant').legacy);assert.equal(a.read('?view=advisor&goal=itsi-assistant').state.goal,'itsi-assistant');});
test('goal registry has bounded coverage, dependencies, maintenance owners and actual release gates',()=>{const a=model().VersionCompassAdvisor;for(const goal of a.registry.goals){assert(goal.coverage&&goal.exclusions);assert(goal.owners.length&&goal.releaseGates.length);assert(a.admission(goal.id).ok,goal.id);assert(a.review(goal.id,NOW).ok,goal.id);}assert(a.registry.expansionBacklog.every(item=>item.gate));assert(a.registry.notCovered.some(item=>item.id==='ingest-pressure'));});
test('Enterprise version comparisons retain documented gaps, missing facts and the private handoff',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,{...agent,platformVersion:'9.4',access:'unknown',region:'unknown'});assert.equal(r.status,'version_gap');assert.equal(r.checks[0].minimum,'10.4.0');assert.equal(r.checks[0].outcome,'below');assert(r.missingFacts.some(item=>/service would run/.test(item.text)));assert(r.missingFacts.some(item=>/access/.test(item.text)));assert(r.missingEvidence.some(item=>/pairing/.test(item.text)));assert(r.actions.some(item=>item.handoff));assert.equal(r.authorization,'not_established');assert.match(a.report(r),/not a recommended target/);});
test('unknown versions, Cloud path and regulated or unlisted service scope do not inherit a positive minimum result',()=>{const a=model().VersionCompassAdvisor;assert.equal(evaluate(a,{...agent,platformVersion:''}).status,'version_gap');assert.equal(evaluate(a,{...agent,deployment:'cloud'}).checks.length,1);assert.equal(evaluate(a,{...agent,compliance:'fr-h'}).status,'not_established');assert.equal(evaluate(a,{...agent,region:'other'}).status,'not_established');assert.equal(evaluate(a,{...agent,access:'unknown'}).status,'version_gap');assert.equal(evaluate(a,agent).status,'version_gap');for(const value of ['10.1.x','10.1-beta','<img>','Infinity'])assert.equal(a.floor(value,'10.1.0'),'unknown');});
test('ITSI no-gap outcome is limited to three minimums; missing rollout and complete pairing remain distinct',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,itsi);assert.equal(r.status,'no_change');assert.equal(r.checks.length,3);assert.match(r.summary,/comparison alone/);assert(r.missingEvidence.some(item=>/regional/.test(item.text)));assert(r.missingEvidence.some(item=>/complete.*pairing/.test(item.text)));assert.equal(a.fields(r.state).length,3);assert.equal(evaluate(a,{...itsi,mcpVersion:'1.2.0'}).status,'version_gap');assert.equal(evaluate(a,{...itsi,itsiVersion:''}).status,'needs_facts');});
test('new ES SOC evidence is not backdated into the older deterministic Advisor fixture',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,{goal:'soc-workflow',deployment:'cloud',compliance:'commercial',edition:'premier',platformVersion:'10.4',esVersion:'8.8',access:'yes'},'2026-11-05T18:00:00Z');assert.equal(r.status,'needs_review');assert.equal(r.record,null);assert.equal(r.sources.length,0);assert.equal(r.review.status,'undated');assert(r.actions.some(item=>/scoped evidence review/.test(item.title)));});
test('CMP also fails closed while the refreshed SOC assessment is outside the fixture date',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,{goal:'soc-workflow',deployment:'enterprise',compliance:'commercial',edition:'premier',platformVersion:'10.4',esVersion:'8.8',cloudConnectVersion:'2.0',access:'yes'},'2026-11-05T18:00:00Z');assert.equal(r.status,'needs_review');assert.equal(r.record,null);assert.equal(r.sources.length,0);assert.equal(r.authorization,'not_established');});
test('changed evidence fails closed without displaying the changed claim as assessed',()=>{const w=model(),a=w.VersionCompassAdvisor;w.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(row=>row.id==='ai-itsi-subagent').requirements[0]='Unreviewed change';const r=evaluate(a,itsi);assert.equal(r.status,'needs_review');assert.equal(r.record,null);assert.equal(r.sources.length,0);assert(!a.report(r).includes('Unreviewed change'));assert.equal(evaluate(a,agent).status,'version_gap');});
test('date freshness is separate from identity; overdue and future-dated reviews do not support a path',()=>{const a=model().VersionCompassAdvisor;assert.equal(a.admission('agent-mode').ok,true);assert.equal(a.review('agent-mode',NOW).status,'recorded');assert.equal(evaluate(a,agent,'2026-11-10T12:00:00Z').status,'needs_review');assert.equal(a.review('agent-mode','2026-10-01T12:00:00Z').status,'undated');const due=a.review('agent-mode',NOW).due;assert.equal(a.review('agent-mode',due+'T12:00:00Z').status,'recorded');assert.equal(a.review('agent-mode',new Date(Date.parse(due+'T12:00:00Z')+86400000)).status,'overdue');});
test('paused screen and printable briefs name the decision, due date and decision-specific verification without old claims',()=>{
 const a=model().VersionCompassAdvisor, cases=[
  [agent,/Model Runtime policy/,/released 2.4.0 Enterprise path/],
  [{goal:'soc-workflow',deployment:'cloud'},/Verify component access and any SOAR pairing/,/corrected historical Triage wording/]
 ];
 for(const [state,next,oldClaim] of cases){
  const due=a.review(state.goal,NOW).due,now=new Date(Date.parse(due+'T12:00:00Z')+86400000);
  const r=evaluate(a,state,now);assert.equal(r.status,'needs_review');assert.equal(r.review.status,'overdue');
  assert.equal(r.title,a.definition(state.goal).title+' is paused');
  for(const html of [a.resultHTML(r),a.report(r)]){
   assert(html.includes(due));assert.match(html,next);assert.match(html,/does not mean the feature is unsupported or unavailable/);
   assert.match(html,/User facts were not assessed/);assert.doesNotMatch(html,oldClaim);assert.doesNotMatch(html,/advisor-citation/);
  }
  assert.equal(r.handoff,undefined);assert.equal(r.established.length,0);assert.equal(r.sources.length,0);
 }
});
test('missing or changed assessments retain distinct pause reasons and do not show an invented due date',()=>{
 const w=model(),a=w.VersionCompassAdvisor, undated=evaluate(a,agent,'2026-10-01T12:00:00Z');
 assert.match(undated.summary,/undated or later/);assert.equal(undated.review.due,null);assert.doesNotMatch(a.report(undated),/Advisor review due by/);
 w.SPLUNK_DATA.guidance.aiAvailability.agentModeRegions.push('azure-ai-us-east');
 const changed=evaluate(a,agent);assert.equal(changed.review.status,'changed');assert.match(changed.summary,/missing or no longer matches/);
 assert.equal(changed.review.due,null);assert.doesNotMatch(a.report(changed),/Advisor review due by/);assert.equal(changed.sources.length,0);
});
test('current SOC briefs expose component-specific conflicts and all supporting citations',()=>{
 const a=model().VersionCompassAdvisor, cloud={goal:'soc-workflow',deployment:'cloud',compliance:'commercial',platformVersion:'10.4',edition:'premier',access:'yes'};
 for(const esVersion of ['8.8','8.6','8.5']){
   const r=evaluate(a,{...cloud,esVersion});assert.equal(r.status,'conflicting');
   assert(r.conflicts.some(item=>item.affectsDecision&&/8.6/.test(item.text)&&/8.7/.test(item.text)));
   assert(r.conflicts.some(item=>/20 revisions/.test(item.text)&&/first 10/.test(item.text)));
   for(const id of ['aiEsSocTask88','aiEsTriageTask88','aiEsAutonomousResponse88'])assert(r.sources.some(s=>s.id===id));
 }
 const cmp=evaluate(a,{...cloud,deployment:'enterprise',cloudConnectVersion:'2.0',saiaVersion:'2.4',esVersion:'8.8'});
 assert.equal(cmp.status,'conflicting');assert(cmp.conflicts.some(item=>item.affectsDecision&&/Response/.test(item.title)));
 assert.equal(cmp.checks.find(c=>c.field==='saiaVersion').outcome,'meets');
 assert.equal(evaluate(a,{...cloud,edition:'essentials'}).status,'not_established');
});
test('private handoff carries no target, while shared links contain only the decision and theme',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,{...agent,platformVersion:'9.4'});assert.equal(r.handoff.reportedVersion,'9.4');assert.equal(r.handoff.documentedMinimum,'10.4.x+');assert.equal(Object.hasOwn(r.handoff,'target'),false);assert.equal(a.url(r.state,'cisco'),'/?view=advisor&goal=agent-mode&theme=cisco');assert.equal(Date.parse(r.handoff.expiresAt)-Date.parse(NOW),600000);assert.equal(evaluate(a,{...agent,platformVersion:'9.4',compliance:'fr-h'}).handoff,undefined);});
test('legacy links preserve original intent; invalid, private and duplicate fields block decoding',()=>{const a=model().VersionCompassAdvisor;for(const id of ['agent-mode','itsi-versions','soc-workflow','itsi-assistant','ingest-pressure','stay'])assert.equal(a.read('?view=advisor&goal='+id).errors.length,0);for(const query of ['?view=advisor&goal=stay&goal=stay','?view=advisor&platformVersion=9.4','?view=advisor&goal=bad','?view=advisor&goal=constructor','?view=advisor&goal=__proto__','?view=advisor&view=about','?view=advisor&theme=bad'])assert(a.read(query).errors.length,query);});
test('briefs retain captured dates, relevant inputs, source scope and every citation target',()=>{const a=model().VersionCompassAdvisor,r=evaluate(a,{...itsi,platformVersion:'<img src=x>'}),html=a.report(r);assert(!html.includes('<img'));assert(!html.includes('platformVersion'));assert(html.includes(NOW));for(const source of r.sources){assert(html.includes('Source checked '+source.checked));assert(html.includes('Section assessed '+source.reviewed));}assert.match(html,/does not recheck Splunk pages/);assert.match(html,/Licensing, sizing/);for(const match of html.matchAll(/href="#(advisor-source-[^"]+)"/g))assert(html.includes('id="'+match[1]+'"'));assert(!html.includes('[0]'));});
test('the SAIA-10157 pair cannot inherit a no-change verdict even with current floors',()=>{
 const w=model(),a=w.VersionCompassAdvisor;
 const bad={...itsi,saiaVersion:'2.3.6',mcpVersion:'2.1.0'};
 const verified='2026-12-22T17:00:00Z';
 const r=evaluate(a,bad,verified);
 assert.equal(r.status,'needs_review');assert.equal(r.review.status,'pair-hold');
 assert.equal(r.checks.length,0);
 assert.equal(r.sources[0].id,'aiSaiaMcp236');
 for(const html of [a.resultHTML(r),a.report(r)]){
   assert(html.includes('SAIA-10157'));
   assert(html.includes('Historical warning assessed 2026-11-26'));
   assert(!html.includes('2026-12-20'));assert(!html.includes('2027-01-03'));
   assert(!html.includes('No version uplift'));
   assert(!html.includes('[0]'));
 }
 for(const variant of [{mcpVersion:'2.1'},{mcpVersion:'2.1.0.0'},{saiaVersion:'2.3.6.0'},{mcpVersion:'2.01.0'}]){
   const pending=evaluate(a,{...bad,...variant},verified);
   assert.equal(pending.status,'needs_facts');assert.equal(pending.checks.length,0);
   for(const html of [a.resultHTML(pending),a.report(pending)]){
     assert(html.includes('major.minor.patch'));assert(!html.includes('No version uplift'));assert(!html.includes('SAIA-10157'));
   }
 }
 const other=evaluate(a,{...bad,mcpVersion:'2.1.1'},verified);
 assert.equal(other.status,'no_change');
 assert(other.missingEvidence.some(row=>row.text.includes('complete app/Platform pairing')));
 assert.equal(evaluate(a,{...bad,mcpVersion:''},verified).status,'needs_facts');
 w.VersionCompassHealth={pauses:()=>['Independent verification required']};
 assert.equal(evaluate(a,bad,verified).review.status,'source-hold');
});

test('Triage and Autonomous Response task screen cannot grant the workflow',()=>{
 const a=model().VersionCompassAdvisor;
 for(const [v,expected] of [['8.6','below'],['8.7','meets'],['8.8','meets'],['8.9','meets']]){
   const r=evaluate(a,{goal:'soc-workflow',deployment:'cloud',edition:'premier',platformVersion:'10.4',compliance:'commercial',access:'yes',esVersion:v});
   const c=r.checks.find(x=>x.field==='esVersion');
   assert.equal(r.status,'conflicting');assert.equal(c.taskFloor,expected);
   assert(c.sourceIds.includes('aiEsAutonomousResponse88'));
   assert(JSON.stringify(r).includes(expected==='below'?'Withhold this Cloud workflow':'Verify the exact task before enabling it'));
 }
});
