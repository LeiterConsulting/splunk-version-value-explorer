'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const exactPath='/?view=exact-releases&component=universal-forwarder&from=10.6.0.5&to=10.6.1.1';
const linePath='/?product=forwarders&type=uf&from=9.4&to=10.4&topology=direct&destination=cloud&receiver=10.4';

// Run the real page controllers without network, storage, or a browser.
function openPage(path,exact=false){
 const nodes=new Map();
 const location=new URL(path,'https://versioncompass.com');
 const assignments=[];
 location.assign=href=>assignments.push(new URL(href));
 const history={state:null,replaceState(data,_,href){this.state=data;location.href=new URL(href,location).href;}};
 function node(id){
  if(!nodes.has(id))nodes.set(id,{classList:{add(){},remove(){}},addEventListener(name,fn){this[name]=fn;}});
  return nodes.get(id);
 }
 const fields=['receiver','destination','type','from','to','topology'].map(name=>{
  const field=node('field-'+name);field.dataset={forwarder:name};return field;
 });
 const document={addEventListener(){},
  documentElement:node('html'),body:node('body'),head:{appendChild(){}},createElement:()=>({}),
  getElementById:node,querySelector:node,querySelectorAll:q=>q==='[data-forwarder]'?fields:[]
 };
 const window={
  SPLUNK_DATA:{guidance:require('../content/datasets/guidance.json')},
  VersionCompassReports:{decorate:html=>html},addEventListener(name,fn){this[name]=fn;},
  VersionCompassTheme:{href(path){
   const url=new URL(path,location);
   if(location.searchParams.get('theme')==='cisco')url.searchParams.set('theme','cisco');
   return url.pathname+url.search;
  }},
  VC21:{route:(path,hold)=>JSON.stringify({path,hold})}
 };
 const context=vm.createContext({window,document,location,history,URL,URLSearchParams,ResizeObserver:class{observe(){}}});
 const scripts=exact?['exact-releases','exact-releases-view','exact-releases-ui']:
  ['data','product-data','comparison','forwarders-data','source-register','answer-core','evidence','forwarders','forwarders-ui'];
 for(const id of scripts)vm.runInContext(fs.readFileSync(__dirname+'/../dist/'+id+'.js','utf8'),context,{filename:id+'.js'});
 function choose(receiver,connected=true){
  const decision=node('exact-decision');
  const guide=decision.innerHTML.match(/data-guide="([^"]+)"/)?.[1].replaceAll('&amp;','&');
  const button={isConnected:connected,dataset:{lineReceiver:receiver},closest:()=>({dataset:{guide}})};
  decision.click({target:{closest:()=>button}});
 }
 return {window,node,assignments,location,history,choose};
}

test('Exact screen keeps the unknown path, cutoff and both specifications in the right window',()=>{
 for(const asOf of ['2026-12-06','2026-12-07']){
  const {window,node}=openPage(exactPath+'&asOf='+asOf,true);
  const decision=node('exact-decision').innerHTML;
  assert.match(decision,/Exact upgrade path unverified/);
  assert(decision.includes('Evidence through '+asOf));
  assert.match(decision,/separate UF 9\.4 → 10\.4 example/);
  assert.doesNotMatch(window.VersionCompassBuildSnapshot(),/exact-line-choice|vc21-exact-limits|vc-uf-return/);
  if(asOf==='2026-12-06'){
   assert.doesNotMatch(decision,/vc21-exact-limits|defaults useACK to false|Package contents/);
  }else{
   assert.match(decision,/10\.6\.0\.5 Universal Forwarder specification defaults useACK to false/);
   assert.match(decision,/10\.6\.1\.1 Universal Forwarder specification defaults useACK to false/);
   assert.match(decision,/Package contents, archive checksums and effective settings remain unverified/);
  }
 }
});

test('Handoff is explicit, reversible and absent from copied line links and reports',async()=>{
 for(const receiver of ['10.4','10.5']){
  const before=openPage(exactPath+'&theme=cisco&asOf=2026-12-07#exact-results',true);
  before.choose('10.7');before.choose('10.4',false);
  assert.equal(before.assignments.length,0);
  before.choose(receiver);
  assert.equal(before.assignments.length,1);
  const [dest]=before.assignments;
  assert.equal(before.location.hash,'#exact-results');
  assert.deepEqual(Object.fromEntries(dest.searchParams),{
   product:'forwarders',type:'uf',theme:'cisco',from:'9.4',to:'10.4',topology:'direct',destination:'cloud',receiver
  });
  const {node,window,location,history}=openPage(dest.href);
  assert.equal(node('forwarder-return').hidden,false);
  const href=node('forwarder-return').innerHTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;','&');
  assert.deepEqual(Object.fromEntries(new URL(href,location).searchParams),Object.fromEntries(before.location.searchParams));
  assert.equal(history.state.vcUFReturn,'10.6.0.5~10.6.1.1~2026-12-07');
  assert.equal(location.hash,'');
  await node('copy-link').onclick();
  assert.equal(node('share-status').textContent,'Copy this link: '+location.href);
  assert.doesNotMatch(location.href,/vc-uf-return|10\.6\.0\.5|10\.6\.1\.1|asOf/);
  assert.doesNotMatch(window.VersionCompassBuildSnapshot(),/vc-uf-return|forwarder-return|Return to exact builds/);
  const results=node('results').innerHTML;
  const map=JSON.parse(node('forwarder-map').innerHTML);
  assert.deepEqual(map,{path:['9.4','10.0','10.4'],hold:receiver==='10.4'});
  if(receiver==='10.4'){
   assert.match(results,/2 connections need confirmation/);
   assert.match(results,/current UF 9\.4 and intermediate UF 10\.0/);
  }else{
   assert.match(results,/Check each sender separately/);
   assert.doesNotMatch(results,/connections need confirmation/);
  }
  node('field-receiver').change();
  assert.equal(node('forwarder-return').hidden,false);
  history.replaceState(null,'',linePath+'#compatibility-title');window.popstate();
  assert.equal(node('forwarder-return').hidden,true);
  assert.equal(location.hash,'#compatibility-title');
 }
});

test('Malformed transfer cannot silently fill missing parameters or keep an old route',()=>{
 const {window,node,location}=openPage(linePath);
 assert.equal(node('forwarder-return').hidden,true);
 for(const path of [
  linePath+'#vc-uf-return=10.6.0.5~10.6.1.1~2026-02-31',
  '/?product=forwarders&type=uf#vc-uf-return=10.6.0.5~10.6.1.1~2026-12-07'
 ]){
  location.href=new URL(path,location).href;window.popstate();
  assert.equal(node('copy-link').disabled,true);
  assert.equal(node('print-report').disabled,true);
  assert.equal(node('results').innerHTML,'');
  assert.equal(node('forwarder-map').innerHTML,'');
  assert.equal(node('forwarder-return').hidden,true);
  assert.match(node('forwarder-warnings').innerHTML,/complete handoff/);
  assert.throws(()=>window.VersionCompassBuildSnapshot(),/Resolve selection warnings/);
 }
});

test('Hybrid destinations have distinct rows and relay paths never inherit direct evidence',()=>{
 const path=linePath.replace('=cloud&receiver=10.4','=hybrid&receiver=10.6&cloudReceiver=10.4');
 const {node}=openPage(path);
 const hybrid=node('results').innerHTML;
 assert.match(hybrid,/Verify the receiver column/);
 assert.match(hybrid,/2 connections need confirmation/);
 assert.equal((hybrid.match(/forwarder-leg-summary/g)||[]).length,2);
 const topology=node('field-topology');
 topology.value='intermediate';topology.change();
 assert.doesNotMatch(node('results').innerHTML,/forwarder-leg-summary/);
 assert.match(node('results').innerHTML,/assess that outgoing forwarder separately/);
});
