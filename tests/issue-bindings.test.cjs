'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {graph,prepare,packets,validatePair,hash}=require('../scripts/lib/source-health.cjs');
const canonical=graph(),issues=canonical.claims.filter(c=>c.issue),before=canonical.claims.map(c=>c.binding);
const time=Date.parse('2026-12-22T15:00:00Z');
const at=n=>new Date(time+n*1000).toISOString().replace('.000Z','Z');
const source=id=>issues.find(c=>c.issue.id===id).sources[0];
const original=fs.readFileSync;
function changed(name,edit){
  const file=name==='rules'?'scripts/section-expectations.json':'content/datasets/'+name+'.json';
  const local=JSON.parse(original(file));edit(local);
  // Exercise the real graph on an in-memory copy. Never write a maintained input.
  fs.readFileSync=function(f,...args){return f===file?JSON.stringify(local):original.call(this,f,...args)};
  try{return graph()}finally{fs.readFileSync=original}
}
const changes=g=>g.claims.filter((x,i)=>x.binding!==before[i]);
const rule=(id,edit)=>changed('rules',x=>edit(x[source(id).url]));
function rows(model,id){
 if(id.startsWith('soar'))return model.records;
 if(id.startsWith('es'))return model.productTracks.es.releasesData['8.8'].requirements;
 return model.enterprise.releasesData['10.6'].technicalChanges;
}
function mutate(id,edit){
 const c=issues.find(x=>x.issue.id===id);
 return changed(c.dataset,d=>{
  const group=rows(d,id);
  const row=group.find(x=>x.src?x.src.includes(c.issue.sourceKey):(Array.isArray(x)?x[3]:x.source)===source(id).url);
  assert(row);edit(row,group,d);
 });
}
function single(g,id){
 const delta=changes(g);assert.equal(delta.length,1);assert.equal(delta[0].issue.id,id);
 const plan=packets(prepare(g,[],time,[]));
 assert.equal(plan.held.length,101);
 const prior=packets(prepare(canonical,[],time,[]));
 assert.deepEqual(plan.held.filter((p,i)=>p.id!==prior.held[i].id).map(x=>x.key),[delta[0].key]);
 assert.deepEqual(g.claims.map(x=>x.holds),canonical.claims.map(x=>x.holds));
}
test('a row or widget edit changes only its own review identity and packet',()=>{
 assert.equal(issues.length,6);
 assert.equal(issues.filter(c=>c.holds.length).length,5);
 for(const {issue:{id}}of issues){
  single(mutate(id,r=>{r[Array.isArray(r)?1:r.src?'detail':'implication']+=' [test]'}),id);
  single(rule(id,r=>r.expected.widgets.push('test-only')),id);
 }
});
test('a changed release outside those rows invalidates the shared context',()=>{
 const g=changed('platform',d=>d.enterprise.releasesData['10.6'].date+=' changed');
 assert.deepEqual(changes(g),g.claims.filter(x=>x.scope==='release-guide.enterprise'));
 const moved=changed('products',d=>d.productTracks.es.releasesData['8.8'].requirements.reverse());
 assert.deepEqual(changes(moved),moved.claims.filter(x=>x.scope==='release-guide.es'));
});
test('reject missing, ambiguous, swapped and structurally reassigned evidence',()=>{
 for(const {issue:{id}}of issues){
  assert.throws(()=>mutate(id,(r,a)=>a.splice(a.indexOf(r),1)),/Expected one/);
  assert.throws(()=>mutate(id,(r,a)=>a.push(structuredClone(r))),/Expected one/);
  assert.throws(()=>rule(id,c=>c.expected.release='9.0.0'),/issue contract/);
  assert.throws(()=>rule(id,c=>c.uses[0][0]+=' changed'),/Incomplete issue/);
  assert.throws(()=>mutate(id,r=>{
   if(r.src)r.src=['on87'];else r[Array.isArray(r)?3:'source']=source(id.replace(/fixed|known/,id.endsWith('known')?'fixed':'known')).url;
  }));
 }
});
test('SOAR binds source metadata separately from preserved record dates and release',()=>{
 for(const {issue:{id,sourceKey}}of issues.filter(c=>c.dataset==='soar')){
  for(const field of ['checked','reviewed','title','section','outcome']){
   single(changed('soar',d=>d.sources[sourceKey][field]+=' [test]'),id);
  }
  for(const field of ['status','verified','title'])single(mutate(id,r=>r[field]+=' [test]'),id);
  assert.throws(()=>changed('soar',d=>d.sources[sourceKey].url=d.sources.on87.url),/document mismatch/);
  assert.throws(()=>changed('soar',d=>d.sources.duplicate=d.sources[sourceKey]));
  assert.throws(()=>mutate(id,r=>r.deployments.push('cloud')));
  assert.throws(()=>mutate(id,r=>r.release='8.7.0'));
  assert.throws(()=>mutate(id,(r,a)=>a.push({...r,id:'orphan'})),/Expected one/);
 }
});
function pair(c){
 const s=c.sources[0];
 const common={key:c.key,binding:c.binding,sourceId:s.id,url:s.url,section:s.section,verdict:'approve',
   reason:'Synthetic receipt test',documentDigest:hash(s.url),assessed:true,http:200};
 const owner={...common,role:c.owner,person:'fixture-owner',observedAt:at(0),at:at(1),evidence:hash([c.key,'first'])};
 return {owner,audit:{...common,role:c.reviewers[0],person:'fixture-reviewer',observedAt:at(2),at:at(3),
    agreesWith:hash(owner),evidence:hash([c.key,'second'])}};
}
test('superseded evidence is quarantined and unrelated synthetic decisions remain independent',()=>{
 const key=id=>issues.find(c=>c.issue.id===id);
 const original=pair(key('soar-known')),unaffected=pair(key('es-fixed'));
 const updated=mutate('soar-known',r=>r.detail+=' [test]');
 const plan=prepare(updated,[{url:original.owner.url,outcome:'incomplete',at:at(5)}],time+10000,[original,unaffected]);
 assert.deepEqual(plan.quarantined,[{proof:hash(original),reason:'superseded-binding'}]);
 assert.deepEqual(plan.prepared,[unaffected.owner.key]);
 assert.throws(()=>validatePair(original,updated),/Wrong claim/);
 for(const field of ['person','evidence']){
  const bad=structuredClone(unaffected);bad.audit[field]=bad.owner[field];
  assert.throws(()=>validatePair(bad,updated),/Independent reviewer/);
 }
 const invalid=structuredClone(unaffected);invalid.audit.section='other';
 assert.throws(()=>validatePair(invalid,updated));
 assert.equal(plan.reviewCredit,0);assert.equal(plan.publicationAllowed,false);
 assert(issues.filter(c=>c.holds.length).every(c=>!plan.assignments.find(a=>a.key===c.key).ready));
});
