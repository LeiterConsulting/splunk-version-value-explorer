'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const window={};
for(const f of ['data','product-data','environment-data','editions-data','comparison','source-register','environment','evidence'])
  vm.runInNewContext(fs.readFileSync('dist/'+f+'.js','utf8'),{window,URL,URLSearchParams,document:{addEventListener(){}}});
const data=window.SPLUNK_DATA, env=window.VersionCompassEnvironment;
const state=(platform,to,region)=>({product:'platform',platform,from:platform==='cloud'?'10.6':'9.4',to,
  environment:{csp:'azure',region,compliance:'commercial'}});
const engine=s=>window.VersionCompassComparison.create(data,s);

test('the Analytics Table destination and live indexing edits are distinct on both routes',()=>{
 for(const platform of ['cloud','migration'])for(const to of ['10.7','10.8']){
   const features=engine(state(platform,to,'azure-london')).selectedFeatures();
   const get=title=>features.find(x=>x.title===title).detail;
   // Migration shows only the target milestone. Cloud comparisons show the intervening milestones.
   if(platform==='cloud'||to==='10.7'){
     assert.match(get('Machine Data Lake multi-search-head workflows'),/running streaming promotion to a Splunk index/);
     assert.match(get('Continuous Machine Data Lake promotions'),/into an Analytics Table/);
   }else assert(!features.some(x=>x.title==='Continuous Machine Data Lake promotions'));
   if(to==='10.8'){
     const detail=get('Federated search workload admission');
     assert.match(detail,/confirm the endpoints and mode/);
     assert.match(detail,/regional table lists only standard mode for Azure/);
   }
 }
});

test('the Azure dispute is directional and retains the 10.6 check as history, including in Context',()=>{
 const regions=['azure-phoenix','azure-virginia','azure-london','azure-tokyo'];
 for(const region of regions)for(const platform of ['cloud','migration'])for(const to of ['10.7','10.8']){
   const s=state(platform,to,region),r=env.assess(s).records.find(x=>x.id==='federation-azure');
   assert.equal(r.availability,'conflicting');
   assert.equal(r.recommendation,'withhold');
   assert.equal(r.checked,'2026-10-06');
   assert.equal(r.claims[0].source,'service');
   assert.match(r.claims[0].text,/10\.6/);
   assert.match(r.claims[1].text,/both standard and transparent mode for Cloud-to-Cloud/);
   assert.match(r.claims[2].text,/from on-premises Enterprise into Azure.*Sales.*from Cloud to on-premises Enterprise/);
   for(const print of [false,true]){
     const row=env.body(s,print).split('<article class="env-record">').find(x=>x.includes('The October 6, 2026'));
     assert.match(row,/2026-10-06 \(historical Cloud 10\.6 only\)/);
     assert.doesNotMatch(row,/Exact section not yet recorded/);
     for(const c of r.citations){assert(row.includes(c.scope));assert(row.includes(c.url));}
   }
   assert(!env.featureRecords(s,{title:'Federated search for Amazon S3'}).some(x=>x.id===r.id));
   assert(env.featureRecords(s,{title:'Federated search workload admission'}).some(x=>x.id===r.id));
 }
 const aws=env.assess({product:'platform',platform:'cloud',to:'10.7',environment:{csp:'aws',compliance:'commercial'}});
 assert(!aws.records.some(r=>r.id==='federation-azure'));
 assert.match(env.data.records.find(r=>r.id==='victoria-aws-israel').detail,/new Victoria stacks.*November 6.*earlier releases/);
});

test('SCMA fallback is a specific checked step, no widened evidence match',()=>{
 const state0=state('migration','10.8','azure-london');
 const r=engine(state0).selectedReadinessItems().find(x=>x.title==='Run the Cloud Migration Assessment App');
 assert.match(r.source,/splunkbase\.splunk\.com\/app\/4974$/);
 assert.match(r.detail,/recommends the Monitoring Console.*no Monitoring Console.*widest access to indexes and peers.*Pre-Flight.*required commands/);
 const changed=structuredClone(data.migration.steps);changed[1][1]+=' edited';
 assert.equal(window.VersionCompassTrace.requirements('migration','steps',changed)[1].row,null);
});
test('Automation Builder exception is bounded to one ES 8.7 improvement',()=>{
 const h=window.VersionCompassEditions.history['8.7'];
 assert.deepEqual(Array.from(h.src),['matrix','rn87']);
 assert.match(h.qualification,/under Premier.*playbook session and finding context for both Essentials and Premier.*does not establish access to Connector Builder/);
});
