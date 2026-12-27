const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
function read(file){const c={window:{}};vm.runInNewContext(fs.readFileSync(file,'utf8'),c);return c.window.VersionCompassSources;}
test('source register is synchronized, unique, and never infers dates from publication',()=>{
 cp.execFileSync(process.execPath,['scripts/sync-source-register.cjs','--check']);
 const d=read('dist/source-register.js');
 assert.equal(new Set(d.sources.map(r=>r.url)).size,d.sources.length);
 assert(d.sources.some(r=>r.status==='Needs reconciliation'));
 assert(d.sources.some(r=>r.status==='Review date unknown'));
 for(const r of d.sources){assert(r.references.length);if(r.firstUsed)assert.match(r.firstUsed,/^\d{4}-\d{2}-\d{2}$/);if(r.status==='Reviewed')assert(r.reviewed);}
});
test('source register retains removed sources without declaring them inaccurate; dated findings are explicit',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'source-ledger-'));
 try{
  for(const d of ['scripts','docs','dist'])fs.mkdirSync(path.join(dir,d));
  // Run the complete generator against the real registry and the isolated citation fixture.
  for(const path of ['scripts/lib/source-health.cjs','scripts/lib/issue-bindings.cjs','scripts/section-expectations.json','scripts/lib/public-health.cjs','scripts/lib/reader-questions.cjs','client/source-health.js','content/automation-coverage.json','content/source-health','content/datasets']) {
    fs.cpSync(path,dir+'/'+path,{recursive:true});
  }
  fs.copyFileSync('scripts/sync-source-register.cjs',path.join(dir,'scripts/sync-source-register.cjs'));
  fs.copyFileSync('docs/forwarder-source-mappings.json',path.join(dir,'docs/forwarder-source-mappings.json'));
  for(const f of ['data.js','product-data.js','guidance-data.js','environment-data.js','editions-data.js','forwarders-data.js','soar-data.js','source-register.js'])fs.copyFileSync('dist/'+f,path.join(dir,'dist',f));
  const url='https://example.com/historical-source';
  const d=read('dist/source-register.js');d.sources.push({url,title:'Old source',areas:['Release guide'],references:['release.old'],reviews:[],status:'Review date unknown',reviewed:null,usage:'In use',firstRecorded:'2026-09-01',firstUsed:null,events:[]});
  fs.writeFileSync(path.join(dir,'dist/source-register.js'),'window.VersionCompassSources='+JSON.stringify(d));
  const active=d.sources.find(r=>r.usage==='In use').url;
  fs.writeFileSync(path.join(dir,'docs/source-annotations.json'),JSON.stringify({[active]:{outdatedAsOf:'2026-09-25',reason:'Verified replacement document'}}));
  cp.execFileSync(process.execPath,['scripts/sync-source-register.cjs'],{cwd:dir,env:{...process.env,SOURCE_REGISTER_DATE:'2026-09-25'}});
  const result=read(path.join(dir,'dist/source-register.js'));
  assert.equal(result.sources.find(r=>r.url===url).usage,'Retired');
  assert.equal(result.sources.find(r=>r.url===url).status,'Review date unknown');
  assert.equal(result.sources.find(r=>r.url===active).status,'Out of date');
  assert.equal(result.sources.find(r=>r.url===active).outdatedAsOf,'2026-09-25');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('actual UF/HF routes retain sources for steps, receivers, topology and borrowed technical/runtime records',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders,data=c.window.VersionCompassForwarderData,register=c.window.VersionCompassSources;
 const mappings=JSON.parse(fs.readFileSync('docs/forwarder-source-mappings.json','utf8')).claims;
 assert.equal(new Set(mappings.map(x=>x.claimId)).size,mappings.length);
 const seen=new Set();let routes=0;
 function verifyBorrowed(record,rows=register.sources){
  const release=record.release||record.milestone?.replace(/^Enterprise /,'');
  const mapping=mappings.find(m=>m.release===release&&m.component===record.component);
  assert(mapping,'Missing borrowed HF mapping: '+release+' / '+record.component);
  assert.equal(mapping.url,record.source);
  const row=rows.find(r=>r.url===record.source);
  assert(row?.claimReferences?.some(ref=>ref.claimId===mapping.claimId&&ref.section===mapping.sections.join('; ')&&ref.claimVerified===mapping.claimVerificationDate),'Missing exact borrowed section: '+mapping.claimId);
  for(const source of mapping.supportingSources||[]){
   const supporting=rows.find(r=>r.url===source.url);
   assert(supporting?.claimReferences?.some(ref=>ref.claimId===mapping.claimId&&ref.section===source.section&&ref.claimVerified===mapping.claimVerificationDate),'Missing supporting borrowed section: '+mapping.claimId);
  }
  seen.add(mapping.claimId);
 }
 for(const type of ['uf','hf'])for(const from of data.releases)for(const to of data.releases){
  if(data.releases.indexOf(from)>=data.releases.indexOf(to))continue;
  for(const destination of api.options.destination)for(const topology of api.options.topology)for(const os of ['unspecified','Ubuntu 24.04','Windows Server 2022']){
   const result=api.assess({...api.defaults,type,from,to,destination,topology,os,receiver:to,cloudReceiver:to});
   assert.equal(result.errors.length,0);routes++;
   for(const claim of [...result.steps,...result.claims,result.os,...result.features,...result.risks,result.security]){
    if(!claim.source)continue;
    const source=data.sources[claim.source];assert(source?.url,'Missing actual route source '+claim.source);
    assert(source.section,'Missing actual route section '+claim.source);
    assert(register.sources.find(r=>r.url===source.url)?.claimReferences?.some(ref=>ref.section===source.section),'Missing consumed catalog section '+claim.source);
   }
   for(const record of [...result.technical,...result.targetRuntime])verifyBorrowed(record);
   if(type==='uf'){assert.equal(result.technical.length,0);assert.equal(result.targetRuntime.length,0);}
  }
 }
 assert.equal(routes,900);assert.equal(seen.size,20);assert.equal(seen.size,mappings.length);
 // A dropped inherited runtime reference must fail even though all declared catalog claims remain.
 const inherited=api.assess({...api.defaults,type:'hf',from:'10.4',to:'10.6'}).targetRuntime.find(t=>t.release==='10.0');
 const damaged=JSON.parse(JSON.stringify(register.sources));
 const id=mappings.find(m=>m.release===inherited.release&&m.component===inherited.component).claimId;
 damaged.find(r=>r.url===inherited.source).claimReferences=damaged.find(r=>r.url===inherited.source).claimReferences.filter(ref=>ref.claimId!==id);
 assert.throws(()=>verifyBorrowed(inherited,damaged),/Missing exact borrowed section/);
 const tls=api.assess({...api.defaults,type:'hf',from:'10.2',to:'10.4'}).technical.find(t=>t.component==='Legacy TLS protocols');
 const tlsMapping=mappings.find(m=>m.claimId==='technical.hf.10.4.legacy-tls-protocols');
 assert.match(tlsMapping.supportingSources[0].section,/deprecatedTlsVersionSupport/);
 damaged.find(r=>r.url===tlsMapping.supportingSources[0].url).claimReferences=[];
 assert.throws(()=>verifyBorrowed(tls,damaged),/Missing supporting borrowed section/);
 const tls106=api.assess({...api.defaults,type:'hf',from:'10.4',to:'10.6'}).technical.find(t=>t.component==='Legacy TLS protocols');
 assert.match(tls106.implication,/versioned 10\.6 TLS configuration guide still documents/);
 assert.match(tls106.action,/TLS 1\.2 or 1\.3/);
 const mapping106=mappings.find(m=>m.claimId==='technical.hf.10.6.legacy-tls-protocols');
 assert.equal(mapping106.outcome,'conflicting-evidence-preserved');
 assert.match(mapping106.supportingSources[0].url,/\/10\.6\//);
 assert.equal(tls106.supportingSource,mapping106.supportingSources[0].url);
 assert.match(mapping106.supportingSources[0].section,/Supported SSL and TLS protocol versions/);
 const omitted106=register.sources.filter(row=>row.url!==mapping106.supportingSources[0].url);
 assert.throws(()=>verifyBorrowed(tls106,omitted106),/Missing supporting borrowed section/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'10.4',to:'10.6'}).technical.length,0);
});
test('every declared Forwarder claim retains an exact source and section mapping',()=>{
 const c={window:{}};vm.createContext(c);
 for(const f of ['data.js','product-data.js','guidance-data.js','environment-data.js','editions-data.js','forwarders-data.js','soar-data.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const data=c.window.VersionCompassForwarderData,register=c.window.VersionCompassSources;
 for(const [claimId,claim] of Object.entries(data.claimSources)){
  const ids=claim.sources||[claim.src];
  assert(ids.length,claimId+' has no source');
  for(const id of ids){
   const source=data.sources[id];
   assert(source?.url,claimId+' has an unknown source '+id);
   assert(source.section,claimId+' source '+id+' has no supporting section');
   const row=register.sources.find(r=>r.url===source.url);
   assert(row,claimId+' source missing from register');
   assert(row.claimReferences?.some(ref=>ref.path==='forwarders: forwarders.claimSources.'+claimId&&ref.section===source.section),claimId+' lost its exact source-to-claim section mapping');
  }
 }
 for(const required of ['upgrade.uf.10.0','upgrade.uf.10.6','upgrade.hf','receiver.enterprise','receiver.cloud','topology.enterprise-intermediate','topology.cloud-intermediate','package.os-architecture-10.6','technical.hf-kv-store-10.6','technical.hf-tls-10.6'])assert(data.claimSources[required]);
 const nodeAdvisory=register.sources.find(row=>row.url==='https://advisory.splunk.com/advisories/SVD-2026-1015');
 assert.equal(nodeAdvisory.reviewed,'2026-11-06');
 assert.match(nodeAdvisory.verificationScope,/Universal Forwarder is listed unaffected/);
 assert.match(nodeAdvisory.verificationScope,/Visual Exporter is a separate exposure/);
 for(const claimId of ['security.uf','security.hf'])assert(nodeAdvisory.claimReferences.some(ref=>ref.path==='forwarders: forwarders.claimSources.'+claimId&&ref.section===data.sources.nodeOctober.section));
});
test('historical receiver and topology citations retain the correct forwarding leg',()=>{
 const context={window:{},URLSearchParams};
 vm.createContext(context);
 for(const file of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js']){
  vm.runInContext(fs.readFileSync('dist/'+file,'utf8'),context);
 }
 const {VersionCompassForwarders:api,VersionCompassForwarderData:data,VersionCompassSources:register}=context.window;
 function check(result, topology){
  const [enterprise,cloud,authorization,routing]=result.claims.slice(1);
  assert.equal(enterprise.source,'receiver');
  assert.equal(cloud.source,'cloud');
  assert.equal(routing.source,'routing');
  assert.equal(enterprise.status,topology==='edge'?'not_established':'available');
  assert.equal(cloud.status,topology==='direct'?'conditional':'not_established');
  assert.equal(authorization.status,'not_established');
  assert.match(cloud.detail,/directly connected to the stack/);
  assert.match(routing.detail,/clone data to both destinations or route selected data/);
 }
 for(const type of ['uf','hf']){
  for(const topology of ['direct','intermediate','edge']){
   check(api.assess({...api.defaults,type,topology,from:'9.4',to:'10.0',destination:'hybrid',receiver:'10.0',cloudReceiver:'10.5'}),topology);
  }
 }
 const broad=api.assess({...api.defaults,from:'9.4',to:'10.0',destination:'hybrid',receiver:'10.0',cloudReceiver:'10.5',topology:'intermediate'});
 broad.claims[2].status='conditional';
 assert.throws(()=>check(broad,'intermediate'),/not_established/);
 const mappings={
  receiver:['receiver.enterprise','topology.enterprise-intermediate'],
  cloud:['receiver.cloud','topology.cloud-intermediate'],
  cloud107:['receiver.cloud','topology.cloud-intermediate'],
  routing:['topology.multiple-target-groups']
 };
 for(const [source,ids] of Object.entries(mappings)){
  const row=register.sources.find(item=>item.url===data.sources[source].url);
  for(const id of ids){
   assert(row?.claimReferences?.some(ref=>ref.path==='forwarders: forwarders.claimSources.'+id&&ref.section===data.sources[source].section),id);
  }
 }
 assert.equal(new URL(data.sources.receiver.url).hash,'#ariaid-title2');
 for(const key of ['cloud','cloud107'])assert.equal(new URL(data.sources[key].url).hash,'#supported-forwarder-versions-0');
 for(const type of ['uf','hf']){
  const route={...api.defaults,type,from:'9.4',to:'10.0',destination:'hybrid',receiver:'10.0',cloudReceiver:'10.7'};
  const direct=api.assess({...route,topology:'direct'});
  assert.equal(direct.claims[1].source,'receiver');
  assert.equal(direct.claims[2].source,'cloud107');
  assert.equal(direct.claims[2].status,'conditional');
  const intermediate=api.assess({...route,topology:'intermediate'});
  assert.equal(intermediate.claims[2].source,'cloud107');
  assert.equal(intermediate.claims[2].status,'not_established');
 }
});
test('borrowed HF 10.2 runtimes preserve historical optional/default and app-owned boundaries',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders,register=c.window.VersionCompassSources;
 function check(records){
  const python=records.find(r=>(r.release||r.milestone?.replace(/^Enterprise /,''))==='10.2'&&r.component==='Python runtimes');
  const node=records.find(r=>(r.release||r.milestone?.replace(/^Enterprise /,''))==='10.2'&&r.component==='Embedded Node.js runtime');
  assert(python&&node,'Both original runtime records must be present');
  assert.match(python.to,/Web uses Python 3\.13; splunkd keeps Python 3\.9 by default with Python 3\.13 opt-in/);
  assert.match(node.to,/bundled Node\.js runtime is removed/);assert.match(node.action,/application-owned runtime/);
  for(const [record,id] of [[python,'technical.hf.10.2.python-runtimes'],[node,'technical.hf.10.2.embedded-nodejs-runtime']]){
   const ref=register.sources.find(s=>s.url===record.source)?.claimReferences?.find(r=>r.claimId===id);
   assert(ref?.section&&ref.claimVerified===(record===node?'2026-11-15':'2026-11-14'),'Exact bounded runtime mapping and verification date retained');
   if(record===node){
    const exact=register.sources.find(s=>s.url===record.source+'#the-node.js-javascript-runtime-environment-has-been-removed-0');
    assert(exact?.claimReferences?.some(r=>r.claimId===id&&r.section===ref.section&&r.claimVerified===ref.claimVerified));
    assert.match(ref.section,/The Node\.js JavaScript runtime environment has been removed/);
   }
   else {
    assert.match(ref.section,/Key points for upgrading to version 10\.2.*Splunk Web.*Splunk daemon/);
    const sections=register.sources.filter(row=>row.url.startsWith(record.source+'#')&&row.claimReferences.some(r=>r.claimId===id));
    assert.equal(sections.length,2);
    assert(sections.some(row=>row.url.endsWith('-on-splunk-web-0')&&row.claimReferences.some(r=>r.claimId===id&&r.section.endsWith('on Splunk Web'))));
    assert(sections.some(row=>row.url.endsWith('-version-3.9-is-still-available-0')&&row.claimReferences.some(r=>r.claimId===id&&r.section.endsWith('version 3.9 is still available'))));
   }
  }
 }
 check(api.assess({...api.defaults,type:'hf',from:'10.0',to:'10.2'}).technical);
 const inherited=api.assess({...api.defaults,type:'hf',from:'10.4',to:'10.6'}).targetRuntime;
 check(inherited);
 const wrongDefault=JSON.parse(JSON.stringify(inherited));wrongDefault.find(r=>r.component==='Python runtimes').to='Python 3.13 is mandatory for all components';
 assert.throws(()=>check(wrongDefault),/Web uses Python/,'A silently broadened historical runtime must fail');
});
test('borrowed HF 10.0 FIPS and TLS records preserve conditional migration and deprecation boundaries',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const fips=records.find(r=>r.component==='FIPS cryptographic module'&&r.milestone==='Enterprise 10.0');
  const tls=records.find(r=>r.component==='Legacy TLS protocols'&&r.milestone==='Enterprise 10.0');
  assert(fips&&tls);
  assert.match(fips.from,/FIPS 140-2 deployment baseline/);assert.match(fips.to,/FIPS 140-3-compliant module is available/);assert.match(fips.implication,/FIPS-mode deployments/);
  assert.equal(tls.from,'SSLv3 and TLS 1.0/1.1 remain supported');assert.match(tls.to,/remain available but are deprecated/);assert.match(tls.action,/before 10.4/);
  const sources=c.window.VersionCompassSources.sources;
  const fipsProcedure=sources.find(s=>s.url.endsWith('/upgrade-and-migrate-your-fips-mode-deployments'));
  assert(fipsProcedure?.claimReferences?.some(r=>r.claimId==='technical.hf.10.0.fips-cryptographic-module'&&r.claimVerified==='2026-11-11'&&r.section.includes('Migrate the forwarding tier from FIPS 140-2 to FIPS 140-3')));
  assert(sources.some(s=>s.claimReferences?.some(r=>r.claimId==='technical.hf.10.0.legacy-tls-protocols'&&r.claimVerified==='2026-10-21'&&r.section)));
 }
 const records=api.assess({...api.defaults,type:'hf',from:'9.4',to:'10.0'}).technical;check(records);
 const broadened=JSON.parse(JSON.stringify(records));broadened.find(r=>r.component==='FIPS cryptographic module').implication='Every Heavy Forwarder must migrate its cryptographic module';assert.throws(()=>check(broadened),/FIPS-mode deployments/);
 const removed=JSON.parse(JSON.stringify(records));removed.find(r=>r.component==='Legacy TLS protocols').to='Legacy protocols are removed';assert.throws(()=>check(removed),/remain available but are deprecated/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'9.4',to:'10.0'}).technical.length,0);
});
test('borrowed HF Python 3.9 and Fishbucket records preserve app and downgrade boundaries',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const python=records.find(r=>r.component==='Python application runtime'&&r.milestone==='Enterprise 10.0');
  const fishbucket=records.find(r=>r.component==='Fishbucket checkpoint store'&&r.milestone==='Enterprise 10.2');
  assert(python&&fishbucket);
  assert.match(python.to,/Python 3\.7 support is removed; Python 3\.9 is the default/);
  assert.match(python.action,/Confirm every Python-dependent app and integration supports Python 3\.9/);
  assert.match(fishbucket.action,/No migration is required/);
  assert.match(fishbucket.implication,/unsupported downgrade can lose newer checkpoints and re-ingest data/);
  const sources=c.window.VersionCompassSources.sources;
  assert(sources.some(s=>s.claimReferences?.some(r=>r.claimId==='technical.hf.10.0.python-application-runtime'&&r.claimVerified==='2026-10-22')));
  const exact=sources.find(s=>s.url.endsWith('#the-splunk-fishbucket-database-back-end-has-been-replaced-0'));
  assert(exact?.claimReferences?.some(r=>r.claimId==='technical.hf.10.2.fishbucket-checkpoint-store'&&r.claimVerified==='2026-11-14'&&r.section.includes('unsupported downgrade')));
 }
 const records=api.assess({...api.defaults,type:'hf',from:'9.4',to:'10.2'}).technical;check(records);
 const universal=JSON.parse(JSON.stringify(records));universal.find(r=>r.component==='Python application runtime').action='Every app and runtime is compatible with Python 3.9';assert.throws(()=>check(universal),/Confirm every Python-dependent app/);
 const migrated=JSON.parse(JSON.stringify(records));migrated.find(r=>r.component==='Fishbucket checkpoint store').action='Migrate checkpoints during the supported upgrade';assert.throws(()=>check(migrated),/No migration is required/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'9.4',to:'10.2'}).technical.length,0);
});
test('borrowed HF Unix identity and Python 3.13 records preserve default, override and fallback boundaries',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const unix=records.find(r=>r.component==='Unix service identity'&&r.milestone==='Enterprise 10.2');
  const python=records.find(r=>r.component==='Python application runtime'&&r.milestone==='Enterprise 10.4');
  assert(unix&&python);
  assert.match(unix.to,/blocked by default/);assert.match(unix.action,/least-privileged service account/);
  assert.match(python.to,/Python 3\.13 becomes the default interpreter with Python 3\.9 available as a fallback/);
  assert.match(python.action,/test representative workflows with the 3\.13 default/);
  for(const id of ['technical.hf.10.2.unix-service-identity','technical.hf.10.4.python-application-runtime'])assert(c.window.VersionCompassSources.sources.some(s=>s.claimReferences?.some(r=>r.claimId===id&&r.claimVerified===(id==='technical.hf.10.4.python-application-runtime'?'2026-11-21':'2026-10-22')&&r.section)));
 }
 const records=api.assess({...api.defaults,type:'hf',from:'10.0',to:'10.4'}).technical;check(records);
 const rootAllowed=JSON.parse(JSON.stringify(records));rootAllowed.find(r=>r.component==='Unix service identity').to='Running as root remains enabled by default';assert.throws(()=>check(rootAllowed),/blocked by default/);
 const noFallback=JSON.parse(JSON.stringify(records));noFallback.find(r=>r.component==='Python application runtime'&&r.milestone==='Enterprise 10.4').to='Python 3.13 is mandatory and Python 3.9 is removed';assert.throws(()=>check(noFallback),/available as a fallback/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'10.0',to:'10.4'}).technical.length,0);
});
test('borrowed HF 10.4 security and Windows identities retain their exact historical scope',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const cert=records.find(r=>r.component==='Certificate signatures'&&r.milestone==='Enterprise 10.4');
  const windows=records.find(r=>r.component==='Windows service identity'&&r.milestone==='Enterprise 10.4');
  assert(cert&&windows);
  assert.equal(cert.from,'SHA-1-signed certificates are deprecated');assert.match(cert.to,/SHA-1.*rejected; SHA-256 or stronger/);
  assert.match(windows.to,/Local service or non-administrator domain accounts/);
  assert.match(windows.implication,/reconfigure a local-system deployment or halt when a domain service account remains an administrator/);
  for(const id of ['technical.hf.10.4.certificate-signatures','technical.hf.10.4.windows-service-identity']) {
   assert(c.window.VersionCompassSources.sources.some(s=>s.claimReferences?.some(r=>r.claimId===id&&r.claimVerified==='2026-11-05')));
  }
 }
 const records=api.assess({...api.defaults,type:'hf',from:'10.2',to:'10.4'}).technical;check(records);
 const broadened=JSON.parse(JSON.stringify(records));broadened.find(r=>r.component==='Windows service identity').to='Every platform must use a local service account';
 assert.throws(()=>check(broadened),/Local service or non-administrator domain accounts/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'10.4',to:'10.6'}).targetRuntime.length,0);
});
test('borrowed HF KV Store prerequisites and TLS precedence reject reversed or weakened history',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const media=records.find(r=>r.component==='KV Store binaries'&&r.milestone==='Enterprise 10.4');
  const tls=records.find(r=>r.component==='KV Store TLS configuration'&&r.milestone==='Enterprise 10.4');
  assert(media&&tls);
  assert.match(media.to,/engine 7 or later is required/);assert.match(media.action,/before starting the 10.4 upgrade/);
  assert.match(tls.from,/ignored in favor of sslConfig/);assert.equal(tls.to,'TLS settings in the kvstore stanza take precedence');
  assert(c.window.VersionCompassSources.sources.some(s=>s.claimReferences?.some(r=>r.claimId==='technical.hf.10.4.kv-store-binaries'&&r.claimVerified==='2026-11-05'&&r.section==='Splunk removed older unsupported MongoDB database engine binaries')));
  assert(c.window.VersionCompassSources.sources.some(s=>s.claimReferences?.some(r=>r.claimId==='technical.hf.10.4.kv-store-tls-configuration'&&r.claimVerified==='2026-11-21'&&r.section)));
 }
 const records=api.assess({...api.defaults,type:'hf',from:'10.2',to:'10.4'}).technical;check(records);
 const reversed=JSON.parse(JSON.stringify(records));reversed.find(r=>r.component==='KV Store TLS configuration').to='sslConfig always takes precedence';assert.throws(()=>check(reversed),/kvstore stanza take precedence/);
 const weakened=JSON.parse(JSON.stringify(records));weakened.find(r=>r.component==='KV Store binaries').action='Upgrade the engine after starting the 10.4 upgrade';assert.throws(()=>check(weakened),/before starting/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'10.2',to:'10.4'}).technical.length,0);
});
test('Enterprise maintenance discovery reaches HF without becoming a UF floor or upgrade edge',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 const hf=api.assess({...api.defaults,type:'hf',from:'10.4',to:'10.6'});
 const record=hf.technical.find(r=>r.component==='Enterprise 10.6 current maintenance release');
 assert(record);assert.match(record.to,/10\.6\.2 released November 19, 2026/);
 assert.equal(record.actionLevel,'Review');assert.match(record.implication,/does not.*universal security floor/);
 assert.match(record.action,/KV Store, premium-app, OS, certificate and receiver prerequisites/);
 const entry=c.window.VersionCompassSources.sources.find(r=>r.url===record.source);
 assert(entry.claimReferences.some(r=>r.claimId==='technical.hf.10.6.enterprise-10.6-current-maintenance-release'&&r.section==="What's new in 10.6.2"&&r.claimVerified==='2026-11-21'));
 const uf=api.assess({...api.defaults,type:'uf',from:'10.4',to:'10.6'});
 assert.equal(uf.technical.length,0);
 assert.deepEqual(Array.from(hf.path),['10.4','10.6']);
 assert(!hf.steps.some(s=>JSON.stringify(s).includes('10.6.2')),'Dated maintenance discovery must not create a supported upgrade step');
});
test('borrowed HF 10.6 KV Store migration and source-version conflict retain exact boundaries',()=>{
 const c={window:{},URLSearchParams};vm.createContext(c);
 for(const f of ['data.js','product-data.js','comparison.js','forwarders-data.js','forwarders.js','source-register.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 const api=c.window.VersionCompassForwarders;
 function check(records){
  const migration=records.find(r=>r.component==='KV Store database engine'&&r.milestone==='Enterprise 10.6');
  const sourceVersion=records.find(r=>r.component==='KV Store source-version prerequisite'&&r.milestone==='Enterprise 10.6');
  assert(migration&&sourceVersion);
  assert.match(migration.to,/Cohosted PostgreSQL KV Store begins in 10\.6/);
  assert.match(migration.implication,/starts automatically unless postponed/);
  assert.match(migration.action,/KV Store 7\.0\+, more than 50% free disk space, healthy cluster and parallel backup/);
  assert.match(migration.action,/ITSI 5\.0\.x and lower, set postgresMigrateOnStartup=false/);
  assert.match(sourceVersion.from,/general Enterprise 10\.6 upgrade table lists a direct path from 10\.0\.x/);
  assert.match(sourceVersion.to,/KV Store guide requires Enterprise 10\.2 or higher first/);
  assert.match(sourceVersion.implication,/instructions differ for a direct 10\.0-to-10\.6 move with KV Store/);
  for(const id of ['technical.hf.10.6.kv-store-database-engine','technical.hf.10.6.kv-store-source-version-prerequisite'])assert(c.window.VersionCompassSources.sources.some(s=>s.claimReferences?.some(r=>r.claimId===id&&r.claimVerified==='2026-10-25'&&r.section)));
 }
 const records=api.assess({...api.defaults,type:'hf',from:'10.0',to:'10.6'}).technical;check(records);
 const automatic=JSON.parse(JSON.stringify(records));automatic.find(r=>r.component==='KV Store database engine'&&r.milestone==='Enterprise 10.6').implication='Migration cannot be postponed and remains fully writable';assert.throws(()=>check(automatic),/starts automatically unless postponed/);
 const universal=JSON.parse(JSON.stringify(records));universal.find(r=>r.component==='KV Store source-version prerequisite').to='Every 10.0 deployment can upgrade directly to 10.6';assert.throws(()=>check(universal),/Every 10\.0 deployment can upgrade directly to 10\.6/);
 assert.equal(api.assess({...api.defaults,type:'uf',from:'10.0',to:'10.6'}).technical.length,0);
});
