const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const dataContext={window:{}};vm.runInNewContext(read('dist/editions-data.js'),dataContext);const data=dataContext.window.VersionCompassEditions;
function router(search){const loaded=[],head=[],main={innerHTML:''};const document={body:{classList:{add(){}},appendChild(el){loaded.push(el.src);el.onload();}},head:{appendChild(el){head.push(el);}},querySelector(){return main;},querySelectorAll(){return [];},createElement(){return {};}};vm.runInNewContext(read('dist/site-router.js'),{window:{location:{search}},URLSearchParams,document});return {loaded,head,main};}
test('public editions and legacy preview routes load editions; release routes stay isolated',()=>{
 for(const q of ['', '?product=es&platform=enterprise&host=10.4&from=8.6&to=8.7','?preview=no']){const r=router(q);assert.deepEqual(r.loaded,['content-revision.js','source-register.js','evidence.js','report-tools.js','decision-support.js','environment-data.js','environment.js','perspectives.js','data.js','product-data.js','guidance-data.js','comparison.js','guidance.js','release-print.js','app.js','soar-data.js','soar.js','webmcp.js','advisor-handoff.js','navigation.js']);assert.equal(r.head.length,0);}
 const r=router('?preview=es-editions');assert.deepEqual(r.loaded,['content-revision.js','source-register.js','evidence.js','report-tools.js','decision-support.js','environment-data.js','environment.js','perspectives.js','editions-data.js','editions.js','navigation.js']);assert(!r.head.some(x=>x.name==='robots'));
 assert.deepEqual(router('?view=es-editions').loaded,['content-revision.js','source-register.js','evidence.js','report-tools.js','decision-support.js','environment-data.js','environment.js','perspectives.js','editions-data.js','editions.js','navigation.js']);
 for(const q of ['?view=es-editions&view=es-editions','?preview=es-editions&preview=es-editions','?view=advisor&view=es-editions'])assert.deepEqual(router(q).loaded,router('?view=es-editions').loaded);
 assert.deepEqual(router('?view=about').loaded,['source-register.js','maintenance-status.js','daily-reviews.js','about.js','navigation.js']);
});
test('all evidence records have dated, official HTTPS citations and known edition statuses',()=>{
 assert.equal(data.capabilities.length,21);assert.equal(new Set(data.capabilities.map(x=>x.id)).size,21);
 for(const r of [...data.capabilities,...data.notes,...data.workflows,...data.highlights,...data.conflicts.flatMap(c=>c.claims)]){assert(r.src.length);for(const key of r.src){const s=data.sources[key];assert(s,key);const u=new URL(s.u);assert.equal(u.protocol,'https:');assert(['www.splunk.com','help.splunk.com','splunkbase.splunk.com'].includes(u.hostname));assert.match(s.reviewed,/^\d{4}-\d{2}-\d{2}$/);} }
 for(const c of data.capabilities)for(const cell of [c.ess,c.prem])assert(['yes','no','part','review'].includes(cell.v));
 const triage=data.capabilities.find(x=>x.id==='triage-agent');assert.equal(triage.ess.v,'no');assert.equal(triage.prem.v,'yes');assert(triage.flag);assert(triage.src.length>=2);
 const guided=data.capabilities.find(x=>x.id==='guided-response');assert.equal(guided.ess.v,'part');assert(guided.flag);assert(guided.src.length>=2);
 const connector=data.capabilities.find(x=>x.id==='connector-builder');assert.equal(connector.ess.v,'yes');assert.equal(connector.prem.v,'yes');assert.match(connector.flag,/8\.7 conflict/);
 const threat=data.capabilities.find(x=>x.id==='threat-graph-detection');assert.equal(threat.ess.v,'no');assert.equal(threat.prem.v,'part');assert.match(threat.flag,/alpha feature/);assert.match(threat.desc,/one million/);
 const detection=data.capabilities.find(x=>x.id==='detection-builder');assert.match(detection.ess.n,/Cloud Connected CMP/);assert.match(detection.desc,/Cloud Connect 2\.0/);
 assert(data.capabilities.find(x=>x.id==='automation-builder').flag.includes('still requires'));
 assert(data.notes.find(x=>x.id==='assistants').text.includes('Cloud Connected'));
});
test('ES editions keeps the tested App for SOAR and SOAR Export rows separate',()=>{
 const note=data.notes.find(x=>x.id==='availability');
 assert.match(note.details,/App for SOAR 8\.8\.0.*optional ES 8\.8\.0 or 8\.7\.0/);
 assert.match(note.details,/SOAR on-premises 8\.8\.0 plus an unresolved entry printed as 8\.\.0/);
 assert.match(note.details,/App 8\.7\.0 row lists ES 8\.7\.0 or 8\.6\.1/);
 assert.match(note.details,/SOAR Export 8\.8\.0 functionality-tested rows require Python 3\.13 and CIM 8\.5\.0-1681/);
 assert.match(note.details,/optional ES 8\.8\.0 or 8\.7\.0/);
 assert.match(note.details,/SOAR Export 8\.8\.1.*same tested row/);
 assert.match(note.details,/November 19, 2026.*PAPP-38632.*November 16/);
 assert.match(note.details,/does not establish an App for SOAR 8\.8\.1 release or a broader native pairing/);
 assert.match(note.details,/SOAR Export 8\.7\.1 row lists ES 8\.7\.0 or 8\.6\.0, Python 3\.13 and CIM/);
 assert.match(note.details,/do not establish configured native pairing, feature entitlement or regulated authorization/);
 for(const id of ['appForSoar88','appForSoar87','soarExportEnterprise88','soarExportCloud88','soarExportEnterprise87','soarExportCloud87']){
  assert(note.src.includes(id));
  assert.match(data.sources[id].section,/Splunk product compatibility matrix/);
 }
});
test('task-level prerequisites and pricing uncertainty remain explicit without changing edition entitlement',()=>{
 const cap=id=>data.capabilities.find(c=>c.id===id);
 assert.match(cap('automation-builder').desc,/10\.1\+.*FedRAMP/);
 assert.match(cap('connector-builder').desc,/SOAR App: Edit and SOAR Asset: Edit/);
 assert.match(cap('ai-soc-analyst').desc,/8\.6\+.*8\.7\+/);
 assert.match(cap('ai-soc-analyst').desc,/200 analyses.*20 triage revisions.*first 10.*approximately 200.*frontier models/);
 assert.match(cap('ai-soc-analyst').flag,/es_soar_integration_user_role/);
 assert.equal(data.sources.socTask.reviewed,'2026-10-27');
 assert.match(cap('malware-reversing').desc,/8\.5\+.*10\.2\+.*8\.6\+/);
 for(const id of ['ai-soc-analyst','malware-reversing']){assert.equal(cap(id).ess.v,'no');assert.match(cap(id).flag,/discrepancy|different Cloud ES minimums/);}
 assert.equal(data.conflicts.length,8);
 for(const id of ['soc-version','malware-version','activity-pricing'])assert.equal(data.conflicts.find(c=>c.id===id).claims.length,2);
 assert.match(data.notes.find(n=>n.id==='pricing').text,/eligibility unclear/);
 assert(!cap('soar').desc.includes('offered with user-seat pricing'));
 assert(data.capabilities.some(c=>c.name==='Exposure Analytics'&&c.desc.includes('Entity posture')));
});
function runtime(search='?preview=es-editions',beforeRender){
 const elements=new Map(),events={},details=[],rows=new Map(data.capabilities.map(c=>[c.id,{hidden:false}]));let copied='';let html='';
 const element=id=>{if(!elements.has(id))elements.set(id,{value:'',hidden:false,textContent:'',innerHTML:'',listeners:{},querySelector(){return null;},addEventListener(event,fn){this.listeners[event]=fn;}});return elements.get(id);};
 const main={set innerHTML(value){html=value;for(let i=0;i<(value.match(/<details/g)||[]).length;i++)details.push({open:false});}};
 const document={title:'',querySelector(selector){if(selector==='main')return main;if(selector.startsWith('[data-id='))return rows.get(selector.match(/"([^"]+)"/)[1]);return element(selector);},getElementById:element,querySelectorAll(selector){if(selector==='[data-site-link]')return [];assert.equal(selector,'main details');return details;}};
 const location={search,pathname:'/'};const history={replaceState(_a,_b,url){location.search=url.slice(1);}};
 const window={VersionCompassTheme:{href(value){if(new URLSearchParams(search).get('theme')!=='cisco')return value;const u=new URL(value,'https://versioncompass.com/');u.searchParams.set('theme','cisco');return u.pathname+u.search+u.hash;}},VersionCompassEditions:data,addEventListener(name,fn){events[name]=fn;},print(){events.beforeprint();}};
 for(const f of ['source-register.js','environment-data.js','environment.js'])vm.runInNewContext(read('dist/'+f),{window,document,URL,URLSearchParams});
 beforeRender?.(window);
 vm.runInNewContext(read('dist/editions.js'),{document,location,history,window,URL,URLSearchParams,navigator:{clipboard:{async writeText(value){copied=value;}}}});
 return {elements,details,events,rows,location,html,snapshot(){return window.VersionCompassBuildSnapshot();},get copied(){return copied;}};
}
test('recorded Editions questions survive missing or throwing health renderers',()=>{
 for(const outage of [undefined,{questions(){throw Error('unavailable')}}]){
  const r=runtime('?view=es-editions&filter=review',w=>{w.VersionCompassHealth=outage});
  assert.match(r.html,/href="#conflict-triage-edition-88"/);
  assert.match(r.snapshot(),/href="#report-conflict-triage-edition-88"/);
  assert.equal(r.rows.get('triage-agent').hidden,false);
 }
});
test('ambiguous or unsupported edition history links keep original input and block every report export',()=>{
 for(const search of ['?view=es-editions&release=8.8&release=8.7','?preview=es-editions&release=unknown','?view=es-editions&release=','?view=es-editions&filter=review&filter=changed','?view=es-editions&from=8.6&to=8.8','?view=es-editions&view=es-editions']){
 const r=runtime(search);assert.equal(r.location.search,search);assert.equal(r.elements.get('edition-copy').disabled,true);assert.equal(r.elements.get('edition-print').disabled,true);assert.throws(()=>r.snapshot(),/selection/i);assert(!r.html.includes('report-matrix'));assert(r.html.includes('Original link'));assert(r.html.includes('id="edition-title"'));assert(r.html.includes('Choose the intended history release'));
 }
});
test('search, filters, history URLs, copy links and print restoration work without leaking preview tools',async()=>{
 const r=runtime();assert.equal(r.elements.get('edition-count').textContent,'21 of 21 capabilities');assert(r.details.every(x=>!x.open));
 const filter=r.elements.get('edition-filter');filter.value='review';filter.listeners.change();assert.deepEqual([...r.rows].filter(([,x])=>!x.hidden).map(([id])=>id),['tim','triage-agent','guided-response','malware-reversing','connector-builder','ai-soc-analyst']);filter.value='all';filter.listeners.change();
 const q=r.elements.get('edition-search');q.value='Guided';q.listeners.input();assert.equal([...r.rows.values()].filter(x=>!x.hidden).length,1);
 q.value='zzzzz';q.listeners.input();assert.equal(r.elements.get('edition-empty').hidden,false);
 q.value='';q.listeners.input();filter.value='review';filter.listeners.change();const release=r.elements.get('edition-history');release.value='8.4';release.listeners.change();assert(r.elements.get('edition-timeline').innerHTML.includes('Cisco Talos'));
 await r.elements.get('edition-copy').listeners.click();assert.match(r.copied,/view=es-editions&filter=review&release=8.4/);
 const restored=runtime(r.location.search);assert.equal(restored.elements.get('edition-filter').value,'review');assert.equal(restored.elements.get('edition-history').value,'8.4');
 r.details[0].open=true;r.events.beforeprint();r.events.beforeprint();assert(r.details.every(x=>x.open));r.events.afterprint();assert(r.details[0].open);assert(r.details.slice(1).every(x=>!x.open));
 assert.equal(r.elements.get('.agent-note').hidden,true);
});
test('valid preview query text is escaped',()=>{
 const r=runtime('?preview=es-editions&release=8.7&filter=review&q=%22%3E%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');assert.equal(r.elements.get('edition-history').value,'8.7');assert.equal(r.elements.get('edition-filter').value,'review');assert(!r.html.includes('<img'));assert(r.html.includes('&lt;img'));
});
test('edition recovery requires a deliberate choice and retains valid shared context',()=>{
 const r=runtime('?preview=es-editions&release=8.8&release=8.7&theme=cisco&perspective=security&csp=aws&region=us-gov-east-1&compliance=fr-h&filter=review');
 const choice=r.elements.get('edition-recover-history'),open=r.elements.get('edition-recover-open');
 assert.equal(open.disabled,true);open.listeners.click();assert.equal(r.location.href,undefined);
 choice.value='8.7';choice.listeners.change();assert.equal(open.disabled,false);open.listeners.click();
 const p=new URLSearchParams(r.location.href.split('?')[1]);assert.deepEqual(p.getAll('release'),['8.7']);assert.equal(p.get('theme'),'cisco');assert.equal(p.get('compliance'),'fr-h');assert.equal(p.get('region'),'us-gov-east-1');assert.equal(p.get('perspective'),'security');assert.equal(p.get('filter'),'review');assert.equal(p.has('preview'),false);
});
test('history recovery preserves ambiguous and mismatched environment inputs for their own resolution',()=>{
 const r=runtime('?view=es-editions&release=8.8&release=8.7&csp=aws&csp=azure&region=us-gov-east-1&compliance=fr-h');
 const choice=r.elements.get('edition-recover-history');choice.value='8.7';choice.listeners.change();r.elements.get('edition-recover-open').listeners.click();
 const p=new URLSearchParams(r.location.href.split('?')[1]);assert.deepEqual(p.getAll('csp'),['aws','azure']);assert.equal(p.get('region'),'us-gov-east-1');assert.equal(p.get('compliance'),'fr-h');
 const recovered=runtime('?'+p);assert.equal(recovered.elements.get('edition-print').disabled,true);assert.throws(()=>recovered.snapshot(),/environment/i);
});

test('ES 8.8 Response rerun limitation stays with the combined workflow',()=>{
 const soc=data.capabilities.find(c=>c.id==='ai-soc-analyst');
 const guided=data.capabilities.find(c=>c.id==='guided-response');
 assert.match(soc.desc,/In ES 8\.8, the Autonomous Response agent cannot rerun or process findings added/);
 assert(soc.src.includes('socTask88'));
 assert(!guided.desc.includes('cannot rerun'));
});

test('ES 8.8 GA preserves edition-specific release history and the October CA milestone',()=>{
 assert.equal(data.release,'8.8');assert.equal(data.releaseStage,'General Availability');assert.equal(data.sources.rn88.reviewed,'2026-11-20');
 assert(data.history['8.8'].e.includes('Detection Rerun'));assert(data.history['8.8'].p.includes('Automation Broker High Availability'));
 assert.match(data.history['8.8'].qualification,/Controlled Availability/);assert.match(data.history['8.8'].qualification,/pairing/);
 const r=runtime('?view=es-editions&release=8.8');assert(r.html.includes('General Availability'));assert(r.elements.get('edition-timeline').innerHTML.includes('Detection Rerun'));assert(r.elements.get('edition-timeline').innerHTML.includes('Automation Broker High Availability'));
});

test('explanations and both sides of source questions remain visible without opening disclosures',()=>{
 const r=runtime();const visible=r.html.replace(/<details[\s\S]*?<\/details>/g,'');
 assert.equal((visible.match(/class="edition-description"/g)||[]).length,data.capabilities.length);
 for(const c of data.conflicts){assert(visible.includes(c.title));assert(visible.includes(c.meaning));for(const claim of c.claims)assert(visible.includes(data.sources[claim.src[0]].u));}
 assert(visible.includes('Direct edition conflict'));assert(visible.includes('Version and enhancement scope'));
 for(const w of data.workflows)for(const id of w.ids)assert(data.capabilities.some(c=>c.id===id));
 const changed=runtime('?preview=es-editions&filter=changed');assert.equal(changed.rows.get('detection-builder').hidden,false);
});
test('TAXII protocol evidence keeps the TIM Cloud authentication scope separate',()=>{
 const r=runtime('?preview=es-editions&release=8.8');
 const c=data.conflicts.find(row=>row.id==='taxii-protocol-scope');
 assert.equal(c.claims.length,3);
 assert.match(c.claims[0].text,/2\.0 and 2\.1/);
 assert.match(c.claims[0].text,/same page names TAXII 1\.0 and 1\.1/);
 assert.match(c.claims[1].text,/repeats TAXII 2\.0/);
 assert.match(c.claims[2].text,/TIM Cloud TAXII2 sources/);
 const start=r.html.indexOf('<div class="edition-report"');
 assert(r.html.slice(0,start).includes(c.meaning));
 assert(r.html.slice(start).includes(c.meaning));
 for(const id of c.claims.flatMap(claim=>claim.src))assert(r.html.slice(start).includes('id="report-ref-'+id+'"'));
});

test('print report keeps all evidence and tracks selected history independently of filters',()=>{
 const r=runtime('?preview=es-editions&filter=review&release=8.4');
 const report=r.html.slice(r.html.indexOf('<div class="edition-report"'));
 assert(report.includes('<article class="edition-report-body"'));
 assert.equal((report.match(/<tr>/g)||[]).length,22);
 for(const c of data.capabilities){assert(report.includes(c.name.replaceAll('&','&amp;')));if(c.flag)assert(report.includes(c.flag.replaceAll('&','&amp;')));}
 for(const key of Object.keys(data.sources))assert.equal((report.match(new RegExp('id="report-ref-'+key+'"','g'))||[]).length,1);
 assert(report.includes('<thead>'));assert(report.includes('Cisco Talos'));
 const release=r.elements.get('edition-history');release.value='8.7';release.listeners.change();
 assert(r.elements.get('edition-report-history').innerHTML.includes('Security MCP workflow tools'));
});

test('Connector Builder applies the 8.8 both-edition row while preserving the 8.7 conflict',()=>{
 const connector=data.capabilities.find(c=>c.id==='connector-builder');
 assert.equal(connector.ess.v,'yes');assert.equal(connector.prem.v,'yes');
 assert.match(connector.flag,/8\.8 agent table documents Essentials and Premier/);
 assert.match(connector.desc,/paired SOAR/);assert.match(connector.desc,/SOAR App: Edit and SOAR Asset: Edit/);
 const question=data.conflicts.find(q=>q.id==='connector-builder');
 assert.match(question.title,/in 8\.7/);assert.match(question.meaning,/8\.8 agent table/);assert.match(question.question,/target ES version/);
});

test('current Triage note stops asserting Essentials while retaining historical uncertainty in reports',()=>{
 const triage=data.capabilities.find(c=>c.id==='triage-agent');
 assert.equal(triage.ess.v,'no');
 assert.match(triage.flag,/separate Premier component/);
 assert.match(triage.flag,/historical/);
 const question=data.conflicts.find(c=>c.id==='triage-edition-88');
 assert.match(question.claims[0].text,/current.*Premier/);
 assert.match(question.meaning,/earlier.*Essentials/);
 const ai=JSON.parse(read('content/datasets/guidance.json')).aiAvailability.capabilities.find(c=>c.id==='ai-es-soc');
 assert.deepEqual(ai.editions,['premier']);
 assert.match(ai.qualification,/no longer assigns Triage to Essentials/);
 assert(!ai.qualification.includes('A separate 8.8 note assigns the Triage component to Essentials'));
 const r=runtime('?view=es-editions&filter=review&release=8.8');
 const html=r.snapshot();assert(html.includes(triage.flag));assert(html.includes(question.meaning));
 assert.match(html,/earlier explicit Essentials statement remains historical evidence/);
});

test('editions shares and navigation retain the optional theme',async()=>{
 const r=runtime('?view=es-editions&theme=cisco');
 assert(r.html.includes('href="/?theme=cisco"'));
 await r.elements.get('edition-copy').listeners.click();
 assert(r.copied.includes('view=es-editions'));assert(r.copied.includes('theme=cisco'));
 assert(r.html.includes('theme=cisco#edition-matrix-title'));
});

test('editions environment filters stay independent and survive sharing and print',async()=>{
 const r=runtime('?view=es-editions&csp=aws&region=us-gov-east-1&compliance=fr-h');
 assert.match(r.elements.get('edition-environment-report').innerHTML,/Conflicting guidance/);
 await r.elements.get('edition-copy').listeners.click();for(const v of ['csp=aws','region=us-gov-east-1','compliance=fr-h'])assert(r.copied.includes(v));
 const provider=r.elements.get('env-csp');provider.value='azure';provider.listeners.change();
 assert.equal(r.elements.get('env-region').value,'');assert.equal(r.elements.get('env-compliance').value,'fr-h');assert.match(r.elements.get('env-control-status').textContent,/Region cleared/);
 assert.match(r.elements.get('edition-environment-report').innerHTML,/not an unavailability/);
 r.elements.get('env-clear').listeners.click();assert.equal(r.elements.get('env-compliance').value,'');
 const invalid=runtime('?view=es-editions&csp=aws&csp=gcp');assert.equal(invalid.elements.get('edition-copy').disabled,true);
});

test('fresh ES HTML snapshot contains selected Cloud environment and source questions',()=>{
 const r=runtime('?view=es-editions&csp=aws&region=us-gov-east-1&compliance=fr-h&filter=review');
 const html=r.snapshot();assert.match(html,/Cloud environment/);assert.match(html,/Conflicting guidance/);assert.match(html,/us-gov-east-1|US East/);assert.match(html,/Environment sources/);assert.match(html,/all 21 capabilities/);assert.match(html,/Triage Agent/);assert.match(html,/AI Threat Graph Detection Agent/);
});

test('SOAR product entry works while the normal comparison scripts are still loading',()=>{
 const inputs=['soar','forwarders','es'].map(value=>({value,addEventListener(type,fn){this.change=fn;}})),location={search:'?theme=cisco',href:'https://versioncompass.com/?theme=cisco'};
 const document={querySelectorAll:()=>inputs,createElement:()=>({}),body:{appendChild(){}}};
 vm.runInNewContext(read('dist/site-router.js'),{document,URLSearchParams,window:{location,VersionCompassTheme:{href:u=>u+'&theme=cisco'}}});
 let stopped=false;inputs[0].change({stopImmediatePropagation(){stopped=true;}});assert(stopped);assert.equal(location.href,'?product=soar&theme=cisco');assert.equal(inputs[2].change,undefined);
});

test('Automation Builder keeps the documented global settings prerequisite in the screen and saved report', () => {
 const capability = data.capabilities.find(record => record.id === 'automation-builder');
 const prerequisite = 'a check that agents are turned on in the organization’s global AI settings';
 assert(capability.desc.includes(prerequisite));
 assert.match(capability.desc, /Cloud Platform 10\.1\+/);
 assert.match(capability.desc, /excludes FedRAMP SOAR stacks/);
 assert.equal(new URL(data.sources.automationTask.u).hash, '#before-you-begin-0');
 for (const search of ['?view=es-editions', '?preview=es-editions&theme=cisco&release=8.7']) {
  const report = runtime(search);
  assert(report.html.includes(prerequisite));
  assert(report.snapshot().includes(prerequisite));
 }
});

test('Cloud Connect guidance distinguishes the current install path from feature rollout and authorization',()=>{
 const note=data.notes.find(x=>x.id==='cloud-connect');
 assert.match(data.sources.cloudcxAgentic88.t,/Cloud Connect setup for the agentic SOC/);
 assert.match(note.details,/Platform 10\.4\+, ES 8\.8\+, Cloud Connect 2\.0\+ and Splunk AI Assistant 2\.4\+/);
 assert.match(note.details,/do not confirm installation, rollout, entitlement or regulated use/);
 assert.match(note.text,/Assistant for Security in both editions.*Agentic SOC under Premier/);
 assert.match(note.text,/Verify individual agent and pairing requirements separately/);
 const regional=data.notes.find(x=>x.id==='availability');
 assert.match(regional.text,/TIM as an extension.*on-premises use unavailable/);
 for(const id of ['cloudcx88','socTask88','saiaCloudConnected','saiaCloudConnect240']) assert(note.src.includes(id),id);
 assert.equal(data.sources.saiaCloudConnect240.reviewed,'2026-11-20');
 assert.match(data.sources.saiaCloudConnect240.u,/\/2\.4\.0\//);
 for(const q of ['?view=es-editions&theme=cisco','?view=es-editions']){
  const r=runtime(q),saved=r.snapshot();
  for(const text of [note.details,saved]){
   assert.match(text,/Check the 2\.4\.0 installer separately/);
   assert.match(text,/2\.3\.6 reference is historical and cannot verify 2\.4\.0/);
  }
  for(const text of [note.text,note.details,r.html,saved]){
   assert.doesNotMatch(text,/directly retrieved on November 20|establish the versioned installation chain|current SAIA 2\.4\.0 installer documents/i);
  }
  assert.match(saved,/Verify the separate Splunk AI Assistant installer/);
  assert.match(saved,/TIM as an extension.*on-premises use unavailable/);
  for(const id of ['socTask88','saiaCloudConnect240'])assert(saved.includes(data.sources[id].u));
 }
});

test('both Triage limit statements and their own citations survive screen and saved reports',()=>{
 for(const search of ['?view=es-editions','?preview=es-editions&theme=cisco&release=8.7']){
  const r=runtime(search),saved=r.snapshot();
  for(const html of [r.html,saved]){
   assert.match(html,/200 analyses/);
   assert.match(html,/20 (?:triage )?revisions/);
   assert.match(html,/first 10/);
   assert.match(html,/no rerun|no-rerun/);
   assert.match(html,/supported.*unresolved|behavior remains unresolved/i);
  }
  for(const id of ['socTask88','triageTask88','autonomousResponse88']) assert(saved.includes(data.sources[id].u),id);
 }
 assert.equal(data.sources.socTask.reviewed,'2026-10-27');
});
test('Guided Response keeps current CMP scope distinct from the historical Cloud task and 8.7 enhancement',()=>{
 const guided=data.capabilities.find(c=>c.id==='guided-response');
 assert.match(guided.desc,/8\.8.*Cloud and Cloud Connected CMP/);
 assert.match(guided.desc,/8\.6 task guide.*Cloud/);
 assert.match(guided.flag,/8\.7/);
 assert.match(guided.flag,/not.*CMP.*setup|CMP.*not.*certif/i);
 for(const theme of ['', '&theme=cisco']){
  const r=runtime('?view=es-editions&release=8.8'+theme);
  assert(r.html.includes(guided.desc));assert(r.snapshot().includes(guided.desc));
  assert(r.snapshot().includes(data.conflicts.find(c=>c.id==='guided-response').meaning));
 }
});

test('editing an unrelated environment field cannot clear an ambiguous experience or provider',async()=>{
 for(const [key,values,choice]of [['experience',['classic','victoria'],'victoria'],['csp',['aws','gcp'],'gcp']]){
  const raw='?view=es-editions&release=8.7&compliance=fr-h&'+values.map(v=>key+'='+v).join('&');
  const r=runtime(raw);
  const edit=(k,v)=>{const el=r.elements.get('env-'+k);el.value=v;el.listeners.change();};
  edit('compliance','fr-m');
  assert.equal(r.location.search,raw);
  assert.equal(r.elements.get('env-'+key).value,'unresolved');
  assert.equal(r.elements.get('edition-print').disabled,true);
  assert.equal(r.elements.get('edition-copy').disabled,true);
  assert.throws(()=>r.snapshot(),/environment/);
  await r.elements.get('edition-copy').listeners.click();assert.equal(r.copied,'');
  edit(key,choice);
  const query=new URLSearchParams(r.location.search);
  assert.equal(query.get('compliance'),'fr-m');assert.deepEqual(query.getAll(key),[choice]);
  assert.equal(r.elements.get('edition-print').disabled,false);
  assert.equal(r.elements.get('edition-copy').disabled,false);
 }
});
test('conflicting hosting selections survive unrelated or incompatible edits until resolved',()=>{
 const r=runtime('?view=es-editions&csp=azure&region=us-east-1');
 const edit=(k,v)=>{const el=r.elements.get('env-'+k);el.value=v;el.listeners.change();};
 edit('compliance','commercial');
 assert.equal(r.elements.get('env-csp').value,'azure');assert.equal(r.elements.get('env-region').value,'us-east-1');
 assert.throws(()=>r.snapshot(),/environment/);
 edit('csp','gcp');assert.throws(()=>r.snapshot(),/environment/);
 edit('csp','aws');
 const query=new URLSearchParams(r.location.search);
 assert.equal(query.get('region'),'us-east-1');assert.equal(query.get('csp'),'aws');assert.equal(query.get('compliance'),'commercial');
 assert.equal(r.elements.get('edition-print').disabled,false);
});
test('unsupported fields remain blocked independently until a selection or explicit clear',()=>{
 const r=runtime('?view=es-editions&csp=unknown-host&compliance=&experience=classic');
 const provider=r.elements.get('env-csp');provider.value='aws';provider.listeners.change();
 assert.throws(()=>r.snapshot(),/environment/);
 assert.equal(r.elements.get('env-compliance').value,'unresolved');
 assert.equal(r.elements.get('env-experience').value,'classic');
 r.elements.get('env-clear').listeners.click();
 assert.equal(r.elements.get('edition-print').disabled,false);assert.equal(r.elements.get('env-experience').value,'');
 assert(!r.location.search.includes('unknown-host'));
});
test('both repeated product orders require edition recovery and all environment fields survive',()=>{
 for(const products of ['es&product=itsi','itsi&product=es','es&product=es']){
  const raw='?view=es-editions&product='+products+'&region=us-east-1&csp=aws&experience=classic&experience=victoria&compliance=fr-h';
  const r=runtime(raw);
  assert.throws(()=>r.snapshot(),/selection/);
  const chooser=r.elements.get('edition-recover-history');chooser.value='8.7';chooser.listeners.change();
  r.elements.get('edition-recover-open').listeners.click();
  const after=new URLSearchParams(r.location.href.split('?')[1]);
  for(const k of ['region','csp','experience','compliance'])assert.deepEqual(after.getAll(k),new URLSearchParams(raw).getAll(k));
  assert.equal(after.has('product'),false);
 }
});

test('legacy searches filter locally while only explicit one-time copies carry search text',async()=>{
 const r=runtime('?view=es-editions&q=Guided&release=8.7&filter=review&theme=cisco&csp=aws');
 const q=r.elements.get('edition-search'),opt=r.elements.get('edition-share-search'),copy=r.elements.get('edition-copy').listeners.click;
 assert(r.html.includes('value="Guided"'));
 assert.equal([...r.rows.values()].filter(x=>!x.hidden).length,1);
 assert.equal(opt.disabled,false);
 const params=()=>new URL(r.copied).searchParams;
 const privateTerm='vc-private-927 & local / #candidate';
 function checkFilters(){
  for(const p of [params(),new URLSearchParams(r.location.search)]){
   for(const [key,value] of Object.entries({filter:'review',release:'8.7',theme:'cisco',csp:'aws'}))assert.equal(p.get(key),value);
   assert.equal(p.has('q'),false);
  }
 }
 await copy();checkFilters();
 opt.checked=true;q.value=privateTerm;q.listeners.input();assert.equal(opt.checked,false);
 await copy();checkFilters();
 opt.checked=true;opt.listeners.change();await copy();
 assert.equal(params().get('q'),privateTerm);assert.equal(opt.checked,false);
 assert.equal(new URLSearchParams(r.location.search).has('q'),false);
 assert(!r.snapshot().includes('vc-private-927'));
 await copy();checkFilters();
 q.value='';q.listeners.input();assert.equal(opt.disabled,true);
});
