'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

// Exercise the actual landing helper with a deterministic animation clock.
test('Technical links wait for stable frames after a delayed start and yield to input', async () => {
  const code = fs.readFileSync(path.resolve(__dirname,'../dist/site-router.js'),'utf8');
  const start = code.indexOf('function pendingTechnicalLink()');
  const end = code.indexOf('const technicalLink = pendingTechnicalLink();', start);
  assert(start > 0 && end > start);
  async function visit() {
    let time = 0, jumps = 0, shifts = 0;
    const queue = [];
    const location = new URL('https://example.test/?product=forwarders&from=10.4&to=10.6#technical-title');
    const performance = {now: () => time, getEntriesByType: () => [{type:'navigate'}]};
    const window = Object.assign(new EventTarget(), {
      location, performance, scrollY:0, VersionCompassContent:{loaded:true}
    });
    const panel = Object.assign(new EventTarget(), {open:false});
    const title = {
      getClientRects: () => [{}],
      closest: q => ['#results','.forwarder-technical-section'].includes(q) ? {} : null,
      scrollIntoView() { jumps++; }
    };
    const nav = {
      scrollLeft:0, scrollBy() { shifts++; },
      getBoundingClientRect: () => ({left:0,right:390,width:390}),
      querySelector: () => ({getBoundingClientRect: () => ({left:412,right:504,width:92})})
    };
    const body = {};
    const document = Object.assign(new EventTarget(), {
      fonts:{ready:Promise.resolve()}, body, activeElement:body, hidden:false,
      querySelector: q => q === '.report-navigator' ? nav : null,
      getElementById: id => id === 'technical-title' ? title : id === 'technical-panel' ? panel : {disabled:false}
    });
    const request = vm.runInNewContext(code.slice(start,end) + '\npendingTechnicalLink()', {
      window, document, performance, location, section:'forwarders', params:location.searchParams,
      innerWidth:390, scrollY:0, AbortController, requestAnimationFrame:cb => queue.push(cb)
    });
    const done = request.settle();
    const flush = () => new Promise(resolve => setImmediate(resolve));
    await flush();
    return {
      window, document, done,
      async frame(ms, y = window.scrollY) {
        assert.equal(queue.length,1);
        window.scrollY = y;
        time += ms;
        queue.shift()(time);
        await flush();
      },
      check(expected, pending) {
        assert.deepEqual([jumps, shifts, queue.length], [expected, expected, pending]);
        assert.equal(document.activeElement,body);
        assert.equal(panel.open,false);
      }
    };
  }
  const delayed = await visit();
  await delayed.frame(2650);
  delayed.check(0,1);
  await delayed.frame(60,160);
  await delayed.frame(60,200);
  await delayed.frame(300); // A stalled interval cannot count as rest.
  await delayed.frame(60);
  delayed.check(0,1);
  await delayed.frame(60);
  delayed.check(1,0);
  await delayed.done;
  for (const type of ['keydown','pointerdown','wheel','touchstart','hashchange','popstate','pagehide',
    'click','input','change','visibilitychange']) {
    const interrupted = await visit();
    const target = ['click','input','change','visibilitychange'].includes(type) ? interrupted.document : interrupted.window;
    target.dispatchEvent(new Event(type));
    await interrupted.frame(2650);
    interrupted.check(0,0);
    await interrupted.done;
  }
  const moving = await visit();
  await moving.frame(20);
  for (let i = 1; i <= 24; i++) await moving.frame(100,i);
  moving.check(0,0);
  await moving.done;
  const expired = await visit();
  await expired.frame(4800);
  expired.check(0,0);
  await expired.done;
});
