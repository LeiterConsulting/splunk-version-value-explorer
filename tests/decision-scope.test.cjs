'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function load(){
 const window={};
 for(const file of 'data product-data guidance-data comparison guidance soar-data soar source-register answer-core route-brief forwarders-data forwarders'.split(' '))
   vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window,URL,URLSearchParams});
 const engine=s=>window.VersionCompassComparison.create(window.SPLUNK_DATA,s);
 const brief=s=>window.VersionCompassBrief.brief(s,engine(s));
 const soar=values=>{
   const s={...window.VersionCompassSOAR.defaults,...values,product:'soar'};
   const m=window.VersionCompassSOAR.assess(s);
   assert.equal(m.errors.length,0);
   const answer=window.VersionCompassBrief.brief(s,null,m);
   return {m,answer,html:window.VersionCompassBrief.render(answer)};
 };
 return {w:window,engine,brief,soar};
}
test('each Enterprise target gets only its own evidence and each transition needs its own check',()=>{
 const {w,engine,brief}=load(),e=w.SPLUNK_DATA.enterprise;
 const totals={};
 for(const [i,to]of e.releases.entries())for(const from of e.releases.slice(0,i)){
   const s={product:'platform',platform:'enterprise',from,to};
   const model=engine(s),route=model.enterpriseRoute(),answer=brief(s),path=model.selectedPath();
   const guide=answer.sources.find(r=>r.label==='Upgrade guide');
   totals[route.kind]=(totals[route.kind]||0)+1;
   assert.equal(route.clearance,false);
   assert.equal(guide.url,route.source);
   assert.equal(guide.uses[0].role,route.role);
   const before=w.VersionCompassGuidance.takeaway(s).prerequisite;
   assert.equal(before.text,route.scope);
   if(!e.upgradeSources[to]){
     assert.equal(route.kind,'candidate');
     assert.equal(route.role,'context');assert(!guide.checks);
     assert.match(route.scope,/different target/);assert.match(answer.recorded,/Candidate/);
   }else if(model.routeCondition()){
     assert.equal(route.kind,'conflict');assert.match(before.text,/stop before the final step/);
     assert.match(answer.sources.find(r=>r.label==='KV Store prerequisites').checks[0].question,/direct 10\.0 to 10\.6/);
   }else if(path.length>2){
     assert.equal(route.kind,'final-step');assert.match(answer.limit,/only the final step/);
   }else assert.equal(route.kind,'target');
   if(to==='10.4')assert.match(guide.checks[0].question,/origin of the final step/);
 }
 assert.deepEqual(totals,{candidate:36,'final-step':7,target:4,conflict:8});
 const h=w.VersionCompassForwarders;
 const old=h.assess({...h.defaults,type:'hf',from:'9.4',to:'10.2'});
 assert.match(old.claims[0].detail,/different target/);
 const uf=h.assess({...h.defaults,type:'uf',from:'9.4',to:'10.2'});
 assert.doesNotMatch(uf.claims[0].detail,/different target/);
});
test('managed rows remain historical and cannot establish a 10.8 entitlement',()=>{
 const {engine,brief}=load();
 for(const platform of ['cloud','migration']){
  const s={product:'platform',platform,from:'10.2',to:'10.8'};
  const b=brief(s),m=engine(s);
  const row=m.selectedBreakingChanges().find(x=>x.title.includes('Cloud 10.8'));
  assert.equal(b.limit,row.detail);assert.match(row.detail,/cannot establish the current stack/);
  assert.match(b.sources.find(x=>x.label==='Service Details').checks[0].question,/ES and ITSI/);
  if(platform==='migration')assert.match(engine({...s,from:'8.2'}).selectedRequirements()[0].detail,/candidate sequence/);
 }
});
test('SOAR alternate, direct build and section dates stay bound to deployment and target',()=>{
 const {soar}=load();
 for(const installation of ['unprivileged','privileged']){
  const current=soar({from:'6.4.1',to:'8.6.0',installation});
  assert.match(current.answer.limit,/not to upgrade.*own route check/);
  assert(!JSON.stringify(current).includes('use the documented 8.7 route instead'));
  if(installation==='unprivileged'){
    const x=current.answer.sources.find(x=>x.label==='Upgrade instructions');
    assert.equal(x.recordedReview,'2026-10-01');assert.equal(x.citation.sectionReview,'2026-10-09');
    assert.equal(x.checks.length,2);assert.match(current.html,/Section review.*2026-10-09/);
  }else assert(!current.answer.sources.some(x=>x.citation?.sectionReview));
  for(const to of ['8.7.0','8.8.0']){
   const after=soar({from:'6.4.1',to,installation});
   assert.equal(after.m.issues.find(r=>r.id==='credential86').status,'Earlier release only');
   assert(!after.answer.sources.some(x=>x.uses.some(u=>u.claim==='credential-manager')));
  }
 }
 const exact=soar({from:'7.0.0',to:'8.8.0'});
 assert.doesNotMatch(exact.html,/7\.0\.0\.197/);assert.match(exact.html,/exact 7\.0\.0 build/);
 for(const compliance of ['fr-h','fr-m']){
  const x=soar({deployment:'cloud',compliance,from:'8.6.0',to:'8.8.0'});
  const scope=x.answer.sources.find(r=>r.citation?.sectionReview);
  assert.equal(scope.recordedReview,'2026-10-02');assert.equal(scope.citation.sectionReview,'2026-10-10');
  assert.match(scope.checks[0].question,compliance==='fr-h'?/High/:/Moderate/);
 }
});
test('one citation can carry two questions, and losing a required URL cannot silently clear its review',()=>{
 const {w}=load(),api=w.VersionCompassAnswers;
 const {refs,cite}=api.references(),url=w.VersionCompassSources.sources[0].url;
 const answer=()=>api.answer({refs,title:'Check',recorded:'Draft',limit:'Unknown',next:'Review'});
 for(const question of ['First?','First?','Second?'])cite('Source',url,'example','qualification',question);
 assert.equal(answer().sources[0].checks.length,2);
 assert.throws(()=>cite('Source',url,'example','context','Approval?'));
 cite('Condition',null,'constraint','qualification','Check?');
 const x=answer();assert.equal(x.unmappedCount,1);assert(!x.clearance);
 assert.match(w.VersionCompassBrief.render(x),/Source mapping pending/);
});
