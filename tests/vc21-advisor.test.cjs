'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

// Drive the production listeners and decision engine, with only DOM storage
// stubbed out. The real browser suite owns focus, layout and download parity.
const scripts = new Map('content-revision content-hash environment-data guidance-data ai-availability advisor-admission advisor-goals source-register answer-core advisor advisor-report advisor-ui'.split(' ').map(name =>
  [name, new vm.Script(fs.readFileSync('dist/'+name+'.js','utf8'),{filename:name+'.js'})]));
function reader(goal, options={}) {
  const nodes=new Map(), map=new Map(), at=options.now||'2026-12-30T18:00:00Z';
  function node(id) {
    if(!nodes.has(id)) {
      const events={};
      nodes.set(id,{id,events,classList:{add(){},remove(){},toggle(){}},
        append(){},replaceChildren(){this.innerHTML='';},setAttribute(){},focus(){},scrollIntoView(){},
        querySelector:sel=>node(id+' '+sel),querySelectorAll:()=>[],
        addEventListener(type,fn){events[type]=fn;},click(){events.click({target:this});}});
    }
    return nodes.get(id);
  }
  const window=Object.assign(node('window'),{SPLUNK_DATA:{}});
  const document=Object.assign(node('document'),{
    documentElement:node('html'),body:node('body'),getElementById:node,createElement:node,
    querySelector:node});
  const clock=class extends Date {
    constructor(...args){super(...(args.length?args:[at]));}
    static now(){return Date.parse(at);}
  };
  const ctx=vm.createContext({window,URL,URLSearchParams,TextEncoder,Date:clock,document,
    location:{search:'?view=advisor&goal='+goal,origin:'https://example.invalid'},
    matchMedia:()=>({matches:true}),history:{pushState(){}},
    localStorage:{setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)}});
  for(const [name,script] of scripts){
    if(name==='advisor-ui'&&options.unheld){
      // A fixture-only path without the website's separate source holds,
      // retaining the real evaluator, admissions and pair-specific checks.
      window.VersionCompassAnswers={healthReasons:()=>[]};
    }
    script.runInContext(ctx);
  }
  const get=id=>node('advisor-'+id);
  const enter=(name,value)=>get('context-fields').events.input({target:{id:'advisor-'+name,value}});
  return {node,get,enter,window,submit:()=>get('form').events.submit({preventDefault(){}}),snapshot:()=>window.VersionCompassBuildSnapshot()};
}

test('all held goals lead with the evaluated pause, action and explicit profile-free choice',()=>{
  for(const goal of ['agent-mode','itsi-versions','soc-workflow']){
    const {node,get,window,snapshot}=reader(goal);
    const expected=window.VersionCompassAdvisor.evaluate({goal});
    assert.equal(expected.status,'needs_review');
    const html=node('main').innerHTML;
    assert.match(html,/id="advisor-review-only"[\s\S]*id="advisor-follow-up"[\s\S]*id="advisor-decisions"[\s\S]*id="advisor-context-fields"/);
    assert.doesNotMatch(html,/<strong>Can answer<\/strong>/);
    assert.equal(get('title').textContent,expected.goal.title);
    assert(expected.summary.endsWith(get('reason').textContent));
    assert(get('reason').textContent.length>20);
    assert.doesNotMatch(get('reason').textContent,/independent review\. Independent verification/);
    assert.equal(get('follow-up').textContent,expected.actions[0].detail);
    assert.equal(get('preflight').hidden,false);
    assert.equal(get('review-only').hidden,false);
    assert.equal(node('print-report').disabled,true);
    assert.throws(snapshot,/before exporting/);
    get('review-only').click();
    assert.match(get('brief-status').textContent,/was not evaluated/);
    assert.doesNotMatch(get('brief-status').textContent,/built from your reported context/i);
    assert.equal(node('print-report').disabled,false);
    assert.match(snapshot(),/User facts were not assessed/);
    assert.doesNotMatch(snapshot(),/data-advisor-guide|Reported versions against documented minimums/);
  }
});
test('review-only excludes restored and typed context while the ordinary form retains it',()=>{
  const {node,get,enter,window,snapshot,submit}=reader('itsi-versions');
  enter('itsiVersion','PRIVATE-EXAMPLE');
  get('save').click();enter('itsiVersion','OTHER-VALUE');get('load').click();
  assert.match(get('context-fields').innerHTML,/PRIVATE-EXAMPLE/);
  enter('mcpVersion','PRIVATE-MCP');
  get('review-only').click();
  assert.doesNotMatch(snapshot(),/PRIVATE-|deliberately includes them|advisor-profile-summary/);
  assert.match(snapshot(),/Reported values are excluded/);
  assert.doesNotMatch(window.VersionCompassAdvisor.briefUrl(),/PRIVATE-/);
  assert.match(get('export-status').textContent,/exclude your reported values/);
  submit();
  assert.match(snapshot(),/PRIVATE-EXAMPLE/);
  assert.doesNotMatch(snapshot(),/Reported values are excluded/);
  assert.match(snapshot(),/deliberately includes them/);
  assert.match(snapshot(),/PRIVATE-MCP/);
  assert.match(get('brief-status').textContent,/was not evaluated/);
  enter('itsiVersion','NEW-VALUE');
  assert.equal(node('print-report').disabled,true);
  assert.throws(snapshot,/before exporting/);
});
test('the review-only shortcut cannot bypass an exact pair hold on an otherwise active goal',()=>{
  // The November 24 general export fixture predates the pair-specific warning.
  const {node,get,enter,submit,snapshot}=reader('itsi-versions',{now:'2026-12-22T17:00:00Z',unheld:true});
  assert.equal(get('preflight').hidden,true);
  enter('saiaVersion','2.3.6');enter('mcpVersion','2.1.0');
  assert.equal(get('preflight').hidden,false);
  assert.equal(get('review-only').hidden,true);
  assert.match(get('reason').textContent,/exact SAIA and MCP pairing/);
  get('review-only').click();
  assert.equal(node('print-report').disabled,true);
  assert.throws(snapshot,/before exporting/);
  submit();
  assert.match(snapshot(),/SAIA-10157/);
  assert.doesNotMatch(snapshot(),/Reported versions against documented minimums/);
  enter('mcpVersion','1.2.1');
  assert.equal(get('preflight').hidden,true);
  submit();assert.match(snapshot(),/Reported versions against documented minimums/);
});
test('changed input invalidates the captured brief and removes the previous evidence trail',()=>{
  const {node,get,snapshot,window}=reader('itsi-versions');
  get('review-only').click();
  assert.match(snapshot(),/advisor-history-docs/);
  window.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(r=>r.id==='ai-itsi-subagent').requirements[0]='UNVERIFIED_CHANGE';
  assert.throws(snapshot,/before exporting/);
  assert.equal(node('print-report').disabled,true);
  assert.match(get('reason').textContent,/no longer matches/);
  get('review-only').click();
  assert.doesNotMatch(snapshot(),/UNVERIFIED_CHANGE|advisor-history-docs/);
});
test('invalid and unsupported goal links cannot build a review-only brief',()=>{
  for(const goal of ['itsi-assistant','stay','itsi-versions&itsiVersion=PRIVATE-EXAMPLE']){
    const {get,snapshot}=reader(goal);
    get('review-only').click();
    assert.throws(snapshot,/before exporting/);
  }
});
