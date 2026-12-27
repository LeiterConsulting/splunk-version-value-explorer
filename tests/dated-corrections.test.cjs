'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({window:{},URLSearchParams,URL,Intl});
for(const name of ['source-register','data','product-data','guidance-data','soar-data','soar','comparison','guidance','editions-data','forwarders-data','forwarders'])
  vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),c);
const {VersionCompassSOAR:soar,SPLUNK_DATA:data,VersionCompassGuidance:guide,VersionCompassEditions:editions,VersionCompassForwarders:forwarders}=c.window;
const g=require('../scripts/lib/source-health.cjs').graph();
const claim=(scope,part)=>g.claims.find(x=>x.scope===scope&&x.part===part);
test('SOAR service observation does not change tenant or on-premises routes',()=>{
 const cloud=soar.assess({...soar.defaults,deployment:'cloud',from:'8.7.0',to:'8.8.0'});
 assert.match(cloud.cloudCoverage.detail,/8\.9\.0.*December 14, 2026.*through 8\.8\.0/);
 assert.equal(soar.assess(soar.defaults).cloudCoverage,undefined);
 for(const type of ['cmp','cloud'])assert(!soar.targets(type).includes('8.9.0'));
 const stage=cloud.requirements.find(x=>x.id==='cloud88-stage');
 assert.equal(stage.verified,'2026-11-05');assert.doesNotMatch(stage.detail,/current service table/i);
});
test('10.6.3 is a milestone, 10.9 stays outside Enterprise and HF routes',()=>{
 const args={product:'platform',platform:'enterprise',from:'10.4',to:'10.6'};
 const update=guide.takeaway(args).coverageUpdate;
 assert.match(update.detail,/10\.6\.3 on December 23, 2026.*10\.9.*December 18/);
 for(const ver of ['10.6.3','10.9'])assert(!data.enterprise.releases.includes(ver));
 const hf=forwarders.assess({...forwarders.defaults,type:'hf',from:'10.4',to:'10.6'});
 assert.equal(hf.technical.find(x=>x.coverageUpdate).coverageUpdate.detail,update.detail);
 assert(!forwarders.assess({...forwarders.defaults,type:'uf',from:'10.4',to:'10.6'}).technical.some(r=>r.coverageUpdate));
 assert(claim('release-guide.enterprise','Release notes').sources.some(s=>s.url===update.related));
});
test('Enterprise and Heavy Forwarder withhold a borrowed milestone when the register is unavailable',()=>{
 const registry=c.window.VersionCompassSources;
 try{
  delete c.window.VersionCompassSources;
  const args={product:'platform',platform:'enterprise',from:'10.4',to:'10.6'};
  assert.equal(guide.takeaway(args).coverageUpdate,undefined);
  const hf=forwarders.assess({...forwarders.defaults,type:'hf',from:'10.4',to:'10.6'});
  assert(hf.technical.length>0);
  assert(!hf.technical.some(x=>x.coverageUpdate));
 }finally{c.window.VersionCompassSources=registry}
});
test('Detection Builder task is linked to both surfaces and excludes finding-based authoring',()=>{
 const a=data.guidance.aiAvailability.capabilities.find(x=>x.id==='ai-es-detection'),e=editions.capabilities.find(x=>x.id==='detection-builder');
 for(const s of [[a.description,...a.requirements].join(' '),e.desc]){
   assert.match(s,/agentic chat in the detection editor/);assert.match(s,/10\.1\.x\+ and ES 8\.6\+/);assert.match(s,/turned off for finding-based detections in ES 8\.8/);
   assert.match(s,/Platform 10\.4\+, ES 8\.8\+, Cloud Connect 2\.0\+/);
 }
 const u=data.guidance.sources.aiEsDetectionTask88.url;
 assert.equal(u,editions.sources.detectionTask88.u);assert(a.src.includes('aiEsDetectionTask88')&&e.src.includes('detectionTask88'));
 assert.equal(a.verified,'2026-11-20');
 assert.deepEqual(g.claims.filter(r=>r.sources.some(s=>s.url===u)).map(r=>r.part).sort(),['ai-es-detection','es-editions.licensing']);
});
test('December Observability remains scoped to dated rows, not a modeled target',()=>{
 const update=guide.takeaway({product:'observability',platform:'cloud',from:'Oct 2026',to:'Nov 2026',host:'10.7'}).coverageUpdate;
 assert.match(update.detail,/November 2026.*us3 on December 10.*December 17.*Controlled Availability.*introduction still says November/);
 assert.equal(data.productTracks.observability.latest,'Nov 2026');
 assert(claim('release-guide.observability','Release notes').sources.some(s=>s.url===update.source));
});
