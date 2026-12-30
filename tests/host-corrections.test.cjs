'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');

function reader(route) {
  const nodes = new Map(), events = {}, tools = new Map();
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {classList:{add(){},remove(){}},addEventListener(){}});
    return nodes.get(id);
  }
  const receiver = {dataset:{forwarder:'receiver'},addEventListener(){}};
  const document = {
    documentElement:node('html'),body:node('body'),head:{appendChild(){}},
    getElementById:node,querySelector:node,createElement:()=>({}),addEventListener(){},
    querySelectorAll:q=>q==='[data-forwarder]'?[receiver]:[],
    modelContext:{registerTool(spec){tools.set(spec.name,spec);}}
  };
  const window = {
    addEventListener(name,fn){events[name]=fn;},
    VersionCompassReports:{decorate:html=>html},
    VersionCompassGuidance:{today:()=>'2026-12-29'}
  };
  const search = '?'+new URLSearchParams({product:'forwarders',...route});
  const context = vm.createContext({window,document,location:{search},history:{replaceState(){}},
    ResizeObserver:class{observe(){}},URL,URLSearchParams,TextEncoder,AbortController});
  for (const file of ['data','product-data','source-register','comparison','answer-core',
      ...(route?['evidence','forwarders-data','forwarders','forwarders-ui']:[])]) {
    vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),context,{filename:file+'.js'});
  }
  return {window,events,node,tool:tools.get('compare_forwarder_routes')};
}

const direct = {type:'hf',from:'9.4',to:'10.2',destination:'cloud',receiver:'10.7'};
const support = report => [...report.claims,...report.risks].find(c=>c.senders);

test('a listed Cloud connection keeps the expired starting HF warning in the overview, report and tool',()=>{
  const {window,node,events,tool}=reader(direct);
  const {reports:[report],sources}=tool.execute({routes:[direct]});
  const stack=report.claims[1], lifecycle=support(report);
  assert.equal(stack.status,'conditional');
  assert.deepEqual(Array.from(stack.senderChecks,c=>[c.role,c.sender,c.receiver,c.status]),[
    ['current','9.4','10.7','conditional'],['target','10.2','10.7','conditional']
  ]);
  assert.deepEqual(Array.from(lifecycle.senders,c=>[c.sender,c.until,c.status]),[
    ['9.4','2026-12-16','expired'],['10.2','2028-01-15','within_window']
  ]);
  assert.equal(lifecycle.source,'cloud107');
  assert.equal(lifecycle.status,'unavailable');
  assert.equal(lifecycle.reviewed,'2026-11-16');
  assert.equal(lifecycle.clearance,false);
  assert.match(lifecycle.detail,/current Heavy Forwarder 9\.4\.x ended on 2026-12-16/);
  assert.match(lifecycle.detail,/P3 extension applies only to Universal Forwarders/);
  events.beforeprint();
  for(const html of [node('results').innerHTML.split('</section>')[0],node('release-report').innerHTML,
      window.VersionCompassBuildSnapshot()]){
    assert(html.includes(lifecycle.detail));
    assert(html.includes(sources.cloud107.url));
  }
});

test('each direct hybrid sender is checked against both receivers, including a missing bridge row',()=>{
  const {window,tool}=reader(direct);
  const route={...direct,to:'10.6',destination:'hybrid',receiver:'10.6',cloudReceiver:'10.7'};
  const compare=()=>tool.execute({routes:[route]}).reports[0];
  const report=compare();
  assert.deepEqual([...report.path],['9.4','10.0','10.6']);
  for(const leg of report.claims.slice(1,3)){
    assert.deepEqual(Array.from(leg.senderChecks,c=>c.sender),[...report.path]);
    assert(leg.senderChecks.every(c=>c.status==='conditional'));
  }
  assert.equal(report.claims[1].condition.id,'receiver-column');
  assert.equal(report.claims[1].condition.status,'hold_for_verification');
  assert.deepEqual(Array.from(support(report).senders,c=>c.until),['2026-12-16','2027-07-28','2028-09-21']);
  window.VersionCompassForwarderData.cloud107ForwarderLines=['9.4','10.6'];
  const gap=compare();
  assert.equal(gap.claims[2].status,'not_established');
  assert.match(gap.claims[2].condition.detail,/intermediate HF 10\.0/);
  assert.equal(gap.claims[1].condition.id,'receiver-column');
  assert.equal(support(gap).senders[0].status,'expired');
});

test('HF lifecycle stays with the outgoing commercial Cloud sender',()=>{
  const {window,tool}=reader(direct);
  const run=overrides=>tool.execute({routes:[{...direct,...overrides}]}).reports[0];
  for(const fields of [{type:'uf'},{topology:'edge'},{topology:'intermediate'},
    {destination:'cmp',receiver:'10.6'},{destination:'fr-m'},{destination:'fr-h'}]){
    const report=run(fields);
    assert(!support(report));
    assert(!report.claims[1].senderChecks);
  }
  const relay=run({topology:'intermediate'}).claims[1];
  assert.equal(relay.status,'not_established');
  assert.match(relay.detail,/full support deadline of the outgoing tier/);
  const older=run({receiver:'10.4'});
  assert.equal(older.claims[1].source,'cloud');
  assert.match(older.claims[1].condition.detail,/current HF 9\.4/);
  assert.equal(support(older).source,'cloud107');
  assert.equal(support(run({from:'10.0',to:'10.4'})).senders[1].until,'2028-05-18');
  delete window.VersionCompassForwarderData.claimSources['lifecycle.hf-cloud'].fullSupportUntil['10.0'];
  const missing=run({from:'10.0'});
  assert.equal(missing.claims[1].status,'conditional');
  assert.equal(support(missing).status,'not_established');
  assert.match(support(missing).detail,/Verify the full support deadline for the current Heavy Forwarder 10\.0/);
});

test('ITSI routes ending at or crossing 4.20 and 4.21 retain verification without unverified versions',()=>{
  const {window:w}=reader();
  const track=w.SPLUNK_DATA.productTracks.itsi;
  for(const platform of ['enterprise','cloud'])for(const [from,to,versions] of [
    ['4.19','4.20',['4.20']],['4.19','4.21',['4.20','4.21']],['4.20','4.21',['4.21']],
    ['4.19','5.0.3',['4.20','4.21']],['4.21','5.0',[]]
  ]){
    const state={product:'itsi',platform,from,to,host:platform==='cloud'?'10.7':'10.2'};
    const engine=w.VersionCompassComparison.create(w.SPLUNK_DATA,state);
    const items=engine.selectedBreakingChanges();
    const checks=items.filter(r=>r.source===track.relatedAppsSource&&r.release?.startsWith('4.'));
    assert.deepEqual(Array.from(checks,r=>r.release),versions);
    for(const check of checks){
      assert.match(check.detail,/linked table covers ITSI 5\.0\.x only/);
      assert.match(check.detail,check.release==='4.20'?/Toolkit.*Scientific Computing.*Confirm/:/Verify the Python mode/);
      assert.doesNotMatch(check.detail,/5\.5\.0|Python 3\.[79]/);
      assert.equal(engine.citationScope(check,'breakingChanges').clearance,false);
    }
    if(to.startsWith('5.')){
      const dependencies=items.filter(r=>r.release==='5.0'&&r.source===track.relatedAppsSource);
      assert(dependencies.some(r=>r.level==='Blocker'&&r.detail.includes('Python 3.13')));
      assert(dependencies.some(r=>r.level==='Blocker'&&r.detail.includes('Cloud Connect')));
      const runtime=engine.selectedTechnicalChanges().find(r=>r.component==='ITSI Python runtime');
      const projected=w.VersionCompassTechnical.structured(runtime,state);
      assert.equal(projected.held,true);
      assert.equal(projected.technicalEvidence.clearance,false);
      assert.equal(projected.technicalEvidence.originalDate,null);
      assert.equal(projected.technicalEvidence.sources.length,0);
      assert.doesNotMatch(runtime.from,/3\.[79]/);
      assert.match(runtime.to,/Python 3\.13/);
    }
  }
  assert.equal(track.enterpriseRows['10.2'].requires['4.21.1'],'Python 3.9');
});
