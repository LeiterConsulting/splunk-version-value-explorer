const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const seed = JSON.parse(fs.readFileSync('dist/content-bundle.json', 'utf8'));
const clone = value => JSON.parse(JSON.stringify(value));
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
function database() {
  const sql = new DatabaseSync(':memory:'); sql.exec('PRAGMA foreign_keys = ON');
  for (const file of fs.readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) sql.exec(fs.readFileSync('drizzle/' + file, 'utf8'));
  let failure = false;
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      const bound = args => ({ bind: (...next) => bound(next), async first() { return statement.get(...args) || null; }, async all() { return { results: statement.all(...args) }; }, async run() { return statement.run(...args); } });
      return bound([]);
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        if (failure) { failure = false; throw Error('Simulated interrupted import'); }
        const result = []; for (const statement of statements) result.push(await statement.run());
        sql.exec('COMMIT'); return result;
      } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
    interruptNextBatch() { failure = true; }, sql,
  };
  return db;
}
async function modules() {
  const store = await import(pathToFileURL(path.resolve('worker/content-store.mjs')));
  const source = ['publication-core.mjs','content-store.mjs','publisher.mjs','index.mjs'].map(file => fs.readFileSync('worker/' + file, 'utf8').replace(/^import .*publication-core\.mjs';\n/, '')).join('\n');
  const worker = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  return { ...store, ...worker };
}
test('canonical datasets and generated compatibility adapters preserve identical globals', () => {
  const c = { window: {} };
  for (const f of ['data.js','product-data.js','guidance-data.js','environment-data.js','editions-data.js','forwarders-data.js','soar-data.js']) vm.runInNewContext(fs.readFileSync('dist/' + f, 'utf8'), c);
  assert.deepEqual(clone(c.window), seed.globals);
  assert.equal(hash({ schemaVersion: 1, globals: seed.globals, catalog: seed.catalog }), seed.manifest.digest);
  assert.equal(seed.manifest.revision, 'content-' + hash({ digest: seed.manifest.digest, engineRevision: seed.manifest.engineRevision, datasetHashes: seed.manifest.datasetHashes }).slice(0,24));
  assert.notEqual(hash({ digest: seed.manifest.digest, engineRevision: seed.manifest.engineRevision }), hash({ digest: seed.manifest.digest, engineRevision: 'engine-new-rules' }));
  for (const [dataset, digest] of Object.entries(seed.manifest.datasetHashes)) assert.equal(hash(JSON.parse(fs.readFileSync('content/datasets/' + dataset + '.json', 'utf8'))), digest, dataset);
  assert.equal(new Set(seed.catalog.records.map(r => r.id)).size, seed.manifest.recordCount);
  for (const r of seed.catalog.records.filter(r => r.evidence)) {
    for (const e of r.evidence) assert(seed.catalog.records.some(s => s.id === e.sourceId && s.url === e.url));
    if (r.verification.date == null) assert.equal(r.verification.outcome, 'Claim verification not recorded');
  }
});
test('D1 projection stores complete records and preserves the whole content bundle', async () => {
  const m = await modules(), db = database();
  try {
    await Promise.all([m.ensureRevision(db, seed), m.ensureRevision(db, seed)]);
    assert.deepEqual(await m.readBundle(db, seed.manifest.revision), seed);
    assert.equal(db.sql.prepare('SELECT COUNT(*) AS count FROM content_records').get().count, seed.manifest.recordCount);
    assert.equal(db.sql.prepare('SELECT revision_id FROM content_publication').get().revision_id, seed.manifest.revision);
    const sources = await m.readRecords(db, seed.manifest.revision, 'source', 'sources', 0, 200);
    assert(sources.length > 0); assert(sources.every(r => r.kind === 'source'));
  } finally { db.sql.close(); }
});
test('interrupted imports never activate partial content and can resume idempotently', async () => {
  const m = await modules(), db = database();
  try {
    await m.ensureRevision(db, seed);
    const next = clone(seed); { const record = next.catalog.records.find(value => value.kind !== 'source'); record.payload = { original: record.payload, test: 'next' }; }
    next.manifest.digest = hash({ schemaVersion: 1, globals: next.globals, catalog: next.catalog });
    next.manifest.revision = 'content-' + hash({ digest: next.manifest.digest, engineRevision: next.manifest.engineRevision, datasetHashes: next.manifest.datasetHashes }).slice(0,24);
    db.interruptNextBatch(); await assert.rejects(m.stageBundledRevision(db, next));
    assert.equal(await m.readBundle(db, next.manifest.revision), null);
    assert.equal(db.sql.prepare('SELECT revision_id FROM content_publication').get().revision_id, seed.manifest.revision);
    await m.stageBundledRevision(db, next); assert.deepEqual(await m.readBundle(db, next.manifest.revision), next);
    assert.equal(db.sql.prepare('SELECT revision_id FROM content_publication').get().revision_id, seed.manifest.revision);
    const collision = clone(next); collision.manifest.digest = '2'.repeat(64);
    await assert.rejects(m.stageBundledRevision(db, collision), /digest mismatch/);
  } finally { db.sql.close(); }
});
test('active reader follows the exact engine pointer while retaining complete prior bundles', async () => {
  const m = await modules(), db = database();
  try {
    await m.ensureRevision(db, seed);
    const next = clone(seed); { const record = next.catalog.records.find(value => value.kind !== 'source'); record.payload = { original: record.payload, test: 'activated' }; }
    next.manifest.digest = hash({ schemaVersion: 1, globals: next.globals, catalog: next.catalog });
    next.manifest.revision = 'content-' + hash({ digest: next.manifest.digest, engineRevision: next.manifest.engineRevision, datasetHashes: next.manifest.datasetHashes }).slice(0,24);
    await m.stageBundledRevision(db, next);
    assert.equal((await m.readActiveBundle(db, seed.manifest.engineRevision)).manifest.revision, seed.manifest.revision);
    db.sql.prepare('UPDATE content_publication SET revision_id = ? WHERE channel = ?').run(next.manifest.revision, 'engine:' + seed.manifest.engineRevision);
    assert.equal((await m.readActiveBundle(db, seed.manifest.engineRevision)).manifest.revision, next.manifest.revision);
    await m.ensureRevision(db, seed);
    assert.equal((await m.readActiveBundle(db, seed.manifest.engineRevision)).manifest.revision, next.manifest.revision);
    db.sql.prepare('UPDATE content_publication SET revision_id = ? WHERE channel = ?').run(seed.manifest.revision, 'engine:' + seed.manifest.engineRevision);
    assert.equal((await m.readActiveBundle(db, seed.manifest.engineRevision)).manifest.revision, seed.manifest.revision);
    assert.deepEqual(await m.readBundle(db, next.manifest.revision), next);
  } finally { db.sql.close(); }
});
test('publication validation rejects partial identities, duplicate records and engine conflicts', async () => {
  const m = await modules();
  const missingDataset = clone(seed); delete missingDataset.manifest.datasetHashes.soar;
  await assert.rejects(m.validateBundle(missingDataset, seed.manifest.engineRevision), /dataset hashes/);
  const duplicate = clone(seed); duplicate.catalog.records[1].id = duplicate.catalog.records[0].id;
  duplicate.manifest.digest = hash({ schemaVersion: 1, globals: duplicate.globals, catalog: duplicate.catalog });
  duplicate.manifest.revision = 'content-' + hash({ digest: duplicate.manifest.digest, engineRevision: duplicate.manifest.engineRevision, datasetHashes: duplicate.manifest.datasetHashes }).slice(0,24);
  await assert.rejects(m.validateBundle(duplicate, seed.manifest.engineRevision), /duplicate record ID/);
  await assert.rejects(m.validateBundle(seed, 'engine-' + '0'.repeat(20)), /Engine mismatch/);
});
test('content API restricts client methods, validates filters and reports database failures', async () => {
  const m = await modules(), db = database(), worker = m.createWorker(seed, { '/index.html': { body: '<h1>VersionCompass</h1>', type: 'text/html' } });
  const get = (pathname, env = { DB: db }, method = 'GET') => worker.fetch(new Request('https://versioncompass.com' + pathname, { method }), env);
  try {
    assert.equal((await get('/')).status, 200);
    assert.equal((await get('/api/content/bundle', { DB: db }, 'POST')).status, 405);
    assert.equal((await get('/api/content/bundle?revision=latest')).status, 400);
    assert.equal((await get('/api/content/records?limit=201')).status, 400);
    assert.equal((await get('/api/content/records?kind=claim&kind=source')).status, 400);
    assert.equal((await get('/api/content/records?unknown=value')).status, 400);
    assert.deepEqual(await (await get('/api/content/bundle')).json(), seed);
    assert.equal(db.sql.prepare('SELECT COUNT(*) n FROM content_revisions').get().n,0);
    await m.ensureRevision(db,seed); // Explicit setup, never a public GET side effect.
    const response = await get('/api/content/bundle'); assert.deepEqual(await response.json(), seed);
    assert.equal(response.headers.get('X-VersionCompass-Content'), seed.manifest.revision);
    assert.equal((await get('/api/content/bundle?revision=content-' + '0'.repeat(24))).status, 404);
    const noDatabase = { prepare() { assert.fail('Bundled reads must not query D1'); } };
    const bundled = { DB: noDatabase, VC_ACTIVE_DELIVERY: '0' };
    const pin = 'revision=' + seed.manifest.revision + '&engine=' + seed.manifest.engineRevision;
    assert.deepEqual(await (await get('/api/content/health?' + pin, bundled)).json(), {
      status: 'ready', storage: 'bundled', revision: seed.manifest.revision,
      engineRevision: seed.manifest.engineRevision, recordCount: seed.manifest.recordCount,
    });
    assert.deepEqual(await (await get('/api/content/manifest', bundled)).json(), seed.manifest);
    const head = await get('/api/content/bundle?' + pin, bundled, 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('X-VersionCompass-Content'), seed.manifest.revision);
    assert.equal(head.headers.get('X-VersionCompass-Storage'), 'bundled');
    assert.equal(await head.text(), '');
    const query = '/api/content/records?' + pin + '&dataset=soar&kind=' +
      seed.catalog.records.find(row => row.dataset === 'soar').kind + '&offset=1&limit=2';
    const databaseRecords = await get(query, { DB: db, VC_ACTIVE_DELIVERY: '1' });
    assert.equal(databaseRecords.status, 200);
    assert.deepEqual(await (await get(query, bundled)).json(), await databaseRecords.json());
    assert.equal((await get('/api/content/health', { VC_ACTIVE_DELIVERY: '1' })).status, 503);
    const alias='content-'+'f'.repeat(24);
    db.sql.prepare('INSERT INTO content_revisions SELECT ?,engine,schema_version,digest,manifest_json,bundle_json,record_count,completed FROM content_revisions WHERE id=?').run(alias,seed.manifest.revision);
    assert.equal((await get('/api/content/bundle?revision='+alias)).status,503);
    db.sql.prepare("UPDATE content_revisions SET bundle_json='{}' WHERE id=?").run(seed.manifest.revision);
    const writes=db.sql.prepare('SELECT total_changes() n').get().n;
    assert.equal((await get('/api/content/health?' + pin, { DB: db, VC_ACTIVE_DELIVERY: '1' })).status,503);
    assert.equal((await get('/api/content/health?' + pin, { DB: db, VC_ACTIVE_DELIVERY: '0' })).status,200);
    assert.equal(db.sql.prepare('SELECT total_changes() n').get().n,writes);

  } finally { db.sql.close(); }
});
async function client(bundle, { fail = false, expected = seed.manifest, storage } = {}) {
  const c = { window: {}, document: { documentElement: { dataset: {} } }, AbortController, TextEncoder, Uint8Array, crypto: crypto.webcrypto, setTimeout, clearTimeout, fetch: async url => ({ ok: !fail, headers: new Headers(storage ? { 'X-VersionCompass-Storage': storage } : {}), json: async () => url === 'content-manifest.json' ? expected : bundle }) };
  vm.runInNewContext(fs.readFileSync('dist/content-revision.js', 'utf8'), c);
  vm.runInNewContext(fs.readFileSync('dist/content-client.js', 'utf8'), c);
  const loaded = await c.window.VersionCompassContent.load(); return { c, loaded };
}
test('HTTP preview integrity checks agree with independent SHA-256 for Unicode and full bundles', () => {
  const c = { window: {}, TextEncoder, Uint8Array, Uint32Array, DataView }; vm.runInNewContext(fs.readFileSync('dist/content-hash.js', 'utf8'), c);
  for (const text of ['', 'abc', 'Splunk → Cloud ☁', JSON.stringify(seed)]) assert.equal(c.window.VersionCompassHash(text), crypto.createHash('sha256').update(text).digest('hex'));
});
test('client only adopts a complete pinned revision and falls back without partial assignment', async () => {
  const good = await client(seed); assert.equal(good.loaded, true); assert.deepEqual(clone(good.c.window.SPLUNK_DATA), seed.globals.SPLUNK_DATA);
  const bundled = await client(seed, { storage: 'bundled' });
  assert.equal(bundled.loaded, true);
  assert.equal(bundled.c.window.VersionCompassContent.status, 'bundled');
  assert.equal(bundled.c.document.documentElement.dataset.contentDelivery, 'bundled');
  for (const mutation of [b => b.manifest.engineRevision = 'wrong-engine', b => b.globals.SPLUNK_DATA.enterprise.latest = 'unsupported', b => b.catalog.records.pop(), b => b.globals.extra = JSON.parse('{"__proto__":{}}')]) {
    const tampered = clone(seed); mutation(tampered); const bad = await client(tampered);
    assert.equal(bad.loaded, false); assert.equal(bad.c.window.SPLUNK_DATA, undefined); assert.equal(bad.c.window.VersionCompassContent.status, 'bundled-fallback');
  }
  assert.equal((await client(seed, { fail: true })).loaded, false);
});
test('active client switches the complete bundle and labels the bundled revision after failure', async () => {
  const next = clone(seed); next.globals.SPLUNK_DATA.deliveryFixture = 'synthetic active revision';
  next.manifest.digest = hash({ schemaVersion: 1, globals: next.globals, catalog: next.catalog });
  next.manifest.revision = 'content-' + hash({ digest: next.manifest.digest, engineRevision: next.manifest.engineRevision, datasetHashes: next.manifest.datasetHashes }).slice(0,24);
  async function run(fail) {
    const urls = [], c = { window: {}, document: { documentElement: { dataset: {} } }, AbortController, TextEncoder, Uint8Array, crypto: crypto.webcrypto, setTimeout, clearTimeout, fetch: async url => {
      urls.push(url);
      if (url === 'content-manifest.json') return { ok: true, headers: { get: () => '1' }, json: async () => seed.manifest };
      if (url.startsWith('/api/content/manifest?engine=')) return { ok: true, json: async () => next.manifest };
      return { ok: !fail, json: async () => next };
    } };
    vm.runInNewContext(fs.readFileSync('client/content-client-active.js', 'utf8'), c);
    return { c, urls, loaded: await c.window.VersionCompassContent.load() };
  }
  const good = await run(false); assert(good.loaded);
  assert.equal(good.c.window.VersionCompassContent.revision, next.manifest.revision);
  for (const key of Object.keys(seed.globals)) assert.deepEqual(clone(good.c.window[key]), next.globals[key]);
  assert.equal(good.urls[2], '/api/content/bundle?revision=' + next.manifest.revision);
  const bad = await run(true); assert(!bad.loaded);
  assert.equal(bad.c.window.SPLUNK_DATA, undefined);
  assert.equal(bad.c.window.VersionCompassContent.revision, seed.manifest.revision);
  assert.equal(bad.c.window.VersionCompassContent.engineRevision, seed.manifest.engineRevision);
  assert.equal(bad.c.document.documentElement.dataset.contentRevision, seed.manifest.revision);
});
test('database transport preserves representative comparisons and exact scope qualifications', async () => {
  const m = await modules(), db = database();
  try {
    await m.ensureRevision(db, seed); const published = await m.readBundle(db, seed.manifest.revision);
    function engines(globals) { const c = { window: clone(globals), URLSearchParams }; for (const f of ['comparison.js','forwarders.js','soar.js']) vm.runInNewContext(fs.readFileSync('dist/' + f, 'utf8'), c); return c.window; }
    const old = engines(seed.globals), live = engines(published.globals);
    for (const deployment of ['cmp', 'cloud']) for (const compliance of ['commercial', 'fr-m', 'fr-h']) {
      const state = { ...old.VersionCompassSOAR.defaults, deployment, compliance };
      assert.deepEqual(clone(live.VersionCompassSOAR.assess(state)), clone(old.VersionCompassSOAR.assess(state)));
    }
    for (const state of [
      { product: 'platform', platform: 'enterprise', from: '9.4', to: '10.6' },
      { product: 'platform', platform: 'cloud', from: '9.2.2406', to: '10.5.2605' },
      { product: 'es', platform: 'enterprise', from: '7.3', to: '8.7', host: '9.4' },
      { product: 'itsi', platform: 'cloud', from: '4.20', to: '5.0', host: '10.5.2605' },
    ]) {
      const a = old.VersionCompassComparison.create(old.SPLUNK_DATA, state), b = live.VersionCompassComparison.create(live.SPLUNK_DATA, state);
      for (const method of ['selectedPath','selectedFeatures','selectedTechnicalChanges']) assert.deepEqual(clone(a[method]()), clone(b[method]()));
    }
  } finally { db.sql.close(); }
});

test('reader proves the loaded identity across the API, fallback and repeated calls', async () => {
  for (const [storage,status] of [['d1','database'],['bundled','bundled'],[null,'unreported'],['other','unreported']]) {
    const { c,loaded }=await client(seed,{storage});
    const reader=c.window.VersionCompassContent;
    assert(loaded);assert.equal(reader.status,status);
    assert.equal(reader.revision,seed.manifest.revision);
    assert.equal(reader.engineRevision,seed.manifest.engineRevision);
    c.fetch=async()=>{throw Error('no extra request allowed')};
    assert.equal(await reader.load(),true);
  }
  const stale=clone(seed);
  stale.manifest.engineRevision='engine-'+'0'.repeat(20);
  stale.manifest.revision='content-'+hash({ digest:stale.manifest.digest,engineRevision:stale.manifest.engineRevision,datasetHashes:stale.manifest.datasetHashes }).slice(0,24);
  for (const [bundle,opts] of [[seed,{fail:true}],[stale,{expected:stale.manifest}],[stale,{}],[seed,{expected:{...seed.manifest,recordCount:1}}],[null,{}]]) {
    const { c,loaded }=await client(bundle,opts);
    const reader=c.window.VersionCompassContent;
    assert.equal(loaded,false);
    assert.equal(reader.status,'bundled-fallback');
    assert.equal(reader.revision,null);assert.equal(reader.engineRevision,null);
    assert.equal(c.document.documentElement.dataset.contentRevision,undefined);
    assert.equal(await reader.load(),false);
    assert.equal(c.window.SPLUNK_DATA,undefined);
  }
});

test('concurrent callers share one request and never see the pending manifest as loaded', async () => {
  let count=0,release;
  const gate=new Promise(resolve=>{release=resolve});
  const c={window:{},document:{documentElement:{dataset:{contentRevision:'stale'}}},AbortController,TextEncoder,Uint8Array,crypto:crypto.webcrypto,setTimeout,clearTimeout,
    fetch:async url=>{count++;if(url==='content-manifest.json')return {ok:true,json:async()=>seed.manifest};
      await gate;return {ok:false};}};
  for (const file of ['content-revision','content-client']) vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),c);
  const r=c.window.VersionCompassContent;
  const tasks=[r.load(),r.load()];
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(count,2);assert.equal(r.revision,null);assert.equal(r.engineRevision,null);
  release();assert.deepEqual(await Promise.all(tasks),[false,false]);
  assert.equal(c.document.documentElement.dataset.contentRevision,undefined);
});

test('the selected script queue binds file bytes and preserves ordered failure even with preload', async()=>{
  const env={window:{}};
  vm.runInNewContext(fs.readFileSync('dist/content-revision.js','utf8'),env);
  const selected=env.window.VersionCompassRevision;
  for (const file of fs.readdirSync('dist').filter(f=>f.endsWith('.js')&&f!=='content-revision.js')){
    assert.equal(selected.scripts[file],'sha256-'+crypto.createHash('sha256').update(fs.readFileSync('dist/'+file)).digest('base64'));
  }
  async function boot({hint=true,loaded=true,stop,rev=selected}={}){
    const events=[],hints=[],scripts=[];
    const main={replaceChildren(){events.push('blocked')}};
    const document={currentScript:{},querySelector:()=>main,querySelectorAll:()=>[],
      createElement:()=>({relList:{supports:x=>hint&&x==='preload'},setAttribute(){}}),
      head:{appendChild(x){if(x.rel==='preload'){hints.push(x);events.push('hint')}}},
      body:{appendChild(x){scripts.push(x);events.push('execute');x.src.startsWith(stop+'?')?x.onerror():x.onload()}}};
    const window={location:{search:'?product=es'},VersionCompassRevision:rev,VersionCompassContent:{
      loaded,status:loaded?'bundled':'bundled-fallback',load:async()=>{}},VersionCompassAnswers:{mount(){events.push('mounted')}}};
    await vm.runInNewContext(fs.readFileSync('dist/site-router.js','utf8'),{document,window,URLSearchParams});
    return {scripts,hints,events};
  }
  for(const loaded of [true,false]){
    const {hints,scripts,events}=await boot({loaded});
    assert(hints.length>5 && events.lastIndexOf('hint')<events.indexOf('execute'));
    // The selected dependencies overlap the bundle check. Fallback adapters
    // are hinted last, but still execute before their original consumers.
    const ordered=xs=>xs.map(x=>[x.src||x.href,x.integrity]).sort(([a],[b])=>a.localeCompare(b));
    assert.equal(hints[0].href,scripts[0].src);
    assert.deepEqual(ordered(hints),ordered(scripts));
    assert.equal(new Set(hints.map(h=>h.href)).size,hints.length);
    assert.equal(events.filter(e=>e==='mounted').length,1);
    assert.equal(scripts.some(s=>s.src.startsWith('data.js?')),!loaded);
    for(const {src,integrity} of scripts){
      const [f,id]=src.split('?vc=');
      assert.equal(id,selected.id);assert.equal(integrity,selected.scripts[f]);
    }
    const bare=await boot({loaded,hint:false});
    assert.deepEqual(bare.scripts.map(s=>s.src),scripts.map(s=>s.src));assert(!bare.hints.length);
    const first=await boot({loaded,stop:'source-register.js'});
    assert.equal(first.events.at(-1),'blocked');
    assert(!first.events.includes('mounted'));
    assert.equal(first.scripts.length,2);
    assert(first.scripts.every(x=>x.integrity===selected.scripts['source-register.js']));
    assert.deepEqual(scripts.slice(0,3).map(x=>x.src.split('?')[0]),['source-register.js','answer-core.js','route-brief.js']);
    for(const stop of ['answer-core.js','route-brief.js']){
      const interrupted=await boot({loaded,stop});
      assert.equal(interrupted.events.at(-1),'blocked');
      assert(!interrupted.events.includes('mounted'));
      assert(!interrupted.scripts.some(s=>s.src.startsWith('app.js')||s.src.startsWith('decision-support.js')));
      const attempts=interrupted.scripts.filter(x=>x.src.startsWith(stop+'?'));
      assert.equal(attempts.length,2);
      assert.equal(attempts[1].src,attempts[0].src+'&direct=1');
      assert(attempts.every(a=>a.integrity===selected.scripts[stop]));
    }
    const denied=await boot({loaded,stop:'comparison.js'});
    assert.equal(denied.events.at(-1),'blocked');assert(!denied.events.includes('mounted'));
    assert(!denied.scripts.some(s=>s.src.startsWith('app.js')));
    const attempts=denied.scripts.filter(s=>s.src.startsWith('comparison.js?'));
    assert.equal(attempts.length,2);
    assert.equal(attempts[1].src,attempts[0].src+'&direct=1');
    assert(attempts.every(a=>a.integrity===selected.scripts['comparison.js']));
    const serialFailure=await boot({loaded,hint:false,stop:'comparison.js'});
    assert.equal(serialFailure.scripts.filter(s=>s.src.startsWith('comparison.js?')).length,1);
  }
  const partial=clone(selected);delete partial.scripts['comparison.js'];
  for(const rev of [null,partial,{id:selected.id}])assert.deepEqual((await boot({rev})).events,['blocked']);
});

test('the browser only fetches shared pinned scripts while content is pending',async()=>{
  const code=fs.readFileSync('dist/site-router.js','utf8');
  for (const product of ['platform','soar','forwarders'])for(const mode of ['bundled','bundled-fallback','redirect']){
    const window={location:{search:'?product='+product}},hints=[],loaded=[];
    vm.runInNewContext(fs.readFileSync('dist/content-revision.js','utf8'),{window});
    let finish,onProduct;
    const gate=new Promise(ok=>finish=ok);
    const control={value:'platform',addEventListener(k,f){onProduct=f},removeEventListener(){onProduct=null}};
    const document={currentScript:{},querySelector:()=>({outerHTML:'',innerHTML:''}),querySelectorAll:()=>[control],
       createElement:()=>({relList:{supports:x=>x==='preload'}}),
       head:{appendChild(x){if(x.rel==='preload')hints.push(x)}},
       body:{appendChild(x){loaded.push(x.src);x.onload()}}};
    const content=window.VersionCompassContent={loaded:false,load:()=>gate};
    const ready=vm.runInNewContext(code,{window,document,URLSearchParams});
    assert(hints.length>3);
    assert(!hints.some(h=>/\/?([\w-]+-)?data\.js\?/.test(h.href)));
    assert.equal(loaded.length,0);
    assert(hints.every(h=>h.as==='script'&&h.integrity===window.VersionCompassRevision.scripts[h.href.split('?')[0]]));
    if(mode==='redirect')onProduct({target:{value:'itsi'}});
    content.loaded=mode==='bundled';content.status=mode;
    finish(content.loaded);await ready;
    if(mode==='redirect'){
      assert.equal(loaded.length,0);
      assert.equal(window.location.href,'?product=itsi');
      continue;
    }
    assert.equal(loaded.length,hints.length);
    assert.equal(new Set(loaded).size,loaded.length);
    assert.equal(loaded.some(h=>h.startsWith('data.js?')),mode==='bundled-fallback');
    assert(loaded[0].startsWith('source-register.js?'));
    assert(loaded.at(-1).startsWith('navigation.js?'));
    assert(loaded.indexOf(loaded.find(h=>h.startsWith('comparison.js?')))>0);
  }
});

const readerMedia = 'application/vnd.versioncompass.reader.v1+json';
const readerType = readerMedia + '; charset=utf-8';
const bundlePath = '/api/content/bundle';
const pinnedPath = bundlePath + '?revision=' + seed.manifest.revision;
const projection = { manifest: seed.manifest, globals: seed.globals };
const readerHeaders = {
  'Content-Type': readerType,
  'X-VersionCompass-Storage': 'bundled',
  'X-VersionCompass-Content': seed.manifest.revision,
  'X-VersionCompass-Engine': seed.manifest.engineRevision,
};
function bundleRequest(url = pinnedPath, accept = readerMedia, method = 'GET') {
  return new Request('https://reader.invalid' + url, { method, headers: accept ? { Accept: accept } : {} });
}

test('only an explicit bundled revision and reader GET negotiate the pinned projection', async () => {
  const m = await modules(), worker = m.createWorker(seed, {});
  const get = (...args) => worker.fetch(bundleRequest(...args), { VC_ACTIVE_DELIVERY: '0' });
  const response = await get();
  assert.equal(response.status, 200);
  for (const [name, value] of Object.entries(readerHeaders)) assert.equal(response.headers.get(name), value, name);
  assert.equal(response.headers.get('Vary'), 'Accept');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(body, projection);
  const c = { window: {} };
  vm.runInNewContext(fs.readFileSync('dist/content-revision.js', 'utf8'), c);
  const revision = c.window.VersionCompassRevision;
  assert.equal(revision.readerDigest, hash(body));
  assert.equal(revision.pin.digest, seed.manifest.digest);
  assert.notEqual(revision.readerDigest, revision.pin.digest);
  for (const [url, accept] of [
    [bundlePath, readerMedia], [bundlePath + '?revision=', readerMedia],
    [pinnedPath, null], [pinnedPath, '*/*'], [pinnedPath, 'application/json'], [pinnedPath, readerMedia + ';q=0'],
  ]) {
    const full = await get(url, accept);
    assert.equal(full.status, 200);
    assert.equal(full.headers.get('Content-Type'), 'application/json; charset=utf-8');
    if (url === pinnedPath) assert.equal(full.headers.get('Vary'), 'Accept');
    assert.deepEqual(await full.json(), seed);
  }
  const head = await get(pinnedPath, readerMedia, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
  assert.equal(head.headers.get('Content-Type'), null);
  assert.deepEqual([...head.headers], [...(await get(pinnedPath, null, 'HEAD')).headers]);
  assert.equal((await get(pinnedPath + '&revision=' + seed.manifest.revision)).status, 400);
  assert.equal((await get(pinnedPath + '&engine=wrong')).status, 409);
});

test('the reader media type never bypasses D1 validation or hides the stored catalog', async () => {
  const m = await modules(), db = database(), worker = m.createWorker(seed, {});
  const read = () => worker.fetch(bundleRequest(), { DB: db, VC_ACTIVE_DELIVERY: '1' });
  try {
    await m.ensureRevision(db, seed);
    const response = await read();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-VersionCompass-Storage'), 'd1');
    assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
    assert.deepEqual(await response.json(), seed);
    db.sql.prepare("UPDATE content_revisions SET bundle_json='{}' WHERE id=?").run(seed.manifest.revision);
    assert.equal((await read()).status, 503);
  } finally { db.sql.close(); }
});

test('a corrupt catalog cannot yield a valid-looking projection even with the original record count', async () => {
  const m = await modules(), damaged = clone(seed);
  damaged.catalog.records.find(r => r.kind !== 'source').payload = { changed: true };
  assert.equal(hash({ manifest: damaged.manifest, globals: damaged.globals }), hash(projection));
  for (const invalid of [damaged, { ...seed, manifest: { ...seed.manifest, engineRevision: 'engine-'+'0'.repeat(20) } }]) {
    const worker = m.createWorker(invalid, {});
    for (const request of [bundleRequest(), ...['health','records','bundle','manifest'].map(n =>
        new Request(new URL('/api/content/'+n+'?revision='+seed.manifest.revision,bundleRequest().url)))]) {
      const response = await worker.fetch(request, { VC_ACTIVE_DELIVERY: '0' });
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
      assert.deepEqual(await response.json(), { status:'unavailable', storage:'bundled', revision:seed.manifest.revision,
        error:'Bundled content verification failed' });
    }
  }
});

// Run the generated client with real Response parsing, without a network or adapter scripts.
async function readNegotiated(response, editRevision) {
  const requests = [], c = {
    window: {}, document: { documentElement: { dataset: { contentRevision: 'stale' } } },
    AbortController, TextEncoder, Uint8Array, crypto: crypto.webcrypto, setTimeout, clearTimeout,
    fetch: async (url, options) => {
      requests.push([url, new Headers(options?.headers).get('Accept')]);
      return url === 'content-manifest.json' ? Response.json(seed.manifest) : response;
    },
  };
  vm.runInNewContext(fs.readFileSync('dist/content-revision.js', 'utf8'), c);
  if (editRevision) editRevision(c.window.VersionCompassRevision);
  vm.runInNewContext(fs.readFileSync('dist/content-client.js', 'utf8'), c);
  const reader = c.window.VersionCompassContent, loaded = await reader.load();
  return { reader, loaded, requests, window: c.window, dataset: c.document.documentElement.dataset };
}

test('the shipped client negotiates once and adopts either a proven projection or a full legacy response', async () => {
  const m = await modules(), worker = m.createWorker(seed, {});
  for (const response of [
    await worker.fetch(bundleRequest(), {}),
    Response.json(seed, { headers: { 'X-VersionCompass-Storage': 'bundled' } }),
  ]) {
    const result = await readNegotiated(response);
    assert.equal(result.loaded, true);
    assert.equal(await result.reader.load(), true);
    assert.equal(result.requests.length, 2);
    assert.equal(result.requests[0][0], 'content-manifest.json');
    assert.deepEqual(result.requests[1], [pinnedPath, readerMedia]);
    assert.equal(result.reader.status, 'bundled');
    assert.equal(result.reader.revision, seed.manifest.revision);
    assert.equal(result.reader.engineRevision, seed.manifest.engineRevision);
    assert.equal(result.dataset.contentRevision, seed.manifest.revision);
    for (const [key, value] of Object.entries(seed.globals)) assert.deepEqual(clone(result.window[key]), value);
  }
});

test('a malformed projection or mismatched transport identity never installs even one global', async () => {
  const json = JSON.stringify(projection);
  async function reject(label, body = json, headers = readerHeaders, editRevision) {
    const result = await readNegotiated(new Response(body, { headers }), editRevision);
    assert.equal(result.loaded, false, label);
    assert.equal(result.reader.loaded, false, label);
    assert.equal(result.reader.status, 'bundled-fallback', label);
    assert.equal(result.reader.revision, null, label);
    assert.equal(result.reader.engineRevision, null, label);
    assert.equal(result.dataset.contentRevision, undefined, label);
    for (const key of Object.keys(seed.globals)) assert.equal(result.window[key], undefined, label + ' ' + key);
  }
  for (const [header, wrong] of [
    ['Content-Type', 'application/json'], ['X-VersionCompass-Storage', 'd1'],
    ['X-VersionCompass-Content', 'content-' + '0'.repeat(24)], ['X-VersionCompass-Engine', 'engine-' + '0'.repeat(20)],
  ]) {
    const missing = new Headers(readerHeaders);
    missing.delete(header);
    await reject('missing ' + header, json, missing);
    await reject('wrong ' + header, json, { ...readerHeaders, [header]: wrong });
  }
  await reject('truncated', json.slice(0, -1));
  await reject('missing manifest', JSON.stringify({ globals: seed.globals }));
  await reject('missing globals', JSON.stringify({ manifest: seed.manifest }));
  await reject('full bundle mislabeled as projection', JSON.stringify(seed));
  const altered = clone(projection);
  altered.globals.SPLUNK_DATA.enterprise.latest = 'unsupported';
  await reject('altered release', JSON.stringify(altered));
  const partial = clone(projection);
  delete partial.globals.VersionCompassSOARData;
  await reject('partial globals', JSON.stringify(partial));
  await reject('missing reader digest', json, readerHeaders, r => { delete r.readerDigest; });
  await reject('incorrect reader digest', json, readerHeaders, r => { r.readerDigest = '0'.repeat(64); });
});
