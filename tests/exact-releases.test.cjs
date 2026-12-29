const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const a=require('../dist/exact-releases.js'),d=require('../content/datasets/guidance.json'),seed=d.exactReleases,day='2026-11-02';
const clone=()=>structuredClone(seed),id=(v,c='enterprise')=>'splunk:'+c+':'+v;
const compare=(from,to,component='enterprise',g=seed,extra={})=>a.compare(g,d.sources,{from:id(from,component),to:id(to,component),asOf:day,...extra});
function routeFixture(){const g=clone();g.releases.push({id:id('10.4.1','universal-forwarder'),product:'splunk',component:'universal-forwarder',branch:'enterprise-10.4',version:'10.4.1',src:['exactUF']});return g;}
const row=(s,entity)=>s.rows.find(r=>r.entity===entity);
test('canonical graph has stable product/component identities and bounded official evidence',()=>{assert.equal(a.validate(seed,d.sources),true);assert(seed.branches.some(b=>b.id==="enterprise-10.6"));for(const r of seed.releases)assert.equal(r.id,a.key(r));});
test('exact four-component versions retain identity and never round unlisted inputs',()=>{assert.deepEqual(a.version('9.4.0.1'),[9,4,0,1]);assert(a.order('9.4.0.1','9.4.0')>0);assert.notEqual(id('9.4.0.0'),id('9.4.0'));for(const v of ['9.4','9.04.1','9.4.1.','9.4.1.2.3','latest','9.4.-1'])assert.throws(()=>a.version(v));assert.throws(()=>compare('9.4.0.1','9.4.16'),/outside/);const g=clone(),r={...g.releases[0],id:id('9.4.0.1'),version:'9.4.0.1'};g.releases.push(r);assert.equal(a.snapshot(g,d.sources,r.id,day).release.version,'9.4.0.1');});
test('same-line security fix and cross-line older-branch remediation derive endpoint states',()=>{const r=compare('9.4.15','9.4.16');assert.equal(row(r.from,'CVE-2026-76288').status,'affected');assert.equal(row(r.to,'CVE-2026-76288').status,'fixed');const cross=compare('9.4.16','10.4.3');assert.equal(row(cross.from,'CVE-2026-76288').status,'fixed');assert.equal(row(cross.to,'CVE-2026-76288').status,'affected');assert.equal(seed.relationships.find(e=>e.type==='backport-of').qualification.includes('not source-code ancestry'),true);});
test('UF regression/fix never becomes Enterprise package evidence or vice versa',()=>{const r=compare('10.4.2','10.4.3','universal-forwarder');assert.equal(row(r.from,'uf-useack').status,'affected');assert.equal(row(r.to,'uf-useack').status,'fixed');assert.equal(row(r.to,'CVE-2026-76288').status,'unknown');assert.equal(row(compare('10.4.2','10.4.3').to,'uf-useack').status,'unknown');assert.match(row(r.from,'uf-useack').claims[0].qualification,/Receiving component/);});
test('capability change and documentation correction have distinct event identities',()=>{const r=compare('9.4.2','9.4.8');assert.equal(row(r.from,'filter-type').status,'blacklist-default');assert.equal(row(r.to,'filter-type').status,'whitelist-default');assert(r.intervalEvents.some(e=>e.id==='event-filter-after'));assert(!r.intervalEvents.some(e=>e.type==='documentation-correction'));const html=compare('9.4.0','10.4.0');assert.equal(row(html.to,'html-dashboards').status,'removed');assert.equal(row(html.to,'tls13').status,'available');});
test('two scoped published TLS statements remain conflicting without latest-wins selection',()=>{const r=compare('9.4.0','10.4.0');const tls=row(r.to,'legacy-tls');assert.equal(tls.status,'conflicting');assert.deepEqual(tls.claims.map(c=>c.state).sort(),['available-for-migration','removed']);assert.equal(tls.claims.length,2);});
test('unknown applicability, missing assessments, and staleness stay explicit',()=>{const r=compare('10.4.0','10.4.1');assert.equal(row(r.to,'tls13').status,'unknown');const old=a.snapshot(seed,d.sources,id('10.4.0'),'2026-11-01');assert(old.rows.every(r=>r.status==='unknown'));const later=a.snapshot(seed,d.sources,id('10.4.0'),'2026-12-03');assert.equal(row(later,'legacy-tls').status,'conflicting');assert.equal(row(later,'legacy-tls').freshness,'stale');assert.equal(row(later,'legacy-tls').claims[0].assessment.date,day);});
test('release intervals never certify upgrade edges or route changes',()=>{const r=compare('10.4.1','10.4.3','universal-forwarder',routeFixture());assert.equal(r.path.status,'unknown');assert.equal(r.path.events.length,0);assert.equal(r.intervalEvents.filter(e=>['regression','fix'].includes(e.type)).length,2);assert.throws(()=>compare('10.4.1','10.4.3','universal-forwarder',routeFixture(),{route:[id('10.4.1','universal-forwarder'),id('10.4.3','universal-forwarder')]}),/Unsupported/);});
test('an explicitly evidenced test route can encounter a regression absent as a target problem',()=>{const g=routeFixture(),c='universal-forwarder',nodes=['10.4.1','10.4.2','10.4.3'].map(v=>id(v,c));for(let i=1;i<nodes.length;i++)g.relationships.push({id:'test-edge-'+i,type:'supported-upgrade',assessed:day,from:nodes[i-1],to:nodes[i],src:['exactUF'],qualification:'Synthetic edge for evaluator test only; not vendor upgrade evidence.'});const r=compare('10.4.1','10.4.3',c,g,{route:nodes});assert.equal(r.path.events.length,2);assert.equal(row(r.to,'uf-useack').status,'fixed');assert.throws(()=>compare('10.4.1','10.4.3',c,g,{route:[...nodes,nodes[0],nodes[2]]}),/cyclic/);});
test('no cross-component, equal, downgrade, malformed date, or unknown-field comparisons',()=>{assert.throws(()=>a.compare(seed,d.sources,{from:id('10.4.2'),to:id('10.4.3','universal-forwarder'),asOf:day}),/same product/);for(const [x,y]of [['10.4.3','10.4.2'],['10.4.3','10.4.3']])assert.throws(()=>compare(x,y),/later distinct/);assert.throws(()=>compare('9.4.15','9.4.16','enterprise',seed,{asOf:'2026-02-30'}),/date/);assert.throws(()=>compare('9.4.15','9.4.16','enterprise',seed,{customer:'secret'}),/Unknown/);});
test('URL reader rejects ambiguous or foreign contexts and preserves all exact values',()=>{for(const q of ['view=exact-releases&from=','view=exact-releases&to=','view=exact-releases&component=','view=exact-releases&asOf=','view=exact-releases&from=9.4.15&from=9.4.16','view=exact-releases&platform=cloud','view=exact-releases&component=heavy-forwarder','view=exact-releases&from=9.4.0.1','view=exact-releases&theme=other'])assert(a.read('?'+q,seed).errors.length);const s={component:'enterprise',from:'9.4.15',to:'9.4.16',asOf:day,theme:'cisco'};assert.deepEqual(a.read(a.url(s).slice(1),seed).state,s);});
test('graph guards duplicates, dangling references, cycles, ambiguous histories and unsafe evidence',()=>{let g=clone();g.releases.push(g.releases[0]);assert.throws(()=>a.validate(g,d.sources),/Duplicate/);g=clone();g.events[0].release='missing';assert.throws(()=>a.validate(g,d.sources),/Invalid change/);g=clone();g.claims[0].assessments.push({...g.claims[0].assessments[0]});assert.throws(()=>a.validate(g,d.sources),/ambiguous/);g=clone();for(const [from,to]of [['tls-retained','tls-removed'],['tls-removed','tls-retained']])g.relationships.push({id:'cycle-'+from,type:'supersedes',assessed:day,from,to,src:['exact104']});assert.throws(()=>a.validate(g,d.sources),/Cycle/);const sources=structuredClone(d.sources);sources.exact104.url='https://private.example/';assert.throws(()=>a.validate(seed,sources),/public scoped/);});
test('explicit supersession preserves historical claims and does not rewrite prior as-of snapshots',()=>{const g=clone(),c=g.claims.find(c=>c.id==='tls-removed');c.assessments[0].date='2026-11-03';g.relationships.push({id:'test-supersession',type:'supersedes',assessed:day,from:'tls-removed',to:'tls-retained',src:['exactUpgrade']});assert.equal(row(a.snapshot(g,d.sources,id('10.4.0'),day),'legacy-tls').status,'available-for-migration');const current=row(a.snapshot(g,d.sources,id('10.4.0'),'2026-11-03'),'legacy-tls');assert.equal(current.status,'removed');assert.equal(current.history.length,2);});
test('explicit inheritance retains upstream verification date and cannot cross components',()=>{const g=clone(),original=g.claims.find(c=>c.id==='filter-after'),child=structuredClone(original);child.id='test-inherited';child.scope={...child.scope,versions:['9.4.16']};delete child.scope.from;delete child.scope.through;child.assessments[0].date='2026-11-20';g.claims.push(child);g.events.push({id:'event-inherited',type:'assessment',release:id('9.4.16'),claims:[child.id],softwareChange:false});g.relationships.push({id:'inherit-test',type:'inherits',assessed:day,from:child.id,to:original.id,src:['exact94'],qualification:'Explicit bounded propagation test'});const r=row(a.snapshot(g,d.sources,id('9.4.16'),'2026-12-03'),'filter-type');assert.equal(r.freshness,'stale');assert.equal(r.claims.find(c=>c.id===child.id).assessment.verificationDate,day);g.relationships.at(-1).to='uf-fixed';assert.throws(()=>a.validate(g,d.sources),/Cross-scope/);});
test('withdrawn assessment history is retained and snapshots never mutate canonical facts',()=>{const g=clone(),before=JSON.stringify(g);compare('9.4.15','10.4.4','enterprise',g);assert.equal(JSON.stringify(g),before);const c=g.claims.find(c=>c.id==='tls-retained');c.assessments.push({...c.assessments[0],date:'2026-11-03',status:'withdrawn'});const r=row(a.snapshot(g,d.sources,id('10.4.0'),'2026-11-03'),'legacy-tls');assert.equal(r.status,'removed');assert.equal(r.history.length,2);assert.equal(r.history.find(c=>c.id==='tls-retained').assessments.length,2);});
test('rendered report traces both conflicting claims, scope, unknowns and correction dates',()=>{const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d}};vm.runInNewContext(fs.readFileSync('dist/exact-releases-view.js','utf8'),{window:root});const html=root.VersionCompassExactView.report(compare('9.4.0','10.4.0'));for(const value of ['conflicting','available-for-migration','about-upgrading-to-10.4-read-this-first','unknown','9.4.3','9.4.8','No exact supported upgrade route'])assert(html.includes(value),value);assert(!html.includes('undefined'));});
test('additive WebMCP uses the same evaluator, rejects writes, cleans up and tolerates missing support',async()=>{let registered,signal;const handlers={};const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d},document:{modelContext:{registerTool(tool,options){registered=tool;signal=options.signal;}}},addEventListener(name,fn){handlers[name]=fn;}};const code=fs.readFileSync('dist/exact-releases-webmcp.js','utf8');vm.runInNewContext(code,{window:root,AbortController});assert.equal(registered.name,'versioncompass_compare_exact_releases');assert.equal(registered.annotations.readOnlyHint,true);const input={from:id('9.4.15'),to:id('9.4.16'),asOf:day};assert.equal(JSON.stringify(registered.execute(input).report),JSON.stringify(a.compare(seed,d.sources,input)));assert.equal(registered.execute({...input,write:true}).ok,false);handlers.pagehide();assert.equal(signal.aborted,true);handlers.pageshow();assert.equal(signal.aborted,false);delete root.document.modelContext;assert.doesNotThrow(()=>vm.runInNewContext(code,{window:root,AbortController}));});

test('as-of knowledge cannot leak future assessed events into a historical comparison',()=>{const r=compare('9.4.0','10.4.0','enterprise',seed,{asOf:'2026-11-01'});assert.equal(r.intervalEvents.length,0);assert(r.to.rows.every(r=>r.status==='unknown'));});

function view(guidance){
 const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance}};
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-view.js','utf8'),{window:root});
 return root.VersionCompassExactView;
}
function fixtureReport(g,sources,asOf){return a.compare(g,sources,{from:id('9.4.2'),to:id('9.4.8'),asOf});}

test('historical renderer selects dated citations rather than the last assessment in the array',()=>{
 const g=clone(),c=g.claims.find(c=>c.id==='filter-after'),sources={...d.sources,fixtureFuture:{title:'FUTURE ASSESSMENT SOURCE',url:'https://help.splunk.com/fixture-future-assessment'}};
 c.assessments.push({...c.assessments[0],id:'fixture-future-assessment',date:'2026-11-05',src:['fixtureFuture'],section:'FUTURE SECTION'});
 const guidance={...d,sources,exactReleases:g},v=view(guidance),before=JSON.stringify(g);
 const historical=fixtureReport(g,sources,day),html=v.report(historical),historicalTimeline=v.timeline(historical);
 assert(v.timeline(historical).includes(d.sources.exact94.url));
 assert(!html.includes(sources.fixtureFuture.url));assert(!html.includes('FUTURE SECTION'));
 assert(!v.corrections(historical).includes('2026-11-05'));
 const later=fixtureReport(g,sources,'2026-11-06');
 assert(v.timeline(later).includes(sources.fixtureFuture.url));assert(v.corrections(later).includes('FUTURE SECTION'));
 c.assessments.reverse();
 assert.equal(v.timeline(fixtureReport(g,sources,day)),historicalTimeline);
 assert(v.timeline(fixtureReport(g,sources,'2026-11-06')).includes(sources.fixtureFuture.url));
 c.assessments.reverse();assert.equal(JSON.stringify(g),before);
});

test('withdrawal removes current correction assertions while earlier reports and history remain intact',()=>{
 const g=clone(),c=g.claims.find(c=>c.id==='filter-after');
 c.assessments.push({...c.assessments[0],id:'fixture-withdrawal',date:'2026-11-03',status:'withdrawn',reason:'Synthetic withdrawal for renderer regression test.'});
 c.assessments.push({...c.assessments[0],id:'fixture-later-reassessment',date:'2026-11-05'});
 const v=view({...d,exactReleases:g}),before=JSON.stringify(g);
 const historical=fixtureReport(g,d.sources,day),withdrawn=fixtureReport(g,d.sources,'2026-11-04');
 assert(v.corrections(historical).includes(c.text));
 assert.equal(row(withdrawn.to,'filter-type').status,'unknown');
 assert(!v.corrections(withdrawn).includes(c.text));assert(!v.corrections(withdrawn).includes('9.4.8 / enterprise'));
 assert(!v.timeline(withdrawn).includes(c.text));assert(!v.report(withdrawn).includes(c.text));
 assert(v.corrections(fixtureReport(g,d.sources,'2026-11-06')).includes(c.text));
 assert.equal(row(withdrawn.to,'filter-type').history.find(h=>h.id===c.id).assessments.length,3);
 assert.equal(JSON.stringify(g),before);
});

test('one supported event claim cannot cause a withdrawn sibling conclusion to be rendered',()=>{
 const g=clone(),c=g.claims.find(c=>c.id==='filter-after'),supported=structuredClone(c);
 c.assessments.push({...c.assessments[0],id:'fixture-sibling-withdrawal',date:'2026-11-03',status:'withdrawn'});
 supported.id='fixture-supported-correction';supported.text='INDEPENDENT SUPPORTED CORRECTION';
 supported.assessments=[{...supported.assessments[0],id:'fixture-sibling-supported',date:'2026-11-03'}];g.claims.push(supported);
 const event=g.events.find(e=>e.id==='event-filter-docs');event.claims.push(supported.id);
 const r=fixtureReport(g,d.sources,'2026-11-03'),html=view({...d,exactReleases:g}).corrections(r);
 assert.deepEqual(r.documentationCorrections[0].claims,[supported.id]);
 assert(!('detail' in r.documentationCorrections[0]));
 assert(!JSON.stringify(r.documentationCorrections).includes('fixture-sibling-withdrawal'));
 assert(!JSON.stringify(r.documentationCorrections).includes('"assessments"'));
 assert(html.includes(supported.text));assert(!html.includes(c.text));assert(!html.includes('Claim filter-after'));
 assert(!html.includes(event.detail));assert(html.includes('Some event claims are not supported'));
});

test('documentation corrections match the selected component and endpoint branches',()=>{
 const v=view(d);
 assert(!v.corrections(compare('10.4.2','10.4.3','universal-forwarder')).includes('9.4.8 / enterprise'));
 assert(!v.corrections(compare('10.4.2','10.4.3')).includes('9.4.8 / enterprise'));
 assert(v.corrections(compare('9.4.2','9.4.8')).includes('9.4.8 / enterprise'));
 assert(v.corrections(compare('9.4.16','10.4.3')).includes('9.4.8 / enterprise'));
});

test('decision summary answers the default upgrade, cites the narrow change and does not equate missing evidence',()=>{
 const r=compare('9.4.15','10.4.4','enterprise',seed,{asOf:'2026-12-05'}), v=view(d);
 const bothUnknown=r.rows.find(x=>x.entity==='html-dashboards');
 const onlySource=r.rows.find(x=>x.entity==='filter-type');
 assert.equal(bothUnknown.net,'exact difference not established');
 assert.equal(onlySource.net,'exact difference not established');
 const html=v.decision(r);
 assert.match(html,/1 documented difference/);
 assert.match(html,/0 matching assessed states/);
 assert.match(html,/7 unresolved topics/);
 assert.match(html,/affected → fixed/);
 assert.match(html,/Splunk Web/);
 assert.match(html,/svd-2026-1007/i);
 assert.match(html,/6 catalog topics have no exact evidence for either release/);
 assert.match(html,/Review overdue/);
 assert.match(html,/Not verified for this exact pair/);
 assert.match(v.report(r),/At a glance/);
});
test('decision summary does not count a source conflict or one-sided scope as a documented difference',()=>{
 const r=compare('9.4.0','10.4.0'), html=view(d).decision(r);
 assert.equal(r.rows.find(x=>x.entity==='legacy-tls').net,'exact difference not established');
 assert.match(html,/1 documented difference/);
 assert.match(html,/HTML dashboard support.*deprecated → removed/);
 assert.match(html,/TLS 1\.0 \/ 1\.1 migration availability \(No exact evidence → conflicting\)/);
 assert.match(html,/TLS 1\.3 support \(No exact evidence → available\)/);
});
test('decision summary handles no-evidence dates and component-specific fallback without substitution',()=>{
 const r=compare('10.4.2','10.4.3','universal-forwarder',seed,{asOf:'2026-11-01'}),v=view(d);
 const html=v.decision(r,{theme:'cisco'});
 assert.match(html,/No difference was established/);
 assert.match(html,/does not mean the releases are identical/);
 assert.match(html,/product=forwarders&amp;type=uf&amp;theme=cisco/);
 assert.doesNotMatch(html,/from=|to=/);
});

test('Enterprise 10.6 cohort compares two exact, dated KV Store defaults without implying a route',()=>{
 const date={asOf:'2026-12-06'};
 const cross=compare('10.4.4','10.6.2.5','enterprise',seed,date);
 const ids=['kvstore-default-type','kvstore-startup-migration'];
 assert.deepEqual(cross.rows.filter(r=>ids.includes(r.entity)).map(r=>[r.entity,r.from.status,r.to.status,r.net]),[
  [ids[0],'local','cohosted','different assessed state'],
  [ids[1],'automatic-migration-disabled','automatic-migration-enabled','different assessed state']]);
 assert.equal(cross.path.status,'unknown');
 assert.match(view(d).report(cross),/more than 50% free disk/);
 assert.match(view(d).report(cross),/10\.6\.2-configuration-file-reference\/server\.conf/);
 for(const pair of [['10.6.0.5','10.6.1.1'],['10.6.1.1','10.6.2.5']]){
  const r=compare(...pair,'enterprise',seed,date);
  assert(r.rows.filter(x=>ids.includes(x.entity)).every(x=>x.net==='same assessed state'));
  assert(!r.intervalEvents.some(x=>x.id.includes('kvstore')));
 }
 const historical=compare('10.4.4','10.6.2.5','enterprise',seed,{asOf:'2026-12-05'});
 assert(historical.rows.filter(r=>ids.includes(r.entity)).every(r=>r.net==='exact difference not established'));
 const r=compare('10.4.3','10.6.2.5','enterprise',seed,date);
 assert(r.rows.filter(x=>ids.includes(x.entity)).every(x=>x.from.status==='unknown'));
 assert.throws(()=>compare('10.4.2','10.6.2.5','universal-forwarder',seed,date),/outside/);
 assert.throws(()=>compare('10.4.4','10.6.2','enterprise',seed,date),/outside/);
});

test('UF 10.6 packages compare the acknowledgement default without establishing patch behavior',()=>{
 const current={asOf:'2026-12-07'};
 const r=compare('10.6.0.5','10.6.1.1','universal-forwarder',seed,current);
 const scoped=r.rows.find(x=>x.entity==='uf-useack-default');
 assert.equal(scoped.from.status,'disabled-by-default');
 assert.equal(scoped.to.status,'disabled-by-default');
 assert.equal(scoped.net,'same assessed state');
 assert.equal(r.rows.find(x=>x.entity==='uf-useack').to.status,'unknown');
 assert.equal(r.path.status,'unknown');
 assert.equal(row(compare('10.6.0.5','10.6.1.1','universal-forwarder',seed,{asOf:'2026-12-06'}).to,'uf-useack-default').status,'unknown');
 const enterprise=compare('10.6.0.5','10.6.1.1','enterprise',seed,current);
 assert(!row(enterprise.to,'uf-useack-default'));
 const html=view(d).report(r);
 assert.match(html,/pipeline blockage/);
 assert.match(html,/Exact patch behavior and a direct upgrade path have not been verified/);
 assert.match(html,/Not verified for this exact pair/);
});
test('carry the disputed TLS qualification through intervals and keep documentation changes separate',()=>{
 const ctx={window:{VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d}}};
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-view.js','utf8'),ctx);
 const v=ctx.window.VersionCompassExactView;
 const r=compare('9.4.15','10.4.4');
 assert.match(v.timeline(r),/conflicts with the 10.4/);
 const c=compare('9.4.2','9.4.8');
 assert(c.documentationCorrections.some(x=>x.id==='event-filter-docs'&&x.evidence.length));
 assert(!c.intervalEvents.some(x=>x.id==='event-filter-docs'));
 let tool;
 Object.assign(ctx.window,{addEventListener(){},document:{modelContext:{registerTool(r){tool=r;}}}});
 ctx.AbortController=AbortController;
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-webmcp.js','utf8'),ctx);
 const x=tool.execute({from:id('10.6.0.5','universal-forwarder'),to:id('10.6.1.1','universal-forwarder'),asOf:'2026-12-22'});
 assert(x.ok);
 for(const key of ['uf106FamilyAck','ufOutputs10605','ufOutputs10611']){
   assert.equal(x.sources[key].url,d.sources[key].url);
   assert(v.directory().includes(d.sources[key].url));
 }
});

test('first recorded observations are not release changes',()=>{
 for(const id of ['event-filter-before','event-html-deprecated']){
  const e=seed.events.find(e=>e.id===id);assert.equal(e.type,'assessment');assert.equal(e.softwareChange,false);
 }
 assert.match(seed.claims.find(c=>c.id==='html-deprecated').qualification,/8\.2\.0/);
 assert.doesNotMatch(seed.claims.find(c=>c.id==='uf-fixed').qualification,/outside the exact UF catalog/);
});
test('matching startup defaults retain the ITSI warning without backdating evidence',()=>{
 const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d}};
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-view.js','utf8'),{window:root,globalThis:root});
 for(const to of ['10.6.1.1','10.6.2.5']){
  const summary=asOf=>root.VersionCompassExactView.decision(compare('10.6.0.5',to,'enterprise',seed,{asOf}));
  assert.match(summary('2026-12-23'),/ITSI 5\.0\.x or earlier, postpone/);
  assert.doesNotMatch(summary('2026-11-01'),/ITSI 5\.0\.x or earlier/);
 }
});
test('the historical source directory observes the same cutoff as the selected claims',()=>{
 const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d}};
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-view.js','utf8'),{window:root});
 for(const asOf of ['2026-11-01','2026-11-02','2026-12-05','2026-12-06','2026-12-07']){
   const html=root.VersionCompassExactView.directory(asOf);
   const all=Object.entries(d.sources).filter(([k])=>k.startsWith('exact')||['uf106FamilyAck','ufOutputs10605','ufOutputs10611'].includes(k));
   const expected=all.filter(([,s])=>s.checked<=asOf&&s.reviewed<=asOf);
   assert.equal((html.match(/<li>/g)||[]).length,expected.length);
   for(const [,s]of expected)assert(html.includes(a.esc(s.section)));
 }
});

test('Older-branch events carry bounded evidence in the read-only tool',()=>{
 let tool;
 const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance:d},document:{modelContext:{registerTool(t){tool=t;}}},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('dist/exact-releases-webmcp.js','utf8'),{window:root,AbortController});
 const q={from:id('9.4.15'),to:id('9.4.16'),asOf:day};
 const expected=seed.relationships.find(e=>e.type==='backport-of').qualification;
 const event=r=>r.intervalEvents.find(e=>e.type==='backport');
 const r=tool.execute(q);
 assert.equal(event(r.report).relationshipQualification,expected);
 assert.equal(r.report.path.status,'unknown');
 assert.equal(event(tool.execute({...q,asOf:'2026-11-01'}).report),undefined);
 assert.equal(tool.execute({...q,write:true}).ok,false);
 assert.equal(event(compare('10.4.2','10.4.3','universal-forwarder')),undefined);
 for(const type of ['future','missing','partial','blank','whitespace','unrelated','different-state','unknown']){
  const g=clone(),edge=g.relationships.find(e=>e.type==='backport-of');
  if(type==='future')edge.assessed='2027-01-01';
  if(type==='missing')g.relationships=g.relationships.filter(e=>e!==edge);
  if(type==='partial')g.claims.find(c=>c.id==='web-fixed-10.4').assessments[0].date='2027-01-01';
  if(type==='whitespace')edge.qualification='   ';
  if(type==='unrelated')edge.to='event-filter-after';
  if(type==='different-state')g.claims.find(c=>c.id==='web-fixed-10.4').state='affected';
  if(type==='unknown')g.claims.find(c=>c.id==='web-fixed-10.4').assessments[0].status='uncertain';
  if(type==='blank')edge.qualification='';
  const item=event(compare('9.4.15','9.4.16','enterprise',g));
  assert.match(item.relationshipQualification,/unverified/);
  assert(!JSON.stringify(item).includes(expected));
 }
});

test('UF specification defaults stay qualified on the page, in saved and printed reports and in nested tool results',()=>{
 const original=JSON.stringify(d),history=require('../docs/audits/uf-defaults-history.json');
 const prior=structuredClone(d);
 Object.assign(prior.sources,history.sources);
 prior.exactReleases.claims=prior.exactReleases.claims.map(c=>history.claims.find(r=>c.id===r.id)??c);
 const digest=require('node:crypto').createHash('sha256').update(JSON.stringify(prior,null,2)+'\n').digest('hex');
 assert.equal(digest,'d91a46de593c4b811501a7663701ca06afc6281e6fa3bba40de0d2e5ba2bb5b5');
 assert.equal(history.originalSHA256,digest);
 const projection=a.publicGuidance(prior);
 assert.deepEqual(projection,d);
 assert.deepEqual(a.publicGuidance(projection),projection);
 const old=/checksum-verified|86587d4e3b27|b2ae2962645c/;
 const limits='The published specification documents the default. Package contents, archive checksums and effective settings remain unverified.';
 const context='The December 7 record also reported a package comparison. This review did not verify that comparison. Only the published specification supports the default shown here.';
 const versions=[['10.6.0.5','ufOutputs10605'],['10.6.1.1','ufOutputs10611']];
 const projected=projection.exactReleases;
 for(const [v,key] of versions){
   assert.deepEqual(projection.sources[key],{...d.sources[key],title:'Splunk '+v+' outputs.conf specification · [tcpout] useACK',qualification:limits});
   const claimId='uf-useack-default-'+v,raw=prior.exactReleases.claims.find(c=>c.id===claimId);
   const claim=projected.claims.find(c=>c.id===claimId);
   assert.deepEqual(claim,{...raw,text:'The '+v+' outputs.conf specification lists false as the default for [tcpout] useACK.',
     brief:raw.text,qualification:limits+' '+raw.qualification,assessments:[{...raw.assessments[0],reason:context}]});
   assert.match(raw.assessments[0].reason,/checksum-verified/);
   const event=seed.events.find(e=>e.claims.includes(claimId));
   assert.equal(a.eventClaims(seed,event,'2026-12-07')[0].assessment.reason,context);
 }
 for(const guidance of [prior,d,projection]){
   let tool;
   const root={VersionCompassExactReleases:a,SPLUNK_DATA:{guidance},document:{modelContext:{registerTool(t){tool=t;}}},addEventListener(){}};
   vm.runInNewContext(fs.readFileSync('dist/exact-releases-webmcp.js','utf8'),{window:root,AbortController});
   const v=view(guidance);
   for(const asOf of ['2026-12-06','2026-12-07','2026-12-29']){
     const available=asOf>='2026-12-07';
     const result=tool.execute({from:id('10.6.0.5','universal-forwarder'),to:id('10.6.1.1','universal-forwarder'),asOf});
     assert(result.ok);assert.equal(result.report.path.status,'unknown');
     for(const text of [JSON.stringify(result),v.report(result.report),v.cards(result.report),v.cards(result.report,true)]){
       assert.doesNotMatch(text,old);
       assert.equal(text.includes(limits),available);
       assert.equal(text.includes(context),available);
       for(const [ver]of versions)assert.equal(text.includes('The '+ver+' Universal Forwarder specification defaults useACK to false.'),available);
     }
     assert.doesNotMatch(v.directory(asOf),old);
     assert.equal(v.directory(asOf).includes(limits),available);
   }
 }
 assert.equal(JSON.stringify(d),original);
});
test('UF specification projection refuses changed component, source, assessment or checked date',()=>{
 for(const mutate of [
   (c,s)=>s.checked='2026-12-08',(c,s)=>s.reviewed='2026-12-08',(c,s)=>s.url=d.sources.ufOutputs10611.url,
   c=>c.scope.component='enterprise',c=>c.scope.versions.push('10.6.1.1'),c=>c.assessments[0].date='2026-12-06',
   c=>c.assessments[0].status='withdrawn',c=>c.assessments[0].src[0]='ufOutputs10611', c=>c.assessments[0].id='replacement'
 ]){
   const x=structuredClone(d);
   mutate(x.exactReleases.claims.find(c=>c.id==='uf-useack-default-10.6.0.5'),x.sources.ufOutputs10605);
   assert.throws(()=>a.publicGuidance(x),/reassessment/);
 }
});
