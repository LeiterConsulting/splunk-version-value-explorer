'use strict';
const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(){
 const window={addEventListener(){},SPLUNK_DATA:{products:{}}},tools=new Map();
 const ctx=vm.createContext({window,document:{modelContext:{registerTool(t){tools.set(t.name,t)}},querySelector(){return null}},
    URL,URLSearchParams,AbortController});
 for(const n of ['environment-data','environment','source-register','answer-core','route-brief','soar-data','soar','webmcp'])
   vm.runInContext(fs.readFileSync('dist/'+n+'.js','utf8'),ctx);
 return {window,tools};
}
test('source markers are exact, historical scope never transfers, and decoration is repeatable',()=>{
 const {window:w}=setup(),api=w.VersionCompassAnswers;
 const list=w.VersionCompassSources.sources;
 const paired=list.find(r=>api.needsReview(r.url)&&list.some(a=>a.url.startsWith(r.url+'#')&&a.status==='Reviewed'));
 assert(paired);
 const alias=list.find(r=>r.url.startsWith(paired.url+'#')&&r.status==='Reviewed');
 for(const row of list){
   const link='<a href="'+row.url.replace(/&/g,'&amp;')+'">Source</a>';
   const decorated=api.markReport(link);
   const expected=row.usage==='In use'&&row.status==='Needs reconciliation';
   assert.equal(decorated.includes('Needs reconciliation'),expected);
   assert.equal(api.markReport(decorated),decorated);
   assert.equal(api.sourceHealth([row.url,row.url]).length,1);
   assert.equal(api.sourceHealth([row.url])[0].needsReconciliation,expected);
 }
 assert(!api.needsReview(alias.url));
 assert(!api.needsReview(paired.url+'#other'));
 const unknown=api.sourceHealth([paired.url+'?customer=private-test']);
 assert.equal(unknown[0].url,null);assert(!JSON.stringify(unknown).includes('private-test'));
 assert.equal(unknown[0].grantsApproval,false);
});
test('SOAR uses a scoped source dictionary and retains issue limits on every compact and detailed comparison',async()=>{
 const {window:w,tools}=setup();
 await new Promise(r=>setImmediate(r));
 const compare=tools.get('versioncompass_compare_routes');
 for(const platform of ['cloud','enterprise'])for(const to of ['8.6.0','8.7.0','8.8.0']){
   const cloud=platform==='cloud';
   for(const compliance of cloud?['commercial','fr-h','fr-m']:['commercial']){
     const route={product:'soar',platform,from:'8.5.0',to,...cloud&&{environment:{compliance}}};
     const call=include=>compare.execute({routes:[route],...include&&{include}}).reports[0];
     const wide=call(),summary=call([]),only=call(['features']);
     assert(wide.features.length);
     assert.deepEqual(only.features,wide.features);
     assert(!('technical'in only));assert(!('requirements'in only));
     assert(!('technical'in summary));assert(!('features'in summary));assert(!('requirements'in summary));
     assert(Object.keys(summary.sources).every(k=>k in wide.sources));
     assert(Object.keys(wide.sources).length<Object.keys(w.VersionCompassSOARData.sources).length);
     if(to==='8.8.0')assert(Object.keys(summary.sources).length<Object.keys(wide.sources).length);
     for(const result of [wide,summary,only]){
       const included=new Set([result.pathSource,...result.availability.src,...result.targetRequirements.src,
         ...['technical','features','requirements','issues'].flatMap(k=>(result[k]||[]).flatMap(x=>x.src))]);
       if(!cloud&&to==='8.8.0'){
         included.add('get88');
         assert(result.decision.sources.some(ref=>ref.url===result.sources.get88.url));
       }
       assert.deepEqual(Object.keys(result.sources).sort(),[...included].sort());
       const urls=new Set(Object.values(result.sources).map(x=>x.url));
       if(cloud){urls.add(result.cloudCoverage.source);urls.add(result.cloudCoverage.related)}
       assert(result.decision.sources.every(ref=>urls.has(ref.url)));
       assert.deepEqual([...result.sourceHealth].map(r=>r.url).sort(),[...urls].sort());
       assert(result.sourceHealth.every(r=>!r.grantsApproval));
       assert.deepEqual(result.decision,wide.decision);
       const inventory=result.issues.find(i=>i.id==='issue-coverage');
       assert(inventory.coverage.every(x=>!x.complete));
       assert.equal('cloudKnown'in result.sources,cloud);
       if(cloud){
         assert.match(result.decision.limit,/issue inventory is incomplete/);
         assert(result.sourceHealth.find(x=>x.url===result.sources.cloudKnown.url).needsReconciliation);
         assert(result.decision.sources.slice(0,2).every(r=>r.citation.historyOnly));
         assert.equal(result.decision.limit.includes('commercial release notes'),compliance!=='commercial');
         if(compliance!=='commercial'){
           assert(result.decision.recorded.includes(result.availability.status));
           assert(result.decision.limit.includes(compliance==='fr-h'?'FedRAMP High':'FedRAMP Moderate'));
         }
       }
     }
   }
 }
});
test('an unresolved privileged conversion never cites an unprivileged path as established',()=>{
 const {window:w}=setup(),a=w.VersionCompassSOAR;
 const report=a.assess({...a.defaults,installation:'privileged'});
 assert.equal(report.path.length,0);assert.equal(report.pathSource,'prepare');
 assert.equal(report.availability.src[0],'prepare');
 assert(!a.sourceIds(report).includes('path87'));
});
test('the decision and read-only tool preserve each exact source date and check-plan limit',()=>{
 const {window:w}=setup(),api=w.VersionCompassAnswers;
 const expected={
   outside:'Outside the document check plan.',
   limited:'Archive candidate for filename and build identity only.',
   historical:'Retired citation.',
   unassigned:'This citation has no assigned review of its own.'
 };
 const input={title:'Check',recorded:'Selection',limit:'Review',next:'Confirm'};
 const seen=new Set();
 for(const row of w.VersionCompassSources.sources){
   const d=w.VersionCompassHealth.describe(row.url);
   const result=api.answer({...input,refs:[[row.url,'Citation']]});
   const html=w.VersionCompassBrief.render(result);
   const source=result.sources[0],tool=api.sourceHealth([row.url])[0];
   seen.add(d.coverage);
   for(const item of [source,tool]){
     assert.equal(item.coverage,d.coverage);
     assert.equal(item.reviewHistory,d.coverage!=='assigned');
     assert.equal(item.recordedReview,row.reviewed||null);
     assert.equal(item.recordedReviewLabel,row.reviewedLabel||null);
     assert.equal(item.coverageNote,d.reviewHistory?d.descriptions[0]:null);
   }
   assert.equal(source.clearance,false);
   assert.equal(tool.grantsApproval,false);
   for(const [kind,note]of Object.entries(expected))assert.equal(html.split(note).length-1,Number(kind===d.coverage));
   if(row.reviewed){
     const caption=d.reviewHistory?'Recorded review':'Source review';
     assert(html.includes(caption+' <time datetime="'+row.reviewed+'">'+(row.reviewedLabel||row.reviewed)+'</time>'));
   }else{
     assert.equal(html.split('Review date unknown').length-1,1);
     assert(!html.includes('<time'));
   }
 }
 assert.deepEqual([...seen].sort(),['assigned','historical','limited','outside','unassigned']);
});
test('missing scope and an approval on a shared URL cannot authorize the decision',()=>{
 const {window:w}=setup(),api=w.VersionCompassAnswers;
 const row=w.VersionCompassSources.sources.find(r=>r.reviewed);
 const make=()=>api.answer({title:'Check',recorded:'Selection',limit:'Review',next:'Confirm',refs:[[row.url,'Test']]});
 const original=w.VersionCompassHealth;
 try{
   delete w.VersionCompassHealth;
   const missing=make();
   assert.equal(missing.sources[0].coverage,'unknown');
   assert.equal(missing.sources[0].recordedReview,row.reviewed);
   assert.match(w.VersionCompassBrief.render(missing),/Check coverage is unknown/);
   w.VersionCompassHealth={describe:()=>({coverage:'assigned',usage:[{scope:'different'}],
     flags:['approved'],labels:['Verified in scope']})};
   const scoped=make();
   assert(!scoped.clearance&&!scoped.sources[0].clearance);
   assert(!w.VersionCompassBrief.render(scoped).includes('Verified in scope'));
   assert.equal(scoped.status,'verification-required');
 }finally{w.VersionCompassHealth=original}
});
test('two Cloud citations keep separate history with one explicit limitation in the brief',()=>{
 const {window:w}=setup(),a=w.VersionCompassSOAR;
 const state={...a.defaults,product:'soar',deployment:'cloud',from:'8.5.0',to:'8.8.0',compliance:'commercial'};
 const answer=w.VersionCompassBrief.brief(state,null,a.assess(state));
 const html=w.VersionCompassBrief.render(answer);
 assert.equal(html.split('Separate source history').length-1,2);
 assert.equal(html.split('Earlier source reviews do not verify the later release announcement.').length-1,1);
 assert(answer.sources.slice(0,2).every(s=>s.citation.historyOnly&&s.citation.section));
});
