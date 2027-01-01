// With the built Worker running locally, from the repository root:
// node tools/export-verification/cloud-technical.mjs http://127.0.0.1:4173
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium, webkit} from 'playwright';
import {watchExportReader} from './reader-publication.mjs';

const tab = '.report-navigator button[data-target="technical-title"]';
const desktop = {width:1440, height:1000}, phone = {width:390, height:844};

// Measure actual text fragments. The paragraph can be partially hidden even
// with its centre, the title, the label and the selected tab all in view.
export async function landing(page) {
  return page.evaluate(async selector => {
    const get = s => document.querySelector(s);
    const label = get('#technical-kicker'), title = get('#technical-title');
    const intro = get('#technical-intro'), button = get(selector);
    const bar = get('.report-navigator'), mast = get('.compass-masthead');
    const start = performance.now();
    let previous, since, frames = 0;
    while (performance.now() - start < 5000) {
      await new Promise(requestAnimationFrame);
      const n = bar.getBoundingClientRect(), b = button.getBoundingClientRect();
      const edge = Math.max(n.bottom, mast.getBoundingClientRect().bottom);
      const hit = (el, r) => [.1,.5,.9].every(f =>
        el.contains(document.elementFromPoint(r.left + f*r.width, r.top + r.height/2)));
      function text(el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = [...range.getClientRects()].filter(r => r.width && r.height);
        const top = lines[0]?.top, bottom = lines.at(-1)?.bottom;
        return {top, bottom, lines:lines.length, visible:!!lines.length && lines.every(r =>
          r.top >= edge && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && hit(el,r))};
      }
      const snapshot = {
        width:innerWidth, height:innerHeight, y:scrollY, edge, hash:location.hash,
        label:text(label), title:text(title), intro:text(intro),
        active:button.getAttribute('aria-current') === 'location' && b.left >= n.left &&
          b.right <= n.right && b.top >= n.top && b.bottom <= n.bottom && hit(button,b),
        overflow:document.documentElement.scrollWidth > innerWidth,
        open:get('#technical-panel').open, tabOffset:bar.scrollLeft,
        focus:document.activeElement === document.body ? 'body' : document.activeElement === title ? 'title' : 'other'
      };
      const signature = JSON.stringify(snapshot);
      if (signature !== previous) {
        previous = signature;
        since = performance.now();
        frames = 1;
      } else if (++frames >= 8 && performance.now()-since >= 170 && performance.now()-start >= 300) {
        return {...snapshot, frames};
      }
    }
    throw Error('Technical landing did not settle');
  }, tab);
}

export function checkLanding(state, clicked = false) {
  assert.equal(state.hash, '#technical-title');
  assert(state.label.visible, 'Technical label obscured');
  assert(state.title.visible, 'Technical title obscured');
  assert(state.intro.visible, 'Technical introduction obscured');
  assert(state.active, 'Technical tab hidden or inactive');
  assert(!state.overflow, 'Horizontal page overflow');
  assert.equal(state.open, clicked);
  assert.equal(state.focus, clicked ? 'title' : 'body');
}

export async function checkRoute(page, id, theme, capture = () => {}) {
  await page.locator(tab).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const cloud = id.startsWith('cloud-');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('theme-cisco')), theme === 'cisco');
  assert((await page.locator('#technical-intro').innerText()).startsWith(
    cloud ? 'Splunk manages the underlying service.' : 'SaaS milestones are separated'));
  const initial = page.viewportSize(), url = page.url();
  async function check(step) {
    const state = await landing(page);
    await capture(step, state);
    assert.equal(page.url(), url);
    checkLanding(state, step === 'button');
  }
  await check('direct');
  if (cloud) {
    await page.setViewportSize(initial.width === desktop.width ? phone : desktop);
    await check('resized');
    await page.setViewportSize(initial);
    await check('returned');
    // Cross both layout breakpoints in a burst. The last header measurement
    // must win even if the first resize already queued an animation frame.
    if (initial.width === desktop.width) {
      for (const width of [1220, 810, phone.width]) {
        await page.setViewportSize({...phone, width});
      }
      await check('burst');
      await page.setViewportSize(initial);
      await check('after-burst');
    }

    // Exercise an assistive scroll between the resize event and the layout
    // correction, or a reader scrolling the narrow tab strip independently.
    if (initial.width === desktop.width) {
      await page.evaluate(() => addEventListener('resize', () => {
        requestAnimationFrame(() => scrollTo({top:0, behavior:'instant'}));
      }, {once:true}));
      await page.setViewportSize(phone);
      const state = await landing(page);
      assert.equal(state.y, 0, 'Resize overrode a reader scroll');
      await capture('scroll-during-resize', state);
    } else {
      const bar = page.locator('.report-navigator');
      assert(await bar.evaluate(el => el.scrollLeft > 0));
      await bar.evaluate(el => el.scrollTo({left:0, behavior:'instant'}));
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await page.setViewportSize({width:360, height:800});
      const state = await landing(page);
      assert.equal(state.tabOffset, 0, 'Resize overrode a tab-strip scroll');
      await capture('tab-scroll', state);
    }
    await page.setViewportSize(initial);
    const restored = await landing(page);
    assert.equal(initial.width === desktop.width ? restored.y : restored.tabOffset, 0);
    assert.equal(page.url(), url);
  }
  await page.locator(tab).click();
  await check('button');
}

export async function suite(origin, reader, observe) {
  const local = new URL(origin);
  assert(local.origin === origin && local.protocol === 'http:' && local.hostname === '127.0.0.1');
  const routes = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const id of ['cloud-107','cloud-108-service-table','observability-october','observability-november']) {
        const route = routes.find(r => r.id === id);
        for (const theme of ['default','cisco']) for (const viewport of [desktop,phone]) {
          const url = new URL('/?' + route.query, origin);
          if (theme === 'cisco') url.searchParams.set('theme', theme);
          assert.equal(url.hash, '#technical-title');
          const ctx = await browser.newContext({viewport, serviceWorkers:'block', acceptDownloads:false});
          const page = await ctx.newPage();
          const watcher = watchExportReader(page, reader, origin), errors = [];
          page.on('pageerror', error => errors.push(error.message));
          try {
            await ctx.route('**/*', r => {
              if (new URL(r.request().url()).origin === origin && r.request().method() === 'GET') return r.continue();
              errors.push('Unexpected request');
              return r.abort();
            });
            await page.goto(url.href);
            await watcher.capture(id,'selection');
            await checkRoute(page,id,theme,async (step,state) =>
              observe?.({engine:engine.name(),version:browser.version(),id,theme,initial:viewport.width,step,state},page));
            await watcher.confirm();
            assert.deepEqual(errors, []);
          } finally {
            watcher.dispose();
            await ctx.close();
          }
        }
      }
    } finally { await browser.close(); }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pin = JSON.parse(fs.readFileSync('dist/content-revision.js','utf8').trim().split(' = ',2)[1].slice(0,-1));
  await suite(process.argv[2], {reader:pin.id, revision:pin.pin.revision, engineRevision:pin.pin.engineRevision});
  console.log('Cloud Technical and Observability control landings passed in both themes and engines');
}
