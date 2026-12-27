'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('native print uses the paper origin and leaves saved HTML, URL and reader position alone',()=>{
 const events={},moves=[],location={href:'https://versioncompass.invalid/?product=es#technical-title'};
 let ready=false;
 const window={scrollX:14,scrollY:900,
   addEventListener(k,f,capture){if(k==='beforeprint')assert.equal(capture,true);events[k]=f;},
   scrollTo({left,top,behavior}){assert.equal(behavior,'instant');moves.push([left,top]);this.scrollX=left;this.scrollY=top;}
 };
 const document={querySelector:s=>ready&&s.includes('#release-report'),addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),{window,document,location});
 events.beforeprint();events.afterprint();assert.equal(moves.length,0);
 ready=true;
 events.beforeprint();events.beforeprint();events.afterprint();events.afterprint();
 assert.deepEqual(moves,[[0,0],[0,0],[14,900]]);
 assert(location.href.endsWith('#technical-title'));
 events.beforeprint();location.href+='_new';events.afterprint();
 assert.deepEqual(moves.at(-1),[0,0]);
});
test('one pending scroll frame can settle, but new input takes priority',()=>{
 for(const input of ['none','wheel','navigation']){
   const events={},location={href:'https://versioncompass.invalid/'};
   let tick;
   const window={scrollX:0,scrollY:60,
     addEventListener(k,f){events[k]=f}, removeEventListener(k){delete events[k]},
     scrollTo({top}){this.scrollY=top},requestAnimationFrame(f){tick=f}
   };
   vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),{window,document:{querySelector:()=>true,addEventListener(){}},location});
   events.beforeprint();events.afterprint();window.scrollY=90;
   if(input==='wheel')events.wheel();
   if(input==='navigation')location.href+='#other';
   tick();
   assert.equal(window.scrollY,input==='none'?60:90);
   assert.deepEqual(Object.keys(events),['beforeprint','afterprint']);
 }
});
