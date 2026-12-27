'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const clock=require('../tools/export-verification/advisor-fixture-date.cjs');
const active={goal:'agent-mode',deployment:'enterprise',compliance:'commercial',region:'us-east-1',platformVersion:'9.4'};
const files='content-revision content-hash environment-data guidance-data ai-availability advisor-admission advisor-goals source-register answer-core advisor advisor-report'.split(' ');
const scripts=files.map(name=>new vm.Script(fs.readFileSync('dist/'+name+'.js','utf8'),{filename:name}));
function setup(){
 const window={SPLUNK_DATA:{}},context=vm.createContext({window,URL,URLSearchParams,TextEncoder});
 for(const script of scripts)script.runInContext(context);
 return window;
}
test('the direct Advisor handoff requires the same current evidence and context as the brief',()=>{
 const w=setup(),a=w.VersionCompassAdvisor,opts={now:clock};
 assert.equal(a.evaluate(active,opts).review.status,'source-hold');
 assert.equal(a.handoff(active,clock),null);
 // Positive control in the test VM only. The scoped digest must still match.
 w.VersionCompassHealth.decision=()=>[];
 const first=a.evaluate(active,opts);
 assert.equal(first.handoff.reportedVersion,'9.4');
 assert.deepEqual(a.handoff(active,clock),first.handoff);
 for(const edit of [{compliance:'fr-h'},{region:'other'},{platformVersion:'10.4'},{deployment:'cloud'},{goal:'itsi-versions'}]){
   assert.equal(a.handoff({...active,...edit},clock),null);
 }
 assert.equal(a.handoff(active,'2026-12-05T00:00:00Z'),null);
 delete w.VersionCompassRevision.healthScopes['advisor.agent-mode'];
 assert.equal(a.handoff(active,clock),null);
});
test('a family can lose a source without changing unrelated uses of its document',()=>{
 const w=setup(),a=w.VersionCompassAnswers,p=w.VersionCompassRevision.healthFamilies;
 const scopes=Object.keys(p),entries=w.VersionCompassSources.health.entries;
 const all=scopes.flatMap(s=>Object.keys(p[s]).map(f=>[s,f]));
 assert.equal(all.filter(([s])=>!s.startsWith('ai.regional-')).length,10);
 assert.equal(all.filter(([s])=>s.startsWith('ai.regional-')).length,11);
 for(const [scope,family]of all){
  const urls=Object.keys(entries).filter(url=>entries[url].usage.some(u=>u.scope===scope&&u.family===family));
  assert(urls.length);
  assert.deepEqual([...a.healthScope(scope,family)],urls);
  const row=entries[urls[0]].usage.find(u=>u.scope===scope&&u.family===family);
  const before=row.section;row.section='test-only drift';
  assert.equal(a.healthReasons(scope,family),null);
  for(const [s,f]of all)if(s!==scope||f!==family)assert(a.healthScope(s,f)?.length);
  row.section=before;
  assert.deepEqual([...a.healthScope(scope,family)],urls);
 }
});
test('missing health and malformed or incomplete results cannot imply conditional availability',()=>{
 const w=setup(),a=w.VersionCompassAIAvailability,row=a.data().capabilities.find(r=>r.id==='ai-saia-agent');
 const state={...a.read('?view=ai-availability').state,region:'us-east-1'};
 const read=()=>a.assess(row,state);
 const h=w.VersionCompassHealth;
 const withheld=()=>{const r=read();assert.equal(r.availability,'not_established');assert.equal(r.recommendation,'withhold')};
 delete w.VersionCompassHealth;withheld();w.VersionCompassHealth=h;
 for(const d of [null,()=>null,()=>({length:0}),()=>[''],()=>{throw Error('incomplete')}]){
   h.decision=d;withheld();
 }
 h.decision=()=>[];
 assert.equal(read().availability,'conditional');
 delete w.VersionCompassRevision.healthFamilies['ai.saia-itsi']['ai-itsi-subagent'];
 assert.equal(read().availability,'conditional');
 delete w.VersionCompassRevision.healthFamilies['ai.saia-itsi']['ai-saia-agent'];withheld();
});
test('an unresolved or duplicate active citation is an error, including in an offline report',()=>{
 const w=setup(),a=w.VersionCompassAdvisor;
 w.VersionCompassHealth.decision=()=>[];
 const r=a.evaluate(active,{now:clock});
 assert(r.sources.length);
 assert(!a.report(r).includes('aiSaiaAbout240'));
 const ref=r.established[0].sourceIds[0];
 r.sources.push(r.sources.find(x=>x.id===ref));
 assert.throws(()=>a.report(r),/unique source/);
 r.sources=r.sources.filter(x=>x.id!==ref);
 assert.throws(()=>a.resultHTML(r),/unique source/);
});

test('Enterprise reconstructs the handoff at issue and receipt, including the exact deadline',()=>{
 const w=setup(),now=Date.parse(clock),a=w.VersionCompassAdvisor;
 w.VersionCompassContent={loaded:true};
 vm.runInNewContext(fs.readFileSync('dist/advisor-handoff.js','utf8'),{window:w});
 const {valid}=w.VersionCompassAdvisorNote;
 const ticket={schemaVersion:1,goal:'agent-mode',reportedVersion:'9.4',releaseLine:'9.4',documentedMinimum:'10.4.x+',
    createdAt:new Date(now).toISOString(),expiresAt:new Date(now+600000).toISOString(),reader:w.VersionCompassRevision.id,reviewDue:'2026-12-04'};
 assert.equal(valid(ticket,now),false);
 // Disposable model-only positive control. Browser qualification separately
 // keeps the real decision method and simulates the source inputs instead.
 w.VersionCompassHealth.decision=()=>[];
 const build=instant=>{
   const decision=a.evaluate(active,{now:new Date(instant).toISOString()});
   return {...decision.handoff,reader:w.VersionCompassRevision.id,reviewDue:decision.review.due};
 };
 assert.equal(valid(ticket,now),true);
 assert.equal(valid(build(now),now+599999),true);
 assert.equal(valid(ticket,now+600000),false);
 assert.equal(valid(ticket,now-1),false);
 for(const delta of [{reviewDue:'2026-12-06'},{reviewDue:'2026-12-03'},{reader:'different'},{other:0},{goal:'itsi-versions'},
    {reportedVersion:['9.4']},{reportedVersion:'10.4',releaseLine:'10.4'},{releaseLine:'8.0'},{documentedMinimum:'10.1.x+'},
    {createdAt:clock.replace('.000','')},{expiresAt:new Date(now+600001).toISOString()}]){
   assert.equal(valid({...ticket,...delta},now),false,JSON.stringify(delta));
 }
 const midnight=Date.parse('2026-12-05T00:00:00Z'),last=build(midnight-60000);
 assert.equal(valid(last,midnight-1),true);
 assert.equal(valid(last,midnight),false);
 w.VersionCompassContent.loaded=false;
 assert.equal(valid(ticket,now),false);
 assert.equal(a.handoff(active,clock),null);
 w.VersionCompassContent.loaded=true;
 w.SPLUNK_DATA.guidance.sources.aiSaiaCloudConnected240.checked='2026-12-20';
 assert.equal(valid(ticket,now),false);
});
test('regional faults are local to the consumed feature and edition, including split evidence',()=>{
 const w=setup(),a=w.VersionCompassAIAvailability,h=w.VersionCompassHealth;
 let blocked='',seen=[];
 h.decision=(s,f)=>{seen.push(f);return f===blocked?['unresolved']:[]};
 const read=(id,ed='premier',region='us-east-1',deployment='cloud')=>{
   seen=[];
   return a.assess(a.data().capabilities.find(r=>r.id===id),{...a.read('?view=ai-availability').state,region,edition:ed,deployment});
 };
 for(const [id,family] of [['ai-saia-agent','saia-agent-service-regions'],['ai-saia-spl','saia-spl-service-regions'],['ai-observability-assistant','observability-ai-regions'],['ai-observability-rca','observability-ai-realm-conflict']]){
   blocked='';assert.equal(read(id).availability,'conditional',id);
   blocked=family;assert.equal(read(id).recommendation,'withhold',id);assert(seen.includes(blocked));
   assert.equal(read(id.startsWith('ai-saia')?'ai-observability-assistant':'ai-saia-agent').availability,'conditional');
 }
 blocked='';
 for(const id of ['ai-es-assistant','ai-es-soc','ai-es-detection','ai-es-threat-graph','ai-es-sop']){
   assert.equal(read(id).availability,'not_established',id);
 }
 assert.match(read('ai-es-assistant','premier','me-central-1').detail,/AWS service disruption/);
 assert.doesNotMatch(read('ai-es-assistant','essentials','me-central-1').detail,/AWS service disruption/);
 assert.equal(read('ai-es-assistant','premier','us-gov-east-1').availability,'unavailable');
 // Isolate selection from the already-held ES references without changing the register.
 const calls=[];
 w.VersionCompassAnswers={dependenciesClear:needs=>{calls.push(needs.map(n=>n.family));return false}};
 for(const [ed,dep,family] of [['premier','cloud','es-premier-ai-regions'],['essentials','cloud','es-essentials-ai-regions'],['premier','enterprise','es-cloud-connect-ai-regions']]){
   assert.equal(read('ai-es-assistant',ed,'us-east-1',dep).recommendation,'withhold');
   assert.deepEqual([...calls.pop()],['ai-es-assistant',family]);
 }
});
test('exact section and separate role checks never borrow support from a sibling',()=>{
 const w=setup(),a=w.VersionCompassAnswers;
 const es={scope:'ai.regional-es',family:'es-premier-ai-regions'},r=w.SPLUNK_DATA.guidance.sources.aiEsRegions88;
 const check=refs=>a.dependenciesClear([{...es,refs}]);
 w.VersionCompassHealth.decision=()=>[];
 assert.equal(check([r]),true);
 assert.equal(check([{...r,section:r.section+' drift'}]),false);
 assert.equal(check([w.SPLUNK_DATA.guidance.sources.aiEsTriageTask88]),false);
 assert.equal(a.dependenciesClear([]),false);
 w.VersionCompassHealth.decision=(s,f)=>f===es.family?['hold']:[];
 assert.equal(check([r]),false);
 assert.equal(a.dependenciesClear([{...es,family:'es-essentials-ai-regions'}]),true);
 delete w.VersionCompassRevision.healthFamilies[es.scope][es.family];assert.equal(check([r]),false);
});
test('Triage dispute remains a hold in AI, Editions and Advisor without rewriting their archives',()=>{
 const w=setup(),a=w.VersionCompassAIAvailability,s=a.read('?view=ai-availability&aiProduct=es&edition=essentials').state;
 const raw=a.data().capabilities.find(r=>r.id==='ai-es-soc'),old=JSON.stringify(raw);
 w.VersionCompassHealth.decision=()=>[];
 assert.equal(a.assess(raw,s).availability,'conflicting');
 assert.equal(a.assess(raw,{...s,edition:'premier'}).recommendation,'withhold');
 const html=a.report(s);
 assert.match(html,/Triage edition conflict/);assert.doesNotMatch(html,/no longer assigns Triage|Triage in ES 8\.8 GA/);
 assert.equal(JSON.stringify(raw),old);
 const editions=JSON.parse(fs.readFileSync('content/datasets/editions.json'));
 const guarded=w.VersionCompassAnswers.heldEditions(editions);
 assert.equal(guarded.capabilities.find(c=>c.id==='triage-agent').ess.v,'review');
 assert.equal(editions.capabilities.find(c=>c.id==='triage-agent').ess.v,'no');
 assert.match(guarded.conflicts.find(c=>c.id==='triage-edition-88').meaning,/Triage edition conflict/);
 const report=w.VersionCompassAdvisor.evaluate({goal:'soc-workflow',deployment:'cloud'},{now:clock});
 assert.equal(report.status,'needs_review');assert(report.actions.some(r=>r.detail.includes('Triage edition conflict')));
});
