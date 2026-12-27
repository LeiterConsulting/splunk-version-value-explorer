const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs'),vm=require('vm');
function theme(search){const styles=[],classes=[],links=[{href:'./'},{href:'?view=es-editions'}];links.forEach(l=>{l.getAttribute=k=>l[k];l.setAttribute=(k,v)=>l[k]=v;});const window={location:{search,href:'https://versioncompass.com/'+search,origin:'https://versioncompass.com'}};const document={documentElement:{classList:{add:c=>classes.push(c)}},createElement:()=>({}),head:{appendChild:l=>styles.push(l)},querySelectorAll:()=>links};vm.runInNewContext(fs.readFileSync('dist/theme.js','utf8'),{window,document,URL,URLSearchParams});return {theme:window.VersionCompassTheme,styles,classes,links};}
test('theme is exact opt-in, cosmetic, and retained in internal links only',()=>{
 for(const q of ['', '?theme=other','?theme=cisco&theme=cisco']){const r=theme(q);assert(!r.theme.active);assert.equal(r.styles.length,0);assert.equal(r.theme.href('?view=es-editions'),'?view=es-editions');}
 const r=theme('?view=es-editions&theme=cisco');assert(r.theme.active);assert.equal(r.styles[0].href,'theme-cisco.css');assert.equal(r.links[1]['aria-current'],'page');assert.equal(r.theme.href('?view=es-editions&q=SOAR#edition-matrix-title'),'/?view=es-editions&q=SOAR&theme=cisco#edition-matrix-title');assert.equal(r.theme.href('https://help.splunk.com/example'),'https://help.splunk.com/example');assert.equal(r.theme.href('/?product=es&from=8.6&to=8.7'),'/?product=es&from=8.6&to=8.7&theme=cisco');
});
test('offline reports remove decoration only and keep unknown and evidence classes',()=>{
 const rows=['report-citations','claim-evidence','technical-arrow future-marker','evidence-context','health-badge health-expired','health-note','health-indicator'];
 const erased=[];
 const nodes=rows.map(value=>({classList:value.split(' '),removeAttribute(k){assert.equal(k,'class');erased.push(value);}}));
 const labels=nodes.slice(4),spacers=[];
 for(const node of labels){
   node.previousSibling={textContent:'Earlier'};
   node.nextSibling={textContent:'Later'};
   node.before=node.after=s=>spacers.push(s);
 }
 const c={window:{VersionCompassRevision:{id:'test-revision'}},document:{documentElement:{classList:{contains:()=>false}},addEventListener(){}},URL,
  DOMParser:class{parseFromString(html){return {body:{innerHTML:html},querySelector:()=>null,querySelectorAll:s=>s==='[class]'?nodes:s==='.health-note,.health-badge,.health-indicator'?labels:[]};}}};
 vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),c);
 const html=c.window.VersionCompassReports.snapshotDocument('<b>Review overdue</b>','https://versioncompass.com/','2026-12-26');
 assert.deepEqual(erased,['report-citations']);
 assert.deepEqual(spacers,Array(6).fill(' '));
 assert.match(html,/\.health-note\{display:block/);
 assert.match(html,/body\{overflow-wrap:anywhere/);
 assert.match(html,/<b>Review overdue<\/b>/);
});
test('a source health interruption preserves exact questions and dates as history across report, summary and dialog',()=>{
 const w={},ctx=vm.createContext({window:w,document:{addEventListener(){}},URL,URLSearchParams});
 for(const file of ['content-revision','answer-core','source-register','report-tools','evidence'])
   vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),ctx);
 const {VersionCompassAnswers:a,VersionCompassHealth:h,VersionCompassSources:s}=w;
 const check=url=>({
   report:w.VersionCompassReports.decorate('',[url]),
   dialog:w.VersionCompassEvidence.html({urls:[url],claim:'Test',scope:'local'}),
   source:a.sourceHealth([url])[0],summary:a.summary([url])
 });
 const prior=new Map(s.sources.map(r=>[r.url,check(r.url)]));
 for(const outage of [undefined,{}, {...h,describe(){throw Error('unavailable')}}]){
   w.VersionCompassHealth=outage;
   for(const r of s.sources){
     const {source,summary,report,dialog}=check(r.url);
     assert.deepEqual(Array.from(source.status),['Source health unavailable']);
     assert(!source.grantsApproval&&source.reviewHistory);
     assert.equal(source.recordedReview,r.reviewed||null);
     assert.deepEqual(source.questionIds,prior.get(r.url).source.questionIds);
     assert.deepEqual(source.heldQuestionIds,prior.get(r.url).source.heldQuestionIds);
     assert.match(summary,/1 source health unavailable/);
     for(const html of [report,dialog]){
       assert.match(html,/Source health unavailable/);
       assert.doesNotMatch(html,/Last verified|Source last verified| · Reviewed/);
       if(source.heldQuestionIds.length)assert.match(html,/Guidance on hold/);
     }
   }
   w.VersionCompassHealth=h;
 }
 const held=s.sources.find(r=>prior.get(r.url).source.heldQuestionIds.length);
 const other=s.sources.find(r=>r.url!==held.url&&prior.get(r.url).source.heldQuestionIds.length);
 const row=s.health.entries[held.url],uses=row.usage;
 row.usage=[];
 assert.deepEqual(check(held.url).source.heldQuestionIds,prior.get(held.url).source.heldQuestionIds);
 assert.match(check(held.url).summary,/source health unavailable/);
 assert.deepEqual(check(other.url),prior.get(other.url));
 row.usage=uses;
 for(const r of s.sources)assert.deepEqual(check(r.url),prior.get(r.url));
});
test('saved SOAR reports retain the selected palette when printed',()=>{
 const report='<header class="report-title"><h1>SOAR 8.6.0 to 8.7.0</h1></header><table class="soar-requirements"><tr><td>Python 3.13</td></tr></table>';
 for(const cisco of [false,true]){
  const c={window:{VersionCompassRevision:{id:'test-revision'}},document:{documentElement:{classList:{contains:()=>cisco}},addEventListener(){}},URL,
   DOMParser:class{parseFromString(html){return {body:{innerHTML:html},querySelector:s=>s==='.soar-requirements'?{}:null,querySelectorAll:()=>[]};}}};
  vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),c);
  const html=c.window.VersionCompassReports.snapshotDocument(report,'https://versioncompass.com/?product=soar'+(cisco?'&theme=cisco':''),'2026-10-08');
  assert(html.includes(report));
  if(cisco){assert.match(html,/background:#05070e!important;color:#e9edf6!important/);assert.match(html,/a\{color:#8ed9ff!important\}/);assert(!html.includes('background:white!important'));assert.match(html,/print-color-adjust:exact/);}
  else{assert.match(html,/background:white!important;color:#17243a!important/);assert.match(html,/a\{color:#165d3e!important\}/);assert(!html.includes('background:#05070e'));}
 }
});
test('saved reports keep structured choices without copying a search or an arbitrary fragment',()=>{
 const context={window:{},document:{documentElement:{classList:{contains:()=>false}},addEventListener(){}},URL,
   DOMParser:class{parseFromString(html){return {body:{innerHTML:html},querySelector:()=>null,querySelectorAll:()=>[]}}}};
 vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),context);
 for(const fragment of ['#PERSONAL_NOTE','#technical-title:~:text=PRIVATE','#technical-title','#compatibility-title']){
   const url='https://versioncompass.com/?product=es&host=10.6&q=PRIVATE_SEARCH&theme=cisco'+fragment;
   const saved=context.window.VersionCompassReports.snapshotDocument('<h1>ES</h1>',url,'2026-12-27');
   assert(!/PERSONAL_NOTE|PRIVATE/.test(saved));
   const kept=['#technical-title','#compatibility-title'].includes(fragment)?fragment:'';
   assert(saved.includes('href="https://versioncompass.com/?product=es&amp;host=10.6&amp;theme=cisco'+kept+'"'));
 }
 for(const view of ['ai-availability','exact-releases','es-editions','splunk-11']){
   const url='https://versioncompass.com/?view='+view+'&q=PRIVATE_SEARCH&theme=cisco#PERSONAL_NOTE';
   const saved=context.window.VersionCompassReports.snapshotDocument('<h1>Inventory</h1>',url,'2026-12-27');
   assert(!saved.includes('PRIVATE_SEARCH')&&!saved.includes('PERSONAL_NOTE'));
   assert(saved.includes('?view='+view+'&amp;theme=cisco'));
 }
});
