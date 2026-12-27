'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function load(){
  const window={};
  for(const file of ['data','product-data','source-register','comparison','answer-core','route-brief','soar-data','soar'])
    vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window,URL,URLSearchParams});
  const engine=s=>window.VersionCompassComparison.create(window.SPLUNK_DATA,s);
  const brief=s=>window.VersionCompassBrief.brief(s,engine(s));
  const soar=changes=>{
    const s={...window.VersionCompassSOAR.defaults,product:'soar',...changes};
    return window.VersionCompassBrief.brief(s,null,window.VersionCompassSOAR.assess(s));
  };
  return {window,engine,brief,soar,render:window.VersionCompassBrief.render};
}
const uses=(answer,label)=>Array.from(answer.sources.find(r=>r.label===label).uses,u=>u.claim+'/'+u.role);
test('a managed table row does not confirm another host, build, or app',()=>{
  for(const [product,from,to] of [['es','8.6','8.7'],['itsi','4.21','5.0']]){
    const {window:w,engine,brief}=load(),track=w.SPLUNK_DATA.productTracks[product];
    const url=track.cloudServiceSource;
    const sample={platform:'cloud',product,from,to,host:'10.7'};
    // Even synthetic clearance for the recorded row must not transfer.
    const use=w.VersionCompassSources.health.entries[url].usage.find(u=>u.scope==='release-guide.'+product&&u.label==='Managed Cloud versions');
    use.approved={url,section:use.section,alternative:false,at:new Date(Date.now()-1000).toISOString(),expires:Date.now()+60000};
    assert.equal(engine(sample).compatibilityAssessment().status,'ok');
    for(const s of [{...sample,host:'10.6'},{...sample,host:'10.7.1'},{...sample,to:from,from:track.releases[0]}]){
      const a=engine(s).compatibilityAssessment();
      assert.equal(a.status,'warning');
      assert.match(a.detail,/recorded service table lists Cloud 10\.7/);
      assert.match(brief(s).recorded,/Managed pairing unconfirmed/);
      assert.doesNotMatch(JSON.stringify(a),/coordinates this Cloud pairing|Current managed pairing|✓/);
    }
  }
});
test('release notes do not serve as host evidence. A shared document keeps its separate feature use',()=>{
  const {brief,render}=load();
  const s={platform:'enterprise',product:'itsi',host:'10.2',from:'4.21',to:'5.0.2'};
  const itsi=brief(s);
  assert.deepEqual(uses(itsi,'Release notes'),['target-release/context']);
  assert.deepEqual(uses(itsi,'Compatibility matrix'),['app-pairing/qualification']);
  assert.match(itsi.limit,/does not confirm 5\.0\.2/);
  const es={...s,product:'es',host:'10.4',from:'8.6',to:'8.7'};
  const summary=brief(es);
  assert.deepEqual(uses(summary,'Release notes'),['target-release/context','connector-eligibility/qualification']);
  assert.deepEqual(uses(summary,'ES 8.7 agent table'),['connector-eligibility/qualification']);
  assert.match(render(summary),/data-roles="context qualification".*Background \/ Condition/);
  assert.equal(new Set(summary.sources.map(r=>r.url)).size,summary.sources.length);
  assert(!summary.clearance && summary.sources.every(r=>!r.clearance));
  assert(!brief({...es,from:'8.7',to:'8.8'}).sources.some(r=>r.uses.some(u=>u.claim==='connector-eligibility')));
});
test('publication and managed stack evidence remain distinct across Cloud and migration',()=>{
  const {brief}=load();
  for(const platform of ['migration','cloud']){
    const s={product:'platform',platform,from:'10.2',to:'10.6'};
    const milestone=brief(s);
    assert.deepEqual(uses(milestone,'Cloud release notes'),['cloud-publication/milestone']);
    assert.match(milestone.limit,/cannot establish availability/);
    const later=brief({...s,to:'10.8'});
    assert.deepEqual(uses(later,'Service Details'),['cloud-service-table/qualification']);
    assert.match(later.limit,/Cloud 10\.7/);
  }
});
test('ITSI package and Enterprise matrix references keep their type on managed Cloud',()=>{
  const {brief}=load();
  const s={product:'itsi',host:'10.6',platform:'cloud',from:'4.15',to:'4.17'};
  const matrix=brief(s);
  assert.deepEqual(uses(matrix,'Enterprise compatibility matrix'),['target-release/context']);
  assert.deepEqual(uses(matrix,'Service details'),['app-pairing/qualification']);
  const catalog=brief({...s,to:'5.0.3'});
  assert.deepEqual(uses(catalog,'Package listing'),['target-release/context']);
  for(const b of [matrix,catalog])assert(!b.sources.some(r=>r.label==='Release notes'));
});
test('earlier SOAR sources retain conditional steps without assuming a direct upgrade or a new staging version',()=>{
  const {window:w,soar}=load();
  const s={from:'6.1.0',os:'al2',to:'8.6.0'};
  const engine=w.VersionCompassSOAR,m=engine.assess({...engine.defaults,...s});
  assert.deepEqual(Array.from(m.path),['6.1.0','6.2.1','6.4.0','8.6.0']);
  assert(m.bridgeUnconfirmed);
  const b=soar(s);
  assert.equal(b.title,'Bridge needs confirmation');
  assert.match(b.recorded,/Steps to verify/);
  assert.match(b.limit,/6\.4\.1\.361.*does not specify a staging version.*PostgreSQL.*Amazon Linux 2/);
  assert(!b.sources.some(r=>r.uses.some(u=>u.role==='route')));
  assert(!engine.assess({...engine.defaults,...s,from:'6.4.1'}).bridgeUnconfirmed);
  assert(!engine.assess({...engine.defaults,...s,installation:'privileged'}).bridgeUnconfirmed);
});
test('a general upgrade guide leaves an inferred route open for verification',()=>{
  const {brief}=load(),s={product:'platform',platform:'enterprise'};
  for(const [from,to] of [['8.2','9.4'],['10.0','10.2']]){
    const candidate=brief({...s,from,to});
    assert.match(candidate.recorded,/Candidate route/);
    assert.match(candidate.limit,/Confirm every step/);
    assert.deepEqual(uses(candidate,'Upgrade guide'),['enterprise-upgrade/context']);
  }
  const constrained=brief({...s,from:'9.4',to:'10.6'});
  assert.deepEqual(uses(constrained,'Upgrade guide'),['enterprise-upgrade/route']);
  assert.deepEqual(uses(constrained,'KV Store prerequisites'),['kv-store/qualification']);
  assert.match(constrained.limit,/stop before the final step/);
});
test('SOAR conditions travel with the path and only the applicable target gets the credential caution',()=>{
  const {window:w,soar,render}=load();
  const atFloor=soar({from:'6.4.1',to:'8.6.0'});
  const html=render(atFloor);
  assert.match(html,/6\.4\.1\.361/);
  assert.match(html,/external credential managers not to upgrade/);
  const caution=atFloor.sources.find(r=>r.url===w.VersionCompassSOARData.sources.known86.url);
  assert(caution.uses.some(u=>u.claim==='credential-manager'&&u.role==='qualification'));
  assert.deepEqual(uses(atFloor,'Upgrade instructions'),['soar-upgrade/route','installation-prerequisites/qualification']);
  const later=soar({from:'6.1.0',to:'8.8.0',os:'al2'});
  assert.doesNotMatch(later.limit,/external credential managers|6\.4\.1\.361/);
  assert.match(later.limit,/Amazon Linux 2.*Python 3\.13/);
  assert.deepEqual(uses(later,'Package details'),['installation-package/context']);
  assert(!soar({installation:'privileged'}).sources.some(r=>r.uses.some(u=>u.role==='route')));
});
test('an ES engine stop stays visible even when a matrix row or an omission is displayed',()=>{
 const {brief}=load();
 for(const to of ['8.6','8.7']){
   const s={product:'es',platform:'enterprise',host:'10.6',from:'8.5',to};
   const b=brief(s);
   assert.match(b.limit,/cannot use cohosted KV Store 1\.0\. Stop if already migrated or uncertain/);
   assert(b.sources.some(r=>r.uses.some(x=>x.claim==='kv-store'&&x.role==='qualification')));
   assert(!brief({...s,platform:'cloud'}).limit.includes('cohosted KV Store'));
 }
});
test('SOAR bridges and privileged conversions have no implied direct or alternate route',()=>{
 const {soar}=load();
 for(const installation of ['privileged','unprivileged']){
   const b=soar({installation,from:'6.4.0',to:'8.6.0'});
   assert(!b.recorded.includes('→'));
   assert.match(b.limit,/external credential managers not to upgrade.*own route check/);
   assert(!b.sources.some(r=>r.uses.some(x=>x.role==='route')));
 }
 const b=soar({installation:'privileged',from:'6.4.0',to:'8.8.0'});
 assert.match(b.limit,/8.7 prerequisites do not establish a conversion/);
 assert.deepEqual(uses(b,'8.7 prerequisites'),['soar-upgrade/context']);
});
