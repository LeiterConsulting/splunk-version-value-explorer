'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const load=()=>{
  const window={};
  for(const file of ['data','product-data','source-register','comparison','answer-core','route-brief'])
    vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window,URL,URLSearchParams});
  return window;
};
const state=(product,host,to,platform='enterprise')=>({product,platform,host,to,from:product==='itsi'?'4.15':'7.3'});
const engine=(w,s)=>w.VersionCompassComparison.create(w.SPLUNK_DATA,s);
const assess=(w,...args)=>engine(w,state(...args)).compatibilityAssessment();
test('a shared citation keeps the selected column separate from the historical source annotation',()=>{
  const w=load(),url=w.SPLUNK_DATA.productTracks.itsi.compatibilitySource;
  const original=JSON.stringify(w.VersionCompassSources.sources);
  for(const file of ['evidence','report-tools'])vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window:w,document:{addEventListener(){}},URL,URLSearchParams});
  for(const s of [state('itsi','10.2','5.0.1'),state('itsi','10.6','4.21'),state('es','10.4','8.5'),state('es','10.6','8.8','cloud')]){
    const use=w.VersionCompassAnswers.citation(url,s);
    assert(use.historyOnly);
    const context=w.VersionCompassEvidence.html({claim:'Check',scope:'Per use',selection:s,urls:[url]});
    const report=w.VersionCompassReports.decorate(context,[url],{selection:s});
    for(const html of [context,report]){
      assert(html.includes(use.section)&&html.includes(use.qualification));
      assert(html.includes('2026-10-22')&&html.includes('Separate source history'));
      assert(!html.includes('Customer-managed ES in the Enterprise 10.x matrix'));
      assert(!html.includes('Historical review date retained. The current customer-managed'));
    }
    const brief=w.VersionCompassBrief.brief(s,engine(w,s));
    if(s.platform==='enterprise')assert(brief.sources.find(r=>r.url===url).citation.historyOnly);
  }
  assert.equal(w.VersionCompassAnswers.citation(url,state('es','10.6','8.8')).historyOnly,false);
  assert.equal(w.VersionCompassAnswers.citation(url+'#other',state('es','10.6','8.8')),null);
  assert.equal(JSON.stringify(w.VersionCompassSources.sources),original);
});
test('matrix labels, explicit ranges, patch lists and runtime conditions remain distinct',()=>{
  const w=load(),its=(host,to)=>assess(w,'itsi',host,to);
  for(const to of ['5.0.1','5.0.2','5.0.3']){
    const a=its('10.2',to);
    assert.equal(a.status,'warning');assert.equal(a.matrix.format,'patch-unconfirmed');
    assert.equal(a.matrix.entries.join(','),'5.0');assert.match(a.detail,/5\.0\.x range/);
    assert(!w.SPLUNK_DATA.productTracks.itsi.compatibility.enterprise[to].includes('10.2'));
    assert.equal(its('10.4',to).matrix.format,'range');
    assert.match(its('10.6',to).detail,/cannot reverse/);
  }
  assert.equal(its('10.2','5.0').matrix.format,'label');
  assert.match(its('10.2','4.21').detail,/4\.21\.1 with Python 3\.9/);
  assert.match(its('9.3','4.18').detail,/4\.18\.x with Python 3\.9/);
  assert.match(its('10.0','4.20').detail,/4\.20\.1/);
  assert.equal(assess(w,'es','10.4','8.5').matrix.entries.join(','),'8.5.1');
  assert.match(assess(w,'es','9.2','8.0').detail,/8\.0\.40/);
  assert.equal(assess(w,'es','10.6','8.6').matrix.format,'unlisted');
  assert.equal(assess(w,'es','10.6','8.9').matrix,undefined);
  assert.equal(assess(w,'itsi','10.6','5.0.3','cloud').matrix,undefined);
  assert.equal(assess(w,'itsi','9.0','4.21').matrix,undefined);
});
test('a question follows a specific target. A shared citation cannot attach the package note to another patch',()=>{
  const w=load(),questions=(app,key)=>Array.from(w.VersionCompassHealth.questions(app,key),c=>c.id);
  assert.deepEqual(questions('itsi','10.2/5.0.1'),['itsi.host-102-patches']);
  assert.deepEqual(questions('itsi','10.2/5.0.3'),['itsi.host-102-patches','itsi.host-102-package']);
  assert.deepEqual(questions('itsi','10.2/4.21'),['itsi.host-102-python']);
  assert.deepEqual(questions('es','10.6/8.9'),[]);
  assert.deepEqual(questions('es','10.6/8.8'),['es.host-106']);
});
test('missing, stale, withdrawn, unrelated and expired review states cannot turn into a recommendation',()=>{
  const w=load(),read=()=>assess(w,'itsi','10.4','5.0.2');
  const url=w.SPLUNK_DATA.productTracks.itsi.compatibilitySource;
  const usage=w.VersionCompassHealth.describe(url).usage;
  const row=usage.find(r=>r.scope==='release-guide.itsi'),other=usage.find(r=>r.scope==='release-guide.es');
  const now=Date.now(),active={url,section:row.section,alternative:false,at:new Date(now-60000).toISOString(),expires:now+60000};
  // Synthetic projected state in this VM only. The real verifier issues no decisions.
  assert.equal(read().status,'warning');
  other.approved={...active,section:other.section};assert.equal(read().status,'warning');
  row.approved=active;assert.equal(read().status,'ok');
  row.approved={...active,expires:now-100};assert.equal(read().status,'warning');
  row.finding='obsolete';
  for(const [host,to] of [['10.2','5.0.3'],['10.4','5.0.2'],['10.6','4.21']]){
    const a=assess(w,'itsi',host,to);assert.equal(a.title,'Pairing guidance withdrawn');
    assert.equal(a.matrix,undefined);assert(!a.actionUrl);
  }
  delete w.VersionCompassHealth;assert.equal(read().status,'warning');
  delete w.SPLUNK_DATA.productTracks.itsi.enterpriseRows;assert.equal(read().status,'warning');
});

test('failure in a paired source cannot erase an existing withdrawal or open an unrelated approval',()=>{
  const w=load(),h=w.VersionCompassHealth;
  const url=w.SPLUNK_DATA.productTracks.itsi.compatibilitySource;
  const row=h.describe(url).usage.find(r=>r.scope==='release-guide.itsi');
  const read=()=>assess(w,'itsi','10.4','5.0.2');
  for(const failure of [undefined,{}, {...h,decision:()=>({})},{...h,decision(){throw Error('lost')}}, {...h,decision:()=>[],describe(){throw Error('missing')}}]){
    w.VersionCompassHealth=failure;
    assert.equal(read().status,'warning');
    row.finding='obsolete';
    const stop=read();
    assert.equal(stop.title,'Pairing guidance withdrawn');
    assert(!stop.matrix&&!stop.actionUrl);
    delete row.finding;
    assert.equal(assess(w,'es','10.6','8.9').title,'Release comparison only');
  }
  w.VersionCompassHealth=h;
  assert.equal(read().status,'warning');
});
test('recorded Cloud pairings require a current assessment of this exact deployment and product',()=>{
  for (const [product,to] of [['es','8.7'],['itsi','5.0']]){
    const w=load(), url=w.SPLUNK_DATA.productTracks[product].cloudServiceSource;
    const usage=w.VersionCompassSources.health.entries[url].usage;
    const row=usage.find(u=>u.scope==='release-guide.'+product && u.label==='Managed Cloud versions');
    const read=()=>assess(w,product,'10.7',to,'cloud');
    const reject=()=>{
      const a=read();assert.equal(a.status,'warning');assert.equal(a.source,url);assert(!a.actionUrl);
      assert.doesNotMatch(JSON.stringify(a),/Current managed pairing|compatible premium-app service updates|✓/);
    };
    const good={url,section:row.section,alternative:false,at:new Date(Date.now()-1000).toISOString(),expires:Date.now()+60000};
    reject();
    for (const edit of [{url:url+'#other'},{section:''},{section:'other'},{expires:Date.now()-1},{expires:null},
      {at:new Date(Date.now()+5000).toISOString()},{url:undefined},{alternative:undefined},{alternative:true}]) {
      row.approved={...good,...edit};reject();
    }
    row.approved=good;assert.equal(read().status,'ok');
    row.note='held';reject();delete row.note;
    row.finding='obsolete';reject();assert.equal(read().title,'Pairing guidance withdrawn');delete row.finding;
    const replacement={...good,url:'https://example.invalid/record',alternative:true,section:'alternate details'};
    row.candidates=[{section:replacement.section,verdict:'pending'}];row.approved=replacement;reject();
    row.candidates[0].verdict='approve';reject();
    row.approved=good;row.label='Customer-managed pairing';reject();
    row.label='Managed Cloud versions';row.family='not-selected';reject();row.family=row.scope;
    const store=w.VersionCompassSources;delete w.VersionCompassSources;reject();w.VersionCompassSources=store;
    assert.equal(read().status,'ok');
    delete w.VersionCompassHealth;reject();
  }
});
