// From the repo root with a built Worker in a local preview:
// node tools/export-verification/technical-links.mjs http://127.0.0.1:4173 [--export]
// This is a browser regression test. It never grants release or source credit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium, webkit} from 'playwright';
import {watchExportReader} from './reader-publication.mjs';

const button = '.report-navigator button[data-target="technical-title"]';
const fragment = '#technical-title';
const ids = [
  'enterprise', 'legacy', 'es-88-controlled-availability-enterprise',
  'soar-cmp88-conditional-bridge', 'soar-legacy-cloud',
  'hf-inherited-runtime', 'forwarder-cloud-107',
  'cloud-107', 'cloud-108-service-table', 'observability-october', 'observability-november'
];

// Only SOAR and Forwarders use a different heading without an introduction.
// Require the scope statement for each shared heading, even if its label or
// paragraph is missing from the DOM. An unknown route cannot opt out.
function introStart(id) {
  if (/^(soar-|hf-|forwarder-)/.test(id)) return null;
  if (id==='enterprise'||id==='legacy') return 'Only technical transitions encountered across the selected route are shown.';
  if (id==='migration') return 'The migration view focuses on customer-actionable differences';
  if (id.startsWith('cloud-')) return 'Splunk manages the underlying service.';
  if (id.startsWith('observability-')) return 'SaaS milestones are separated';
  if (/^(?:es-|itsi)/.test(id)) return 'A collapsed, route-specific view';
  throw Error('No Technical introduction check for '+id);
}

// A matching URL and an element in the DOM can still leave the reader
// several screens away. Test actual glyph lines against both sticky bars.
async function measure(page, expectedOpen, prefix = null) {
  return page.evaluate(async ([selector, open, expected]) => {
    const heading = document.getElementById('technical-title');
    const label = document.getElementById('technical-kicker');
    const panel = document.getElementById('technical-panel');
    const mast = document.querySelector('.compass-masthead');
    const bar = document.querySelector('.report-navigator');
    const hit = (element, rect) => [.1,.5,.9].every(f => element.contains(
      document.elementFromPoint(rect.left + f*rect.width, rect.top + rect.height/2)));
    const start = performance.now();
    const deadline = start + 5000;
    let last, changed, frames, previousFrame;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      if (now >= deadline) break;
      // A suspended frame is not evidence of rest. The router also restarts
      // its observation after this gap. Tabs can be rebuilt during loading.
      if (previousFrame !== undefined && now - previousFrame > 250) last = undefined;
      previousFrame = now;
      const tab = document.querySelector(selector);
      if (!tab) { last = undefined; continue; }
      const nav = bar.getBoundingClientRect(), b = tab.getBoundingClientRect();
      const edge = Math.max(nav.bottom, mast.getBoundingClientRect().bottom);
      function fragments(el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()].filter(r => r.width && r.height);
      }
      function shown(el, lines = fragments(el)) {
        return lines.length > 0 && lines.every(r => r.top >= edge && r.bottom <= innerHeight &&
          r.left >= 0 && r.right <= innerWidth && hit(el, r));
      }
      // The introduction can begin above the heading. Include its exact
      // line boxes in the stability check without changing the receipt.
      let intro;
      if (expected !== null) {
        const el = document.getElementById('technical-intro');
        if (!label || !el || !el.checkVisibility({opacityProperty:true,visibilityProperty:true})) {
          last = undefined;
          continue;
        }
        const text = el.innerText.trim(), lines = fragments(el);
        if (!text || !text.startsWith(expected) || !shown(el,lines)) {
          last = undefined;
          continue;
        }
        intro = [text,lines.map(r=>[r.left,r.top,r.right,r.bottom])];
      }
      const title = heading.getBoundingClientRect();
      const state = {
        width:innerWidth,height:innerHeight,top:title.top,bottom:title.bottom,edge,y:scrollY,tabOffset:bar.scrollLeft,
        hash:location.hash, visible:shown(heading), label:label ? shown(label) : null,
        active:tab.getAttribute('aria-current') === 'location' && b.left >= nav.left &&
          b.right <= nav.right && hit(tab,b),
        open:panel.open, focus:document.activeElement === heading ? 'heading' :
          document.activeElement === document.body ? 'body' : 'other',
        overflow:document.documentElement.scrollWidth > innerWidth
      };
      // The native fragment jump can rest offscreen while the reader is
      // still settling. Require uninterrupted evidence of the destination.
      if (!state.active || !state.visible || state.label === false || state.overflow ||
          state.hash !== '#technical-title' || state.open !== open ||
          state.focus !== (open ? 'heading' : 'body') || state.y <= 0 || state.tabOffset < 0 ||
          !(edge > 0 && title.top >= edge && title.top < title.bottom && title.bottom <= innerHeight)) {
        last = undefined;
        continue;
      }
      const current = JSON.stringify([state,intro]);
      const sampled = performance.now();
      if (sampled >= deadline) break;
      if (current !== last) { last = current; changed = sampled; frames = 0; }
      if (++frames >= 8 && sampled-changed >= 170 && sampled-start >= 350) return {...state,frames};
    }
    throw Error('Technical heading never settled'+(expected===null?'':' with a clear introduction'));
  }, [button, expectedOpen, prefix]);
}

// On a fresh Cloud or Observability load, verify the actual destination
// before the existing three-line Cloud check. Both share its original
// five-second budget. Neither observation can move or focus the document.
export async function settledCloud(view, landing) {
  const started = performance.now();
  const target = await measure(view, false, '');
  assert.equal(target.label, true);
  const state = await landing(view);
  assert(performance.now() - started < 5000, 'Technical landing exceeded five seconds');
  assert.deepEqual([state.width,state.height,state.y,state.tabOffset,state.edge],
    [target.width,target.height,target.y,target.tabOffset,target.edge],
    'Technical destination moved between measurements');
  return state;
}

export function technicalRoutes(registry) {
  const routes = registry.filter(r => r.query?.endsWith(fragment));
  assert.deepEqual(routes.map(r => r.id).sort(), [...ids].sort());
  return routes;
}

// Use two fresh loads for each registered link. Activating a disclosure in
// the export page itself would change the rest of that report's checks.
export async function verifyTechnicalLink(browser, origin, reader, route, theme) {
  assert(ids.includes(route.id));
  return checkLink(browser,origin,reader,route,theme);
}

async function checkLink(browser, origin, reader, route, theme) {
  const local = new URL(origin);
  assert(local.origin === origin && local.protocol === 'http:' && local.hostname === '127.0.0.1');
  assert.equal(browser.browserType().name(),'chromium');
  assert.equal(reader.reader,'vc-05e8a856683ddb8f');
  assert(!route.invalid && !route.exportsBlocked);
  assert(['default','cisco'].includes(theme));
  const url = new URL('/?' + route.query,origin), caseId = route.id + '-' + theme;
  if (theme === 'cisco') url.searchParams.set('theme',theme);
  assert.equal(url.hash,fragment);
  const result = {caseId};
  for (const [kind,width,height] of [['desktop',1440,1000],['phone',390,844]]) {
    const ctx = await browser.newContext({viewport:{width,height},serviceWorkers:'block',acceptDownloads:false});
    let watcher;
    try {
      const page = await ctx.newPage(), errors = [];
      watcher = watchExportReader(page,reader,origin);
      page.on('pageerror',()=>errors.push('Page error'));
      await ctx.route('**/*', req=>{
        if (new URL(req.request().url()).origin === origin && req.request().method() === 'GET') return req.continue();
        errors.push('Unexpected request');
        return req.abort();
      });
      await page.goto(url.href);
      const publication = await watcher.capture(caseId,'technical-'+kind);
      await page.evaluate(()=>document.fonts.ready);
      const tab = page.locator(button);
      await tab.waitFor();
      const resolved = page.url();
      async function check(open) {
        const state = await measure(page,open,introStart(route.id));
        assert.equal(page.url(),resolved);
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('theme-cisco')),theme==='cisco');
        assert.deepEqual([state.width,state.height,state.hash,state.active,state.visible,state.overflow,state.open,state.focus],
          [width,height,fragment,true,true,false,open,open?'heading':'body'],caseId+' '+kind+' Technical position');
        assert.equal(state.label,/^(soar-|hf-|forwarder-)/.test(route.id) ? null : true);
        assert(state.edge>0 && state.top>=state.edge && state.top<state.bottom && state.bottom<=height);
        assert(state.y>0 && state.tabOffset>=0 && state.frames>=8);
        assert(await page.evaluate(selector=>[document.getElementById('technical-title'),document.getElementById('technical-kicker'),
          document.querySelector(selector)].filter(Boolean).every(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})),button));
        return state;
      }
      const arrival = await check(false);
      // A fragment can start sequential keyboard navigation in the report.
      // Establish a known adjacent tab stop, then use native Tab and Enter.
      assert(await tab.evaluate(el=>{
        const before=el.previousElementSibling;
        if (!before?.matches('button[data-target]')) return false;
        before.focus({preventScroll:true});
        return document.activeElement===before;
      }));
      await page.keyboard.press('Tab');
      assert(await tab.evaluate(el=>document.activeElement===el),caseId+' Technical tab unreachable');
      await page.keyboard.press('Enter');
      const activated = await check(true);
      await watcher.confirm();
      assert.deepEqual(errors,[]);
      result[kind] = {publication,arrival,activated,activation:'Enter',tabs:1};
    } finally { watcher?.dispose(); await ctx.close(); }
  }
  return result;
}

function additionalRoutes(registry) {
  const routes = [];
  // Include the same heading on eligible comparisons whose export fixtures
  // do not already exercise a Technical fragment. Leave the registry unchanged.
  for (const id of ['migration','itsi','itsi-503-cloud-scope','es-88-controlled-availability-cloud']) {
    const route = registry.find(r=>r.id===id);
    assert(route && !route.query.includes('#'));
    routes.push({...route,query:route.query+fragment});
  }
  const other = registry.find(r=>r.id==='observability-october');
  assert(other && other.query.endsWith(fragment) && other.query.includes('platform=cloud'));
  routes.push({...other,id:'observability-enterprise',query:other.query.replace('platform=cloud','platform=enterprise')});
  assert.equal(routes.length,5);
  return routes;
}

// These routes have no Technical fragment in their canonical report URL.
// Exercise separate, fresh links without altering the stored URL, normal
// export checks, or the 22 registered Technical link receipts.
export async function verifyAdditionalTechnicalLinks(browser,origin,reader,registry) {
  for (const route of additionalRoutes(registry)) for (const theme of ['default','cisco'])
    await checkLink(browser,origin,reader,route,theme);
}

export async function exportSuite(origin, reader, observe = () => {}) {
  const registry = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  const routes = technicalRoutes(registry);
  const browser = await chromium.launch();
  try {
    await verifyAdditionalTechnicalLinks(browser,origin,reader,registry);
    for (const route of routes) for (const theme of ['default','cisco'])
      await observe(await verifyTechnicalLink(browser,origin,reader,route,theme));
  } finally { await browser.close(); }
}

// Three readers admit routes differently. A fragment on a refused report
// must never cause a jump past an actionable warning. The browser itself can
// follow an anchor, so count the reader's own corrections separately.
async function guards(browser, origin, reader, observe) {
  const enterprise = 'product=platform&platform=enterprise&from=9.4&to=10.6';
  const forwarder = 'product=forwarders&type=hf&from=10.4&to=10.6&destination=cmp';
  const controls = [
    ['reversed', 'product=platform&from=10.6&to=9.4', true],
    ['duplicate', enterprise+'&from=9.3', true],
    ['missing-host', 'product=es&platform=enterprise&from=8.7&to=8.8', true],
    ['receiver', forwarder+'&receiver=10.7', true],
    ['deployment', 'product=soar&platform=cloud&deployment=cmp&from=6.1.0&to=8.8.0', true],
    ['partial', 'product=forwarders&type=hf&from=9.4'],
    ['unanchored', enterprise, false],
    ['interrupted', enterprise, false],
    ['interrupted-forwarder', forwarder+'&receiver=10.6', false]
  ];
  for (const [id,query,blocked] of controls) {
    const ctx = await browser.newContext({viewport:{width:390,height:844}, serviceWorkers:'block',acceptDownloads:false});
    const page = await ctx.newPage(), errors = [];
    const watcher = watchExportReader(page,reader,origin);
    try {
      page.on('pageerror',e=>errors.push(e.message));
      await ctx.route('**/*', req=>{
        if (new URL(req.request().url()).origin === origin && req.request().method() === 'GET') return req.continue();
        errors.push('Unexpected request');
        return req.abort();
      });
      await page.addInitScript(interrupt=>{
        const original = Element.prototype.scrollIntoView;
        window.corrections = 0;
        Element.prototype.scrollIntoView = function(...args) {
          if (this.id === 'technical-title') window.corrections++;
          return original.apply(this,args);
        };
        if (!interrupt) return;
        // Assistive activation can have no preceding pointer or key event.
        const observer = new MutationObserver(()=>{
          if (!document.querySelector('.report-navigator button[data-target="technical-title"]')) return;
          observer.disconnect();
          document.body.click();
          window.interrupted = true;
        });
        observer.observe(document,{childList:true,subtree:true});
      },id.startsWith('interrupted'));
      await page.goto(origin+'/?'+query+(id==='unanchored'?'':fragment));
      await watcher.capture(id,'selection');
      await page.locator('.report-navigator button').first().waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(750);
      const state = await page.evaluate(()=>({
        calls:window.corrections, interrupted:!!window.interrupted,
        copyDisabled:document.getElementById('copy-link').disabled,
        printDisabled:document.getElementById('print-report').disabled,
        open:!!document.getElementById('technical-panel')?.open, y:scrollY
      }));
      await observe({key:browser.browserType().name()+'/'+id,step:'control',state});
      assert.equal(state.calls,0,id);
      assert.equal(state.interrupted,id.startsWith('interrupted'),id);
      assert.equal(state.open,false,id);
      if (id==='unanchored') assert.equal(state.y,0);
      if (blocked !== undefined) {
        assert.equal(state.copyDisabled,blocked,id);
        assert.equal(state.printDisabled,blocked,id);
      }
      await watcher.confirm();
      assert.deepEqual(errors,[]);
    } finally { watcher.dispose(); await ctx.close(); }
  }
}

export async function suite(origin, reader, observe = () => {}) {
  const local = new URL(origin);
  assert(local.origin === origin && local.protocol === 'http:' && local.hostname === '127.0.0.1');
  const registry = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  const routes = technicalRoutes(registry);
  routes.push(...additionalRoutes(registry));
  let total = 0;
  for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
      await guards(browser,origin,reader,observe);
      for (const route of routes) for (const theme of ['default','cisco']) for (const width of [390,1440]) {
        assert(!route.invalid && !route.exportsBlocked);
        const key = [engine.name(),route.id,theme,width].join('/');
        const viewport = {width, height:width===390 ? 844 : 1000};
        const url = new URL('/?' + route.query,origin);
        if (theme === 'cisco') url.searchParams.set('theme',theme);
        const ctx = await browser.newContext({viewport,serviceWorkers:'block',acceptDownloads:false});
        const page = await ctx.newPage(), errors = [];
        const watcher = watchExportReader(page,reader,origin);
        try {
          page.on('pageerror',e=>errors.push(e.message));
          await ctx.route('**/*', req => {
            if (new URL(req.request().url()).origin === origin && req.request().method() === 'GET') return req.continue();
            errors.push('Unexpected request');
            return req.abort();
          });
          await page.goto(url.href);
          await watcher.capture(route.id,'selection');
          await page.evaluate(()=>document.fonts.ready);
          await page.locator(button).waitFor();
          assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('theme-cisco')), theme==='cisco');
          const resolved = page.url();
          async function check(step) {
            const state = await measure(page,step==='click',introStart(route.id));
            await observe({key,step,state});
            assert.equal(page.url(),resolved);
            assert.equal(state.hash,fragment);
            assert(state.visible,key+' heading obscured on '+step);
            if (!/^(soar-|hf-|forwarder-)/.test(route.id)) assert(state.label,key+' label obscured on '+step);
            assert(state.active && !state.overflow,key+' navigation unreachable on '+step);
            assert.equal(state.open,step==='click');
            assert.equal(state.focus,step==='click' ? 'heading' : 'body');
          }
          await check('arrival');
          if (width === 1440) {
            await page.setViewportSize({width:390,height:844});
            await check('narrowed');
            await page.setViewportSize(viewport);
            await check('returned');
          }
          await page.locator(button).click();
          await check('click');
          await watcher.confirm();
          assert.deepEqual(errors,[]);
          total++;
        } finally { watcher.dispose(); await ctx.close(); }
      }
    } finally { await browser.close(); }
  }
  assert.equal(total,128);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pin = JSON.parse(fs.readFileSync('dist/content-revision.js','utf8').trim().split(' = ',2)[1].slice(0,-1));
  const reader={reader:pin.id,revision:pin.pin.revision,engineRevision:pin.pin.engineRevision};
  if (process.argv[3]==='--export') {
    const records=[];
    await exportSuite(process.argv[2],reader,row=>records.push(row));
    console.log(JSON.stringify(records));
  } else {
    await suite(process.argv[2],reader);
    console.log('128 Technical links, tab selections and width changes passed, plus 18 guard checks');
  }
}
