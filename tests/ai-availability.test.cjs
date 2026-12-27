const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function model(){
 const c={window:{SPLUNK_DATA:{guidance:JSON.parse(fs.readFileSync('content/datasets/guidance.json'))},VersionCompassEnvironmentData:JSON.parse(fs.readFileSync('content/datasets/environment.json'))},URLSearchParams};
 vm.runInNewContext(fs.readFileSync('dist/ai-availability.js','utf8'),c);return c.window.VersionCompassAIAvailability;
}
function state(a,extra={}){return {...a.read('?view=ai-availability').state,...extra};}
function assess(a,id,extra={}){return a.assess(a.data().capabilities.find(r=>r.id===id),state(a,extra));}
test('AI catalog preserves named products, exact dependency floors and scoped dates',()=>{
 const a=model(),d=a.data();assert.equal(d.capabilities.length,10);
 const itsi=d.capabilities.find(r=>r.product==='itsi');assert.match(itsi.version,/ITSI 5\.0\+.*SAIA 2\.2\+.*MCP Server 1\.2\.1\+/);
 assert(d.capabilities.filter(r=>r.product==='es'&&r.id!=='ai-es-soc').every(r=>r.stage.includes('General Availability')));
 assert.match(d.capabilities.find(r=>r.id==='ai-es-soc').stage,/Autonomous Response Controlled Availability/);
 for(const r of d.capabilities){assert(r.requirements.length);assert(r.qualification);assert(r.verified);assert(r.scope.product===r.product);for(const id of r.src){const s=a.source(id);assert(s.section);assert(s.checked);assert(s.reviewed);assert.equal(new URL(s.url).hostname,'help.splunk.com');}}
 assert.equal(a.source('aiEsAgents88').reviewed,'2026-11-20');
 assert.equal(a.source('aiEsThreatGraph88').reviewed,'2026-11-20');
 assert.equal(a.source('aiEsSocTask87').reviewed,'2026-11-21');
 assert.equal(a.source('aiEsEditions').reviewed,'2026-11-20');
 assert.equal(a.source('aiEsRelease88').reviewed,'2026-11-20');
});

test('every capability and inherited assessment citation has a positive number and complete report target',()=>{
 const a=model(),d=a.data();
 const required=new Set(d.capabilities.flatMap(r=>r.src));
 for(const r of d.capabilities)for(const deployment of ['cloud','enterprise'])for(const compliance of ['commercial','fr-m','fr-h'])for(const id of a.assess(r,state(a,{deployment,compliance,edition:'premier',region:'us-east-1'})).src)required.add(id);
 for(const id of required){assert(d.sourceIds.includes(id),'Missing numbered AI directory source: '+id);assert(d.src.includes(id),'Missing catalog source mapping: '+id);}
 for(const mode of ['environment','compare']){
  const html=a.report(state(a,{mode}));assert(!/>\[0\]</.test(html),'Citation zero is invalid');
  for(const ref of html.matchAll(/href="#ai-ref-([^"]+)"/g))assert(html.includes('id="ai-ref-'+ref[1]+'"'),'Missing full-report citation target '+ref[1]);
 }
});

test('ES product GA and component release stages stay distinct in assessment and saved reports',()=>{
 const a=model(),s=state(a,{edition:'premier',region:'us-east-1'});
 for(const row of a.data().capabilities.filter(r=>r.product==='es')){
  const result=a.assess(row,s);
  assert(!result.detail.includes('ES 8.8 Controlled Availability'));
 }
 const report=a.report(s);
 assert(!report.includes('ES 8.8 Controlled Availability, entitlement'));
 assert.match(report,/Product 8.8 General Availability does not promote Autonomous Response/);
 assert.match(report,/Autonomous Response Controlled Availability/);
 assert.match(report,/alpha/);
 assert(!fs.readFileSync('dist/ai-availability-ui.js','utf8').includes('ES 8.8 Controlled Availability does not guarantee'));
});
test('Observability AI capabilities keep realm, rollout and metric limits scoped',()=>{
 const a=model(),d=a.data();assert(a.products.observability);assert.match(d.observabilityRealmConflict,/us3/);
 assert.equal(assess(a,'ai-observability-assistant',{region:'us-east-1'}).availability,'conditional');
 assert.equal(assess(a,'ai-observability-assistant',{region:'gcp-oregon'}).availability,'conditional');
 assert.equal(assess(a,'ai-observability-assistant',{region:'eu-south-1'}).availability,'not_established');
 assert.equal(assess(a,'ai-observability-assistant',{csp:'azure'}).availability,'not_established');
 assert.equal(assess(a,'ai-observability-assistant',{deployment:'enterprise'}).availability,'unavailable');
 assert.equal(assess(a,'ai-observability-rca',{compliance:'fr-m',region:'us-gov-east-1'}).availability,'unavailable');
 const r=d.capabilities.find(x=>x.id==='ai-observability-rca');assert(r.requirements.some(x=>/Custom metrics are not supported/i.test(x)));assert.match(r.qualification,/Kubernetes-related/);
 for(const id of ['aiObsAssistant','aiObsRca','aiObsServiceDetails','aiObsJulyRelease'])assert.equal(a.source(id).reviewed,'2026-10-24');
});
test('AI links preserve full context, comparison mode, version, theme, search and anchor',()=>{
 const a=model(),s=state(a,{aiProduct:'es',deployment:'enterprise',compliance:'fr-m',csp:'aws',region:'us-gov-east-1',edition:'premier',mode:'compare',aiVersion:'8.8',q:'SPL & detection',theme:'cisco'});
 const url=a.url(s,'#ai-results'),read=a.read(url.slice(url.indexOf('?'),url.indexOf('#')));
 assert.equal(read.errors.length,0);assert.equal(JSON.stringify(read.state),JSON.stringify(s));assert(url.endsWith('#ai-results'));
});
test('invalid, duplicate, foreign, empty or mismatched selections cannot silently become defaults',()=>{
 const a=model();
 for(const suffix of ['&view=about','&aiProduct=soar','&aiProduct=','&theme=','&deployment=other','&region=bad','&csp=aws&region=azure-ai-japan','&aiProduct=platform&aiVersion=8.8','&from=9.4','&q=a&q=b','&compliance=fr-m&compliance=fr-h','&mode=bad']){
  const query='?view=ai-availability'+suffix,r=a.read(query);assert(r.errors.length,query);assert.equal(r.original,query);
 }
});
test('SAIA known commercial service region is conditional; unlisted provider and regions stay unknown',()=>{
 const a=model();
 assert.equal(assess(a,'ai-saia-spl',{region:'us-east-1'}).availability,'conditional');
 assert.equal(assess(a,'ai-saia-spl',{csp:'gcp'}).availability,'not_established');
 const dublin=assess(a,'ai-saia-spl',{region:'eu-west-1'});
 assert.equal(dublin.availability,'conflicting');assert.match(dublin.detail,/overview lists AWS Dublin/);
 assert.match(dublin.detail,/Cloud installer omits Dublin/);
 assert(dublin.src.includes('aiSaiaAbout')&&dublin.src.includes('aiSaiaInstall'));
 const subagent=assess(a,'ai-itsi-subagent',{region:'eu-west-1'});
 assert.equal(subagent.availability,'not_established');assert.match(subagent.detail,/no separately documented Dublin rollout/);
 assert.equal(assess(a,'ai-saia-spl',{region:'azure-ai-us-east'}).availability,'conditional');
 assert.equal(assess(a,'ai-saia-spl',{region:'azure-virginia'}).availability,'not_established');
});
test('limited IL2 support is not generalized to Moderate or High and Agent Mode limitation remains explicit',()=>{
 const a=model();for(const compliance of ['fr-m','fr-h']){
  const r=assess(a,'ai-saia-agent',{compliance,region:'us-gov-east-1'});
  assert.equal(r.availability,'not_established');assert.equal(r.authorization,'not_established');assert.match(r.detail,/excludes Agent Mode/);
 }
});
test('ITSI integration never inherits a positive regional rollout from base SAIA',()=>{
 const a=model(),r=assess(a,'ai-itsi-subagent',{region:'us-east-1'});
 assert.equal(r.availability,'not_established');assert.match(r.detail,/ITSI subagent/);
});
test('Agent Mode uses its exact AWS feature list, independently of base SAIA and Azure runtime coverage',()=>{
 const a=model();
 for(const region of ['azure-ai-us-east','me-central-1']){
  assert.equal(assess(a,'ai-saia-spl',{region}).availability,'conditional');
  const result=assess(a,'ai-saia-agent',{region});assert.equal(result.availability,'not_established');assert(result.src.includes('aiSaiaAgentMode'));
 }
 assert.equal(assess(a,'ai-saia-agent',{csp:'azure'}).availability,'not_established');
 for(const region of ['us-east-1','eu-west-1'])assert.equal(assess(a,'ai-saia-agent',{region}).availability,'conditional');
 const record=a.data().capabilities.find(r=>r.id==='ai-saia-agent');
 assert(record.requirements.some(x=>/Model Runtime must be enabled/.test(x)));
 assert.match(record.runtime,/Data zone.*Global/);assert.match(record.qualification,/no-third-party.*external-processing/);
 delete a.data().agentModeRegions;
 assert.equal(assess(a,'ai-saia-agent',{region:'us-east-1'}).availability,'not_established');
});
test('current Enterprise Cloud Connected access restriction does not become a native Cloud restriction',()=>{
 const a=model(),enterprise=assess(a,'ai-saia-agent',{deployment:'enterprise',region:'us-east-1'});
 assert.equal(enterprise.availability,'not_established');assert.match(enterprise.detail,/2.2.0–2.3.6/);assert.match(enterprise.detail,/2.1.1 fallback lacks Agent Mode/);assert(enterprise.src.includes('aiSaiaKnownIssues'));
 assert.equal(assess(a,'ai-saia-agent',{deployment:'cloud',region:'us-east-1'}).availability,'conditional');
});
test('ES Cloud and CMP retain different Montreal and Calgary component exceptions',()=>{
 const a=model();
 assert.equal(assess(a,'ai-es-assistant',{region:'ca-central-1',edition:'premier'}).availability,'conditional');
 assert.equal(assess(a,'ai-es-assistant',{region:'ca-central-1',edition:'premier',deployment:'enterprise'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-assistant',{region:'ca-west-1',edition:'premier'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-assistant',{region:'ca-west-1',edition:'premier',deployment:'enterprise'}).availability,'conditional');
});
test('current ES assistant regions remove stale Milan and Sao Paulo exclusions without granting authorization',()=>{
 const a=model();
 for(const region of ['eu-south-1','sa-east-1']){
  for(const edition of ['essentials','premier']){
   const selected=state(a,{aiProduct:'es',region,edition});
   for(const id of ['ai-es-assistant','ai-es-sop']){
    const result=assess(a,id,{region,edition});
    assert.equal(result.availability,'conditional');
    assert.equal(result.authorization,'not_established');
   }
   assert.match(a.report(selected),/Regional evidence matches/);
  }
  assert.equal(assess(a,'ai-es-assistant',{region,edition:'premier',deployment:'enterprise'}).availability,'conditional');
  assert.equal(assess(a,'ai-es-assistant',{region,edition:'essentials',deployment:'enterprise'}).availability,'not_established');
  assert.equal(assess(a,'ai-es-detection',{region,edition:'premier',deployment:'enterprise'}).availability,'not_established');
  assert.equal(assess(a,'ai-es-assistant',{region,edition:'premier',compliance:'fr-h'}).availability,'not_established');
 }
});
test('ES component and prerequisite differences prevent broad AI availability claims',()=>{
 const a=model(),s={region:'ca-west-1',edition:'premier'};
 assert.equal(assess(a,'ai-es-assistant',s).availability,'unavailable');
 assert.equal(assess(a,'ai-es-detection',s).availability,'unavailable');
 assert.equal(assess(a,'ai-es-sop',s).availability,'unavailable');
 assert.equal(assess(a,'ai-es-sop',{deployment:'enterprise'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-soc',{edition:'essentials'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-threat-graph',{edition:'essentials'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-threat-graph',{deployment:'enterprise',edition:'premier'}).availability,'unavailable');
 const threat=assess(a,'ai-es-threat-graph',{edition:'premier'});assert.equal(threat.availability,'conditional');assert.match(threat.detail,/representative enablement/);
 const soc=a.data().capabilities.find(x=>x.id==='ai-es-soc');assert.equal(soc.verified,'2026-11-21');assert(soc.requirements.some(x=>/200 analyses.*20 triage revisions.*first 10.*approximately 200.*frontier models/i.test(x)));assert(soc.requirements.some(x=>/current SAIA 2\.4\.0 installer documents.*Cloud Connect app path/i.test(x)));assert.match(soc.qualification,/es_soar_integration_user_role/);assert.match(soc.qualification,/Cloud-only availability cell conflicts with a CMP compatibility bullet/);
 const detection=a.data().capabilities.find(x=>x.id==='ai-es-detection');assert.equal(detection.verified,'2026-11-20');assert(detection.requirements.some(x=>/current SAIA 2\.4\.0 installer adds.*paid-license/i.test(x)));
});
test('ES GovCloud Cloud exclusion does not become CMP or universal offering authorization',()=>{
 const a=model();assert.equal(assess(a,'ai-es-assistant',{region:'us-gov-east-1',compliance:'fr-m'}).availability,'unavailable');
 const cmp=assess(a,'ai-es-assistant',{region:'us-gov-east-1',compliance:'fr-m',deployment:'enterprise',edition:'premier'});
 assert.equal(cmp.availability,'not_established');assert.equal(cmp.authorization,'not_established');
 assert.equal(assess(a,'ai-es-assistant',{region:'us-east-1',compliance:'fr-h'}).availability,'not_established');
});
test('ES provider exclusion remains a Cloud rule and Essentials uses its own regional evidence',()=>{
 const a=model();
 assert.equal(assess(a,'ai-es-assistant',{csp:'azure'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-assistant',{csp:'azure',deployment:'enterprise',edition:'premier'}).availability,'not_established');
 assert.equal(assess(a,'ai-es-assistant',{region:'us-east-1',edition:'essentials'}).availability,'conditional');
 assert.equal(assess(a,'ai-es-assistant',{region:'eu-north-1',edition:'essentials'}).availability,'unavailable');
 assert.equal(assess(a,'ai-es-assistant',{region:'eu-north-1',edition:'premier'}).availability,'not_established');
 assert.equal(assess(a,'ai-es-detection',{region:'eu-south-1',edition:'essentials'}).availability,'conditional');
 assert.equal(assess(a,'ai-es-sop',{region:'eu-south-1',edition:'essentials'}).availability,'conditional');
 assert.equal(assess(a,'ai-es-assistant',{region:'ca-west-1',edition:'essentials'}).availability,'unavailable');
});
test('filtering, comparison and complete selected report share the same evidence and escape search',()=>{
 const a=model(),s=state(a,{aiProduct:'platform',mode:'compare',q:'<script>bad()</script>'});
 assert.equal(a.matching(s).length,0);const empty=a.report(s);assert(!empty.includes('<script>'));assert(!empty.includes('&lt;script&gt;'));assert(!empty.includes('bad()'));assert(empty.includes('Search text omitted'));
 const selected=state(a,{aiProduct:'itsi',aiVersion:'5.0',mode:'compare'}),rows=a.matching(selected),report=a.report(selected);
 assert.equal(rows.length,1);assert(report.includes('Environment comparison'));assert(report.includes('ITSI 5.0+'));assert(!report.includes('<h3>ES ·'));
 for(const id of a.data().sourceIds)assert(report.includes('id="ai-ref-'+id+'"'));
 assert(report.includes('Not an authorization matrix'));
});
test('bounded model is deterministic, read-only and covers valid filter intersections',()=>{
 const a=model(),before=JSON.stringify(a.data()),ids=['all',...a.regions().map(r=>r.id)];
 for(const r of a.data().capabilities)for(const deployment of Object.keys(a.deployments))for(const compliance of Object.keys(a.regimes))for(const edition of Object.keys(a.editions))for(const region of ids){
  const result=a.assess(r,state(a,{deployment,compliance,edition,region}));assert(a.statuses[result.availability]);assert.equal(result.authorization,'not_established');
 }
 assert.equal(JSON.stringify(a.data()),before);
});
test('AI route loads bounded assets and no new browser agent tools',()=>{
 const loaded=[],main={},head=[],c={window:{location:{search:'?view=ai-availability'}},URLSearchParams,document:{querySelector:()=>main,querySelectorAll:()=>[],createElement:()=>({}),head:{appendChild:e=>head.push(e)},body:{appendChild:e=>{loaded.push(e.src);e.onload();}}}};
 vm.runInNewContext(fs.readFileSync('dist/site-router.js','utf8'),c);assert(loaded.includes('ai-availability-ui.js'));assert(loaded.includes('environment-data.js'));assert(!loaded.includes('app.js'));assert(!loaded.includes('webmcp.js'));assert(head.some(e=>e.href==='ai-availability.css'));
});
test('shared print footer and Cisco environment evidence use route-neutral readable styling',()=>{
 const editions=fs.readFileSync('dist/editions.css','utf8'),cisco=fs.readFileSync('dist/theme-cisco.css','utf8');
 assert(editions.includes('Version Compass · Independent public-source report'));
 assert(!editions.includes('Version Compass · Independent ES editions review'));
 assert.match(cisco,/\.theme-cisco \.edition-report \.env-record a[^}]*color:#8bb9ff!important/);
 assert.match(cisco,/\.theme-cisco \.edition-report \.env-evidence[^}]*color:#bac7df!important/);
});

test('Essentials CMP keeps its regional result unknown after edition overview clarification',()=>{
 const a=model();
 const r=assess(a,'ai-es-assistant',{region:'ca-west-1',edition:'essentials',deployment:'enterprise'});
 assert.equal(r.availability,'not_established');
 assert.equal(r.authorization,'not_established');
 assert.match(r.detail,/overview lists Security AI Assistant with Cloud Connect for Essentials/);
 assert.match(r.detail,/does not establish this edition and region combination/);
 assert(r.src.includes('aiEsEditions')&&r.src.includes('aiEsRegions88'));
});
