const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function context(){const c={window:{},document:{addEventListener(){}},URL,URLSearchParams};for(const f of ['data.js','product-data.js','guidance-data.js','environment-data.js','environment.js','comparison.js','guidance.js','source-register.js','content-updates.js','editions-data.js','decision-support.js','report-tools.js'])vm.runInNewContext(fs.readFileSync('dist/'+f,'utf8'),c);return c;}
test('a missing description prompts confirmation without alleging a failed check or removing neighboring decisions',()=>{
 const c=context(),w=c.window,state={product:'platform',platform:'enterprise',from:'10.2',to:'10.4',environment:{},environmentErrors:[]};
 vm.runInNewContext(fs.readFileSync('dist/answer-core.js','utf8'),c);
 const model=()=>w.VersionCompassDecision.model(state,w.VersionCompassComparison.create(w.SPLUNK_DATA,state));
 const prior=model(),h=w.VersionCompassHealth;
 const u=prior.features.find(f=>f.source&&h.describe(f.source)).source;
 for(const health of [undefined,{...h,describe(url){if(url===u)throw Error('one unavailable');return h.describe(url);}}]){
   w.VersionCompassHealth=health;
   const result=model(),issue=result.issues.find(i=>i.title==='Source health unavailable');
   assert(issue&&issue.target.includes(encodeURIComponent(issue.source)));
   if(health)assert.equal(issue.source,u);
   assert.deepEqual(result.features,prior.features);
 }
 w.VersionCompassHealth=h;
 assert.deepEqual(model(),prior);
});
test('decision change history follows actual selected milestones and environment scopes',()=>{
 const c=context(),w=c.window,state={product:'observability',platform:'cloud',host:'10.5.2605',from:'Jul 2026',to:'Sep 2026',environment:{},environmentErrors:[]};
 const m=w.VersionCompassDecision.model(state,w.VersionCompassComparison.create(w.SPLUNK_DATA,state));
 assert(m.changes.some(x=>x.key.includes('Browser RUM')));
 assert(!m.changes.some(x=>x.key.startsWith('environment:')));
 const previous={...state,to:state.from};
 assert(!w.VersionCompassDecision.model(previous,w.VersionCompassComparison.create(w.SPLUNK_DATA,previous)).changes.some(x=>x.key.includes('Browser RUM')));
 const current={...state,from:'Sep 2026',to:'Oct 2026'};
 const currentChanges=w.VersionCompassDecision.model(current,w.VersionCompassComparison.create(w.SPLUNK_DATA,current)).changes;
 assert(currentChanges.some(x=>x.key.includes('APM not-equal tag filters')));
 assert(!currentChanges.some(x=>x.key.includes('Browser RUM')));
 const env={product:'platform',platform:'cloud',from:'10.2.2406',to:'10.5.2605',environment:{csp:'aws',experience:'classic'},environmentErrors:[]};
 const scoped=w.VersionCompassDecision.model(env,null);assert(scoped.changes.every(x=>x.key.includes('classic')||x.key.includes('machine-data-lake')||x.key.startsWith('environment:acs-fr-')||['environment:s3-moderate','environment:s3-high','environment:platform-fr-h','environment:platform-ai-high-unknown','environment:edge-high-unknown','environment:ingest-high-unknown'].includes(x.key)));assert(scoped.changes.some(x=>x.key==='environment:machine-data-lake-aws'));assert(scoped.changes.some(x=>x.key==='environment:machine-data-lake-gov'));assert(scoped.changes.some(x=>x.key==='environment:s3-moderate'));assert(scoped.changes.some(x=>x.key==='environment:acs-fr-h'));assert(scoped.changes.length);
 const moderate={...env,environment:{csp:'aws',compliance:'fr-m'}};
 assert(!w.VersionCompassDecision.model(moderate,null).changes.some(x=>x.key==='environment:s3-high'));
 assert(scoped.changes.some(x=>x.key==='environment:platform-fr-h'));
 assert(!w.VersionCompassDecision.model(moderate,null).changes.some(x=>x.key==='environment:platform-fr-h'));
});
test('decision history retains successive changes to the same stable record',()=>{
 const c=context(),w=c.window,state={product:'platform',platform:'enterprise',from:'10.2',to:'10.4',environment:{},environmentErrors:[]};
 const m=w.VersionCompassDecision.model(state,w.VersionCompassComparison.create(w.SPLUNK_DATA,state));
 const maintenance=m.changes.filter(x=>x.key==='technical:platform:Enterprise 10.4 maintenance target');
 assert.equal(maintenance.length,2);
 assert.deepEqual(Array.from(maintenance,x=>x.date),['2026-09-30','2026-09-26']);
});
test('uncertainty questions preserve recorded edition conflicts rather than resolving them',()=>{
 const w=context().window,s={product:'es',platform:'cloud',view:'es-editions',to:'8.7',environment:{},environmentErrors:[]};
 const m=w.VersionCompassDecision.model(s,null,w.VersionCompassEditions);
 for(const conflict of w.VersionCompassEditions.conflicts)assert(m.issues.some(i=>i.question===conflict.question&&i.impact===conflict.meaning));
 assert(w.VersionCompassDecision.questions([{title:'<script>',impact:'unknown',question:'Ask vendor'}]).includes('&lt;script&gt;'));
});
test('report revision and verification appendix use only citations actually in the report',()=>{
 const w=context().window;w.VersionCompassRevision={id:'vc-test',publication:'2026-09-25'};
 const source=w.VersionCompassSources.sources[0],body=w.VersionCompassReports.decorate('<a href="'+source.url+'">Source</a>');
 assert(body.includes('vc-test'));assert(body.includes(source.title));assert(body.includes(source.reviewed||'not recorded'));assert(!body.includes(w.VersionCompassSources.sources[1].url));
});

test('reports preserve nested history and date selection without screen controls',()=>{
 const w=context().window;
 const input='<details class="decision-details"><summary><span class="decision-expand-label">Expand details</span><span class="decision-collapse-label">Hide details</span></summary><p>Required qualifications</p><details id="comparison-changes"><summary>What changed?</summary><label>On or after <input type="date" id="changes-since" value="2026-09-25"></label><p>Recorded history</p></details><button data-save-snapshot>Save dated snapshot (.html)</button><span class="snapshot-status" role="status">Prepared <a href="blob:test">Download</a></span></details>';
 const report=w.VersionCompassReports.decorate(input);
 assert.equal((report.match(/<details\b[^>]* open>/g)||[]).length,2);
 assert(report.includes('Required qualifications'));assert(report.includes('Recorded history'));
 assert(report.includes('<span class="report-filter-date">2026-09-25</span>'));
 assert(!/Expand details|Hide details|<button|<input|snapshot-status|blob:test/.test(report));
 assert.equal(w.VersionCompassReports.decorate(report).match(/<details\b[^>]* open>/g).length,2);
});

test('print layout allows long evidence cards to paginate without hiding evidence',()=>{
 const css=fs.readFileSync('dist/release-print.css','utf8');
 assert(css.includes('.release-report .benefit-card,.release-report .technical-item,.release-report .route-takeaway{break-inside:auto;page-break-inside:auto}'));
 assert(css.includes('.release-report .technical-transition{break-inside:avoid}'));
 assert(css.includes('.release-report .technical-item-head{break-after:avoid-page;page-break-after:avoid}'));
 assert(css.includes('.release-report .technical-explanation p{break-inside:avoid-page;page-break-inside:avoid}'));
 assert(!/\.evidence-context[^}]*display:none/.test(css));
});

test('decision disclosure exposes only the label for its current state',()=>{
 const css=fs.readFileSync('dist/styles.css','utf8');
 assert(css.includes('.decision-details > summary .decision-collapse-label { display: none; }'));
 assert(css.includes('.decision-details[open] > summary .decision-expand-label { display: none; }'));
 assert(css.includes('.decision-details[open] > summary .decision-collapse-label { display: inline; }'));
});

test('compact counts separate blockers, required actions and evidence questions',()=>{
 const w=context().window,s={product:'platform',platform:'enterprise',from:'9.4',to:'10.4',environment:{},environmentErrors:[]};
 const m=w.VersionCompassDecision.model(s,w.VersionCompassComparison.create(w.SPLUNK_DATA,s));
 assert(m.blockers.length>0);assert(m.blockers.every(x=>x.level==='Blocker'));
 assert(m.requiredChecks.some(x=>x.title==='Legacy TLS protocols'));
 assert(m.requiredChecks.some(x=>x.title==='KV Store binaries'));
 assert(m.requiredChecks.some(x=>x.title==='Enterprise 10.4 October security floor'));
 assert.equal(m.requiredChecks.length,6);
 assert(m.requiredChecks.every(x=>x.level!=='Blocker'));
});

test('repeated technical titles retain only matching release-scoped change history',()=>{const w=context().window;function changes(from,to){const s={product:'platform',platform:'enterprise',from,to,environment:{},environmentErrors:[]};return w.VersionCompassDecision.model(s,w.VersionCompassComparison.create(w.SPLUNK_DATA,s)).changes;}const older=changes('10.2','10.4');assert(!older.some(e=>e.milestones?.includes('Enterprise 10.6')));const newer=changes('10.4','10.6');assert(newer.some(e=>e.key==='technical:platform:KV Store database engine'&&e.cycle===6));assert(!newer.some(e=>e.milestones?.includes('Cloud 10.6')));});

test('current plans withdraw the old ES build inference without rewriting the dated entry',()=>{
 const w=context().window,state={product:'platform',platform:'enterprise',from:'10.4',to:'10.6',environment:{},environmentErrors:[]};
 const key='technical:platform:ES cohosted KV Store boundary';
 const history=w.VersionCompassUpdates.entries[key];
 const entry=w.VersionCompassDecision.model(state,w.VersionCompassComparison.create(w.SPLUNK_DATA,state)).changes.find(x=>x.entryKey===key);
 assert.equal(entry.date, history.date);
 assert.equal(entry.note, history.note);
 assert.match(history.detail,/10[.]6[.]1[.]1-and-higher/);
 assert.match(entry.version,/superseded/);
 assert.match(entry.detail,/no separate ruling/);
 assert.doesNotMatch(entry.detail,/10[.]6[.]1[.]1-and-higher/);
});
