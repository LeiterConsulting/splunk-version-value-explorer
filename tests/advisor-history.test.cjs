'use strict';
// Exercise the delivered script set. The historical decision model fixtures
// deliberately omit the site health register and are tested separately.
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const at='2026-12-27T00:00:00.000Z';
const scripts='content-revision content-hash environment-data guidance-data ai-availability advisor-admission advisor-goals source-register answer-core advisor advisor-report'.split(' ').map(name=>
 new vm.Script(fs.readFileSync('dist/'+name+'.js','utf8'),{filename:name+'.js'}));
function setup(){
 const window={SPLUNK_DATA:{}};
 const context=vm.createContext({window,URL,URLSearchParams,TextEncoder});
 for(const s of scripts)s.runInContext(context);
 return window;
}
function blocked(w,goal,reason,clock=at){
 const a=w.VersionCompassAdvisor;
 const r=a.evaluate({goal,region:'us-east-1'},{now:clock});
 assert.equal(r.status,'needs_review');assert.equal(r.review.status,reason);
 assert(!r.record&&!r.handoff&&!r.established.length&&!r.checks.length&&!r.sources.length);
 assert.equal(r.authorization,'not_established');
 const report=a.report(r);
 assert(!report.includes('CHANGED_INPUT_TEST')&&!report.includes('class="advisor-citation"'));
 return {r,report};
}
test('the public scope bindings cover every registered use and retain both roles on shared pages',()=>{
 const w=setup(),a=w.VersionCompassAnswers;
 const entries=w.VersionCompassSources.health.entries;
 const all=new Set(Object.values(entries).flatMap(row=>row.usage.map(use=>use.scope)));
 assert.equal(all.size,42);
 for(const scope of all){
  const expected=Object.keys(entries).filter(u=>entries[u].usage.some(x=>x.scope===scope));
  assert.deepEqual([...a.healthScope(scope)],expected);
 }
 const {r,report}=blocked(w,'soc-workflow','overdue');
 assert.equal(r.trail.docs.length,12);
 const repeated=r.trail.docs.find(x=>x.history.length===2);
 assert.equal(new Set(repeated.history.map(x=>x.section)).size,2);
 assert.equal(report.split('href="'+repeated.url+'"').length,2);
 const flags=r.trail.docs.flatMap(x=>x.health).filter(x=>x.finding==='conflict');
 assert.equal(flags.length,2);
 assert(flags.every(x=>x.relation==='url-only'&&x.sourceId===null));
 assert(report.includes('Conflicting evidence needs review'));
 assert(!report.includes('Screen against the 8.7 task requirement'));
});
test('ITSI minimums and historical checks stay distinct even after expiry',()=>{
 for(const [time,reason] of [['2027-01-03T23:59:59Z','source-hold'],['2027-01-04T00:00:00Z','overdue']]){
  const {r,report}=blocked(setup(),'itsi-versions',reason,time);
  assert.equal(r.trail.docs.length,5);
  assert.equal(r.trail.minimums.assessed,'2026-12-20');
  assert.match(report,/ITSI minimums reviewed/);
  assert.match(report,/2026-11-21/);
  assert(!report.includes('SAIA-9918'));
  for(const item of r.trail.docs.filter(x=>!x.history.length))assert(item.health.every(x=>x.relation==='health-only'));
  assert.equal((report.match(/data-health-relation="health-only"/g)||[]).length,2);
  assert.equal((report.match(/data-history-id=/g)||[]).length,3);
 }
});
test('damaged health on one shared document pauses only the dependent scope',()=>{
 for(const fault of ['missing','candidates','shifted','pin']){
  const w=setup(),scope='advisor.agent-mode';
  const rows=Object.values(w.VersionCompassSources.health.entries);
  const doc=rows.find(x=>x.usage.some(t=>t.scope===scope)&&x.usage.some(t=>t.scope==='advisor.itsi-versions'));
  const use=doc.usage.find(t=>t.scope===scope);
  if(fault==='missing')doc.usage.splice(doc.usage.indexOf(use),1);
  if(fault==='candidates')delete use.candidates;
  if(fault==='shifted')use.section='CHANGED_INPUT_TEST';
  if(fault==='pin')delete w.VersionCompassRevision.healthScopes[scope];
  const {r,report}=blocked(w,'agent-mode','health-incomplete');
  assert(!r.trail&&!report.includes('data-history-id'));
  assert.equal(blocked(w,'itsi-versions','source-hold').r.trail.docs.length,5);
 }
});
test('missing region inputs or altered facts cannot create a report with stale evidence',()=>{
 for(const key of ['serviceRegions','saiaRegions','agentModeRegions','regions']){
  const w=setup();
  if(key==='regions')delete w.VersionCompassEnvironmentData.regions;
  else delete w.SPLUNK_DATA.guidance.aiAvailability[key];
  assert.equal(w.VersionCompassAdvisor.locations().length,0);
  const {r,report}=blocked(w,'agent-mode','changed');
  assert(!r.trail&&!report.includes('data-history-id'));
  assert.equal(blocked(w,'itsi-versions','source-hold').r.trail.docs.length,5);
 }
});
test('document confirmation survives a malformed use without transferring approval',()=>{
 const w=setup(),h=w.VersionCompassHealth;
 const [url,entry]=Object.entries(w.VersionCompassSources.health.entries).find(([,x])=>x.usage.length);
 const original=entry.usage;
 assert.equal(h.describe(url).usage,original);
 const malformed={broken:true,approved:{at:'2026-12-01',expires:Date.parse('2027-01-01')}};
 entry.usage=[...original,null,malformed];
 const d=h.describe(url,Date.parse(at));
 assert(d.flags.includes('broken')&&!d.flags.includes('approved'));
 assert.notEqual(d.usage,entry.usage);
 assert.deepEqual([...d.usage],[...original]);
 entry.usage=original;
 assert.equal(h.describe(url).usage,original);
});
