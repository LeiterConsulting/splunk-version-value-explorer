const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function core(){const c={window:{},URLSearchParams};for(const f of ['soar-data.js','soar.js'])vm.runInNewContext(fs.readFileSync('dist/'+f,'utf8'),c);return c;}
test('SOAR App 8.8 retains the malformed matrix value and the prior route boundary',()=>{
 const a=core().window.VersionCompassSOAR;
 const cloud=a.assess({...a.defaults,deployment:'cloud',from:'8.7.0',to:'8.8.0'});
 const app=cloud.technical.find(x=>x.id==='app88');
 assert.match(app.detail,/8\.\.0/);
 assert.match(app.detail,/Cloud Platform 10\.5\.2605 or 10\.4\.2604/);
 assert.doesNotMatch(app.detail,/Cloud Platform 10\.6/);
 assert.deepEqual(Array.from(app.src),['app88']);
 assert.match(cloud.coverage,/8\.8 General Availability/);
 assert(a.targets('cmp').includes('8.8.0'));
 assert(!a.assess(a.defaults).technical.some(x=>x.id==='app88'));
});
test('SOAR paths retain Python bridge, OS bridge and privileged unknowns',()=>{const a=core().window.VersionCompassSOAR;
 assert.deepEqual(Array.from(a.assess({...a.defaults,from:'6.4.1'}).path),['6.4.1','8.5.0','8.7.0']);
 assert.deepEqual(Array.from(a.assess({...a.defaults,from:'6.1.0',os:'al2'}).path),['6.1.0','6.2.1','6.4.0','8.5.0','8.7.0']);
 assert.deepEqual(Array.from(a.assess({...a.defaults,from:'7.1.0'}).path),['7.1.0','8.7.0']);
 assert.equal(a.assess({...a.defaults,installation:'privileged'}).path.length,0);
 assert(a.assess({...a.defaults,from:'6.2.1'}).conditions.some(x=>x.includes('PostgreSQL')));
 const floor=a.assess({...a.defaults,from:'6.4.1',to:'8.6.0'});assert.match(floor.routeStatus,/exact-build/);assert(floor.conditions.some(x=>x.includes('6.4.1.361')));
});
test('SOAR target requirements and exact issue scope survive comparison filtering',()=>{const a=core().window.VersionCompassSOAR,m=a.assess(a.defaults);
 assert(m.requirements.some(x=>x.id==='python87'));assert(m.issues.some(x=>x.id==='build243'&&x.detail.includes('232')));assert(m.technical.some(x=>x.id==='app87'&&x.detail.includes('/rest/audit')));
 const cloud=a.assess({...a.defaults,deployment:'cloud'});assert(!cloud.issues.some(x=>x.id==='build243'));assert.equal(cloud.routeStatus,'Managed service milestones');assert(!cloud.technical.some(x=>x.id==='os87'));
 const old=a.assess({...a.defaults,from:'8.5.0',to:'8.6.0'});assert(old.issues.some(x=>x.id==='credential86'));assert(old.issues.some(x=>x.id==='security86'&&x.detail.includes('Verify server certificate')));
});
test('SOAR Broker patch retains its separate distribution and server version scope',()=>{
 const a=core().window.VersionCompassSOAR;
 for(const deployment of ['cmp','cloud']){
  const report=a.assess({...a.defaults,deployment});
  const patch=report.technical.find(record=>record.id==='broker870245');
  assert.match(patch.detail,/October 9, 2026 through Docker Hub only/);
  assert.match(patch.detail,/no tested compatibility matrix or security remediation claim/);
  assert.match(report.sources.broker870245.url,/#patch-release-8\.7\.0\.245-0$/);
  assert(!report.path.includes('8.7.0.245'));
  assert(!a.targets(deployment).includes('8.7.0.245'));
  assert(!a.assess({...a.defaults,deployment,from:'8.5.0',to:'8.6.0'}).technical.some(record=>record.id===patch.id));
 }
});
test('SOAR Export uses its recovered prerequisite sources separately from App for SOAR',()=>{
 const c=core(),a=c.window.VersionCompassSOAR;
 for(const deployment of ['cmp','cloud']){
  const r=a.assess({...a.defaults,deployment}),record=r.technical.find(x=>x.id==='export87');
  assert(record.src.includes('exportEnterprise'));assert(record.src.includes('exportCloud'));
  assert(record.detail.includes('Python 3.13'));assert(record.detail.includes('ES is optional'));
  assert(record.detail.includes('functionality-tested'));assert(!record.src.includes('app'));
  assert(record.detail.includes('not App for SOAR compatibility, security-safe patch targets or tenant rollout'));
 }
 for(const id of ['exportEnterprise','exportCloud'])assert(c.window.VersionCompassSOARData.sources[id].url.includes('/8.7.0/install-or-upgrade-'));
 assert.equal(c.window.VersionCompassSOARData.backlog.find(x=>x.id==='export87-matrix').status,'resolved');
});

test('SOAR Export FIPS repair is target-specific and does not invent SOAR or App releases',()=>{
 const c=core(),a=c.window.VersionCompassSOAR,d=c.window.VersionCompassSOARData;
 for(const deployment of ['cmp','cloud'])for(const [from,to,patch] of [['8.5.0','8.6.0','8.6.1'],['8.6.0','8.7.0','8.7.1']]){
  const r=a.assess({...a.defaults,deployment,from,to}),issue=r.issues.find(x=>x.id==='export-fips');
  assert(issue,'Missing target-specific FIPS Export warning for '+deployment+' '+to);
  assert.equal(issue.status,'Required');assert.match(issue.detail,/FIPS enabled/);assert(issue.detail.includes(patch));
  assert.match(issue.detail,/PAPP-38496/);assert.match(issue.detail,/4\.5\.1.*8\.6\.0.*8\.7\.0/);
  assert(issue.src.includes('export'));assert(!issue.src.includes('app'));
  if(to==='8.7.0'){
   const row=r.technical.find(x=>x.id==='export871');assert(row);assert.match(row.detail,/10\.2\.8 \(FIPS 140-3\)/);
   assert.match(row.detail,/8\.7\.0-2335/);assert.match(row.detail,/8\.8\.0.*not.*release/i);
   assert(!r.technical.find(x=>x.id==='app87').detail.includes('Export 8.7.1'));
  }else assert(!r.technical.some(x=>x.id==='export871'));
 }
 assert(d.targets.includes('8.8.0'));assert.equal(d.latest,'8.8.0');assert.equal(d.latestByDeployment.cmp,'8.8.0');
 assert(d.records.find(r=>r.id==='export-fips').verified==='2026-10-15');
});

test('SOAR Export 8.8 keeps the tested combination apart from App and server paths',()=>{
 const c=core(),a=c.window.VersionCompassSOAR;
 const selection={...a.defaults,deployment:'cloud',from:'8.7.0',to:'8.8.0'};
 const report=a.assess(selection);
 const row=report.technical.find(x=>x.id==='export88');
 assert.match(row.detail,/Python 3\.13.*CIM 8\.5\.0-1681.*Enterprise 10\.4\.2 or 10\.2\.2.*Cloud Platform 10\.5\.2605 or 10\.4\.2604/);
 assert.match(row.detail,/optional ES.*upgrade listing purposes/);
 assert.deepEqual(Array.from(row.src),['export88Release','export88Enterprise','export88Cloud','exportCatalog']);
 assert(!report.technical.find(x=>x.id==='app88').src.some(id=>id.startsWith('export')));
 assert(!a.assess({...selection,from:'8.6.0',to:'8.7.0'}).technical.some(x=>x.id==='export88'));
 assert(a.targets('cmp').includes('8.8.0'));
});

test('SOAR restricted environments never inherit commercial features or Platform authorization',()=>{const a=core().window.VersionCompassSOAR;
 for(const compliance of ['fr-m','fr-h']){const r=a.assess({...a.defaults,deployment:'cloud',compliance});assert(r.features.every(x=>x.status==='Not established for selected environment'));assert(r.questions.length);}
 assert.equal(a.assess({...a.defaults,deployment:'cloud',compliance:'fr-h'}).availability.status,'Not established');
 assert.equal(a.assess({...a.defaults,deployment:'cloud',compliance:'fr-m',provider:'azure'}).availability.status,'Not supported by cited scope');
 assert.equal(a.assess({...a.defaults,deployment:'cloud',provider:'gcp',region:'Tokyo'}).availability.status,'Not established for this region');
 assert.equal(a.assess({...a.defaults,deployment:'cloud',provider:'gcp',region:'Iowa'}).availability.status,'Region listed; confirm rollout');
});
test('SOAR Moderate offering evidence and unresolved High scope stay separate',()=>{const a=core().window.VersionCompassSOAR;
 const moderate=a.assess({...a.defaults,deployment:'cloud',compliance:'fr-m'}).availability;
 assert.equal(moderate.status,'Restricted service documented; current offering scope unresolved');assert.deepEqual(Array.from(moderate.src),['fedrampModerate','restricted']);assert.match(moderate.detail,/November 6.+November 7.+N\/A.+November 12.+no certified services attested.+FIPS mode.+Feature, tenant, entitlement/);
 const high=a.assess({...a.defaults,deployment:'cloud',compliance:'fr-h'}).availability;
 assert.equal(high.status,'Not established');assert.deepEqual(Array.from(high.src),['fedrampHigh','restricted']);assert.match(high.detail,/Absence is not an exclusion claim/);
});
test('SOAR exact links round-trip and malformed, repeated, partial and descending routes are rejected',()=>{const c=core(),a=c.window.VersionCompassSOAR;
 for(const deployment of ['cmp','cloud'])for(const from of c.window.VersionCompassSOARData.releases[deployment])for(const to of a.targets(deployment)){const s={...a.defaults,deployment,from,to},r=a.assess(s);assert.equal(!!r.errors.length,Number(from.split('.')[0])*100+Number(from.split('.')[1])>=Number(to.split('.')[0])*100+Number(to.split('.')[1]));assert.equal(JSON.stringify(a.read(a.url(s)).state),JSON.stringify(s));}
 for(const q of ['?from=8.6.0','?from=8.6.0&from=8.5.0&to=8.7.0','?to=8.7.999&from=8.6.0','?deployment=alien','?product=soar&product=es'])assert(a.read(q).errors.length,q);
});
test('SOAR Cloud 8.8 GA remains a managed milestone with conditional Broker activation',()=>{const c=core(),a=c.window.VersionCompassSOAR,d=c.window.VersionCompassSOARData;
 assert.deepEqual(Array.from(a.targets('cmp')),['8.6.0','8.7.0','8.8.0']);assert(a.targets('cloud').includes('8.8.0'));
 assert.equal(a.read('?product=soar&deployment=cmp&from=8.6.0&to=8.8.0').errors.length,0);
 const r=a.assess({...a.defaults,deployment:'cloud',from:'8.7.0',to:'8.8.0'});
 assert.equal(r.errors.length,0);assert.equal(r.routeStatus,'Managed service milestones');
 const stage=r.requirements.find(x=>x.id==='cloud88-stage');
 assert.match(stage.detail,/November 4, 2026 General Availability/);
 assert.match(stage.detail,/October 21 Controlled Availability/);
 assert.match(stage.detail,/Tenant rollout, entitlement, region, pairing and authorization require separate evidence/);
 const broker=r.features.find(x=>x.id==='broker-ha88');
 assert.equal(broker.status,'Conditional');
 assert(!/reaches GA/.test(broker.title));
 assert.match(broker.detail,/representative to activate/);
 assert(r.features.some(x=>x.id==='system-insights88'));
 assert(r.technical.some(x=>x.id==='cloud88-forwarder'&&/10\.4\.4/.test(x.detail)&&/not a receiver/.test(x.detail)));
 assert.deepEqual(Object.keys(r.targetRequirements).sort(),['runtime','src']);assert(!r.issues.some(x=>x.id==='export-fips'));
 assert(d.releases.cmp.includes('8.8.0'));assert(d.backlog.some(x=>x.id==='cloud88-stage-wording'&&x.status==='resolved'));
});
function ui(search='?product=soar'){
 const c=core(),elements=new Map(),selects=new Map(),wrappers=new Map(),events={},tools=new Map();
 const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',open:false,hidden:false,disabled:false,addEventListener(){}});return elements.get(id);};
 for(const k of Object.keys(c.window.VersionCompassSOAR.defaults)){selects.set(k,{dataset:{soar:k},value:'',addEventListener(type,fn){this[type]=fn;}});wrappers.set(k,{hidden:false});}
 const document={title:'',documentElement:{classList:{add(){},remove(){}},style:{setProperty(){}}},body:{classList:{add(){}}},head:{appendChild(){}},createElement:()=>({}),getElementById:el,
 querySelector(s){if(s==='.product-switcher')return {outerHTML:'<div class="product-switcher"></div>'};if(s==='main')return el('main');if(s==='.site-header')return {getBoundingClientRect:()=>({height:70})};if(s==='.soar-summary')return el('summary');if(s==='a.reviewed')return {href:'https://github.com/LeiterConsulting/splunk-version-value-explorer/blob/main/docs/releases/2026-10-01.md'};return wrappers.get(s.match(/data-soar-field="(.*?)"/)?.[1])||null;},querySelectorAll:s=>s==='[data-soar]'?[...selects.values()]:[],modelContext:{registerTool(t){tools.set(t.name,t);}}};
 const initialURL=new URL('https://versioncompass.com/'+search);
 const location={search:initialURL.search,href:initialURL.href,hash:initialURL.hash};let href=location.href;
 Object.assign(c,{document,location,history:{replaceState(a,b,u){href=u;}},navigator:{clipboard:{writeText:async()=>{}}},ResizeObserver:class{observe(){}},AbortController,URL,console});
 Object.assign(c.window,{VersionCompassTheme:{href:u=>u+'&theme=cisco'},VersionCompassReports:{decorate:h=>'<p>revision</p>'+h},addEventListener:(n,f)=>events[n]=f,print(){},SPLUNK_DATA:{products:{}},VersionCompassEnvironment:{data:{providers:{aws:'AWS'},regions:[],regimes:{commercial:'Commercial','fr-m':'Moderate','fr-h':'High'},experiences:{}}}});
 vm.runInNewContext(fs.readFileSync('dist/soar-ui.js','utf8'),c);vm.runInNewContext(fs.readFileSync('dist/webmcp.js','utf8'),c);
 return {c,el,selects,wrappers,events,tools,url:()=>href};
}
test('SOAR screen updates in place, exports include all sections, print restores screen, and tools share evidence',async()=>{
 const r=ui();await new Promise(resolve=>setImmediate(resolve));
 assert.match(r.el('results').innerHTML,/build 243/);assert.match(r.el('results').innerHTML,/PAPP-38496/);assert.match(r.el('results').innerHTML,/8\.7\.1/);assert.equal(r.el('technical-panel').open,false);
 const before=r.el('results').innerHTML;r.events.beforeprint();assert.match(r.el('release-report').innerHTML,/details open/);assert.match(r.el('release-report').innerHTML,/System requirements|Target OS/);assert.match(r.el('release-report').innerHTML,/SVD-2026-0804/);r.events.afterprint();assert.equal(r.el('results').innerHTML,before);
 r.selects.get('deployment').value='cloud';r.selects.get('deployment').change();r.selects.get('compliance').value='fr-m';r.selects.get('compliance').change();
 assert.match(r.el('results').innerHTML,/native data|Native data/);assert.equal(r.wrappers.get('os').hidden,true);assert.equal(r.wrappers.get('compliance').hidden,false);assert.match(r.url(),/theme=cisco/);
 const html=r.c.window.VersionCompassBuildSnapshot();assert.match(html,/GovCloud/);assert.match(html,/playbook|Playbook/);assert.match(html,/Evidence coverage/);assert.match(html,/PAPP-38496/);assert(!html.includes('build 243'));
 const current=r.tools.get('versioncompass_get_current_report').execute({});assert.equal(current.ok,true);assert.equal(current.report.selection.compliance,'fr-m');assert(current.report.features.every(x=>x.qualification));assert(current.report.issues.some(x=>x.id==='export-fips'));
 const catalog=r.tools.get('versioncompass_get_catalog').execute({products:['soar']});assert.equal(catalog.products[0].id,'soar');
 const compare=r.tools.get('versioncompass_compare_routes').execute({routes:[{product:'soar',platform:'enterprise',from:'6.4.1',to:'8.7.0'}]});assert.equal(compare.ok,true);assert.equal(compare.reports[0].path[1],'8.5.0');
 const bad=r.tools.get('versioncompass_compare_routes').execute({routes:[{product:'soar',platform:'enterprise',from:'8.7.0',to:'8.6.0'}]});assert.equal(bad.ok,false);
});
test('legacy SOAR Cloud conversion and in-place changes retain the meaningful shared anchor',()=>{
 const r=ui('?product=soar&platform=cloud&from=8.5.0&to=8.6.0#technical-title');
 assert.match(r.url(),/deployment=cloud/);assert.match(r.url(),/from=8.5.0/);assert.match(r.url(),/to=8.6.0/);
 assert.match(r.url(),/theme=cisco#technical-title$/);
 r.selects.get('to').value='8.7.0';r.selects.get('to').change();
 assert.match(r.url(),/to=8.7.0/);assert.match(r.url(),/#technical-title$/);
});
test('SOAR Cloud structured requirements do not borrow customer-managed host floors',async()=>{
 const r=ui('?product=soar&deployment=cloud&from=8.5.0&to=8.6.0');await new Promise(resolve=>setImmediate(resolve));
 const api=r.c.window.VersionCompassSOAR;
 for(const to of ['8.6.0','8.7.0','8.8.0']){
  const cloud=api.assess({...api.defaults,deployment:'cloud',from:'8.5.0',to});
  assert.deepEqual(Object.keys(cloud.targetRequirements).sort(),['runtime','src']);
  assert.equal(JSON.stringify(cloud.targetRequirements.src),JSON.stringify(['cloud']));
  const cmp=api.assess({...api.defaults,deployment:'cmp',from:'8.5.0',to});
  for(const field of ['os','database','search','forwarder','sizing'])assert(cmp.targetRequirements[field]);
 }
 const current=r.tools.get('versioncompass_get_current_report').execute({});
 assert.equal(current.ok,true);assert.equal(current.report.selection.deployment,'cloud');assert(!('os' in current.report.targetRequirements));
 const compared=r.tools.get('versioncompass_compare_routes').execute({routes:[{product:'soar',platform:'cloud',from:'8.5.0',to:'8.7.0'}]});
 assert.equal(compared.ok,true);assert(!('database' in compared.reports[0].targetRequirements));
});
test('SOAR unresolved shared links block screen and every export until explicitly reset',async()=>{const r=ui('?product=soar&from=garbage&to=8.7.0');await new Promise(resolve=>setImmediate(resolve));assert.equal(r.el('results').hidden,true);assert.equal(r.el('print-report').disabled,true);assert.throws(()=>r.c.window.VersionCompassBuildSnapshot());assert.equal(r.tools.get('versioncompass_get_current_report').execute({}).ok,false);r.el('soar-reset').onclick();assert.equal(r.el('results').hidden,false);});
test('SOAR source register preserves claim sections and treats empty issue retrieval as unresolved',()=>{const c=core();vm.runInNewContext(fs.readFileSync('dist/source-register.js','utf8'),c);const data=c.window.VersionCompassSOARData;
 for(const claim of data.records)for(const id of claim.src){const source=data.sources[id];const row=c.window.VersionCompassSources.sources.find(x=>x.url===source.url);assert(row);assert(row.claimReferences.some(x=>x.section===source.section&&x.path.startsWith('soar:')));}
 for(const id of ['known','fixed','cloudKnown']){const row=c.window.VersionCompassSources.sources.find(x=>x.url===data.sources[id].url);assert.equal(row.status,'Needs reconciliation');assert.equal(row.reviewed,null);}
});

test('SOAR choices, target requirements and legacy links remain product-specific',()=>{const a=core().window.VersionCompassSOAR;assert(!a.selectable('from',a.defaults).includes('8.7.0'));assert(!a.selectable('region',{...a.defaults,provider:'gcp'}).includes('Tokyo'));assert.deepEqual(Array.from(a.selectable('provider',{...a.defaults,compliance:'fr-m'})),['unspecified','aws']);assert.equal(a.read('?product=soar&platform=cloud').state.deployment,'cloud');assert(a.read('?product=soar&platform=cloud&deployment=cmp').errors.length);const r=a.assess({...a.defaults,from:'8.5.0',to:'8.6.0'});assert.equal(r.targetRequirements.forwarder,'10.4.0');assert(r.issues.find(x=>x.id==='issue-coverage').src.includes('fixed86'));assert(r.technical.some(x=>x.id==='os86'));});

test('SOAR 8.8 separates conditional self-managed bridges, export app fixes and managed Cloud rollout',()=>{
 const a=core().window.VersionCompassSOAR;
 const route=(deployment,from,extra={})=>a.assess({...a.defaults,deployment,from,to:'8.8.0',...extra});
 const legacy=route('cmp','6.1.0',{os:'al2'});
 assert.deepEqual(Array.from(legacy.path),['6.1.0','6.2.1','6.4.0','8.5.0','8.8.0']);
 assert.equal(legacy.pathSource,'path88');
 assert.equal(legacy.targetRequirements.forwarder,'10.4.4');
 assert(legacy.issues.some(x=>x.src.includes('fixed88')));
 assert.deepEqual(Array.from(route('cmp','8.7.0').path),['8.7.0','8.8.0']);
 assert.deepEqual(Array.from(route('cmp','8.7.0',{installation:'privileged'}).path),[]);
 for(const deployment of ['cmp','cloud']){
  const report=route(deployment,'8.7.0');
  assert(report.technical.some(x=>x.id==='export881-fix'&&x.detail.includes('PAPP-38632')));
  assert(!report.path.includes('8.8.1'));
  assert.equal(report.requirements.some(x=>x.id==='cmp88'),deployment==='cmp');
  assert.equal(report.features.some(x=>x.id==='cmp88-broker'),deployment==='cmp');
 }
});

test('historical 8.7 build notice cannot clear disputed 8.8 rows',()=>{
 const w=core().window,a=w.VersionCompassSOAR,data=w.VersionCompassSOARData;
 const before=JSON.stringify(data);
 for(const deployment of ['cmp','cloud'])for(const to of ['8.6.0','8.7.0','8.8.0']){
   for(const from of data.releases[deployment]){
     const s={...a.defaults,from,to,deployment};if(a.validate(s).length)continue;
     const result=a.assess(s),hold=deployment==='cmp'&&to==='8.8.0';
     const build=result.issues.find(r=>r.id==='build243');
     if(build){
       assert.equal(deployment,'cmp');assert.equal(build.verified,'2026-10-01');
       assert.equal(build.clearance,false);assert(build.historyOnly);
       assert.match(build.detail,/232.*243.*does not establish a verified fix/);
       assert.deepEqual(Array.from(build.src),['on87','fixed88']);
       assert.doesNotMatch(build.title,/Use the corrected/);
     }
     for(const id of ['cmp88-cluster-rabbitmq','cmp88-watchdog-stall']){
       const notice=result.issues.find(r=>r.id===id);
       assert.equal(!!notice,hold);
       if(hold){
         assert(notice.historyOnly&&!notice.clearance);assert.equal(notice.verified,'2026-11-24');
         assert.equal(result.technical.find(r=>r.id===id).detail,notice.detail);
         assert.equal(notice.originalKind,'technical');
       }
     }
     if(deployment==='cloud')assert(!a.sourceIds(result).some(k=>['on87','fixed88','known88'].includes(k)));
   }
 }
 assert.equal(JSON.stringify(data),before);
});

test('legacy OS confirmation follows the two intermediate starts only',()=>{
 const a=core().window.VersionCompassSOAR;
 for(const from of ['6.3.1','6.4.0'])for(const os of ['rhel7','centos7','al2','unspecified','supported'])for(const to of a.targets('cmp')){
   const rows=a.assess({...a.defaults,from,to,os}).conditions;
   assert.equal(rows.some(x=>x.includes('Confirm the legacy OS')),['rhel7','centos7'].includes(os));
 }
});
