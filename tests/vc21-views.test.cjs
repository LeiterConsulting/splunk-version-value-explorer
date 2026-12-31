'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

// Run the real models, URL writers and UI handlers. Leave card layout,
// native disclosure controls and file downloads to browser verification.
function open(path){
  const location=new URL(path,'https://example.invalid');
  const history={replaceState(_state,_title,url){location.href=new URL(url,location).href;}};
  const nodes=new Map(),lists=[];
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      id,classList:{add(){},remove(){}},after(){},before(){},remove(){this.removed=true;},
      append(...values){this.added=values;},scrollIntoView(){},focus(){this.focused=true;},
      querySelector(selector){return node(id+' '+selector);},
      querySelectorAll(selector){
        if(selector!=='.prep11-record')return [];
        return Array.from(this.innerHTML.matchAll(/<article class="prep11-record"/g),(_,i)=>node(id+' '+i));
      },
      addEventListener(event,handler){this[event]=handler;},
      send(event,value){this.value=value;this[event]({target:this});}
    });
    return nodes.get(id);
  }
  const window={SPLUNK_DATA:{},VC21:{checklist(...args){lists.push(args);return '<div data-test-list></div>';}}};
  const document={documentElement:node('html'),body:node('body'),querySelector:node,getElementById:node,createElement:node};
  const DateAtReview=class extends Date{static now(){return Date.parse('2026-12-30T18:00:00Z');}};
  const context=vm.createContext({window,document,history,location,Date:DateAtReview,URL,URLSearchParams,TextEncoder,ResizeObserver:class{observe(){}}});
  const model=location.searchParams.get('view')==='splunk-11'?'prep11':'ai-availability';
  for(const script of ['content-hash','content-revision','source-register','answer-core','environment-data','guidance-data',model,model+'-ui']){
    vm.runInContext(fs.readFileSync('dist/'+script+'.js','utf8'),context,{filename:script+'.js'});
  }
  return {node,window,location,lists,snapshot:()=>window.VersionCompassBuildSnapshot()};
}

test('jumping between AI cards preserves context, held evidence and full filtered reports',()=>{
  const {node,location,snapshot}=open('/?view=ai-availability&csp=aws&region=us-east-1&theme=cisco');
  const report=snapshot();
  assert.match(report,/SAIA-10157/);
  assert.match(report,/Pairing evidence checked/);
  assert.match(node('ai-jump').innerHTML,/value="ai-itsi-subagent"/);
  node('ai-jump').send('change','ai-itsi-subagent');
  node('ai-inspect').send('click');
  assert.equal(location.hash,'#ai-itsi-subagent');
  assert.equal(location.searchParams.get('region'),'us-east-1');
  assert.equal(location.searchParams.get('theme'),'cisco');
  assert.equal(node('ai-itsi-subagent').focused,true);
  assert.equal(snapshot(),report);
  node('ai-product').send('change','es');
  assert.doesNotMatch(node('ai-jump').innerHTML,/ai-itsi-subagent/);
  assert.match(node('ai-hidden-capability').textContent,/outside these filters/);
  node('ai-search').send('input','private-query-test');
  assert.equal(node('ai-jump').disabled,true);
  assert.equal(location.searchParams.get('q'),'private-query-test');
  assert.doesNotMatch(snapshot(),/private-query-test|id="report-ai-itsi-subagent"/);
});

test('Prep retains exact review boundaries and all checklist items across screen filters',()=>{
  const {node,window,location,lists,snapshot}=open('/?view=splunk-11&area=apps');
  const d=window.VersionCompassPrep11.data();
  assert.deepEqual(Array.from(lists[0][1]),Array.from(d.baseline,x=>x.title));
  assert.match(node('main').innerHTML,/Historical evidence only/);
  assert.match(node('prep11-records 0 .prep11-label').added[0],/Independent verification required/);
  node('prep11-update-type').send('change','announcement');
  node('prep11-search').send('input','private-query-test');
  assert.equal(lists.length,1);
  assert.match(node('prep11-update-list').innerHTML,/No version-specific 11.x announcement/);
  assert.equal(location.searchParams.get('q'),'private-query-test');
  const report=snapshot();
  assert.doesNotMatch(report,/private-query-test|data-test-list/);
  for(const row of [...d.baseline,...d.contextUpdates,...d.questions])assert(report.includes(window.VersionCompassPrep11.esc(row.title)));
});

test('invalid Prep and AI links cannot initialize a checklist or export a fallback answer',()=>{
  for(const path of ['/?view=splunk-11&area=unknown','/?view=ai-availability&aiProduct=unknown']){
    const {node,location,lists,snapshot}=open(path);
    assert.equal(location.pathname+location.search,path);
    assert.equal(lists.length,0);
    assert.equal(node('copy-link').disabled,true);
    assert.equal(node('print-report').disabled,true);
    assert.throws(snapshot,/before exporting/);
  }
});
