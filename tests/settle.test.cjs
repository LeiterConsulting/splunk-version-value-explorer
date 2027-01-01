'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Technical checks require a stable visible destination before the original deadline', async () => {
  const src = fs.readFileSync(path.join(__dirname,'../tools/export-verification/technical-links.mjs'),'utf8');
  const from = src.indexOf('async function measure(');
  const to = src.indexOf('export async function settledCloud',from);
  assert(from > 0 && to > from);
  const sequence = (start,count,step=25) => Array.from({length:count},(_,i)=>start+i*step);

  // Run the actual browser sampler against virtual animation frames. This
  // fixture provides no scrolling, clicking or focusing methods.
  async function run(times, stateAt = ()=>({}), expectedOpen = false) {
    let clock = 0, index = 0, state = {};
    const box = (top,height) => ({left:0,right:600,top,bottom:top+height,width:600,height});
    const element = getBoundingClientRect => ({
      getBoundingClientRect, contains(node) { return this===node; }
    });
    const body = {};
    const heading = element(()=>box(state.offscreen ? 1234 : 170,30));
    const label = element(()=>box(140,15));
    const nav = element(()=>box(60,50));
    nav.scrollLeft = 0;
    const tab = element(nav.getBoundingClientRect);
    tab.getAttribute = () => state.inactive ? null : 'location';
    const panel = {get open(){return !!state.open;}};
    const document = {
      body, documentElement:{scrollWidth:1440},
      get activeElement(){ return state.focus ? heading : body; },
      getElementById(id) {
        return {'technical-title':heading,'technical-kicker':label,'technical-panel':panel}[id];
      },
      querySelector(sel) {
        if (sel==='.compass-masthead') return element(()=>box(0,60));
        if (sel==='.report-navigator') return nav;
        return state.missingTab ? null : tab;
      },
      elementFromPoint(x,y) {
        if (y < 110) return tab;
        if (y < 160) return label;
        return state.covered ? body : heading;
      },
      createRange() {
        return {
          selectNodeContents(el){this.el=el;},
          getClientRects(){return [this.el.getBoundingClientRect()];}
        };
      }
    };
    const context = {
      document, innerWidth:1440, innerHeight:1000, scrollY:800,
      location:{hash:'#technical-title'}, performance:{now:()=>clock},
      requestAnimationFrame(callback) {
        assert(index < times.length,'Expected sampler to finish within the test window');
        clock=times[index++];
        state=stateAt(clock);
        callback(clock);
      }
    };
    const sampler = vm.runInNewContext("const button='button';\n"+src.slice(from,to)+'\nmeasure',context);
    const result = await sampler({evaluate:(fn,arg)=>fn(arg)},expectedOpen);
    return {result,clock};
  }

  const settled = await run([...sequence(50,9,50),...sequence(500,8)],
    t=>t<500?{offscreen:true,inactive:true}:{});
  assert.equal(settled.clock,675);
  assert.equal(settled.result.frames,8);
  assert(settled.result.active && settled.result.visible);
  const gap = await run([...sequence(50,7),...sequence(600,8)]);
  assert.equal(gap.clock,775);
  assert.equal(gap.result.frames,8);
  for (const transient of [{covered:true},{inactive:true},{missingTab:true}]) {
    const again = await run([...sequence(150,7),325,...sequence(350,8)],t=>t===325?transient:{});
    assert.equal(again.clock,525);
    assert.equal(again.result.frames,8);
  }
  const button = await run([...sequence(50,9,50),...sequence(500,8)],
    t=>t<500?{}:{open:true,focus:true},true);
  assert.equal(button.clock,675);
  assert.equal(button.result.focus,'heading');
  assert.equal((await run(sequence(25,14))).clock,350);
  assert.equal((await run(sequence(400,18,10))).clock,570);
  const miss = /Technical heading never settled/;
  await assert.rejects(run(sequence(50,100,50),()=>({covered:true})),miss);
  await assert.rejects(run(sequence(50,100,50),()=>({inactive:true})),miss);
  await assert.rejects(run([...sequence(4825,7),5000]),miss);
  await assert.rejects(run([...sequence(4825,7),5001]),miss);

  const end=src.indexOf('export function technicalRoutes',to);
  assert(end>to);
  const observed={width:390,height:844,y:920,tabOffset:28,edge:112};
  const cloud=vm.runInNewContext(src.slice(to,end).replace('export async','async')+'\nsettledCloud',{
    performance:{now:()=>tick},assert,
    measure:async (view,open)=>{assert.equal(open,false);tick+=700;return {...observed,label:true};}
  });
  let tick=0;
  assert.equal(await cloud({},async()=>observed),observed);
  await assert.rejects(cloud({},async()=>({...observed,y:921})),/moved between/);
  await assert.rejects(cloud({},async()=>{tick+=4300;return observed;}),/exceeded five seconds/);
});
