const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the actual page, report and registered tool with a minimal DOM.
function reader(search = '?product=forwarders') {
  const nodes = new Map(), events = {};
  let tool;
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {classList:{add(){}, remove(){}}, addEventListener(){}});
    return nodes.get(id);
  }
  const type = {dataset:{forwarder:'type'}, addEventListener(key, fn){this[key] = fn;}};
  const receiver = {dataset:{forwarder:'receiver'}, addEventListener(){}};
  const document = {
    documentElement:node('html'), body:node('body'), head:{appendChild(){}},
    createElement:()=>({}), getElementById:node, querySelector:node, addEventListener(){},
    querySelectorAll:q=>q==='[data-forwarder]'?[type,receiver]:[],
    modelContext:{registerTool(spec){tool = spec;}}
  };
  const window = {VersionCompassReports:{decorate:html=>html}, addEventListener(name, fn){events[name]=fn;}};
  const context = vm.createContext({window, document, location:{search}, history:{replaceState(){}},
    URLSearchParams, AbortController, ResizeObserver:class{observe(){}}});
  for (const file of ['data','product-data','comparison','forwarders-data','source-register',
                      'answer-core','evidence','forwarders','forwarders-ui']) {
    vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'), context, {filename:file+'.js'});
  }
  return {window, node, type, events, tool, sources:window.VersionCompassForwarderData.sources};
}

test('UF 10.4 warning follows the sender and patch, independently of the receiver and package', () => {
  const {window, sources} = reader();
  const api = window.VersionCompassForwarders;
  assert.match(sources.ack.url, /\/splunk-enterprise-10\.4\.3-fixed-issues$/);
  for (const type of ['uf','hf']) for (const to of ['10.2','10.4','10.6']) {
    for (const destination of api.options.destination) {
      const report = api.assess({...api.defaults,type,to,destination,receiver:'10.6'});
      const ack = report.risks.filter(r=>r.source==='ack');
      assert.equal(ack.length, type==='uf' && to==='10.4' ? 1 : 0);
      if (ack.length) {
        assert.equal(ack[0].status, 'conditional');
        assert.equal(ack[0].reviewed, '2026-09-28');
        assert.match(ack[0].detail,/UF 10\.4\.2.*tcpout useACK=true.*heavy forwarder or indexer can stall.*UF 10\.4\.3/);
        assert.doesNotMatch(ack[0].detail,/regression|and later|or higher|10\.6|Cloud|10\.4\.6/i);
      }
      if (to==='10.4') {
        const maintenance = report.risks.find(r=>r.source==='maintenance');
        assert.equal(maintenance.reviewed,'2026-12-08');
        assert.doesNotMatch(maintenance.detail,/10\.4\.[23]|useACK|blockage/);
      }
      if (destination==='cmp') assert.equal(report.claims[1].condition.status,'hold_for_verification');
    }
  }
});

test('Forwarders keeps dated sources separate on screen, in print and in saved HTML', () => {
  const {window, node, type, events, sources} = reader();
  const overview = node('results').innerHTML.split('</section>')[0];
  const warnings = overview.split('<div class="forwarder-alert">').slice(1);
  const saved = window.VersionCompassBuildSnapshot();
  const records = saved.split('<article class="forwarder-record">').slice(1).map(x=>x.split('</article>')[0]);
  for (const items of [warnings,records]) {
    const ack = items.find(r=>r.includes('useACK=true'));
    const pkg = items.find(r=>r.includes('Enterprise 10.4.6'));
    // The UF review deadline can coincide with the package review date.
    const sourceDate = items===warnings ? 'Forwarders source review ' : 'Source reviewed ';
    assert.ok(ack.includes('href="'+sources.ack.url+'"') && ack.includes(sourceDate+'2026-09-28'));
    assert.ok(!ack.includes(sources.maintenance.url) && !ack.includes(sourceDate+'2026-12-08'));
    assert.doesNotMatch(ack,/regression/i);
    assert.ok(pkg.includes('href="'+sources.maintenance.url+'"') && pkg.includes(sourceDate+'2026-12-08'));
    assert.ok(!pkg.includes(sources.ack.url) && !pkg.includes(sourceDate+'2026-09-28'));
  }
  events.beforeprint();
  assert.equal(node('release-report').innerHTML, saved);
  type.value='hf';
  type.change();
  events.beforeprint();
  for (const html of [node('results').innerHTML, window.VersionCompassBuildSnapshot(), node('release-report').innerHTML]) {
    assert.ok(!html.includes(sources.ack.url) && !html.includes('useACK=true'));
    assert.ok(html.includes(sources.maintenance.url));
  }
});

test('Read-only tool scopes source health to the applicable report and retains refusals', () => {
  const {tool, sources} = reader();
  assert.equal(tool.name,'compare_forwarder_routes');
  assert.equal(tool.annotations.readOnlyHint,true);
  const result = tool.execute({routes:[{type:'uf'}, {type:'hf'}, {to:'10.6'}, {from:'10.4'}]});
  const [uf,hf,later,invalid] = result.reports;
  const warning = uf.risks.find(r=>r.source==='ack');
  assert.equal(result.sources[warning.source].url,sources.ack.url);
  assert.equal(warning.reviewed,'2026-09-28');
  const health = uf.sourceHealth.filter(r=>r.url===sources.ack.url);
  assert.equal(health.length,1);
  assert.equal(health[0].grantsApproval,false);
  for (const other of [hf,later]) assert.ok(!other.sourceHealth.some(r=>r.url===sources.ack.url));
  assert.ok(invalid.errors.length && !invalid.risks && !invalid.sourceHealth);
  const blocked = reader('?product=forwarders&from=10.4&to=10.4');
  assert.equal(blocked.node('results').hidden,true);
  assert.throws(()=>blocked.window.VersionCompassBuildSnapshot(),/Resolve selection warnings/);
});

test('issue pointers follow the sender and target on screen, in HTML, print and the adapter',()=>{
  for(const type of ['hf','uf'])for(const to of ['10.0','10.2','10.4','10.6']){
    const {window,node,events,tool,sources}=reader('?product=forwarders&type='+type+'&to='+to);
    const report=tool.execute({routes:[{type,to}]}).reports[0];
    assert.deepEqual([...report.errors],[]);
    const applies=type==='uf'&&to==='10.4';
    assert.equal(report.issueScope.clearance,false);
    assert.deepEqual([...report.issueScope.directories],applies?['known','fixed']:[]);
    events.beforeprint();
    const screen=node('results').innerHTML;
    for(const html of [screen,window.VersionCompassBuildSnapshot(),node('release-report').innerHTML]){
      assert(html.includes(report.issueScope.detail));
      for(const key of ['known','fixed'])assert.equal(html.includes(sources[key].url),applies);
      for(const risk of report.risks)assert(html.includes(risk.detail.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')),risk.title);
    }
    for(const key of ['known','fixed']){
      const selected=report.sourceHealth.filter(r=>r.url===sources[key].url);
      assert.equal(selected.length,Number(applies));
      for(const row of selected)assert.equal(row.grantsApproval,false);
    }
  }
});
test('a drifted directory cannot borrow the recorded sender or line',()=>{
  const {sources,tool}=reader();
  sources.known.url=sources.fixed.url;
  const report=tool.execute({routes:[{type:'uf',to:'10.4'}]}).reports[0];
  assert.deepEqual([...report.issueScope.directories],['fixed']);
  assert.equal(report.issueScope.clearance,false);
});
test('runtime history and technical changes both respect OS filters',()=>{
  for(const os of ['Ubuntu 24.04','macOS 26','Windows Server 2022','unspecified','other']){
    const {window,tool}=reader('?product=forwarders&type=hf&to=10.6&os='+encodeURIComponent(os));
    const report=tool.execute({routes:[{type:'hf',to:'10.6',os}]}).reports[0];
    const windows=/^Windows/.test(os),unknown=['unspecified','other'].includes(os);
    const name='10.6.2 Windows Python SSL';
    assert.equal(report.targetRuntime.some(r=>r.component===name),windows||unknown);
    assert.equal(window.VersionCompassBuildSnapshot().includes(name),windows||unknown);
    assert.equal(report.technical.some(r=>r.component==='Unix service identity'),!windows||unknown);
    assert(report.targetRuntime.some(r=>r.component==='Python application runtime'));
  }
});
test('the Enterprise receiver column cannot clear an intermediate relay',()=>{
 for(const type of ['uf','hf'])for(const destination of ['cmp','hybrid']){
   const {node,tool,window}=reader('?product=forwarders&topology=intermediate&destination='+destination+'&type='+type);
   const {reports}=tool.execute({routes:[{destination,type,topology:'intermediate'},{destination,type}]});
   assert.equal(reports[0].claims[1].relay.clearance,false);
   assert.equal(reports[0].claims[1].relay.status,'not_established');
   assert(!reports[1].claims[1].relay);
   for(const html of [node('results').innerHTML,window.VersionCompassBuildSnapshot()]){
     assert(html.includes('Relay path not established')&&html.includes('This matrix covers a single connection'));
   }
 }
});
