'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {questions}=require('../scripts/lib/reader-questions.cjs');
const {graph}=require('../scripts/lib/source-health.cjs');
const g=graph(),w={};
for(const file of ['source-register','soar-data','soar','editions-data','environment-data'])
 vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window:w,URLSearchParams,URL});
const {sources:rows,health}=w.VersionCompassSources,api=w.VersionCompassHealth;
const doc=u=>u.split('#')[0],id=x=>x.id;
test('the public question map reconciles with the entire plan without sharing scope between fragments',()=>{
 const assigned=new Set(g.claims.flatMap(c=>c.sources.concat(c.alternatives)).concat(g.locations.map(l=>({url:l.checked}))).map(s=>doc(s.url)));
 const gaps=new Set(),disputed=new Set();
 for(const r of rows){
   const d=api.describe(r.url);
   assert.equal(d.outside,r.usage==='In use'&&!assigned.has(doc(r.url)));
   for(const q of d.questions)assert(q.urls.includes(r.url));
   if(d.outside)gaps.add(doc(r.url));
   if(d.outside&&r.status==='Needs reconciliation'){
     assert(d.questions.length);disputed.add(doc(r.url));
   }
 }
 assert.equal(health.questions.unassignedCount,gaps.size);
 assert.equal(health.questions.documents,gaps.size+health.questions.assignedInUse);
 const env=w.VersionCompassEnvironmentData.sources;
 const azure=[env.federationService108.url,env.federationNotes108.url];
 assert.equal(disputed.size,18);
 for(const url of azure){
   assert(new URL(url).hash);
   assert(disputed.has(doc(url)));
   assert.deepEqual(Array.from(api.describe(url).questions,id),['environment.federation-azure']);
   assert.deepEqual(Array.from(api.describe(doc(url)).questions,id),[]);
   disputed.delete(doc(url));
 }
 assert.equal(disputed.size,16);
 const service=w.VersionCompassEnvironmentData.sources.service.url;
 const links=rows.filter(r=>doc(r.url)===service);
 assert.equal(links.length,2);
 assert.deepEqual(Array.from(api.describe(service).questions,id).sort(),['environment.s3-high','environment.s3-moderate']);
 assert.deepEqual(Array.from(api.describe(links.find(r=>r.url!==service).url).questions,id),[]);
 assert.equal(api.describe('https://example.invalid/'),null);
});
test('a disputed page cannot make an unrelated edition, deployment or year disputed',()=>{
 const find=(scope,key)=>Array.from(api.questions(scope,key),id).sort();
 assert.deepEqual(find('editions','detection-builder'),[]);
 assert.deepEqual(find('editions','malware-reversing'),['malware-version']);
 assert.deepEqual(find('editions','triage-agent'),['triage-credit-revisions-88','triage-edition-88']);
 assert.deepEqual(find('editions','ai-soc-analyst'),['soc-version','triage-credit-revisions-88']);
 assert.deepEqual(find('editions','connector-builder'),['connector-builder']);
 assert.deepEqual(find('editions','pricing'),['activity-pricing']);
 assert.deepEqual(find('environment','acs-fr-h'),[]);
 assert.deepEqual(find('environment','acs-fr-h-victoria'),['environment.acs-fr-h-victoria']);
 assert.deepEqual(find('enterprise','10.4/Legacy TLS protocols'),['technical.hf.10.4.legacy-tls-protocols']);
 assert.deepEqual(find('uf','10.4/Legacy TLS protocols'),[]);
 assert.deepEqual(find('editions','__proto__'),[]);
});
test('unknown question, lost deployment, missing citation and new dispute fail visibly',()=>{
 const data=()=>Object.fromEntries(['editions','environment','platform','soar'].map(k=>[k,JSON.parse(fs.readFileSync('content/datasets/'+k+'.json'))]));
 const example=data(); example.editions.conflicts[0].id='unbound';
 assert.throws(()=>questions(rows,g,example),/Specify applicability/);
 const other=data();other.editions.capabilities=other.editions.capabilities.filter(c=>c.id!=='tim');
 assert.throws(()=>questions(rows,g,other),/Unknown capability/);
 const missing=data();missing.soar.sources.known.url='https://example.invalid/';
 assert.throws(()=>questions(rows,g,missing),/Missing active citation/);
 const extra={url:'https://example.invalid/added',usage:'In use',references:['simulated'],status:'Needs reconciliation'};
 assert.throws(()=>questions([...rows,extra],g),/Assign a named question/);
});
test('SOAR distinguishes retained issue evidence, missing rows and complete coverage',()=>{
 const a=w.VersionCompassSOAR;
 const record=(deployment,to)=>a.assess({...a.defaults,deployment,from:'8.5.0',to}).issues.find(x=>x.id==='issue-coverage');
 for(const to of ['8.6.0','8.7.0','8.8.0'])for(const deployment of ['cmp','cloud']){
   const rec=record(deployment,to);
   assert.equal(rec.verified,null);assert.equal(rec.coverage.length,deployment==='cloud'?1:2);
   for(const part of rec.coverage){
     const source=w.VersionCompassSOARData.sources[part.key];
     assert.equal(part.complete,false);assert.equal(part.recorded,source.reviewed);
     assert.equal(part.attempt,source.checked);
     assert.equal(part.release,deployment==='cloud'?null:to);
     assert.equal(part.state,source.outcome==='unavailable'?'incomplete extract':'historical section only');
   }
   assert(!rec.detail.includes('during this check'));
 }
 assert(record('cmp','8.8.0').coverage.every(x=>x.recorded==='2026-11-24'));
 assert(record('cmp','8.7.0').coverage.every(x=>!x.recorded));
 assert(record('cmp','8.6.0').coverage.some(x=>x.recorded));
});
