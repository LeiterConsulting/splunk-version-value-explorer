'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),test=require('node:test');
const {questions}=require('../scripts/lib/reader-questions.cjs');
const g=require('../scripts/lib/source-health.cjs').graph(),window={};
for(const f of ['source-register','answer-core'])
 vm.runInNewContext(fs.readFileSync('dist/'+f+'.js','utf8'),{window});
const {sources,health}=window.VersionCompassSources;
const api=window.VersionCompassHealth,answers=window.VersionCompassAnswers;
const active=sources.filter(s=>s.usage==='In use'),all=active.map(r=>api.describe(r.url));
const base=u=>u.split('#')[0];
test('document, location, issue gaps and formal holds remain different measures',()=>{
 const primary=new Set(g.claims.flatMap(c=>c.sources.map(s=>s.url)));
 const alternatives=new Set(g.claims.flatMap(c=>c.alternatives.map(s=>s.url)));
 const planned=new Set([...primary,...alternatives,...g.locations.map(m=>m.checked)].map(base));
 const targets=new Set(g.claims.flatMap(c=>c.sources.filter(s=>c.holds.some(h=>h.targets.includes(s.id))).map(s=>s.url)));
 const flags=answers.sourceHealth(sources.map(s=>s.url));
 for(const [i,s]of sources.entries()){
   const d=api.describe(s.url);
   const expected=s.usage==='Retired'?'historical':primary.has(s.url)?'assigned':
     alternatives.has(s.url)?'limited':planned.has(base(s.url))?'unassigned':'outside';
   assert.equal(d.coverage,expected);
   assert.equal(flags[i].coverage,expected);
   assert.equal(flags[i].grantsApproval,false);
   assert.equal(Boolean(d.holds.length),targets.has(s.url));
   assert.deepEqual(Array.from(flags[i].heldQuestionIds),Array.from(d.holds,h=>h.id));
   if(s.usage==='In use'&&s.status==='Needs reconciliation')assert(d.questions.length);
   if(d.holds.length)assert(d.attention);
 }
 // Two specific 10.8 Azure section links on existing, unassigned documents.
 const anchors=api.questions('environment','federation-azure')[0].urls;
 assert.equal(anchors.length,2);
 for(const url of anchors){
   assert(new URL(url).hash);
   assert.equal(api.describe(url).coverage,'outside');
   assert.equal(api.describe(base(url)).coverage,'outside');
   assert.equal(api.describe(base(url)).questions.length,0);
 }
 assert.equal(active.length,318+2);
 assert.equal(all.filter(d=>d.coverage==='unassigned').length,11);
 assert.equal(all.filter(d=>d.coverage==='outside').length,198+2);
 assert.equal(all.filter(d=>d.coverage==='limited').length,1);
 assert.equal(health.questions.cards.filter(c=>c.heldAt).length,8);
 assert.equal(all.filter(d=>d.holds.length).length,9);
 assert(!JSON.stringify(health.questions).includes(g.locations[0].checked));
});
test('issue examples do not become formal holds and shared evidence does not spread a hold',()=>{
 const c=key=>health.questions.cards.find(x=>x.id===key);
 assert(!c('es.fixed-88').heldAt);
 assert(c('es.known-88').heldAt);
 assert(!c('exact.tls-1040').heldAt);
 assert.equal(c('exact.tls-1040').urls.length,2);
 assert.equal(c('prep11.operator').urls.length,2);
 for(const u of c('es.host-106').urls){
  const held=api.describe(u).holds.map(x=>x.id);
  assert.equal(held.includes('es.host-106'),c('es.host-106').heldAt.includes(u));
  assert(!held.includes('itsi.store-106'));
 }
 const ids=['soar.known88','soar.fixed88','es.known-88','enterprise.known-1062','enterprise.fixed-1062'];
 assert(ids.every(id=>c(id).heldAt.length===1));
 assert.equal(api.questions('enterprise','10.4/Legacy TLS protocols').length,1);
});
test('a new dispute on a monitored location and a hold on an unrelated source cannot slip through',()=>{
 const other=all.find(d=>d.coverage==='assigned'&&!d.questions.length);
 const copy=structuredClone(sources);
 copy.find(r=>r.url===other.url).status='Needs reconciliation';
 assert.throws(()=>questions(copy,g),/Assign a named question/);
 const graph=structuredClone(g);
 graph.claims.find(c=>c.scope==='advisor.agent-mode').holds[0].targets=['aiSaiaInstall'];
 assert.throws(()=>questions(sources,graph),/Held target differs/);
});
