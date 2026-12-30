const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));
const routes = [
  { product: 'platform', platform: 'enterprise', from: '8.1', to: '10.4' },
  { product: 'platform', platform: 'cloud', from: '9.2.2406', to: '10.5.2605' },
  { product: 'platform', platform: 'migration', from: '8.1', to: '10.5.2605' },
  { product: 'es', platform: 'enterprise', host: '9.4', from: '7.3', to: '8.7' },
  { product: 'itsi', platform: 'cloud', host: '10.5.2605', from: '4.20', to: '5.0' },
  { product: 'observability', platform: 'enterprise', host: '9.4', from: 'Sep 2026', to: 'Oct 2026' }
];

async function runtime({ support = true, failure = false, selection = routes[0], hash = '', appSource = null, evidence } = {}) {
  const elements = new Map(), events = {}, registered = new Map();
  let registrations = 0;
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const classes = new Set();
    const el = { id, innerHTML: '', textContent: '', value: '', hidden: false, open: false, checked: false, dataset: {}, style: {}, listeners: {},
      classList: { add: x => classes.add(x), remove: x => classes.delete(x), toggle: (x, enabled) => enabled ? classes.add(x) : classes.delete(x) },
      insertAdjacentHTML: (where, markup) => { assert.equal(where, 'beforeend'); el.innerHTML += markup; },
      addEventListener: (type, fn) => { el.listeners[type] = fn; }, querySelector: () => element(id + '-span'), querySelectorAll: () => [] };
    elements.set(id, el); return el;
  }
  const products = ['platform', 'es', 'itsi', 'observability'].map(value => Object.assign(element('product-' + value), { value }));
  const platforms = ['enterprise', 'cloud', 'migration'].map(value => Object.assign(element('platform-' + value), { value }));
  const labels = platforms.map(input => Object.assign(element('label-' + input.value), { dataset: { platformOption: input.value } }));
  const badgeUrl = read('dist/index.html').match(/class="reviewed" href="([^"]+)"/)[1];
  const badge = { href: badgeUrl };
  const document = {
    getElementById: element, documentElement: element('html'), title: '', addEventListener() {},
    querySelectorAll: selector => selector === 'input[name="product"]' ? products : selector === 'input[name="platform"]' ? platforms : selector === '[data-platform-option]' ? labels : [],
    querySelector: selector => {
      if (selector === 'a.reviewed') return badge;
      const match = selector.match(/input\[name="(product|platform)"\]\[value="([^"]+)"\]/);
      return match ? element(match[1] + '-' + match[2]) : null;
    }
  };
  if (support) document.modelContext = { registerTool: (tool, options) => {
    registrations++;
    if (failure && registrations === 2) throw new Error('Simulated unsupported registration');
    assert(!registered.has(tool.name), 'duplicate registration');
    registered.set(tool.name, tool);
    options.signal.addEventListener('abort', () => registered.delete(tool.name));
  } };
  const window = { location: { search: '?' + new URLSearchParams(selection), hash, href: 'https://versioncompass.com/?' + new URLSearchParams(selection) + hash }, history: { replaceState: (_a, _b, url) => { const next=new URL(url,'https://versioncompass.com/'); window.location.search = next.search; window.location.hash=next.hash; window.location.href = next.href; } },
    addEventListener: (type, fn) => { (events[type] ||= []).push(fn); }, setTimeout: fn => fn(), print: () => {} };
  const context = vm.createContext({ window, document, navigator: {}, URL, URLSearchParams, AbortController, console: { warn: () => {} } });
  // Load the browser's register even when the optional answer modules are absent.
  // Explicit false simulates an outage independently.
  if (evidence === undefined) vm.runInContext(read('dist/source-register.js'), context);
  if (evidence) for (const file of ['source-register.js', 'answer-core.js', 'route-brief.js']) {
    vm.runInContext(read('dist/' + file), context, { filename: file });
  }
  for (const file of ['environment-data.js','environment.js','data.js', 'product-data.js', 'guidance-data.js', 'comparison.js', 'guidance.js', 'evidence.js', 'release-print.js', 'app.js', 'webmcp.js']) vm.runInContext(file==='app.js'&&appSource!==null?appSource:read('dist/' + file), context, { filename: file });
  await tick();
  return { window, document, elements, registered, context, badge, events, registrations: () => registrations,
    run: (name, input) => plain(registered.get('versioncompass_' + name).execute(input)),
    dispatch: async name => { for (const fn of events[name] || []) fn(); await tick(); } };
}

test('managed applications retain their historical references without prescribing a customer-run server upgrade', async () => {
  for (const [product,from,to] of [['itsi','4.20','5.0.1'],['es','7.3','8.7']]) {
    const selection={product,from,to,platform:'cloud',host:'10.7'};
    const app=await runtime({selection,evidence:true});
    const track=app.window.SPLUNK_DATA.productTracks[product];
    const report=app.run('compare_routes',{routes:[selection]}).reports[0];
    assert.match(report.managedActionLimit,/Confirm ownership with Splunk/);
    assert.equal(report.readiness[0].source,track.cloudServiceSource);
    assert(!report.readiness.some(x=>/Create and validate a full ITSI backup|Test the supported platform/.test(x.title)));
    if(product==='itsi')assert.equal(report.readiness[1].source,track.relatedAppsSource);
    for(const kind of ['readiness','breakingChanges','technicalChanges','features']){
      assert(report[kind].length,kind);
      for(const [i,row] of report[kind].entries()){
        const scope=report.citationScopes[kind][i];
        assert.equal(scope.index,i);
        assert.equal(scope.clearance,false);
        if(row.held){assert(scope.held);continue}
        assert.equal(scope.managed,true);
        if(row.release)assert.equal(scope.release,row.release);
        assert.match(scope.qualification,kind==='features'?/tenant rollout/:/Confirm ownership with Splunk/);
      }
    }
    const enterprise=app.run('compare_routes',{routes:[{...selection,platform:'enterprise',host:'9.4'}]}).reports[0];
    assert(!enterprise.managedActionLimit);
    assert(enterprise.readiness.some(x=>x.source===track.compatibilitySource));
    assert(enterprise.citationScopes.readiness.every(x=>!x.managed));
    if(product==='es'){
      const step=report.readiness.find(x=>x.supportingSource?.includes('/8.7/ai-assistant'));
      assert(step&&step.release==='8.7'&&step.source!==step.supportingSource);
    }
  }
});

test('ITSI managed references respect the release line and leave matrix-only gaps explicit',async()=>{
  const app=await runtime({evidence:true}),track=app.window.SPLUNK_DATA.productTracks.itsi;
  for(const to of track.releases.slice(1)){
    const request={product:'itsi',platform:'cloud',host:'10.7',from:'4.15',to};
    const result=app.run('compare_routes',{routes:[request]}).reports[0];
    const check=result.readiness[1],reference=track.releasesData[to].source;
    assert(!result.readiness.slice(0,2).some(x=>x.source===track.compatibilitySource));
    if(to==='4.17'){
      assert.equal(check.source,track.cloudServiceSource);
      assert.match(check.detail,/lacks the release notes/);
    }else if(to.startsWith('4.')){
      assert.equal(check.source,reference);
      assert(!check.supportingSource);
    }else{
      assert.equal(check.source,track.relatedAppsSource);
      assert.equal(check.supportingSource,reference);
    }
  }
});

// The two migration rows changed after their original reviews. Neither may
// acquire a citation or clearance by inheriting the old row's evidence.
function checkCitation(selection, section, index, item, citation) {
  const migration = selection.product === 'platform' && selection.platform === 'migration';
  // The runtime comparison lost its 4.x baseline. A separate 5.0
  // requirement still carries the Python 3.13 blocker. No inherited proof.
  if (selection.product === 'itsi' && section === 'technicalChanges' &&
      ['ITSI Python runtime','Related apps and add-ons'].includes(item.component)) {
    assert.match(selection.from, /^4\.(15|17|18|19|20|21)$/);
    assert.match(selection.to, /^5\.0(?:\.[123])?$/);
    assert.deepEqual(item, {
      milestone: '5.0', component: item.component, held: true,
      technicalEvidence: { status: 'unmapped', id: null, originalDate: null, sources: [], clearance: false },
      domain: 'Evidence review', changeType: 'Withheld', actionLevel: 'Review',
      action: 'Keep this step on hold. Confirm the original release record and its sources before proceeding.'
    });
    assert.deepEqual(citation, { index, held: true, clearance: false });
    return 'withheld';
  }
  if (migration && section === 'technicalChanges' && index === 2) {
    assert.deepEqual(item, {
      milestone: 'Enterprise → Cloud', component: 'Forwarding trust', held: true,
      technicalEvidence: { status: 'unmapped', id: null, originalDate: null, sources: [], clearance: false },
      domain: 'Evidence review', changeType: 'Withheld', actionLevel: 'Review',
      action: 'Keep this step on hold. Confirm the original release record and its sources before proceeding.'
    });
    assert.deepEqual(citation, { index, held: true, clearance: false });
    return 'withheld';
  }
  if (migration && section === 'breakingChanges' && index === 1) {
    assert.deepEqual(item, {
      title: 'Verify a changed requirement', level: 'Blocker', source: null, release: 'Migration',
      breaking: true, milestone: 'Migration',
      detail: 'This check is missing or has changed since the recorded review. Stop and confirm the requirement with Splunk before proceeding.'
    });
    assert.deepEqual(citation, {
      index, scope: 'Migration', release: 'Migration', role: 'potential impact', clearance: false, managed: false,
      qualification: 'Migration. Evidence is missing for this potential impact. Keep the step on hold.', responsibility: ''
    });
    return 'withheld';
  }
  assert.match(item.source, /^https:\/\//);
  assert.equal(new URL(item.source).protocol, 'https:');
  assert(!item.held);
  return 'cited';
}

test('Cloud migration alone warns about conflicting forwarding instructions without granting clearance', async () => {
  const rt = await runtime({ evidence: true });
  const migration = routes[2];
  const compare = (selection, options = {}) =>
    rt.run('compare_routes', { routes: [selection], ...options }).reports[0];
  const full = compare(migration);
  for (const result of [full, compare(migration, { include: [] })]) {
    assert.match(result.decision.next, /conflicting instructions about requireClientCert in server\.conf/);
    assert.match(result.decision.next, /Do not change certificate requirements based on this guide\./);
    assert.doesNotMatch(JSON.stringify(result), /requireClientCert\s*=\s*(true|false)/i);
    assert(!result.decision.clearance);
    const refs = result.decision.sources.filter(s => s.uses?.some(u => u.claim === 'forwarding-trust'));
    assert.equal(refs.length, 1);
    assert.equal(refs[0].citation.historyOnly, true);
    assert.equal(refs[0].url, rt.window.SPLUNK_DATA.migration.sources.prepare);
  }
  for (const route of [routes[0], routes[1]]) assert.doesNotMatch(compare(route).decision.next, /requireClientCert/);
  for (const [section, index] of [['technicalChanges', 2], ['breakingChanges', 1]]) {
    const item = full[section][index], cite = full.citationScopes[section][index];
    assert.equal(checkCitation(migration, section, index, item, cite), 'withheld');
    assert.throws(() => checkCitation(migration, section, index, { ...item, source: 'https://example.org' }, cite));
    assert.throws(() => checkCitation(migration, section, index, item, { ...cite, clearance: true }));
    assert.throws(() => checkCitation(routes[1], section, index, item, cite));
    assert.throws(() => checkCitation(migration, section, index + 1, item, cite));
  }
});

test('catalog and batches use current data, exact identifiers, citations, and isolated results', async () => {
  const rt = await runtime();
  assert.equal(rt.registered.size, 3);
  for (const tool of rt.registered.values()) assert.equal(tool.annotations.readOnlyHint, true);
  const catalog = rt.run('get_catalog', {});
  assert.equal(catalog.products.length, 4);
  assert.equal(catalog.metadata.reviewedDate, rt.badge.href.match(/(\d{4}-\d{2}-\d{2})\.md/)[1]);
  let comparisons = 0, migrations = 0, withheld = 0, cited = 0, dependencies = 0, removals = 0;
  for (const product of catalog.products) for (const context of product.contexts) {
    for (const from of context.sourceReleases) for (const to of context.targetReleases) {
      if (context.platform !== 'migration' && context.targetReleases.findIndex(x => x.id === to.id) <= context.sourceReleases.findIndex(x => x.id === from.id)) continue;
      const selection = { product: product.id, platform: context.platform, from: from.id, to: to.id };
      if (context.hostReleases.length) selection.host = context.hostReleases.at(-1);
      const result = rt.run('compare_routes', { routes: [selection] });
      assert.equal(result.ok, true, JSON.stringify(selection));
      const report = result.reports[0];
      const crossing = selection.product === 'itsi' && /^4\./.test(selection.from) && /^5\.0(?:\.[123])?$/.test(selection.to);
      const held = report.technicalChanges.filter(x=>x.milestone==='5.0'&&x.held);
      if (selection.product==='itsi') {
        assert.deepEqual(held.map(x=>x.component),crossing?['ITSI Python runtime','Related apps and add-ons']:[]);
        if(crossing) dependencies++;
      }
      const removal=selection.product==='observability' && selection.to==='Nov 2026';
      assert.equal(Boolean(report.collectorCheck),removal);
      if(removal){
        assert.equal(report.collectorCheck.clearance,false);
        const tag='https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.165.1';
        const risk=report.breakingChanges.filter(item=>item.source===tag);
        assert.equal(risk.length,1);
        assert.equal(risk[0].breaking,true);
        assert.equal(risk[0].level,'Required');
        removals++;
      }
      for (const section of ['features', 'technicalChanges', 'breakingChanges', 'readiness']) {
        assert.equal(report.counts[section], report[section].length);
        report[section].forEach((item, index) => {
          const citation = report.citationScopes[section][index];
          if (checkCitation(selection, section, index, item, citation) === 'cited') cited++;
          else withheld++;
        });
      }
      assert.deepEqual(Object.fromEntries(new URL(report.reportUrl).searchParams), { ...selection, reviewed: rt.window.SPLUNK_DATA.guidance.reviewed });
      if (report.path.kind === 'enterprise_upgrade') assert.notEqual(report.path.status, 'unknown');
      if (selection.platform === 'migration') migrations++;
      comparisons++;
    }
  }
  assert.deepEqual({ comparisons, migrations, withheld, cited },
    { comparisons: 482, migrations: 110, withheld: 220 + 48 + 48, cited: 22241 - 48 - 48 + 16 });
  assert.deepEqual([dependencies,removals],[48,16]);
  const before = plain(rt.window.VersionCompassPage.getSelection()), beforeUrl = rt.window.location.href;
  const batch = rt.run('compare_routes', { routes: routes.slice(0, 5) });
  assert.equal(batch.reports.length, 5);
  assert.equal(batch.reports[3].compatibility.title, 'Pairing absent from this row');
  assert.equal(batch.reports[3].compatibility.actionUrl, undefined);
  assert.equal(batch.reports[3].compatibility.matrix.host, '9.4.x');
  assert.equal(batch.reports[4].path.kind, 'product_milestones');
  assert.deepEqual(plain(rt.window.VersionCompassPage.getSelection()), before);
  assert.equal(rt.window.location.href, beforeUrl);
  batch.reports[0].technicalChanges[0].component = 'mutated';
  assert.notEqual(rt.run('compare_routes', { routes: [routes[0]] }).reports[0].technicalChanges[0].component, 'mutated');
  const summary = rt.run('compare_routes', { routes: [routes[0]], include: [] }).reports[0];
  assert(!Object.hasOwn(summary, 'features'));
  assert(summary.counts.features > 0);
});

test('Enterprise 10.6 routes use the exact versioned upgrade source', async () => {
  const rt = await runtime();
  for (const from of ['9.4','10.0','10.2','10.4']) {
    const report = rt.run('compare_routes', { routes: [{ product:'platform', platform:'enterprise', from, to:'10.6' }] }).reports[0];
    assert.equal(report.path.status, 'documented_in_curated_graph');
    assert.match(report.path.source, /\/10\.6\/upgrade-or-migrate-splunk-enterprise\/how-to-upgrade-splunk-enterprise$/);
  }
});

test('invalid and ambiguous input is rejected without defaulting to a different route', async () => {
  const rt = await runtime();
  for (const input of [null, [], {}, { routes: [] }, { routes: Array(6).fill(routes[0]) },
    { routes: [{ ...routes[0], from: '9.4.9' }] }, { routes: [{ ...routes[0], to: '8.1' }] },
    { routes: [{ ...routes[0], from: '10.4', to: '9.4' }] }, { routes: [{ ...routes[0], product: '__proto__' }] },
    { routes: [{ ...routes[3], host: undefined }] }, { routes: [{ ...routes[3], platform: 'migration' }] },
    { routes: [{ ...routes[0], host: '9.4' }] }, { routes: [routes[0]], include: ['bogus'] },
    { routes: [routes[0]], include: ['features', 'features'] }, { routes: [routes[0]], extra: true },
    { routes: [routes[0], { ...routes[3], to: '999' }] }]) {
    const response = rt.run('compare_routes', input);
    assert.equal(response.ok, false, JSON.stringify(input));
    assert(!response.reports);
  }
  assert.equal(rt.run('get_catalog', { products: [] }).ok, false);
});

test('shared UI and tool reports agree across journeys, URL restoration, controls, and print', async () => {
  for (const selection of routes) {
    const rt = await runtime({ selection });
    const current = rt.run('get_current_report', {}).report;
    const compared = rt.run('compare_routes', { routes: [selection] }).reports[0];
    assert.deepEqual(current, compared);
    assert(rt.elements.get('selection-note').textContent.includes(String(current.counts.technicalChanges)));
    assert.equal(rt.elements.get('host-release-field').hidden, selection.product === 'platform');
    assert.equal(rt.elements.get('technical-panel').open, false);
    await rt.dispatch('beforeprint');
    assert.equal(rt.elements.get('technical-panel').open, true);
    await rt.dispatch('afterprint');
    assert.equal(rt.elements.get('technical-panel').open, false);
    rt.elements.get('technical-panel').open = true;
    await rt.dispatch('beforeprint'); await rt.dispatch('afterprint');
    assert.equal(rt.elements.get('technical-panel').open, true);
  }
  const rt = await runtime();
  rt.elements.get('product-itsi').listeners.change();
  assert.equal(rt.run('get_current_report', {}).report.selection.product, 'itsi');
  assert.equal(rt.elements.get('host-release-field').hidden, false);
  rt.elements.get('product-platform').listeners.change();
  rt.elements.get('platform-migration').listeners.change();
  assert.match(rt.elements.get('from-release').innerHTML, /value="10.4"/);
  rt.elements.get('from-release').value = '10.4'; rt.elements.get('from-release').listeners.change();
  assert.equal(rt.run('get_current_report', {}).report.selection.from, '10.4');
});

test('missing graph paths remain unknown; live data updates reach tools without a second dataset', async () => {
  const rt = await runtime();
  rt.window.SPLUNK_DATA.enterprise.edges = {};
  const report = rt.run('compare_routes', { routes: [routes[0]] }).reports[0];
  assert.equal(report.path.status, 'unknown'); assert.deepEqual(report.path.nodes, []);
  rt.elements.get('to-release').listeners.change();
  assert.match(rt.elements.get('path-intro').textContent, /No supported upgrade path/);
  rt.window.SPLUNK_DATA.enterprise.releasesData['10.4'].features.push(['Test new data', 'Platform operations', 'Outcome', 'Detail']);
  assert(rt.run('compare_routes', { routes: [routes[0]] }).reports[0].features.some(x => x.title === 'Test new data'));
  rt.badge.href = 'https://github.com/LeiterConsulting/splunk-version-value-explorer/blob/main/docs/releases/2026-09-20.md';
  assert.equal(rt.run('get_catalog', {}).metadata.reviewedDate, '2026-09-20');
});

test('unsupported browsers, registration failures, duplicate scripts, and page lifecycle are safe', async () => {
  const unsupported = await runtime({ support: false });
  assert.equal(unsupported.registered.size, 0);
  assert(unsupported.elements.get('selection-note').textContent);
  const failed = await runtime({ failure: true }); assert.equal(failed.registered.size, 0);
  const rt = await runtime();
  vm.runInContext(read('dist/webmcp.js'), rt.context); await tick();
  assert.equal(rt.registrations(), 3);
  await rt.dispatch('pageshow'); assert.equal(rt.registrations(), 3);
  await rt.dispatch('pagehide'); assert.equal(rt.registered.size, 0);
  await rt.dispatch('pageshow'); assert.equal(rt.registered.size, 3);
  assert.equal(rt.registrations(), 6);
});

test('historical links preserve routes, explain newer guidance, and offer optional newer targets', async () => {
  const selection = { platform: 'enterprise', from: '8.2', to: '9.4', reviewed: '2026-09-01' };
  const rt = await runtime({ selection });
  const context = plain(rt.window.VersionCompassPage.getLinkContext());
  assert.equal(context.needsConfirmation, false);
  assert.equal(rt.window.VersionCompassPage.getSelection().to, '9.4');
  const currentGuidance = context.reasons.find(x => x.code === 'newer_guidance');
  assert(currentGuidance);
  assert.equal(currentGuidance.source, 'https://github.com/LeiterConsulting/splunk-version-value-explorer/blob/main/'+require('../scripts/release-archive.cjs').discover(root)[0].file);
  const newer = context.reasons.find(x => x.code === 'newer_target');
  assert.equal(new URLSearchParams(newer.actionUrl).get('to'), '10.6');
  assert.equal(new URLSearchParams(newer.actionUrl).get('from'), '8.2');
  assert.match(rt.elements.get('link-notice').innerHTML, /original target is preserved/);
  assert.match(rt.elements.get('print-link-notice').innerHTML, /2026-09-01/);
  assert.equal(rt.run('get_current_report', {}).report.selection.to, '9.4');
  const activeReview = rt.window.SPLUNK_DATA.guidance.reviewed;
  rt.window.SPLUNK_DATA.guidance.reviewed = '2026-10-06';
  rt.window.location.search = '?product=platform&platform=enterprise&from=8.2&to=9.4&reviewed=2026-09-01';
  await rt.dispatch('popstate');
  const legacyGuidance = plain(rt.window.VersionCompassPage.getLinkContext()).reasons.find(x => x.code === 'newer_guidance');
  assert.match(legacyGuidance.source, /\/docs\/releases\/2026-10-06\.md$/);
  rt.window.SPLUNK_DATA.guidance.reviewed = activeReview;
  rt.window.location.search = '?product=platform&platform=cloud&from=9.3.2408&to=10.4.2604';
  await rt.dispatch('popstate');
  assert.equal(rt.run('get_current_report', {}).report.selection.to, '10.4.2604');
});

test('unknown, incomplete, repeated, and reversed URL values never produce a replacement report', async () => {
  const bad = [
    { ...routes[0], from: '8.2.99' },
    { ...routes[0], to: '<img src=x onerror=alert(1)>' },
    { ...routes[0], product: '__proto__' },
    { ...routes[0], from: '10.4', to: '9.4' },
    { ...routes[0], from: '10.4' },
    { ...routes[0], to: undefined },
    { product: 'es', platform: 'enterprise', from: '7.3', to: '8.7' },
    { ...routes[0], reviewed: '2026-02-30' },
    { ...routes[0], host: '9.4' },
    [['from','9.4'],['from','9.3'],['to','10.4']]
  ];
  for (const selection of bad) {
    const rt = await runtime({ selection });
    assert.equal(rt.elements.get('results').hidden, true, JSON.stringify(selection));
    assert.equal(rt.elements.get('copy-link').disabled, true);
    assert.equal(rt.elements.get('print-report').disabled, true);
    assert.equal(rt.window.location.search, '?' + new URLSearchParams(selection));
    assert.equal(rt.run('get_current_report', {}).ok, false);
    assert(!rt.elements.get('link-notice').innerHTML.includes('<img'));
    assert.equal(rt.run('compare_routes', { routes: [routes[0]] }).ok, true);
    rt.elements.get('accept-link-selections').listeners.click();
    assert.equal(rt.elements.get('results').hidden, false);
    assert.equal(rt.run('get_current_report', {}).ok, true);
  }
  const rt = await runtime({ selection: { ...routes[0], from: 'missing' } });
  rt.elements.get('from-release').value = '9.3';
  rt.elements.get('from-release').listeners.change();
  assert.equal(rt.run('get_current_report', {}).report.selection.from, '9.3');
  const home = await runtime({ selection: {} });
  assert.equal(home.window.VersionCompassPage.getLinkContext().needsConfirmation, false);
  assert.equal(home.elements.get('link-notice').hidden, true);
});

test('every published report URL resolves exactly and only explicit aliases permit remapping', async () => {
  const rt = await runtime();
  const g = rt.window.VersionCompassGuidance;
  const defaults = { platform: { enterprise: {from:'9.4',to:'10.4'}, cloud: {from:'9.3.2408',to:'10.5.2605'}, migration: {from:'9.4',to:'10.5.2605'} } };
  const catalog = rt.run('get_catalog', {}).products;
  for (const product of catalog) {
    if (product.id !== 'platform') defaults[product.id] = {};
    for (const ctx of product.contexts) {
      if (product.id !== 'platform') defaults[product.id][ctx.platform] = {from:ctx.sourceReleases[0].id,to:ctx.latest,host:ctx.hostReleases.at(-1)};
      for (const from of ctx.sourceReleases) for (const to of ctx.targetReleases) {
        if (ctx.platform !== 'migration' && ctx.targetReleases.findIndex(x=>x.id===to.id) <= ctx.sourceReleases.findIndex(x=>x.id===from.id)) continue;
        const state = {product:product.id,platform:ctx.platform,from:from.id,to:to.id,category:'security'};
        if (product.id !== 'platform') state.host = ctx.hostReleases.at(-1);
        const resolved = g.resolveUrl(g.routeUrl(state),defaults);
        assert.equal(resolved.needsConfirmation,false);
        for (const [key,value] of Object.entries(state)) assert.equal(resolved.state[key],value);
      }
    }
  }
  rt.window.SPLUNK_DATA.guidance.urlAliases.releases['platform:enterprise'] = { 'legacy-9.4': {to:'9.4',reason:'Test documented identifier rename.',source:'https://example.com/mapping'} };
  const mapped = g.resolveUrl('?from=legacy-9.4&to=10.4',defaults);
  assert.equal(mapped.needsConfirmation,false);
  assert.equal(mapped.state.from,'9.4');
  assert.equal(mapped.reasons[0].code,'mapped_identifier');
  const future = g.resolveUrl('?from=9.4&to=10.4&reviewed=2099-01-01',defaults);
  assert(future.reasons.some(x=>x.code==='newer_link'));
});

test('support windows use explicit dates, maintenance lines, and distinct managed-service context', async () => {
  const rt = await runtime();
  const lifecycle = rt.window.VersionCompassGuidance.lifecycle;
  assert.equal(lifecycle('platform','enterprise','9.4','2026-09-19').status,'ending_soon');
  assert.equal(lifecycle('platform','enterprise','9.4','2026-12-15').daysRemaining,1);
  assert.equal(lifecycle('platform','enterprise','9.4','2026-12-16').status,'end_of_support');
  assert.equal(lifecycle('platform','enterprise','10.4','2026-09-19').status,'supported');
  assert.equal(lifecycle('platform','enterprise','8.1','2026-09-19').endOfSupport,'2023-04-19');
  assert.equal(lifecycle('itsi','enterprise','5.0.2','2026-09-19').endOfSupport,lifecycle('itsi','enterprise','5.0','2026-09-19').endOfSupport);
  assert.equal(lifecycle('platform','cloud','10.5.2605','2026-09-19').endOfSupport,null);
  assert.equal(lifecycle('observability','enterprise','Sep 2026','2026-09-19').status,'service_milestone');
  assert.equal(lifecycle('observability','enterprise','Oct 2026','2026-10-13').status,'service_milestone');
  assert.equal(lifecycle('platform','enterprise','unknown','2026-09-19').status,'unverified');
});

test('Enterprise 10.4 exposes the exact maintenance floor without becoming a Cloud rule', async () => {
  const rt = await runtime();
  const enterprise = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'enterprise', from: '10.2', to: '10.4' }] }).reports[0];
  const maintenance = enterprise.technicalChanges.find(item => item.component === 'Enterprise 10.4 maintenance target');
  assert.equal(maintenance.from, 'Splunk Enterprise 10.4.2');
  assert.match(maintenance.to, /10\.4\.6 \(build 9074c80013a8\).*checked December 8, 2026.*10\.4\.4 remains the October 21 advisory-specific floor/);
  const official='https://advisory.splunk.com/advisories/SVD-2026-1007';
  const exact=require('../content/datasets/platform.json').enterprise.releasesData['10.4'];
  const security=enterprise.technicalChanges.find(item=>item.component==='Enterprise 10.4 October security floor');
  for(const [row,index] of [[maintenance,4],[security,3]]) {
    assert.equal(row.implication,exact.technicalChanges[index].implication);
    assert.match(row.implication,/SVD-2026-1007.*10\.4\.0 through 10\.4\.3/);
    assert.equal(row.action,exact.technicalChanges[index].action);
    assert.doesNotMatch(row.action+' '+row.implication,/never use 10\.4\.2|avoid 10\.4\.2|pipeline blockage/i);
    assert.equal(row.technicalEvidence.clearance,false);
    assert.equal(row.technicalEvidence.status,'undated');
  }
  assert.equal(maintenance.supportingSource,official);
  assert.deepEqual(maintenance.technicalEvidence.sources,[{role:'primary',url:maintenance.source},{role:'supporting',url:official}]);
  const blocker=enterprise.breakingChanges.find(r=>r.title==='Target Enterprise 10.4.4');
  assert.equal(blocker.detail,exact.requirements[1][1]);assert.equal(blocker.source,official);assert(blocker.breaking);
  assert.match(blocker.detail,/SVD-2026-1007.*10\.4\.4.*Review later maintenance releases separately/);
  assert.equal(maintenance.source, 'https://www.splunk.com/en_us/download/previous-releases.html');
  assert.match(enterprise.technicalChanges.find(item => item.component === 'Enterprise 10.4 October security floor').source, /SVD-2026-1007$/);
  assert(enterprise.breakingChanges.some(item => item.title === 'Target Enterprise 10.4.4' && item.breaking));
  const cloud = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.4.2604', to: '10.5.2605' }] }).reports[0];
  assert(!cloud.technicalChanges.some(item => item.component === 'Enterprise 10.4 maintenance target'));
  assert(!cloud.breakingChanges.some(item => item.title === 'Target Enterprise 10.4.4'));
  const cloudMaintenance = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.2.2510', to: '10.4.2604' }] }).reports[0];
  assert(cloudMaintenance.technicalChanges.some(item => item.component === 'Cloud 10.4 maintenance build' && item.to.includes('10.4.2604.15')));
  assert(cloudMaintenance.readiness.some(item => item.title === 'Confirm Cloud 10.4.2604.15 before relying on its fixes' && item.detail.includes('stack-specific')));
});

test('Enterprise Security 8.7 preserves the line selector while exposing the exact 8.7.1 eligibility change', async () => {
  const rt = await runtime();
  const report = rt.run('compare_routes', { routes: [{ product: 'es', platform: 'enterprise', host: '10.6', from: '8.6', to: '8.7' }] }).reports[0];
  const builders = report.features.find(item => item.title === 'Connector and Automation Builder agents');
  assert.match(builders.detail, /8\.7\.1/);
  assert.match(builders.detail, /all eligible users/);
  assert(report.readiness.some(item => item.title === 'Confirm Enterprise Security 8.7 edition and eligibility'));
  assert.equal(rt.window.SPLUNK_DATA.productTracks.es.latest, '8.8');
});

test('Enterprise Security 8.8 GA preserves feature access and exact matrix scope', async () => {
  const rt = await runtime();
  const enterprise = rt.run('compare_routes', { routes: [{ product: 'es', platform: 'enterprise', host: '10.4', from: '8.7', to: '8.8' }] }).reports[0];
  assert.equal(enterprise.compatibility.status, 'warning','no scoped approval in this fixture');
  assert.deepEqual(enterprise.compatibility.matrix.entries,['8.8']);
  for (const title of ['Investigation aggregation', 'Detection rerun', 'Quick search and advanced filtering']) assert(enterprise.features.some(item => item.title === title), title);
  assert(enterprise.breakingChanges.some(item => item.title === 'Confirm ES 8.8 feature access' && item.breaking && item.detail.includes('November 4, 2026')));
  assert(enterprise.breakingChanges.some(item => item.title === 'Match an exact supported Splunk Enterprise host' && item.detail.includes('10.2.x and 10.4.x') && item.detail.includes('Enterprise 10.6.0 lists ES 8.8')));
  assert(enterprise.readiness.some(item => item.detail.includes('BLUERIDGE-26142') && item.detail.includes('ARI-619')));
  assert(enterprise.breakingChanges.some(item => item.title === 'Check the ES 8.8.0 known-issues list'));
  assert(enterprise.breakingChanges.some(item => item.detail.includes('Send SH Metadata to SECA')));
  const trust = enterprise.technicalChanges.find(item => item.component === 'ES-SOAR hybrid certificate trust');
  assert.match(trust.from, /public certificate authority/);
  assert.match(trust.to, /private or public certificate authority/);
  const unsupported = rt.run('compare_routes', { routes: [{ product: 'es', platform: 'enterprise', host: '10.6', from: '8.7', to: '8.8' }] }).reports[0];
  assert.equal(unsupported.compatibility.status, 'warning');
  assert.match(unsupported.compatibility.title, /Check the exact Enterprise 10.6 build/);
  assert(unsupported.breakingChanges.some(item => item.detail.includes('A generic 10.6 selection cannot establish compatibility.')));
  assert.equal(rt.run('compare_routes',{routes:[{product:'es',platform:'enterprise',host:'10.6.1.1',from:'8.7',to:'8.8'}]}).ok,false);
  const cloud = rt.run('compare_routes', { routes: [{ product: 'es', platform: 'cloud', host: '10.6', from: '8.7', to: '8.8' }] }).reports[0];
  assert.equal(cloud.compatibility.status, 'warning');
  assert.match(cloud.compatibility.detail, /published but not yet the managed Cloud pairing/);
  assert(!cloud.breakingChanges.some(x => /exact supported Splunk Enterprise|ES 8.8 migration impact/.test(x.title)));
  assert(unsupported.breakingChanges.some(x => x.source.endsWith('/limitations') && x.detail.includes('can degrade ES 8.8')));
  assert(!enterprise.breakingChanges.some(x => x.title.includes('ES 8.8 migration impact')));
  assert.doesNotMatch(JSON.stringify(unsupported), /10[.]6[.]1[.]1 (and higher|row lists)/);
  for (const report of [enterprise, unsupported, cloud]) {
    const timing = report.technicalChanges.find(item => item.component === 'ES 8.8 Mission Control migration window');
    assert.match(timing.from, /Platform 10\.5 or lower/);
    assert.match(timing.to, /Platform 10\.6 or later is already installed/);
    assert.equal(timing.verified, undefined);
    assert.match(timing.to, /On a self-managed search head/);
    if (report === cloud) {
      assert.match(timing.implication, /does not predict a managed Cloud maintenance window/);
      assert.match(timing.action, /retention requirements with Splunk Support/);
      assert.doesNotMatch(JSON.stringify(timing), /five additional minutes per GB|at least 24 hours|runs in the background|reduce the mc_incidents/);
    } else {
      assert.match(timing.action, /reduce the mc_incidents collection size/);
      assert.match(timing.action, /at least 24 hours before the upgrade/);
      assert.match(timing.implication, /five additional minutes per GB/);
      assert.match(timing.implication, /after ES 8\.8.*background/);
    }
    assert.match(timing.from, /on-premises search-head upgrade guide/);
    assert.match(timing.action, /Splunk coordinates managed Cloud upgrades/);
  }
});

test('ES 8.8 to 8.9 compares investigation retention without qualifying an upgrade', async () => {
  const selection = { product: 'es', platform: 'enterprise', host: '10.6', from: '8.8', to: '8.9' };
  const rt = await runtime({ selection });
  assert.deepEqual(plain(rt.window.VersionCompassPage.getSelection()), { ...selection, category: 'All', environment: {}, environmentErrors: [] });
  assert.equal(rt.elements.get('print-report').disabled, false);

  const result = rt.run('compare_routes', { routes: [selection, { ...selection, platform: 'cloud', host: '10.7' }] });
  assert.equal(result.ok, true);
  for (const report of result.reports) {
    assert.equal(report.path.status, 'planning_milestones');
    assert.deepEqual(report.path.nodes, ['8.8', '8.9']);
    assert.equal(report.compatibility.status, 'warning');
    assert.equal(report.compatibility.title, 'Release comparison only');
    assert.equal(report.compatibility.actionUrl, undefined);
    assert.equal(report.features.length, 0);
    const [retention] = report.technicalChanges;
    assert.equal(report.technicalChanges.length, 1);
    assert.match(retention.from, /8\.8\.0 ships .* enabled/);
    assert.match(retention.to, /8\.9\.0 ships .* disabled/);
    assert.match(retention.implication, /retention enabled .* closed investigations .* 90 days without an update/);
    assert.match(retention.implication, /team queue can have a different period/);
    assert.match(retention.implication, /kvcollection_retention_archive\. That index has its own retention settings/);
    assert.match(retention.action, /effective investigation retention input and each team queue override before and after/);
    assert.match(retention.source, /\/administer\/8\.9\/investigations\//);
    assert.match(retention.supportingSource, /\/administer\/8\.8\/investigations\//);
    assert.equal(retention.verified, undefined);
    const manual = report.readiness.find(row => row.title === 'Review investigation retention before upgrading');
    assert.match(manual.detail, /broader 90-day wording .* disabled 8\.9\.0 default/);
    assert.match(manual.source, /\/install\/8\.9\/upgrading\//);
  }
  assert.match(result.reports[1].compatibility.detail, /Confirm the exact managed pairing, stack availability, and rollout/);

  const prior = rt.run('compare_routes', { routes: [{ ...selection, host: '10.4', from: '8.7', to: '8.8' }] }).reports[0];
  assert.equal(prior.compatibility.status, 'warning');
  assert.deepEqual(prior.compatibility.matrix.entries,['8.8']);
  assert(!prior.technicalChanges.some(row => row.component === 'ES investigation retention'));
  for (const invalid of [{ ...selection, to: '8.9.0' }, { ...selection, host: '10.6.1.1' }]) {
    assert.equal(rt.run('compare_routes', { routes: [invalid] }).ok, false);
  }
});

test('September Observability additions preserve SaaS, private-runner, and Cloud-route boundaries', async () => {
  const rt = await runtime();
  const selection = { product: 'observability', platform: 'cloud', host: '10.5.2605', from: 'Jul 2026', to: 'Sep 2026' };
  const report = rt.run('compare_routes', { routes: [selection] }).reports[0];
  for (const title of ['Delegated APM rule management', 'RUM Business Journeys', 'Synthetics private runner updates', 'Observability Logs', 'Cloud 10.6 free-edition onboarding', '.NET instrumentation 1.16', 'Browser RUM 3.2', 'Quieter Kubernetes Autodetect', 'Detector Optimization', 'Node.js instrumentation 4.12', 'Java instrumentation 2.31.3', 'Python instrumentation 2.13']) {
    assert(report.features.some(item => item.title === title), title);
  }
  for (const [title, source] of [['Collector 0.162 migration controls','https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.162.0'],['Kubernetes chart 0.162','https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.0'],['Python instrumentation 2.13','https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.1']]) {
    const feature = report.features.find(item=>item.title===title);
    assert.equal(feature.source,source); assert.match(feature.milestone,/Separately versioned.*October/);
  }
  assert(report.technicalChanges.some(item => item.component === 'Synthetics private runner' && item.to.includes('1.44.0') && item.to.includes('1.39.0')));
  assert(report.technicalChanges.some(item => item.component === 'Observability Logs operating boundary' && item.implication.includes('not a customer-managed log service')));
  assert(report.technicalChanges.some(item => item.component === '.NET instrumentation installer verification' && item.to.includes('requires GitHub CLI by default')));
  assert(report.technicalChanges.some(item => item.component === 'Browser RUM navigation configuration' && item.to.includes('deprecated alias')));
  assert(report.breakingChanges.some(item => item.title === 'Provide GitHub CLI for .NET 1.16 installer verification' && item.breaking));
  assert(report.readiness.some(item => item.title === 'Treat Cloud 10.6 trial onboarding as stack-specific' && item.detail.includes('requires Splunk Cloud Platform 10.6') && item.detail.includes('not a statement of the current service pairing')));
  assert(report.breakingChanges.some(item => item.title === 'Reconcile Node.js semantic conventions' && item.detail.startsWith('Splunk OpenTelemetry Node.js 4.11.0') && !item.detail.includes('chart')));
  assert(report.technicalChanges.some(item => item.component === 'Node.js instrumentation baseline' && item.to.includes('4.12.0') && item.to.includes('Couchbase SDK 4.7+')));
  assert(report.technicalChanges.some(item => item.component === 'Java CPU profiling remote control' && item.to.includes('2.31.3') && item.to.includes('Docker image publishing')));
  assert(report.technicalChanges.some(item => item.component === 'Python instrumentation declarative configuration' && item.to.includes('OTEL_CONFIG_FILE') && item.implication.includes('Profiling and callgraphs remain environment-variable-only')));
  assert(report.technicalChanges.some(item => item.component === 'Python system metrics configuration' && item.to.includes('OTEL_PYTHON_DISABLED_INSTRUMENTATIONS=system_metrics') && item.action.includes('no runtime behavior change')));
  assert(report.technicalChanges.some(item => item.component === 'Python init image architecture' && item.to.includes('ARM64') && item.to.includes('SecureApp')));
  assert(report.technicalChanges.some(item => item.component === 'Python wrapt dependency floor' && item.to.includes('2.5.0')));
  assert(report.readiness.some(item => item.title === 'Confirm Detector Optimization availability' && item.detail.includes('Controlled Availability')));
  assert(report.readiness.some(item => item.title === 'Validate Node.js 4.12 database instrumentation' && item.detail.includes('vendors MySQL2')));
  assert(report.readiness.some(item => item.title === 'Validate Python 2.13 configuration precedence' && item.detail.includes('OTEL_CONFIG_FILE')));
  assert(report.readiness.some(item => item.title === 'Adopt the Browser RUM 3.2 navigationMetrics name' && !item.breaking));
  const platformCloud = rt.run('get_catalog', {}).products.find(item => item.id === 'platform').contexts.find(item => item.platform === 'cloud');
  assert(platformCloud.targetReleases.some(item => item.id === '10.6'));
  const cloud106 = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.5.2605', to: '10.6' }] }).reports[0];
  assert(cloud106.breakingChanges.some(item => item.title === 'Confirm selected stack and feature scope' && item.detail.includes('recorded Cloud 10.6 as the subscription version for that historical observation')));
});

test('October Observability route preserves SaaS semantics and component release boundaries', async () => {
  const rt = await runtime();
  const report = rt.run('compare_routes', { routes: [{ product: 'observability', platform: 'cloud', host: '10.6', from: 'Sep 2026', to: 'Oct 2026' }] }).reports[0];
  assert.equal(rt.window.SPLUNK_DATA.productTracks.observability.latest, 'Nov 2026');
  for (const title of ['Stricter APM not-equal tag filtering', 'Java instrumentation 2.33', 'Node.js instrumentation 4.12.1', 'Kubernetes chart 0.162.1', 'Python instrumentation 2.13.3', 'Collector 0.163.1 security and input patch', 'Application-scoped call graph exclusions', 'Broader parentless-span MetricSets', 'Metric chart baselines', 'IBM MQ built-in dashboards', 'Multi-trace AI comparisons']) {
    assert(report.features.some(item => item.title === title), title);
  }
  const apm = report.technicalChanges.find(item => item.component === 'APM not-equal tag filters');
  assert.match(apm.to, /excludes data when the selected tag is absent/);
  assert.match(apm.action, /Inventory APM searches that use !=/);
  assert(report.breakingChanges.some(item => item.title === 'Retest APM searches that use !=' && item.breaking));
  const java = report.features.find(item => item.title === 'Java instrumentation 2.33');
  assert.equal(java.source, 'https://github.com/signalfx/splunk-otel-java/releases/tag/v2.33.1');
  assert.match(java.detail, /2\.33\.1/);
  assert.match(java.milestone, /Separately versioned Java instrumentation/);
  assert(report.technicalChanges.some(item => item.component === 'Java instrumentation baseline' && item.from.includes('2.33.0') && item.to.includes('2.33.1')));
  assert(report.readiness.some(item => item.title === 'Validate the Java 2.33 dependency baseline' && item.detail.includes('2.33.1')));
  const multiTrace = report.features.find(item => item.title === 'Multi-trace AI comparisons');
  assert.match(multiTrace.detail, /two to five traces/);
  assert.match(multiTrace.detail, /does not establish tenant access/);
  const node = report.features.find(item => item.title === 'Node.js instrumentation 4.12.1');
  assert.equal(node.source, 'https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.1');
  assert(report.technicalChanges.some(item => item.component === 'Node.js native profiler memory management' && item.to.includes('4.12.1')));
  const chart = report.features.find(item => item.title === 'Kubernetes chart 0.162.1');
  assert.equal(chart.source, 'https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1');
  assert.match(chart.milestone, /Separately versioned Kubernetes chart/);
  assert(report.technicalChanges.some(item => item.component === 'Light Prometheus Receiver feature gate' && item.changeType === 'Removed' && item.to.includes('standard Prometheus receiver')));
  assert(report.technicalChanges.some(item => item.component === 'Kubernetes OpAMP Bridge identity' && item.to.includes('0.161.0')));
  assert(report.breakingChanges.some(item => item.title === 'Migrate off the Light Prometheus Receiver before chart 0.162.1' && item.breaking));
  const python = report.features.find(item => item.title === 'Python instrumentation 2.13.3');
  assert.equal(python.source, 'https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.3');
  assert.match(python.detail, /CPython 3\.10 through 3\.14/);
  assert.match(python.detail, /does not establish a new Observability Cloud rollout/);
  assert(report.technicalChanges.some(item => item.component === 'Python OpAMP client dependency' && item.to.includes('0.4b0')));
  assert(report.technicalChanges.some(item => item.component === 'Python 2.13.3 auto-instrumentation images and dependency floors' && item.to.includes('Requests 2.33.0+') && item.to.includes('wrapt 2.5.1+')));
  assert(report.technicalChanges.some(item => item.component === 'Python PostgreSQL query-to-trace correlation' && item.to.includes('PostgreSQL query-to-trace correlation')));
  assert(report.readiness.some(item => item.title === 'Validate Python 2.13.3 images, dependencies and PostgreSQL correlation'));
  for (const component of ['Collector 0.163.1 Light Prometheus Receiver removal', 'Collector 0.163.1 Splunk input authorization boundary', 'Collector 0.163.1 Go and CA security refresh']) assert(report.technicalChanges.some(item => item.component === component), component);
  assert(report.breakingChanges.some(item => item.title === 'Patch and validate Collector 0.163.1' && item.detail.includes('Chart 0.163.1 now packages this patch')));
  const exclusions = report.technicalChanges.find(item => item.component === 'APM call graph package exclusions');
  assert.match(exclusions.from, /globally/);
  assert.match(exclusions.to, /individual applications/);
  const metricSets = report.technicalChanges.find(item => item.component === 'APM parentless-span Monitoring MetricSets');
  assert.match(metricSets.from, /SERVER or CONSUMER/);
  assert.match(metricSets.to, /any span.kind/);
  assert.match(metricSets.implication, /cardinality/);
  assert(report.breakingChanges.some(item => item.title === 'Confirm and validate broader parentless-span MetricSets' && item.detail.includes('Controlled Availability')));
});

test('Collector 0.163 stays separate from the Kubernetes chart and retains scoped breaking changes',async()=>{
 const rt=await runtime(),route={product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'};
 const r=rt.run('compare_routes',{routes:[route]}).reports[0];
 const f=r.features.find(x=>x.title==='Collector 0.163 migration controls');assert(f);
 assert.equal(f.source,'https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0');assert.match(f.milestone,/October 16/);
 assert(r.features.find(x=>x.title==='Kubernetes chart 0.162.1').detail.includes('Collector 0.162.0'));
 for(const name of ['Collector 0.163 OS and removed components','Collector 0.163 Prometheus TLS configuration','Collector 0.163 metric and database resource identity','Collector 0.163 PostgreSQL scrape timeout','Collector 0.163 chained redaction summaries','Collector 0.163 SQL Server receiver alias'])assert(r.technicalChanges.some(t=>t.component===name),name);
 const alias=r.technicalChanges.find(t=>t.component==='Collector 0.163 SQL Server receiver alias');assert.equal(alias.actionLevel,'Review');assert.match(alias.to,/remains.*deprecated alias/);
 assert(r.breakingChanges.some(t=>t.title==='Migrate removed Collector 0.163 configuration'&&t.breaking));
 const prior=rt.run('compare_routes',{routes:[{...route,from:'Jul 2026',to:'Sep 2026'}]}).reports[0];assert(!prior.features.some(t=>t.title.includes('0.163')));
});

test('Collector 0.164 keeps standalone configuration removals and migration boundaries explicit',async()=>{
 const route={product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'},rt=await runtime({selection:route});
 const r=rt.run('compare_routes',{routes:[route]}).reports[0];
 const f=r.features.find(x=>x.title==='Collector 0.164 migration controls');assert(f);
 assert.equal(f.source,'https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0');assert.match(f.milestone,/October 30/);assert.match(f.detail,/not a Kubernetes chart update/);
 for(const name of ['Collector 0.164 Splunk configuration path','Collector 0.164 Smart Agent monitor lifecycle','Collector 0.164 telemetry identity changes','Collector 0.164 filelog checkpoints','Collector 0.164 exporter retry classification'])assert(r.technicalChanges.some(t=>t.component===name),name);
 const path=r.technicalChanges.find(t=>t.component==='Collector 0.164 Splunk configuration path');assert.equal(path.actionLevel,'Required');assert.match(path.to,/splunkconf/);assert.match(path.implication,/does not change a Splunk Platform forwarder route/);
 const monitor=r.technicalChanges.find(t=>t.component==='Collector 0.164 Smart Agent monitor lifecycle');assert.match(monitor.to,/December 2026/);assert.match(monitor.implication,/Deprecation is not removal/);
 const checkpoints=r.technicalChanges.find(t=>t.component==='Collector 0.164 filelog checkpoints');assert.match(checkpoints.to,/existing JSON checkpoints are still read/);assert.match(checkpoints.implication,/does not establish downgrade behavior/);
 assert(r.breakingChanges.some(t=>t.title==='Migrate and validate Collector 0.164'&&t.breaking));
});
test('chart 0.163.1 adopts the Collector patch and preserves conditional metric pipelines across UI and tools',async()=>{
 const route={product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'},rt=await runtime({selection:route});
 const r=rt.run('compare_routes',{routes:[route]}).reports[0];
 const chart=r.features.find(x=>x.title==='Kubernetes chart 0.163.1');assert(chart);assert.match(chart.milestone,/October 22, 2026/);assert.match(chart.detail,/Collector 0.163.1/);assert.match(chart.detail,/not a SaaS rollout/);
 assert.match(r.features.find(x=>x.title==='Kubernetes chart 0.162.1').detail,/Collector 0.162.0/);
 const pkg=r.technicalChanges.find(x=>x.component==='Kubernetes chart 0.163 package baseline');assert.match(pkg.from,/0.163.0.*0.163.0.*0.126.0.*0.161.1/);assert.match(pkg.to,/0.163.1.*0.163.1.*0.126.1.*0.161.2.*0.15.2/);
 function checkHistogram(t){assert.match(t.to,/32-bucket/);assert.match(t.to,/useControlPlaneMetricsHistogramData and metrics enabled/);assert.match(t.to,/EKS.*enableEKSApiServerMetrics and Observability metrics enabled/);assert.match(t.implication,/non-EKS/);}
 const hist=r.technicalChanges.find(x=>x.component==='Kubernetes histogram bucket merging');checkHistogram(hist);
 assert.throws(()=>checkHistogram({...hist,to:'Every histogram is always merged to 32 buckets'}),/32-bucket/);
 const pv=r.technicalChanges.find(x=>x.component==='Kubernetes persistent-volume metric defaults');assert.match(pv.implication,/With Observability metrics enabled/);assert.equal((pv.to.match(/k8s\.persistentvolume(?:claim)?\./g)||[]).length,5);
 await rt.dispatch('DOMContentLoaded');
 const screen=rt.elements.get('benefit-grid').innerHTML+rt.elements.get('technical-content').innerHTML;for(const title of [chart.title,pkg.component,hist.component,pv.component])assert(screen.includes(title),title);
 const old=rt.run('compare_routes',{routes:[{...route,from:'Jul 2026',to:'Sep 2026'}]}).reports[0];assert(!old.technicalChanges.some(x=>x.component.includes('histogram bucket merging')));
});
test('dated Enterprise 10.6.1 does not substitute the exact 10.6.1.1 package or Cloud release',async()=>{
 const route={product:'platform',platform:'enterprise',from:'10.4',to:'10.6'},rt=await runtime({selection:route});
 const r=rt.run('compare_routes',{routes:[route]}).reports[0],t=r.technicalChanges.find(x=>x.component==='Enterprise 10.6 maintenance release');
 assert(t);assert.equal(t.to,'Enterprise 10.6.1 released October 16, 2026');assert.equal(t.actionLevel,'Review');assert.match(t.implication,/not the distinct four-segment 10.6.1.1/);
 assert(r.readiness.some(x=>x.title==='Match the exact Enterprise maintenance package'&&x.detail.includes('lists 10.6.2.5 build b07ce3b48d58')&&x.detail.includes('Earlier packages include 10.6.1.1')));
 assert(r.readiness.some(x=>x.title==='Resolve the 10.6.1 fixed-issue retrieval gap'&&/no issue rows/.test(x.detail)));
 const cloud=rt.run('compare_routes',{routes:[{product:'platform',platform:'cloud',from:'10.5.2605',to:'10.6'}]}).reports[0];assert(!cloud.technicalChanges.some(x=>x.component===t.component));
 const catalog=rt.run('get_catalog',{}).products.find(x=>x.id==='platform').contexts.find(x=>x.platform==='enterprise');assert(!catalog.targetReleases.some(x=>x.id==='10.6.1.1'));
 await rt.dispatch('DOMContentLoaded');assert(rt.elements.get('technical-content').innerHTML.includes(t.to));
});
test('release-guide canonicalization preserves shared section anchors and reproduces the old loss',async()=>{
 const selections=[{product:'platform',platform:'enterprise',from:'9.4',to:'10.6',theme:'cisco'},{product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'}, {product:'platform',platform:'enterprise',from:'8.2',to:'9.4',reviewed:'2026-09-01'}];
 for(const selection of selections){const rt=await runtime({selection,hash:'#technical-title'});assert.equal(rt.window.location.hash,'#technical-title');assert.equal(new URL(rt.window.location.href).searchParams.get('from'),selection.from);assert.equal(new URL(rt.window.location.href).searchParams.get('to'),selection.to);assert.equal(rt.elements.get('technical-panel').open,false);rt.elements.get('from-release').listeners.change();assert.equal(rt.window.location.hash,'#technical-title');}
 const repaired=read('dist/app.js'),prior=repaired.replace("+(window.location.hash||'')",'');assert.notEqual(prior,repaired,'Replay must actually remove the repair');
 const old=await runtime({selection:selections[0],hash:'#technical-title',appSource:prior});assert.equal(old.window.location.hash,'','Actual pre-repair canonicalization must reproduce anchor loss');
 const invalid=await runtime({selection:{product:'platform',platform:'enterprise',from:'10.4',to:'10.6.1.1'},hash:'#technical-title'});assert.equal(invalid.elements.get('results').hidden,true);assert.equal(invalid.window.location.hash,'#technical-title');assert.equal(invalid.elements.get('print-report').disabled,true);
});
test('Fleet configuration and Cloud maintenance remain opt-in and stack scoped',async()=>{
 const rt=await runtime(),r=rt.run('compare_routes',{routes:[{product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'}]}).reports[0];
 assert(r.features.some(t=>t.title==='Kubernetes Collector remote configuration'));
 const t=r.technicalChanges.find(t=>t.component==='Fleet Management Kubernetes configuration');assert.match(t.to,/0.162.1/);assert.match(t.action,/remoteManagement.enabled=true/);assert.match(t.implication,/ConfigMaps/);
 const cloud=rt.run('compare_routes',{routes:[{product:'platform',platform:'cloud',from:'10.4.2604',to:'10.5.2605'}]}).reports[0];assert(cloud.technicalChanges.some(t=>t.component==='Cloud 10.5 maintenance build'&&t.to.includes('10.5.2605.15')&&t.implication.includes('SPL-319104')&&t.implication.includes('10.5.2605.14')));
 const cloud106=rt.run('compare_routes',{routes:[{product:'platform',platform:'cloud',from:'10.5.2605',to:'10.6'}]}).reports[0],maintenance=cloud106.technicalChanges.find(t=>t.component==='Cloud 10.6 maintenance build');assert(maintenance);assert.match(maintenance.to,/10\.6\.2\.2/);assert.match(maintenance.from,/10\.6\.2\.1/);assert.match(maintenance.implication,/one Critical and one Medium/);assert.match(maintenance.action,/10\.6\.2\.1 and 10\.6\.2\.0/);
 const cloud107=rt.run('compare_routes',{routes:[{product:'platform',platform:'cloud',from:'10.6',to:'10.7'}]}).reports[0];assert(cloud107);assert(cloud107.technicalChanges.some(t=>t.component==='Cloud 10.7 release documentation versus current service pairing'&&t.from.includes('Cloud 10.6')&&t.to.includes('Cloud 10.7, Enterprise Security 8.7 and ITSI 5.0')));assert(cloud107.technicalChanges.some(t=>t.component==='Forwarder-to-indexer application authentication'&&t.implication.includes('does not establish receiver-version compatibility')));
 const ent=rt.run('compare_routes',{routes:[{product:'platform',platform:'enterprise',from:'9.4',to:'10.6'}]}).reports[0];assert(!ent.technicalChanges.some(t=>t.component==='Cloud 10.5 maintenance build'));
});
test('ES KV warning preserves exact 10.6.0 and 10.6.1.1 maintenance scope',async()=>{
 const rt=await runtime(),r=rt.run('compare_routes',{routes:[{product:'es',platform:'enterprise',host:'10.6',from:'8.6',to:'8.7'}]}).reports[0];
 assert.match(r.compatibility.source,/splunk-products-version-compatibility-matrix$/);
 assert.match(r.compatibility.detail,/guide.*ITSI/);
 const p=rt.run('compare_routes',{routes:[{product:'platform',platform:'enterprise',from:'9.4',to:'10.6'}]}).reports[0];
 const kv=p.technicalChanges.find(t=>t.component==='ES cohosted KV Store boundary');assert(kv.source.endsWith('splunk-products-version-compatibility-matrix'));assert.equal(kv.verified, undefined, 'an earlier assessment cannot date a replacement claim');assert.match(kv.to,/10\.6\.0/);assert.match(kv.to,/10\.6\.1\.1/);assert.match(kv.implication,/three-segment 10\.6\.1/);
});
test('ITSI host pairing preserves the separate cohosted KV Store prerequisite', async () => {
  const rt = await runtime();
  for (const to of ['4.21', '5.0', '5.0.1', '5.0.2']) {
    const r = rt.run('compare_routes', { routes: [{ product: 'itsi', platform: 'enterprise', host: '10.6', from: '4.20', to }] }).reports[0];
    assert.equal(r.compatibility.status, 'warning');
    assert(r.breakingChanges.some(x => x.detail.includes('postgresMigrateOnStartup=false') && x.breaking));
  }
  const older = rt.run('compare_routes', { routes: [{ product: 'itsi', platform: 'enterprise', host: '10.4', from: '4.20', to: '5.0.2' }] }).reports[0];
  assert.equal(older.compatibility.status, 'warning');
  assert.deepEqual(older.compatibility.matrix.entries,['5.0.x']);
  const cloud = rt.run('compare_routes', { routes: [{ product: 'itsi', platform: 'cloud', host: '10.5.2605', from: '4.20', to: '5.0.2' }] }).reports[0];
  assert(!cloud.breakingChanges.some(x => x.detail.includes('postgresMigrateOnStartup')));
});

test('ITSI 5.0.3 retains host and Cloud Service Discovery boundaries', async () => {
  const rt = await runtime();
  function report(platform, host) {
    return rt.run('compare_routes', { routes: [{ product: 'itsi', platform, host, from: '5.0.2', to: '5.0.3' }] }).reports[0];
  }
  const enterprise102 = report('enterprise', '10.2').compatibility;
  assert.equal(enterprise102.status, 'warning');
  assert.match(enterprise102.title, /Confirm the exact ITSI 5\.0\.3 pairing/);
  assert.match(enterprise102.detail, /December 23, 2026 UTC Splunkbase capture lists platform lines 10\.4, 10\.5, 10\.6, 10\.7, 10\.8 and 10\.9/);
  assert.match(enterprise102.detail, /Independent review pending/);
  const hostText=JSON.stringify(report('enterprise','10.6'));
  assert.match(hostText,/10\.6\.x note specifies KV Store mode/);
  assert.doesNotMatch(hostText,/10\.6\.0, 10\.6\.1\.0 and 10\.6\.1\.1/);
  assert.match(enterprise102.detail, /November 25 capture also listed 10\.2 and 10\.3/);
  assert.match(enterprise102.detail, /without an explicit 5\.0\.x range/);
  assert.equal(enterprise102.source, 'https://splunkbase.splunk.com/app/1841');
  assert.equal(report('enterprise', '10.4').compatibility.status, 'warning');
  assert.deepEqual(report('enterprise', '10.4').compatibility.matrix.entries,['5.0.x']);
  assert.match(report('enterprise', '10.6').compatibility.detail, /postgresMigrateOnStartup=false/);
  assert.match(report('cloud', '10.6').compatibility.title, /Confirm target availability/);
  assert(!report('cloud', '10.6').breakingChanges.some(change => change.detail.includes('postgresMigrateOnStartup')));
  assert.match(report('cloud', '10.7').compatibility.title, /Confirm target availability/);
  for (const [product, from, to] of [['itsi', '4.21', '5.0'], ['es', '8.6', '8.7']]) {
    const route = { product, platform: 'cloud', host: '10.7', from, to };
    const result = rt.run('compare_routes', { routes: [route] }).reports[0].compatibility;
    // This VM has no source register. A recorded Cloud row is not clearance.
    assert.equal(result.status,'warning');
    assert.equal(result.title,'Pairing needs verification');
    assert.doesNotMatch(result.detail,/service description lists|compatible premium-app service updates/);
    assert.match(result.source, /\/10\.7\/information-about-the-service\/splunk-cloud-platform-service-details$/);
  }
});

test('ES 10.6 host pairing requires postponement without transferring it to Cloud or older hosts', async () => {
  const rt = await runtime();
  for (const to of ['8.4', '8.5', '8.6', '8.7']) {
    const r = rt.run('compare_routes', { routes: [{ product: 'es', platform: 'enterprise', host: '10.6', from: '8.3', to }] }).reports[0];
    assert.equal(r.compatibility.status, 'warning');
    const patch = { '8.4':'lists ES 8.4.1 specifically', '8.5':'lists ES 8.5.1 specifically', '8.6':'does not list ES 8.6', '8.7':'lists ES 8.7.x' };
    assert(r.compatibility.detail.includes(patch[to]));
    assert(r.compatibility.detail.includes('Splunk excludes 10.6.1 and 10.6.2'));
    assert(r.breakingChanges.some(x => x.detail.includes('ES 8.7 and lower') && x.detail.includes('Stop if already migrated or uncertain') && x.breaking));
  }
  for (const route of [
    { product: 'es', platform: 'enterprise', host: '10.4', from: '8.6', to: '8.7' },
    { product: 'es', platform: 'cloud', host: '10.6', from: '8.6', to: '8.7' }
  ]) {
    const r = rt.run('compare_routes', { routes: [route] }).reports[0];
    assert(!r.breakingChanges.some(x => x.detail.includes('postgresMigrateOnStartup')));
  }
  const platform = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'enterprise', from: '10.4', to: '10.6' }] }).reports[0];
  assert(platform.technicalChanges.some(x => x.component === 'ES cohosted KV Store boundary' && x.actionLevel === 'Required' && x.to.includes('ES 8.7 and lower') && x.to.includes('10.6.1.1')));
  assert(platform.breakingChanges.some(x => x.detail.includes('Enterprise 10.6.0') && x.detail.includes('10.6.1.1') && x.breaking));
  assert(platform.breakingChanges.some(x => x.title === 'Reconcile the KV Store source-version floor' && x.detail.includes('scope conflict remains unresolved') && x.breaking));
});

test('Cloud 10.5 guidance preserves release-stage, provider, role, and credential boundaries', async () => {
  const rt = await runtime();
  const selection = { product: 'platform', platform: 'cloud', from: '10.4.2604', to: '10.5.2605' };
  const report = rt.run('compare_routes', { routes: [selection] }).reports[0];
  assert(report.features.some(item => item.title === 'Targeted app installation on Victoria Experience' && !item.title.includes('GA')));
  assert(report.features.some(item => item.title === 'Cisco Cloud Control integration (Controlled Availability)' && item.detail.includes('enrolled customers')));
  assert(report.technicalChanges.some(item => item.component === 'Scheduled-search frequency' && item.changeType.includes('Controlled Availability') && item.to.includes('feature is enabled')));
  assert(report.readiness.some(item => item.title === 'Validate targeted-app prerequisites' && item.detail.includes('sc_admin') && item.detail.includes('AWS') && item.detail.includes('GCP or Azure')));
  assert(report.breakingChanges.some(item => item.title === 'Review password ACLs' && item.detail.includes('Credentials page') && !item.detail.includes('network')));
});

test('route guidance remains available and lifecycle disclosure restores after print', async () => {
  const rt = await runtime({selection:routes[3]});
  const report = rt.run('get_current_report',{}).report;
  assert.equal(report.takeaway.highlights.length,3);
  assert.equal(report.lifecycle.length,3);
  assert.match(rt.elements.get('route-takeaway').innerHTML,/Pairing absent from this row/);
  await rt.dispatch('beforeprint');
  assert.equal(rt.elements.get('lifecycle-panel').open,true);
  await rt.dispatch('afterprint');
  assert.equal(rt.elements.get('lifecycle-panel').open,false);
});

test('publication metadata and release index match the newest dated release note', () => {
  require('node:child_process').execFileSync(process.execPath, [path.join(root, 'scripts/sync-release-metadata.cjs'), '--check']);
});

test('release print return link preserves a live section without a same-document PDF jump',async()=>{
 for(const selection of [
  {product:'platform',platform:'enterprise',from:'9.4',to:'10.6',theme:'cisco'},
  {product:'observability',platform:'cloud',host:'10.6',from:'Sep 2026',to:'Oct 2026'}
 ]){
  const rt=await runtime({selection,hash:'#technical-title'});
  // The comparison router loads this required script before release-print.js.
  // Exercise both return links with the real shared URL filter.
  vm.runInContext(read('dist/report-tools.js'),rt.context,{filename:'report-tools.js'});
  const address=rt.window.location.href;
  await rt.dispatch('beforeprint');
  const report=rt.elements.get('release-report').innerHTML;
  const raw=report.match(/<p class="report-online"><a href="([^"]+)"/)[1].replaceAll('&amp;','&');
  const actual=new URL(raw),original=new URL(address);
  assert.notEqual(actual.search,original.search);
  actual.searchParams.sort();original.searchParams.sort();
  assert.equal(actual.href,original.href);
  assert.equal(actual.hash,'#technical-title');
  assert.equal(rt.window.location.href,address);
  const privateInput=await runtime({selection,hash:'#PRIVATE_FRAGMENT'});
  vm.runInContext(read('dist/report-tools.js'),privateInput.context,{filename:'report-tools.js'});
  const originalPrivate=privateInput.window.location.href;
  await privateInput.dispatch('beforeprint');
  const printed=privateInput.elements.get('release-report').innerHTML;
  assert(!printed.includes('PRIVATE_FRAGMENT'));
  const safe=new URL(printed.match(/<p class="report-online"><a href="([^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.equal(safe.href,originalPrivate.split('#')[0]);
  assert.equal(privateInput.window.location.href,originalPrivate);
 }
});

test('release print report preserves every route section and deduplicates source URLs',async()=>{
 for(const selection of routes){
  const rt=await runtime({selection});await rt.dispatch('beforeprint');
  const report=rt.elements.get('release-report').innerHTML;
  assert(report.includes('Public sources'));assert(report.includes('Independent public-source report'));
  for(const id of ['benefit-grid','technical-content','breaking-list','readiness-list']){
   const source=rt.elements.get(id).innerHTML;
   for(const title of source.matchAll(/<h[34][^>]*>(.*?)<\/h[34]>/g))assert(report.includes(title[1]),title[1]);
  }
  const refs=[...report.matchAll(/<li id="release-source-(\d+)">/g)];assert(refs.length>0);
  assert.equal(new Set(refs.map(x=>x[1])).size,refs.length);
  assert(!report.includes('id="takeaway-title"'));
  for(const [,target] of report.matchAll(/href="#([^"]+)"/g)) {
   assert.equal(report.split('id="'+target+'"').length,2,'Missing or duplicate report target '+target);
  }
  await rt.dispatch('afterprint');
 }
 const blocked=await runtime({selection:{product:'unknown'}});await blocked.dispatch('beforeprint');assert.equal(blocked.elements.get('results').hidden,true);assert(!blocked.elements.get('release-report')?.innerHTML);
});

test('benefit cards omit environment status tiles across Enterprise, Cloud and migration routes',async()=>{
 for(const selection of [routes[0],routes[1],routes[2],{product:'es',platform:'enterprise',host:'10.4',from:'8.0',to:'8.7'},routes[4],routes[5]]){
  const rt=await runtime({selection});
  const cards=rt.elements.get('benefit-grid').innerHTML;
  assert.match(cards,/class="benefit-card"/,JSON.stringify(selection));
  assert.match(cards,/class="source-link"/,JSON.stringify(selection));
  assert(!cards.includes('feature-availability')&&!cards.includes('compact-availability'),JSON.stringify(selection));
 }
});

test('Ingest Processor experience scope agrees in UI, print and existing read-only WebMCP reports',async()=>{
 for(const experience of ['classic','victoria']){
  const selection={...routes[1],csp:'aws',region:'us-east-1',compliance:'commercial',experience};
  // Verify recorded availability independently of the current register's hold.
  const historical=await runtime({selection,evidence:false});
  const historicalRow=historical.run('get_current_report',{}).report.environment.records.find(r=>r.feature==='Ingest Processor');
  assert.equal(historicalRow.availability,experience==='classic'?'unavailable':'conditional');
  const rt=await runtime({selection,evidence:true});
  const before=rt.window.location.href;
  const current=rt.run('get_current_report',{}).report;
  const batch=rt.run('compare_routes',{routes:[{...routes[1],environment:{csp:'aws',region:'us-east-1',compliance:'commercial',experience}}]}).reports[0];
  assert.deepEqual(current.environment,batch.environment);
  const row=current.environment.records.find(r=>r.feature==='Ingest Processor');
  assert.equal(row.experience,experience);
  assert.equal(row.recordedAvailability,historicalRow.availability);
  assert.equal(row.availability,'not_established');
  assert.equal(row.recommendation,'withhold');
  assert(row.citations.some(s=>s.key==='ingest'));
  assert.equal(new URL(current.reportUrl).searchParams.get('experience'),experience);
  assert.equal(rt.window.location.href,before);
  await rt.dispatch('beforeprint');
  const html=rt.elements.get('release-report').innerHTML;
  assert(html.includes(experience==='classic'?'Classic Experience':'Victoria Experience'));
  assert(html.includes(row.citations.find(s=>s.key==='ingest').url));
  await rt.dispatch('afterprint');assert.equal(rt.elements.get('technical-panel').open,false);
 }
});

test('environment selection survives page, read-only report, share URL and print without broadening scope',async()=>{
 const selection={...routes[1],csp:'aws',region:'us-gov-east-1',compliance:'fr-h'};
 const rt=await runtime({selection});
 const current=rt.run('get_current_report',{});assert.equal(current.ok,true);
 const report=current.report;assert.equal(report.environment.selection.region,selection.region);
 const conflict=report.environment.records.find(r=>r.id==='s3-high');
 assert.equal(conflict.availability,'conflicting');
 assert.equal(conflict.authorization,'not_established');
 const s3Citations=conflict.citations.filter(c=>['s3Service107','s3Changes103'].includes(c.key));
 assert.equal(s3Citations.length,2);
 const link=new URL(report.reportUrl);for(const k of ['csp','region','compliance'])assert.equal(link.searchParams.get(k),selection[k]);
 const before=rt.window.location.href;
 const compact=rt.run('compare_routes',{routes:[{...routes[1],environment:{csp:'azure',compliance:'fr-h'}}],include:[]});
 assert.equal(compact.ok,true);assert.equal(compact.reports[0].environment.records.length,0);assert.match(compact.reports[0].environment.coverageNote,/not an unavailability/);assert.equal(rt.window.location.href,before);
 await rt.dispatch('beforeprint');const html=rt.elements.get('release-report').innerHTML;assert.match(html,/Cloud environment/);assert.match(html,/Conflicting guidance/);assert.match(html,/February 2026/);
 for(const citation of s3Citations)assert(html.includes(citation.url));
 assert.equal(rt.run('compare_routes',{routes:[{...routes[1],environment:{csp:'aws',region:'gcp-oregon'}}]}).ok,false);
 const invalid=await runtime({selection:{...routes[1],csp:'invalid'}});assert.equal(invalid.run('get_current_report',{}).ok,false);assert.equal(invalid.elements.get('copy-link').disabled,true);
});


test('migration to published Cloud 10.6 does not assert stack availability', async () => {
  const rt=await runtime();
  const report=rt.run('compare_routes',{routes:[{product:'platform',platform:'migration',from:'10.4',to:'10.6'}]}).reports[0];
  const highlights=report.features.filter(item=>item.source.includes('/release-notes/10.6/'));
  assert(highlights.length>0);
  assert(highlights.every(item=>item.milestone==='Cloud 10.6 published planning milestone'));
  assert(report.breakingChanges.some(item=>/selected stack and feature scope/.test(item.title)));
});


test('Cloud 10.7 readiness reflects current service lines without granting stack availability', async () => {
  const rt = await runtime();
  const report = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.6', to: '10.7' }] }).reports[0];
  const readiness = report.breakingChanges.find(item => item.title === 'Confirm the selected stack before using Cloud 10.7 guidance');
  assert(readiness);
  assert.match(readiness.detail, /Cloud 10\.7, Enterprise Security 8\.7 and ITSI 5\.0/);
  assert.doesNotMatch(readiness.detail, /still pairs subscriptions with Cloud 10\.6/);
  for (const boundary of ['exact stack', 'product patch', 'provider', 'region', 'feature', 'entitlement', 'regulated scope', 'before treating 10.7 as deployed or available']) assert(readiness.detail.includes(boundary), boundary);
  assert.match(readiness.source, /\/10\.7\/information-about-the-service\/splunk-cloud-platform-service-details$/);
  assert(report.breakingChanges.some(item => item.title === readiness.title && item.breaking));
  const historical = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.5.2605', to: '10.6' }] }).reports[0].technicalChanges.find(item => item.component === 'Cloud 10.6 publication versus stack availability');
  assert(historical);
  assert.match(historical.action, /historical context/);
  assert.match(historical.action, /check the current service table/);
  const historicalBlocker = rt.run('compare_routes', { routes: [{ product: 'platform', platform: 'cloud', from: '10.5.2605', to: '10.6' }] }).reports[0].breakingChanges.find(item => item.title === 'Confirm selected stack and feature scope');
  assert(historicalBlocker?.breaking);
  assert.match(historicalBlocker.detail, /historical observation/);
  assert.match(historicalBlocker.detail, /Check the current service table/);
});

test('Cloud maintenance builds keep exact issue and security scope on their own routes', async () => {
  const rt = await runtime({evidence:true});
  const routes = [
    { product: 'platform', platform: 'cloud', from: '10.5.2605', to: '10.6' },
    { product: 'platform', platform: 'cloud', from: '10.6', to: '10.7' }
  ];
  const reports = rt.run('compare_routes', { routes }).reports;
  const builds = ['10.6.2.3', '10.7.0.5'];
  for (const [i, report] of reports.entries()) {
    const patch = report.technicalChanges.find(item => item.component === 'Cloud ' + builds[i] + ' maintenance patch');
    assert(patch);
    assert(patch.source.endsWith('#' + builds[i] + '-0'));
    assert.match(patch.implication, /selected-stack rollout.*unestablished/);
    assert.match(patch.implication, i === 0 ? /three preliminary Medium.*SPL-320209/ : /one preliminary Critical.*SPL-319573/);
    assert(!report.technicalChanges.some(item => item.component === 'Cloud ' + builds[1-i] + ' maintenance patch'));
    assert.equal(patch.verified, '2026-11-11');
    const selected = await runtime({ evidence:true, selection: routes[i] });
    await selected.dispatch('DOMContentLoaded');
    const card = selected.elements.get('technical-content').innerHTML.split('<article class="technical-item">').find(html => html.includes(patch.component));
    assert.match(card, /<strong>Claim last verified:<\/strong> 2026-11-11/);
  }
});

test('Cloud 10.4.2604.18 is a dated stack patch with no customer-managed package inference', async () => {
  const route = { product: 'platform', platform: 'cloud', from: '10.2.2510', to: '10.4.2604' };
  const selected = await runtime({ evidence:true, selection: route });
  const report = selected.run('compare_routes', { routes: [route] }).reports[0];
  const patch = report.technicalChanges.find(item => item.component === 'Cloud 10.4.2604.18 maintenance patch');
  assert.equal(patch.verified, '2026-11-12');
  assert(patch.source.endsWith('#10.4.2604.18-0'));
  assert.match(patch.to, /November 6, 2026/);
  assert.match(patch.implication, /three preliminary Medium.*SPL-314840.*SPL-316497.*SPL-316559/);
  assert.match(patch.implication, /customer-managed Enterprise or Forwarder package applicability unestablished/);
  assert(report.technicalChanges.some(item => item.component === 'Cloud 10.4 maintenance build' && item.to.includes('10.4.2604.15')));
  const enterprise = selected.run('compare_routes', { routes: [{ ...route, platform: 'enterprise', from: '10.2', to: '10.4' }] }).reports[0];
  assert(!enterprise.technicalChanges.some(item => item.component === patch.component));
  await selected.dispatch('DOMContentLoaded');
  const card = selected.elements.get('technical-content').innerHTML.split('<article class="technical-item">').find(html => html.includes(patch.component));
  assert.match(card, /<strong>Claim last verified:<\/strong> 2026-11-12/);
});

test('Cloud 10.5.2605.16 preserves separate exact build, fix and security scopes', async () => {
  const route = { product: 'platform', platform: 'cloud', from: '10.4.2604', to: '10.5.2605' };
  const selected = await runtime({ evidence:true, selection: route });
  const report = selected.run('compare_routes', { routes: [route] }).reports[0];
  const patch = report.technicalChanges.find(item => item.component === 'Cloud 10.5.2605.16 maintenance patch');
  assert.equal(patch.verified, '2026-11-12');
  assert(patch.source.endsWith('#10.5.2605.16-0'));
  assert.match(patch.to, /November 6, 2026/);
  assert.match(patch.implication, /SPL-319852.*SPL-318579.*SPL-319572/);
  assert.match(patch.implication, /no preliminary security counts.*selected-stack rollout and customer-managed Enterprise or Forwarder package applicability unestablished/);
  assert(report.technicalChanges.some(item => item.component === 'Cloud 10.5 maintenance build' && item.to.includes('10.5.2605.15')));
  const enterprise = selected.run('compare_routes', { routes: [{ ...route, platform: 'enterprise', from: '10.2', to: '10.4' }] }).reports[0];
  assert(!enterprise.technicalChanges.some(item => item.component === patch.component));
  await selected.dispatch('DOMContentLoaded');
  const card = selected.elements.get('technical-content').innerHTML.split('<article class="technical-item">').find(html => html.includes(patch.component));
  assert.match(card, /<strong>Claim last verified:<\/strong> 2026-11-12/);
});

test('absent source register withholds technical dates on both surfaces', async () => {
  for(const [from,to] of [['10.2.2510','10.4.2604'],['10.4.2604','10.5.2605'],['10.5.2605','10.6'],['10.6','10.7']]){
    const route={product:'platform',platform:'cloud',from,to};
    const selected=await runtime({selection:route,evidence:false});
    const report=selected.run('compare_routes',{routes:[route]}).reports[0];
    assert(report.technicalChanges.length);
    for(const v of report.technicalChanges){
      assert.equal(v.verified,undefined);
      assert.equal(v.technicalEvidence.id,null);
      assert.equal(v.technicalEvidence.originalDate,null);
      assert.equal(v.technicalEvidence.clearance,false);
    }
    await selected.dispatch('DOMContentLoaded');
    const cards=selected.elements.get('technical-content').innerHTML;
    assert(!/Claim last verified:<\/strong> 20/.test(cards));
    assert.match(cards,/Keep this step on hold/);
  }
});

test('WebMCP retains legacy application identity and reports active or fallback dataset identity separately', async () => {
 const rt = await runtime(); rt.window.VersionCompassRevision = { id: 'vc-legacy-fixture' };
 for (const status of ['database', 'bundled-fallback', 'loading']) {
  rt.window.VersionCompassContent = { status, revision: status === 'loading' ? null : 'content-' + 'a'.repeat(24), engineRevision: status === 'loading' ? null : 'engine-' + 'b'.repeat(20) };
  const metadata = rt.run('get_catalog', {}).metadata;
  assert.equal(metadata.contentRevision, 'vc-legacy-fixture');
  assert.equal(metadata.datasetRevision, rt.window.VersionCompassContent.revision);
  assert.equal(metadata.engineRevision, rt.window.VersionCompassContent.engineRevision);
  assert.equal(metadata.delivery, status);
 }
 delete rt.window.VersionCompassContent;
 const metadata = rt.run('get_catalog', {}).metadata;
 assert.equal(metadata.datasetRevision, null); assert.equal(metadata.engineRevision, null); assert.equal(metadata.delivery, null);
});

test('the published Cloud 10.8 milestone retains the managed service listing and exact known issue', async () => {
  const rt = await runtime();
  const route = { product: 'platform', platform: 'cloud', from: '10.7', to: '10.8' };
  const report = rt.run('compare_routes', { routes: [route] }).reports[0];
  assert(report.features.some(item => item.title === 'Data model definition upload'));
  assert(report.breakingChanges.some(item => item.detail.includes('Cloud 10.7, ES 8.7 and ITSI 5.0')));
  const issue = report.technicalChanges.find(item => item.component === 'Federated knowledge bundle delivery');
  assert.match(issue.to, /SPL-313801/);
  assert.match(issue.source, /10\.8.*known-and-fixed/);
  const es = rt.run('compare_routes', { routes: [{product:'es', platform:'enterprise', host:'10.6', from:'8.7', to:'8.8'}] }).reports[0];
  const pairing = es.breakingChanges.find(item => item.title === 'Check the exact Enterprise 10.6 build');
  assert.equal(es.breakingChanges.filter(item=>item.detail.includes('Splunk excludes 10.6.1 and 10.6.2')).length,1);
  assert.match(pairing.detail, /Enterprise 10\.6\.0 lists ES 8\.8\. Splunk excludes 10\.6\.1 and 10\.6\.2/);
  assert.match(pairing.detail, /no separate ruling for 10\.6\.1\.0 or 10\.6\.1\.1/);
});


test('November Observability service changes preserve feature-specific access and prerequisites', async () => {
  const rt = await runtime();
  const route = { product: 'observability', platform: 'cloud', host: '10.7', from: 'Oct 2026', to: 'Nov 2026' };
  const result = rt.run('compare_routes', { routes: [route] });
  assert.equal(result.ok, true);
  const report = result.reports[0];
  assert.equal(report.features.length, 5);
  assert.match(report.features.find(item => item.title === 'APM operation grouping').detail, /Administrators.*100 rules/);
  const resolved = report.features.find(item => item.title === 'Resolved alert history');
  assert.match(resolved.detail, /Controlled Availability.*us0, us1, au0, jp0, eu0, eu1 and eu2/);
  const a2a = report.features.find(item => item.title === 'A2A investigation access');
  assert.match(a2a.detail, /Select customers.*A2A 1.0.*entitlement.*APM service-alert/);
  assert(report.readiness.some(item => item.title === 'Confirm A2A access and request limits' && item.detail.includes('X-SF-TOKEN') && item.detail.includes('webhooks are unsupported')));
  assert(report.readiness.some(item => item.title === 'Check service and telemetry prerequisites' && item.detail.includes('customer-managed Collector')));
  assert(report.sources.includes(resolved.source));
  assert(report.sources.includes(a2a.source));
  const editions = report.features.find(item => item.title === 'Observability host-based editions');
  assert.match(editions.detail, /Both host-based editions include Observability Logs, AI-assisted troubleshooting, and Agent Observability/);
  assert.match(editions.detail, /Premier adds Database Monitoring.*RUM/);
  assert.match(editions.detail, /does not establish tenant enablement, realm availability, or an instrumentation upgrade/);
  assert(report.sources.includes(editions.source));
});

test('Enterprise and ES require retention clearance before incident reduction, Cloud excludes the procedure', async () => {
  const rt=await runtime();
  const es={product:'es', platform:'enterprise',host:'10.6',from:'8.7',to:'8.8'};
  for (const selection of [es,{product:'platform',platform:'enterprise',from:'10.4',to:'10.6'}]) {
    const report=rt.run('compare_routes',{routes:[selection]}).reports[0];
    const blockers=report.breakingChanges.filter(r=>r.detail.includes('mc_incidents'));
    assert.equal(blockers.length,1);
    assert.match(blockers[0].detail,/self-managed 10\.6 host, confirm retention obligations first\. If reduction is unsafe, hold the upgrade\. Only if permitted, reduce the mc_incidents/);
    assert.match(blockers[0].source,/\/limitations$/);
  }
  const managed=rt.run('compare_routes',{routes:[{...es,platform:'cloud'}]}).reports[0];
  assert.doesNotMatch(JSON.stringify(managed),/reduce the mc_incidents/);
});

test('ES maintenance exclusions, migration order and managed Cloud remain separate', async () => {
  const rt=await runtime();
  const get=(from,to,platform='enterprise',host='10.6')=>rt.run('compare_routes',{routes:[{product:'es',platform,host,from,to}]});
  for (const [from,to] of [['7.3','8.0'],['8.0','8.1'],['8.1','8.2'],['8.2','8.3'],['8.3','8.4'],['8.4','8.5'],['8.5','8.6'],['8.6','8.7'],['8.7','8.8']]) {
    const r=get(from,to).reports[0];
    assert.equal(r.compatibility.status,'warning');
    assert.match(r.compatibility.detail,/Hold packages such as 10[.]6[.]1[.]1 and 10[.]6[.]2[.]5/);
    assert.doesNotMatch(r.compatibility.detail,/first later product|postgresMigrateOnStartup/);
    assert(r.readiness.some(i=>i.source.endsWith('/upgrade-to-a-cohosted-kv-store')&&i.detail.includes('does not reverse')));
  }
  for(const host of ['10.6.0.5','10.6.1.1','10.6.2.5'])assert.equal(get('8.7','8.8','enterprise',host).ok,false);
  const es=get('8.7','8.8').reports[0];
  assert(es.breakingChanges.some(i=>i.detail.includes('reduce the mc_incidents collection size')&&i.source.endsWith('/limitations')));
  assert(es.readiness.some(i=>i.detail.includes('BLUERIDGE-26180')));
  assert(es.breakingChanges.some(i=>i.title.includes('CLI')));
  for(const from of ['8.6','8.7']){
    const c=get(from,'8.8','cloud').reports[0];
    assert(!c.breakingChanges.some(i=>/CLI|SECA|search tier|cohosted/.test(i.title)));
    assert(!c.readiness.some(i=>i.source.includes('compatibility-matrix')));
    const plan=c.technicalChanges.find(x=>x.component.includes('Mission Control migration window'));
    assert.match(plan.action,/retention requirements with Splunk Support/);
    assert.match(plan.implication,/does not predict a managed Cloud maintenance window/);
    assert.doesNotMatch(JSON.stringify(plan),/five additional minutes per GB/);
    assert.doesNotMatch(plan.action,/at least 24 hours|reduce the mc_incidents/);
  }
  assert.equal(get('8.8','8.9').reports[0].compatibility.title,'Release comparison only');
});

test('compact and partial route tools preserve Enterprise 10.6 engine and pairing checks with their exact evidence', async () => {
  for (const selection of [
    {product:'platform',platform:'enterprise',from:'10.4',to:'10.6'},
    {product:'platform',platform:'enterprise',from:'9.4',to:'10.6'},
    {product:'es',platform:'enterprise',host:'10.6',from:'8.5',to:'8.6'},
    {product:'es',platform:'enterprise',host:'10.6',from:'8.7',to:'8.8'},
    {product:'itsi',platform:'enterprise',host:'10.6',from:'5.0.2',to:'5.0.3'}
  ]) {
    const rt = await runtime({selection, evidence:true});
    const compare = options => rt.run('compare_routes', {routes:[selection], ...options}).reports[0];
    const full = compare({});
    const checks = full.kvStoreSafety.checks;
    const text = JSON.stringify(checks);
    assert.equal(full.kvStoreSafety.clearance, false);
    assert.match(text, /10[.]6[.]1[.]1 and 10[.]6[.]2[.]5|10[.]6[.]1[.]1 or 10[.]6[.]2[.]5/);
    assert.match(text, /Stop if/);
    if (selection.product !== 'itsi') {
      assert.match(text, /excludes 10[.]6[.]1 and 10[.]6[.]2/);
      if (selection.to !== '8.6') assert.match(text, /mc_incidents/);
    }
    if (selection.product !== 'es') {
      assert.match(text, /ITSI 5[.]0[.]x and lower/);
      assert.match(text, /postgresMigrateOnStartup=false/);
    } else {
      assert.doesNotMatch(text, /postgresMigrateOnStartup/);
      if (selection.to === '8.6') assert.match(text, /does not list ES 8[.]6/);
    }
    if (selection.product !== 'platform') assert.match(text, /not reverse a completed migration/);
    if (selection.from === '9.4') assert.equal(full.path.condition.id, 'kv-store-bridge');
    const rows = [...full.technicalChanges, ...full.breakingChanges, ...full.readiness];
    for (const item of checks) assert(rows.some(row => JSON.stringify(row) === JSON.stringify(item)));
    for (const include of [[], ['features'], ['technicalChanges'], ['readiness'], ['breakingChanges']]) {
      const current = rt.run('get_current_report', {include});
      assert.equal(current.ok, true);
      for (const report of [compare({include}), current.report]) {
        assert.deepEqual(report.kvStoreSafety, full.kvStoreSafety);
        assert.deepEqual(report.counts, full.counts);
        assert.deepEqual(report.includedSections, include);
        assert.equal(report.decision.clearance, false);
        for (const key of ['features','technicalChanges','breakingChanges','readiness','migrationApproaches']) {
          assert.equal(Object.hasOwn(report,key), include.includes(key));
        }
        for (const item of checks) {
          for (const url of [item.source, item.supportingSource].filter(Boolean)) {
            assert(report.sources.includes(url));
            assert(report.sourceHealth.some(row => row.url === url && row.grantsApproval === false));
          }
        }
      }
    }
  }
});

test('compact engine checks do not cross deployment, product or host boundaries', async () => {
  const rt = await runtime({evidence:true});
  const items = [
    {product:'es',platform:'cloud',host:'10.6',from:'8.7',to:'8.8'},
    {product:'itsi',platform:'enterprise',host:'10.4',from:'5.0.2',to:'5.0.3'},
    {product:'platform',platform:'migration',from:'10.4',to:'10.6'},
    {product:'platform',platform:'cloud',from:'10.5.2605',to:'10.6'},
    {product:'observability',platform:'enterprise',host:'10.6',from:'Sep 2026',to:'Oct 2026'}
  ];
  const batch = rt.run('compare_routes', {routes:items,include:[]});
  assert.equal(batch.ok, true);
  for (const r of batch.reports) assert(!Object.hasOwn(r,'kvStoreSafety'));
});

test('the coverage note survives screen and print, without changing the reported path', async () => {
  for (const [selection, mark] of [
    [{product:'platform',platform:'enterprise',from:'10.4',to:'10.6'},'10.6.3 on December 23'],
    [{product:'observability',platform:'cloud',host:'10.7',from:'Oct 2026',to:'Nov 2026'},'intelligent alerting on December 17']
  ]) {
    const rt=await runtime({selection});
    assert(rt.elements.get('route-takeaway').innerHTML.includes(mark));
    await rt.dispatch('beforeprint');
    assert(rt.elements.get('release-report').innerHTML.includes(mark));
    const reply=rt.run('compare_routes',{routes:[selection]}).reports[0];
    assert(reply.takeaway.coverageUpdate.detail.includes(mark));
    assert(reply.sources.includes(reply.takeaway.coverageUpdate.source));
    assert(!reply.path.nodes.includes('10.9') && !reply.path.nodes.includes('Dec 2026'));
  }
});

test('a comparison crossing ES 8.8 keeps applicable blockers without implying a later pairing', async()=>{
  const selection={product:'es',platform:'enterprise',host:'10.6',from:'8.7',to:'8.9'};
  const rt=await runtime({selection,evidence:true});
  const report=(route,include)=>rt.run('compare_routes',{routes:[route],...(include?{include}:{})}).reports[0];
  const full=report(selection);
  const want=full.breakingChanges.filter(item=>item.release==='8.8'&&item.level==='Blocker');
  assert(want.some(item=>item.detail.includes('excludes 10.6.1 and 10.6.2')));
  assert(want.some(item=>item.detail.includes('one-way')));
  for(const r of [report(selection,[]),rt.run('get_current_report',{include:[]}).report]){
    assert.deepEqual(r.kvStoreSafety.checks.filter(item=>item.release==='8.8'),want);
    assert.equal(r.compatibility.title,'Release comparison only');
    assert.equal(r.kvStoreSafety.clearance,false);
  }
  assert(!report({...selection,from:'8.8'},[]).kvStoreSafety.checks.some(x=>x.release==='8.8'));
  const health=rt.window.VersionCompassHealth;
  rt.window.VersionCompassHealth={...health,decision:()=>{throw Error('unavailable')}};
  const interrupted=report(selection,[]);
  assert.equal(interrupted.compatibility.status,'warning');
  assert.equal(interrupted.kvStoreSafety.clearance,false);
  assert.deepEqual(interrupted.kvStoreSafety.checks.filter(item=>item.release==='8.8'),want);
  rt.window.VersionCompassHealth={...health,decision:()=>['Advice withdrawn pending correction']};
  const held=report(selection,[]).kvStoreSafety;
  assert(held.checks.some(x=>x.title==='Pairing guidance withdrawn'));
  assert(!held.checks.some(x=>x.release==='8.8'));
});
