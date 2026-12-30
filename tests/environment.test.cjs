const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const window={};for(const f of ['environment-data.js','environment.js'])vm.runInNewContext(fs.readFileSync('dist/'+f,'utf8'),{window,URL,URLSearchParams});
const env=window.VersionCompassEnvironment;
const route=(environment,product='platform')=>({product,platform:'cloud',to:'10.5.2605',environment});
test('Ingest Processor retains its Victoria prerequisite and visible Classic restriction',()=>{
 for(const [region,compliance] of [['us-east-1','commercial'],['us-gov-east-1','fr-m']]){
  for(const product of ['platform','es','itsi']){
   const base={csp:'aws',region,compliance};
   const classic=route({...base,experience:'classic'},product);
   const victoria=route({...base,experience:'victoria'},product);
   const rows=s=>env.assess(s).records.filter(r=>r.feature==='Ingest Processor');
   assert.equal(rows(classic).length,1);assert.equal(rows(classic)[0].availability,'unavailable');
   assert.equal(rows(victoria).length,1);assert.equal(rows(victoria)[0].availability,'conditional');
   assert(rows(victoria)[0].sources.includes('ingest'));assert.match(rows(victoria)[0].detail,/tenant/);
   for(const r of [...rows(classic),...rows(victoria)])assert.equal(r.authorization,'not_established');
   assert.equal(rows(route(base,product)).length,2);
   const html=env.body(classic,true);assert.match(html,/Classic Experience/);assert(html.includes(env.data.sources.ingest.url));assert(!html.includes('<details'));
   assert.match(env.body(victoria,true),/Victoria Experience/);
   const restored=env.read('?'+env.append(new URLSearchParams(),classic.environment));assert.deepEqual({...restored.value},classic.environment);
  }
 }
 const high=env.assess(route({csp:'aws',compliance:'fr-h',experience:'victoria'}));
 assert.equal(high.records.find(r=>r.id==='ingest-high-unknown').availability,'conditional');
 const highClassic=env.assess(route({csp:'aws',compliance:'fr-h',experience:'classic'}));
 assert.equal(highClassic.records.find(r=>r.id==='ingest-classic-high').availability,'unavailable');
 assert(!highClassic.records.some(r=>r.id==='ingest-high-unknown'));
 assert.equal(high.records.find(r=>r.id==='s3-high').availability,'conflicting');
 const historical={...route({csp:'aws',region:'us-east-1',experience:'classic'}),from:'8.2.2203',to:'9.2.2406'};
 assert.match(env.assess(historical).scope,/separate from the selected historical/);
 assert.match(env.annotation(historical,{title:'Ingest Processor'}),/Classic Experience.*Documented unavailable/);
 const editions={...historical,view:'es-editions',product:'es'};
 assert(env.assess(editions).records.some(r=>r.id==='ingest-classic-commercial'));
 assert(!env.assess({...historical,product:'observability'}).records.some(r=>r.feature==='Ingest Processor'));
});
test('provider, region and compliance filters intersect without inferring unavailable combinations',()=>{
 const high=env.assess(route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'}));
 assert(high.records.length>0);assert(high.records.every(r=>r.provider==='aws'&&r.regions.includes('us-gov-east-1')&&r.regimes.includes('fr-h')));
 assert.equal(high.records.find(r=>r.id==='s3-high').availability,'conflicting');
 assert.equal(high.records.find(r=>r.id==='edge-high-unknown').availability,'conditional');
 const moderate=env.assess(route({compliance:'fr-m'}));assert(moderate.records.some(r=>r.id==='edge-moderate'));assert(!moderate.records.some(r=>r.id==='s3-high'));
 const moderateS3=moderate.records.find(r=>r.id==='s3-moderate');assert.equal(moderateS3.availability,'conflicting');assert.equal(moderateS3.claims.length,2);
 const missing=env.assess(route({csp:'azure',compliance:'fr-h'}));assert.equal(missing.records.length,0);assert.match(missing.coverageNote,/not an unavailability/);
 const region=env.assess(route({region:'gcp-oregon'},'es'));assert.equal(region.records.find(r=>r.id==='soar-oregon').availability,'unavailable');assert(!region.records.some(r=>r.id==='es-base-gcp'));
});
test('evidence scope, separate authorization, freshness, and source conflicts remain explicit',()=>{
 for(const r of env.data.records){assert(r.sources.length);assert(r.regions.length);for(const region of r.regions)assert(env.data.regions.some(x=>x.id===region&&x.provider===r.provider));for(const source of r.sources){const s=env.data.sources[source];assert(s);assert(/^https:\/\//.test(s.url));assert(s.checked);assert(s.scope);}assert(r.scope);assert(['documented','not_established'].includes(r.authorization));}
 assert.equal(env.data.sources.compliance.published,'2026-02');
 const conflict=env.data.records.find(r=>r.id==='s3-high');
 assert.deepEqual(Array.from(conflict.claims,c=>c.source),['service','s3Service107','s3Changes103']);
 assert.equal(conflict.availability,'conflicting');
 assert.equal(conflict.authorization,'not_established');
 assert.match(conflict.claims[1].text,/10\.7.*excludes High and DoD IL5/);
 assert.match(conflict.claims[2].text,/April 8.*relevant 10\.3/);
 assert.match(env.data.sources.s3Service107.url,/\/10\.7\/.*#ariaid-title4$/);
 assert.notEqual(env.data.sources.s3Service107.url,env.data.sources.service107Israel.url);
 assert.match(env.data.sources.s3Changes103.url,/#8-april-2026-0$/);
 const itsi=env.assess(route({compliance:'fr-h'},'itsi'));assert.match(itsi.productNote,/offering-specific Marketplace evidence and its date/);
 const o=env.assess(route({compliance:'fr-h'},'observability'));assert.equal(o.records.length,0);assert.match(o.productNote,/does not establish/);
 const commercial=env.assess(route({csp:'gcp',region:'gcp-oregon',compliance:'commercial'},'observability'));assert(commercial.records.some(r=>r.realm==='us2'));
});
test('malformed and duplicated environment inputs never become verified defaults',()=>{
 for(const q of ['?csp=aws&csp=azure','?csp=unknown','?csp=aws&region=gcp-oregon','?compliance=fr-h&compliance=fr-m','?region=unknown'])assert(env.read(q).errors.length,q);
 assert.throws(()=>env.validate({csp:'__proto__'}));assert.throws(()=>env.validate({csp:1}));assert.throws(()=>env.validate({unknown:'aws'}));
 const read=env.read('?csp=gcp&region=gcp-oregon&compliance=commercial');assert.equal(read.errors.length,0);assert.equal(env.append(new URLSearchParams(),read.value).get('region'),'gcp-oregon');
 assert(!env.assess({product:'platform',platform:'enterprise',environment:{csp:'aws'}}).active);
 const invalid=env.assess({...route({}),environmentErrors:['Unrecognized region']});assert.equal(invalid.records.length,0);assert.match(env.body({...route({}),environmentErrors:['Unrecognized region']}),/needs review/);
});
test('regional feature notes and print retain every matching record and all conflict citations',()=>{
 const state=route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'}),a=env.assess(state),html=env.body(state,true);
 assert(!html.includes('<details'));for(const r of a.records)assert(html.includes(r.feature));
 for(const s of ['service','s3Service107','s3Changes103'])assert(html.includes(env.data.sources[s].url));
 assert.match(env.annotation(state,{title:'Federated search for Amazon S3'}),/Conflicting guidance/);
 const es=route({csp:'azure',region:'azure-london',compliance:'commercial'},'es');assert.match(env.annotation(es,{title:'UEBA'}),/Documented unavailable/);
 assert.match(env.annotation(es,{title:'SOAR'}),/Cloud · Not established/);
});
test('regional exclusions do not become global unavailability badges',()=>{
 const broad={product:'es',platform:'cloud',environment:{},environmentErrors:[]};
 const scoped={...broad,environment:{region:'ca-west-1'}};
 assert.equal(env.availability(broad,{title:'Agentic SOC'})[0].status,'not_established');
 assert.equal(env.availability(scoped,{title:'Agentic SOC'})[0].status,'unavailable');
});
test('Database Monitoring retains both conflicting us2 table cells in the scoped comparison',()=>{
 const state=route({csp:'gcp',region:'gcp-oregon',compliance:'commercial'},'observability');
 const database=env.assess(state).records.find(r=>r.id==='o11y-db-us2');
 assert.equal(database.availability,'conflicting');
 assert.equal(database.authorization,'not_established');
 assert.match(database.claims[0].text,/us2.*None under Google Cloud regions/);
 assert.match(database.claims[1].text,/us2 to Google Cloud Oregon/);
 const html=env.body(state,true);
 for(const source of ['o11yDatabaseRegions','o11yRealmUs2'])assert(html.includes(env.data.sources[source].url));
});
test('exact Marketplace offering scope remains product-specific and qualified',()=>{
 const esHigh=env.assess(route({csp:'aws',compliance:'fr-h'},'es'));
 assert(esHigh.records.some(r=>r.id==='es-fr-h-offering'));
 assert(!esHigh.records.some(r=>r.id==='es-fr-m-offering'));
 const itsiModerate=env.assess(route({csp:'aws',compliance:'fr-m'},'itsi'));
 const record=itsiModerate.records.find(r=>r.id==='itsi-fr-m-offering');
 assert(record);assert.equal(record.authorization,'not_established');assert.match(record.detail,/November 6.+November 7.+N[/]A.+November 12.+no certified services attested.+Current named component scope remains unresolved/);
 const highRoutes = [['es', 'Enterprise Security'], ['itsi', 'IT Service Intelligence']];
 for (const [product, name] of highRoutes) {
  const high = route({csp:'aws',compliance:'fr-h'},product);
  const offering = env.assess(high).records.find(r=>r.id===product+'-fr-h-offering');
  assert.equal(offering.authorization,'not_established');
  assert.equal(offering.availability,'not_established');
  assert.match(offering.detail,/October 9.+November 24.+contains no named certified services.+Current component scope remains unresolved.+base product for High audit scope/);
  const report = env.body(high,true);
  assert(report.includes(name+' High offering scope'));
  assert(report.includes(env.data.sources.high.url));
  assert(report.includes(env.data.sources.compliance.url));
 }
 const html=env.body(route({csp:'aws',compliance:'fr-m'},'itsi'),true);
 assert.match(html,/IT Service Intelligence Moderate offering scope/);assert.match(html,/IT Service Intelligence · AWS/);
});
test('ES regional corrections preserve Premier scope and do not inherit IL5 into Moderate or High',()=>{
 const brazil=route({region:'sa-east-1',compliance:'commercial'},'es');
 const attack=env.featureRecords(brazil,{title:'Attack Analyzer'}).find(r=>r.id==='es-attack-commercial');
 assert(attack);assert.equal(attack.availability,'unavailable');assert.equal(attack.release,'8.7');assert.match(attack.detail,/Premier/);assert.match(attack.detail,/São Paulo/);
 assert(!env.featureRecords(route({region:'us-east-1',compliance:'commercial'},'es'),{title:'Attack Analyzer'}).some(r=>r.id==='es-attack-commercial'));
 for(const compliance of ['fr-m','fr-h']){
  const state=route({csp:'aws',region:'us-gov-east-1',compliance},'es');
  const pairing=env.assess(state).records.find(r=>r.id==='es-hybrid-gov');
  assert.equal(pairing.availability,'not_established');assert.equal(pairing.authorization,'not_established');assert.match(pairing.detail,/explicitly excludes.*IL5/);assert.match(pairing.detail,/does not establish a blanket/);
  const html=env.body(state,true);assert.match(html,/IL5/);assert.match(html,/pairing remains unestablished/);assert(html.includes(env.data.sources.es.url));
 }
});
test('Machine Data Lake keeps provider, GovCloud and authorization scope separate',()=>{
 const aws=env.assess(route({csp:'aws',region:'us-east-1',compliance:'commercial'}));
 const available=aws.records.find(r=>r.id==='machine-data-lake-aws');
 assert(available);assert.equal(available.availability,'conditional');assert.equal(available.authorization,'not_established');
 assert.match(available.detail,/provider, region, environment configuration and enabled services/);
 assert.deepEqual(Array.from(available.sources),['service','changes']);
 for(const compliance of ['fr-m','fr-h']){
  const gov=env.assess(route({csp:'aws',region:'us-gov-east-1',compliance}));
  const excluded=gov.records.find(r=>r.id==='machine-data-lake-gov');
  assert(excluded);assert.equal(excluded.availability,'unavailable');assert.equal(excluded.authorization,'not_established');
  assert(!gov.records.some(r=>r.id==='machine-data-lake-aws'));
 }
 for(const [csp,region,id] of [['gcp','gcp-oregon','machine-data-lake-gcp'],['azure','azure-london','machine-data-lake-azure']]){
  const result=env.assess(route({csp,region,compliance:'commercial'}));
  const excluded=result.records.find(r=>r.id===id);assert(excluded);assert.equal(excluded.availability,'unavailable');assert.equal(excluded.authorization,'not_established');
 }
 const html=env.body(route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'}),true);
 assert.match(html,/Machine Data Lake/);assert(html.includes(env.data.sources.service.url));assert(html.includes(env.data.sources.changes.url));
});
test('ACS keeps Moderate and High service support operation-specific and separate from authorization',()=>{
 for(const [compliance,id] of [['fr-m','acs-fr-m'],['fr-h','acs-fr-h']]){
  const result=env.assess(route({csp:'aws',region:'us-gov-east-1',compliance}));
  const record=result.records.find(r=>r.id===id);assert(record);assert.equal(record.availability,'conditional');assert.equal(record.authorization,'not_established');assert.match(record.detail,/operation support still varies/);assert(result.sources.some(s=>s.key==='acs'));
 }
 const high=env.data.records.find(r=>r.id==='acs-fr-h');assert.equal(high.effective,'2026-09-15');assert(high.sources.includes('acsRelease'));assert(high.sources.includes('acsMaintenance'));assert.match(high.detail,/maintenance-window operations/);
 const moderate=env.assess(route({csp:'aws',region:'us-gov-east-1',compliance:'fr-m'}));assert(!moderate.records.some(r=>r.id==='acs-fr-h'));
});
test('ACS High guidance follows the selected experience and keeps both dated citations',()=>{
 const selection={csp:'aws',compliance:'fr-h'};
 for(const region of ['us-gov-east-1','us-gov-west-1']){
  const records=experience=>env.assess(route({...selection,region,...experience})).records.filter(r=>r.feature==='Admin Config Service (ACS)');
  const [classic]=records({experience:'classic'}),[victoria]=records({experience:'victoria'});
  assert.deepEqual(Array.from(records({}),r=>r.id),[classic.id,victoria.id]);
  assert.equal(records({experience:'classic'}).length,1);assert.equal(records({experience:'victoria'}).length,1);
  assert.equal(classic.availability,'conditional');assert.match(classic.detail,/agree on ACS service support for Classic/);
  assert.equal(victoria.availability,'conflicting');assert.match(victoria.detail,/unsupported on Victoria.*same page includes Victoria/);
  for(const row of [classic,victoria]){
   assert.equal(row.authorization,'not_established');assert.equal(row.effective,'2026-09-15');
   assert.equal(row.checked,'2026-11-21');assert.deepEqual(Array.from(row.sources),['acs','acsRelease','acsMaintenance']);
  }
 }
 for(const compliance of ['fr-m','commercial']){
  assert(!env.assess(route({csp:'aws',compliance})).records.some(r=>r.id==='acs-fr-h-victoria'));
 }
});
test('Agent Observability uses its own realms, access limits and Tokyo component exception',()=>{
 const agent=e=>env.featureRecords(route(e,'observability'),{title:'Agent Observability'});
 const tokyo=agent({region:'ap-northeast-1',compliance:'commercial'});
 assert.equal(tokyo.length,1);assert.equal(tokyo[0].availability,'conditional');assert.match(tokyo[0].detail,/Luna-3.*unavailable.*jp0/);
 assert.equal(tokyo[0].authorization,'not_established');
 const gcp=agent({region:'gcp-oregon',compliance:'commercial'});assert.equal(gcp.length,1);assert.equal(gcp[0].availability,'unavailable');
 assert.equal(agent({region:'eu-central-1',compliance:'commercial'}).length,0);
 assert.equal(agent({compliance:'fr-m'}).length,0);assert.equal(agent({compliance:'fr-h'}).length,0);
 assert.equal(agent({csp:'aws',compliance:'commercial'}).length,5);
 assert(!agent({csp:'gcp',compliance:'commercial'}).some(r=>r.availability==='conditional'));
 const html=env.body(route({region:'ap-northeast-1',compliance:'commercial'},'observability'),true);
 assert.match(html,/Luna-3/);assert(html.includes(env.data.sources.agentSaas.url));
});
test('limited AI Assistant IL2 evidence does not become universal Moderate or High coverage',()=>{
 for(const compliance of ['fr-m','fr-h']){
  const row=env.assess(route({csp:'aws',region:'us-gov-east-1',compliance})).records.find(r=>r.id==='platform-ai-high-unknown');
  assert.equal(row.availability,'not_established');assert.equal(row.authorization,'not_established');
  assert.match(row.detail,/2\.0\.0/);assert.match(row.detail,/excludes Agent Mode/);assert.match(row.detail,/off by default/);assert.match(row.detail,/commercial-stack/);
  assert(row.sources.includes('assistantInstall'));
 }
});

test('AWS Israel matches only the documented commercial Victoria new-stack row',()=>{
 const environment={csp:'aws',region:'il-central-1',compliance:'commercial',experience:'victoria'};
 const selected={...route(environment),from:'10.6',to:'10.7'};
 const result=env.assess(selected);
 assert.deepEqual(Array.from(result.records,r=>r.id),['victoria-aws-israel']);
 assert.equal(result.records[0].authorization,'not_established');
 assert.match(result.records[0].detail,/relevant 10\.7 versions/);
 assert.match(env.body(selected,true),/Existing-stack migration|existing-stack migration/);
 assert.match(env.body({...selected,to:'10.6'},true),/separate from the selected historical/);
 assert.equal(env.read('?'+env.append(new URLSearchParams(),environment)).errors.length,0);
 assert(env.read('?csp=gcp&region=il-central-1').errors.length);
 for (const override of [{compliance:'fr-m'},{compliance:'fr-h'},{experience:'classic'}]) {
  assert.equal(env.assess({...selected,environment:{...environment,...override}}).records.length,0);
 }
});

test('held negative hosting evidence is historical only and exact Machine Data Lake coverage stays scoped',()=>{
 const state=route({csp:'gcp',region:'gcp-oregon',compliance:'commercial'});
 const feature={title:'Machine Data Lake'};
 const original=env.featureRecords(state,feature);
 assert.equal(original.length,1);assert.equal(original[0].id,'machine-data-lake-gcp');
 assert.equal(original[0].availability,'unavailable');
 for(const title of ['Machine Data Lake search','Machine Data Lake acceleration','Federated search in Machine Data Lake']){
  assert.equal(env.featureRecords(state,{title}).length,0);
 }
 assert.equal(env.featureRecords({...state,product:'es'},feature).length,0);
 const previous=window.VersionCompassHealth;
 try{
  window.VersionCompassHealth={decision:()=>['review']};
  const [held]=env.featureRecords(state,feature);
  assert.equal(held.recordedAvailability,'unavailable');assert.equal(held.availability,'not_established');
  assert.equal(held.recommendation,'withhold');assert.match(held.availabilityLabel,/needs verification/);
  assert.equal(env.availability(state,feature)[0].status,'not_established');
  assert.doesNotMatch(env.annotation(state,feature),/Documented unavailable/);
  const high=route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'});
  assert.equal(env.assess(high).records.find(r=>r.id==='s3-high').availability,'conflicting');
 }finally{window.VersionCompassHealth=previous;}
 assert.equal(env.featureRecords(state,feature)[0].availability,'unavailable');
});
test('unresolved environment links never populate feature availability or echo raw unknown values',()=>{
 const original='?csp=aws&region=azure-london&experience=private-marker&compliance=fr-h&compliance=fr-m';
 const parsed=env.read(original),state={...route(parsed.value),environmentErrors:parsed.errors};
 assert.equal(parsed.errors.length,3);
 assert.deepEqual({...parsed.value},{csp:'aws',region:'azure-london'});
 assert(!JSON.stringify(parsed).includes('private-marker'));
 assert(!env.body(state).includes('private-marker'));
 assert(env.availability(state,{title:'Machine Data Lake'}).every(v=>v.status==='not_established'&&!v.rows.length));
});

test('report copies retain each deployment and hosting verdict without interactive controls',()=>{
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync('dist/editions-data.js','utf8'),context);
 const editions=context.window.VersionCompassEditions;
 let selected=0;
 for(const environment of [{},{csp:'aws',region:'sa-east-1',compliance:'commercial'}]){
   const state={product:'es',platform:'cloud',to:editions.release,view:'es-editions',environment,environmentErrors:[]};
   for(const feature of editions.capabilities){
     const live=env.annotation(state,feature);
     const printable=env.annotation(state,feature,true);
     const buttons=Array.from(live.matchAll(/<button[^>]*data-evidence-trigger[^>]*>([^<]*)<\/button>/g),m=>m[1]);
     const labels=Array.from(printable.matchAll(/<strong class="availability-status">([^<]*)<\/strong>/g),m=>m[1]);
     assert.deepEqual(labels,buttons);
     assert.deepEqual(labels.slice(-4).map(x=>x.split(' · ')[0]),['Cloud','CMP','FR-M','FR-H']);
     assert.equal(printable,live.replace(/<button[^>]*data-evidence-trigger[^>]*>([^<]*)<\/button>/g,'<strong class="availability-status">$1</strong>'));
     selected+=labels.length-4;
   }
 }
 assert(selected>0);
});

function pinnedEnvironment(before){
 const w={},c=vm.createContext({window:w,URL,URLSearchParams,TextEncoder});
 const load=name=>vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),c,{filename:name});
 vm.runInContext("Date.now=()=>Date.parse('2026-12-27T00:00:00Z')",c);
 for(const f of ['content-hash','content-revision','source-register','answer-core','environment-data'])load(f);
 before?.(w);
 load('environment');
 return w;
}
test('the pinned reader cannot lose environment holds after startup or inherit permission from a replacement',()=>{
 const w=pinnedEnvironment(),a=w.VersionCompassEnvironment;
 const h=w.VersionCompassHealth,s=w.VersionCompassSources;
 const selected=[route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'}),
   route({csp:'aws',region:'us-gov-east-1',compliance:'fr-m'},'es'),
   route({csp:'aws',region:'us-gov-east-1',compliance:'fr-h'},'itsi'),
   route({csp:'aws',compliance:'commercial'})];
 const snapshot=()=>JSON.stringify(selected.map(x=>[a.assess(x),a.body(x,true),a.body(x)]));
 const baseline=snapshot();
 for(const x of selected.slice(0,3)){
   const affected=a.assess(x).records;
   assert(affected.length>5);
   assert(affected.every(r=>r.recommendation==='withhold'&&r.authorization!=='documented'));
 }
 const ordinary=a.assess(selected[3]).records;
 assert(ordinary.some(r=>r.id==='victoria-aws'&&r.recommendation!=='withhold'));
 assert(ordinary.some(r=>r.id==='ingest-aws'&&r.recommendation==='withhold'));
 for(const fault of [undefined,{}, {decision:()=>null},{decision(){throw Error('unavailable')}},{decision:()=>[]}]){
   w.VersionCompassHealth=fault;
   assert.equal(snapshot()===baseline,true,'lost or broadened a hold');
   w.VersionCompassHealth=h;
   assert.equal(snapshot()===baseline,true);
 }
 const decision=h.decision;
 h.decision=()=>[];
 assert.equal(snapshot()===baseline,true);
 h.decision=decision;
 const entries=s.health.entries,uses=Object.entries(entries).map(([k,v])=>[v,v.usage]);
 for(const [v]of uses)v.usage=[];
 assert.equal(snapshot()===baseline,true);
 for(const [v,list]of uses)v.usage=list;
 assert.equal(snapshot()===baseline,true);
});
test('an incomplete URL cannot shed its hold or change another row and recovery is exact',()=>{
 const w=pinnedEnvironment(),a=w.VersionCompassEnvironment,s=w.VersionCompassSources;
 const state=route({csp:'aws',compliance:'commercial'});
 const src=a.data.sources.ingest,url=src.url,entry=s.health.entries[url],usage=entry.usage;
 const before=JSON.stringify(a.assess(state));
 const original=s.sources,index=original.findIndex(r=>r.url===url),record=original[index];
 assert(index>=0&&usage.some(u=>u.scope==='cloud-environment.experience'));
 function check(){
   const rows=a.assess(state).records;
   const ingest=rows.find(x=>x.id==='ingest-aws');
   assert.equal(ingest.recommendation,'withhold');
   assert.equal(ingest.availability,'not_established');
   assert.equal(ingest.recordedAvailability,'conditional');
   assert.equal(rows.find(x=>x.id==='victoria-aws').recommendation,undefined);
 }
 check();
 s.sources=original.filter(r=>r.url!==url);check();
 s.sources=[...original,record];check();s.sources=original;
 delete s.health.entries[url];check();s.health.entries[url]=entry;
 entry.usage=usage.filter(u=>u.scope!=='cloud-environment.experience');check();
 entry.usage=null;check();entry.usage=usage;
 src.url=a.data.sources.service.url;check();src.url=url;
 assert.equal(JSON.stringify(a.assess(state))===before,true);
});
test('the pinned reader retries incomplete initial evidence without changing the retained baseline',()=>{
 let uses;
 const w=pinnedEnvironment(win=>{
   const target=win.VersionCompassEnvironmentData.sources.ingest.url;
   uses=win.VersionCompassSources.health.entries[target].usage;
   win.VersionCompassSources.health.entries[target].usage=[];
 });
 const a=w.VersionCompassEnvironment,state=route({csp:'aws',compliance:'commercial'});
 assert(a.assess(state).records.every(r=>r.recommendation==='withhold'));
 w.VersionCompassSources.health.entries[a.data.sources.ingest.url].usage=uses;
 const rows=a.assess(state).records;
 assert(rows.some(r=>r.id==='victoria-aws'&&r.recommendation!=='withhold'));
 assert(rows.some(r=>r.id==='ingest-aws'&&r.recommendation==='withhold'));
});

test('a shared announcement does not combine offering, onboarding and AI decisions',()=>{
 let block='';
 const w=pinnedEnvironment(win=>{win.VersionCompassHealth.decision=(_,part)=>part===block?['review']:[]});
 const e=w.VersionCompassEnvironment,sel={csp:'aws',region:'us-gov-east-1'};
 const ids=compliance=>e.assess(route({...sel,...(compliance?{compliance}:{})})).records
    .filter(r=>r.recommendation==='withhold').map(r=>r.id).sort().join();
 assert.equal(ids('fr-h'),'');
 block='Eligible stack onboarding';
 assert.equal(ids('fr-h'),'edge-high-unknown,ingest-high-unknown');
 assert.equal(ids('fr-m'),'');
 block='High AI feature limits';
 assert.equal(ids('fr-h'),'platform-ai-high-unknown');
 assert.equal(ids('fr-m'),'platform-ai-high-unknown');
 block='Moderate offering';
 assert.equal(ids('fr-h'),'');assert(ids('fr-m').includes('platform-ai-high-unknown'));
 assert(ids().includes('platform-ai-high-unknown'));
 block='High offering';assert.equal(ids('fr-m'),'');
 block='';
 const h=w.VersionCompassSources.health.entries[e.data.sources.highAnnouncement20261019.url];
 for(const [part,held]of [['High AI feature limits','platform-ai-high-unknown'],['Eligible stack onboarding','edge-high-unknown,ingest-high-unknown']]){
   const uses=h.usage;h.usage=uses.filter(r=>r.label!==part);
   assert.equal(ids('fr-h'),held);h.usage=uses;assert.equal(ids('fr-h'),'');
 }
 const row=e.data.records.find(r=>r.id==='edge-high-unknown'),old=row.detail;
 row.detail+=' changed';assert.equal(ids('fr-h'),'edge-high-unknown');row.detail=old;assert.equal(ids('fr-h'),'');
});
test('older ES regional rows preserve their dates and recorded restrictions without a current recommendation',()=>{
 const w=pinnedEnvironment(win=>{win.VersionCompassHealth.decision=()=>[]});
 const e=w.VersionCompassEnvironment;
 const affected=new Set();
 for(const compliance of ['commercial','fr-h','fr-m']){
   const state=route({compliance},'es'),out=e.assess(state);
   assert(!out.productNote.includes('current 8.7'));
   for(const row of out.records){
     const raw=e.data.records.find(v=>v.id===row.id);
     if(row.id==='federation-azure'){
       assert.equal(row.availability,'conflicting');
       assert.equal(row.recommendation,'withhold');
       assert(!raw.sources.includes('es'));
       continue;
     }
     if(!raw.sources.includes('es')){assert.equal(row.recommendation,undefined);continue}
     affected.add(row.id);assert.equal(row.checked,raw.checked);
     assert.equal(row.availability,'not_established');assert.equal(row.recommendation,'withhold');
     assert.equal(row.recordedAvailability||row.availability,raw.availability);
     assert(row.detail.includes(raw.detail));assert.match(row.detail,/Historical ES 8\.7 evidence/);
   }
   for(const print of [true,false])assert.match(e.body(state,print),/Historical ES 8\.7 evidence/);
 }
 assert.equal(affected.size,13);
});
