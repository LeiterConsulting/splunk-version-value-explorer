'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=name=>fs.readFileSync(__dirname+'/../dist/'+name+'.js','utf8');

test('Exact Releases clipboard denial and report link retain the requested comparison across midnight',async()=>{
 const location={origin:'https://versioncompass.com',search:'?view=exact-releases&theme=cisco',hash:'#exact-results'};
 const nodes={};
 function node(id){return nodes[id]??={addEventListener(name,fn){this[name]=fn;}};}
 const document={getElementById:node,querySelector:node,body:{classList:{add(){}}}};
 const view=new Proxy({},{get:()=>()=>''});
 const data=require('../content/datasets/guidance.json');
 let attempted,time='2026-12-29T23:59:59Z';
 const clock=class extends Date{constructor(...args){super(...(args.length?args:[time]));}};
 const window={SPLUNK_DATA:{guidance:data},VersionCompassExactView:view};
 const context=vm.createContext({window,document,location,URL,URLSearchParams,Date:clock,
  navigator:{clipboard:{async writeText(target){attempted=target;throw Error('permission denied');}}}});
 vm.runInContext(script('exact-releases'),context);
 vm.runInContext(script('exact-releases-ui'),context);
 time='2026-12-30T00:00:01Z';
 await node('copy-link').click();
 assert.equal(node('share-status').textContent,attempted);
 assert.equal(window.VersionCompassSnapshotUrl(),attempted);
 const target=new URL(attempted);
 assert.equal(target.hash,location.hash);
 assert.deepEqual(Object.fromEntries(target.searchParams),{view:'exact-releases',component:'enterprise',from:'9.4.15',to:'10.4.4',asOf:'2026-12-29',theme:'cisco'});
});

function reports(){
 const window=new EventTarget(),document=new EventTarget(),location={href:'https://versioncompass.com/?to=10.6'};
 const revoked=[],guard={disabled:false},controls=[0,1].map(()=>({
  replaceChildren(){this.retry=null;this.textContent='';},append(a){this.retry=a;}
 }));
 Object.assign(document,{
  documentElement:{classList:{contains:()=>false}},body:{append(){}},
  querySelectorAll:selector=>selector==='.snapshot-status'?controls:[],
  getElementById:id=>id==='print-report'?guard:null,
  createElement:()=>({click(){},remove(){}})
 });
 window.VersionCompassBuildSnapshot=()=>'<h1>Sample</h1>';
 class Parser{parseFromString(html){return {body:{innerHTML:html},querySelector:()=>null,querySelectorAll:()=>[]};}}
 let serial=0;
 class URLs extends URL{static createObjectURL(){return 'blob:test'+(++serial);}static revokeObjectURL(url){revoked.push(url);}}
 class Observer{constructor(fn){guard.check=fn;}observe(){}disconnect(){}}
 vm.runInNewContext(script('report-tools'),{window,document,location,URL:URLs,DOMParser:Parser,MutationObserver:Observer,Blob,AbortController});
 function click(match,target){
  const event=new Event('click',{cancelable:true});
  Object.defineProperty(event,'target',{value:{closest:sel=>sel===match?target:null}});
  return document.dispatchEvent(event);
 }
 function save(i=0){click('[data-save-snapshot]',{parentElement:{querySelector:()=>controls[i]}});return controls[i].retry;}
 return {document,window,location,controls,guard,save,revoked,retry:a=>click('.snapshot-status a[download]',a)};
}
test('saving from either toolbar clears every superseded retry, including failed saves',()=>{
 const r=reports(),first=r.save(),second=r.save(1);
 assert(first&&second);assert.equal(r.controls[0].retry,null);assert.deepEqual(r.revoked,[first.href]);
 assert.equal(r.retry(first),false);assert.equal(r.retry(second),true);
 r.window.VersionCompassBuildSnapshot=()=>{throw Error('held');};
 assert.equal(r.save(),null);assert.equal(r.controls[1].retry,null);assert.equal(r.retry(second),false);
 assert.deepEqual(r.revoked,[first.href,second.href]);
});
test('context edits, navigation, invalidation and changed routes retire a saved report link',()=>{
 const r=reports();
 for(const name of ['input','change','reset','popstate','pagehide','hashchange']){
  const prior=r.save();
  (['input','change','reset'].includes(name)?r.document:r.window).dispatchEvent(new Event(name));
  assert.equal(r.controls[0].retry,null,name);assert.equal(r.retry(prior),false,name);
 }
 const prior=r.save();r.location.href='https://versioncompass.com/?to=10.4';
 assert.equal(r.retry(prior),false);assert.equal(r.controls[0].retry,null);
 const last=r.save();r.guard.disabled=true;r.guard.check();
 assert.equal(r.controls[0].retry,null);assert.equal(r.retry(last),false);
});
