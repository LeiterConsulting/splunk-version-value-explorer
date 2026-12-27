const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setupAbout(change){
 const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',innerHTML:'',textContent:'',listeners:{},addEventListener(k,fn){this.listeners[k]=fn;},append(){},querySelectorAll(selector){if(selector!=='.is-paged-out')return [];if(!this.paged)this.paged=Array.from({length:(this.innerHTML.match(/ is-paged-out/g)||[]).length},()=>({classList:{remove(k){this.removed=k;}}}));return this.paged.filter(x=>!x.classList.removed);},getBoundingClientRect(){return {height:90}}});return nodes.get(id);};
 const document={querySelector:node,getElementById:node,createElement:()=>node('created'+nodes.size),head:{append(){}},documentElement:{classList:{add(){}},style:{setProperty(){}}}};
 const location={href:'https://versioncompass.com/?view=about&theme=cisco',search:'?view=about&theme=cisco'};
 const window={addEventListener(){}};
 const history={replaceState(s,t,u){location.href=u.href;location.search=u.search;}};
 const context={window,document,history,location,URL,URLSearchParams,ResizeObserver:class{observe(){}}};
 vm.runInNewContext(fs.readFileSync('dist/source-register.js','utf8'),context);
 vm.runInNewContext(fs.readFileSync('dist/maintenance-status.js','utf8'),context);
 window.VersionCompassDailyReviews = {date:'2026-11-24',sections:[
  {title:'CSP availability',disposition:'assessed-no-change',reviewedOnDate:true},
  {title:'Observability releases',disposition:'deferred',reviewedOnDate:true}
 ]};
 let dailySummary;
 node('maintenance-outcomes').insertAdjacentHTML=(_,html)=>{dailySummary=html;};
 change?.(context);
 vm.runInNewContext(fs.readFileSync('dist/about.js','utf8'),context);
 return {node,dailySummary,window,location};
}
test('About search, combined filters, sorting, empty results and reset retain theme and route',()=>{
 const {node,dailySummary,window,location}=setupAbout();
 assert.match(dailySummary,/1 of 2 latest source reviews complete/);
 assert.match(dailySummary,/Deferred \(reviewed earlier that day\)/);
 assert.match(node('main').innerHTML,/owner reviews into GitHub daily at 6:15 a\.m\./);
 assert(node('maintenance-outcomes').innerHTML.includes('Last successful check'));
 assert(node('maintenance-outcomes').innerHTML.includes('Version Release Watch'));
 assert.equal(node('source-count').textContent,'Showing 20 of '+window.VersionCompassSources.sources.length+' sources');
 assert.equal((node('source-list').innerHTML.match(/class="source-entry/g)||[]).length,window.VersionCompassSources.sources.length);
 assert.match(node('source-list').innerHTML,/<summary>Evidence and usage<\/summary>/);
 assert.equal(node('source-more').textContent,'Show 20 more · '+(window.VersionCompassSources.sources.length-20)+' remaining');
 node('source-more').listeners.click();
 assert.equal(node('source-count').textContent,'Showing 40 of '+window.VersionCompassSources.sources.length+' sources');
 assert.equal(node('source-list').paged.filter(x=>x.classList.removed).length,20);
 node('source-status').value='Needs reconciliation';node('source-status').listeners.change();
 assert.equal((node('source-list').innerHTML.match(/class="source-entry/g)||[]).length,window.VersionCompassSources.sources.filter(x=>x.status==='Needs reconciliation').length);
 assert.match(node('source-list').innerHTML,/Needs reconciliation/);
 node('source-search').value='no-source-matches-this';node('source-search').listeners.input();
 assert.match(node('source-list').innerHTML,/No sources match/);
 assert.equal(new URL(location.href).searchParams.get('theme'),'cisco');
 assert.equal(new URL(location.href).searchParams.get('view'),'about');
 node('source-reset').listeners.click();assert.equal(node('source-search').value,'');assert.equal(node('source-status').value,'');assert.equal(node('source-count').textContent,'Showing 20 of '+window.VersionCompassSources.sources.length+' sources');
 node('source-sort').value='review-old';node('source-sort').listeners.change();assert.equal(new URL(location.href).searchParams.get('source_sort'),'review-old');assert.equal(node('source-refine-summary').textContent,'More filters · active');
});
test('source history, exact holds and scope links remain searchable during a health interruption',()=>{
 const baseline=setupAbout().node('source-list').innerHTML;
 const load=c=>vm.runInNewContext(fs.readFileSync('dist/answer-core.js','utf8'),c);
 assert.equal(setupAbout(load).node('source-list').innerHTML,baseline);
 for(const all of [true,false]){
  let url;
  const {node,window}=setupAbout(c=>{
   if(!all)load(c);
   const w=c.window,h=w.VersionCompassHealth;
   url=w.VersionCompassSources.health.questions.cards.find(q=>q.id==='es.host-106').heldAt[0];
   w.VersionCompassHealth=all?undefined:{...h,describe(u){if(u===url)throw Error('one unavailable');return h.describe(u);}};
  });
  const health=node('source-health'),search=node('source-search'),html=()=>node('source-list').innerHTML;
  assert.equal((html().match(/class="source-entry/g)||[]).length,window.VersionCompassSources.sources.length);
  assert.match(html(),/#conflict-triage-edition-88/);
  health.value='unavailable';health.listeners.change();
  assert.equal((html().match(/class="source-entry/g)||[]).length,all?window.VersionCompassSources.sources.length:1);
  health.value='held';health.listeners.change();search.value=url;search.listeners.input();
  assert.match(html(),/Guidance on hold · Customer-managed builds/);
  assert.match(html(),/Source health unavailable/);
  assert.match(html(),/Decisions using this source/);
  assert.doesNotMatch(html(),/Last verified/);
 }
});
test('source pagination moves to the first newly revealed link, including the final partial page',()=>{
 const {node,window}=setupAbout();
 const list=node('source-list'),more=node('source-more');
 const pages=list.querySelectorAll('.is-paged-out'),seen=[];
 pages.forEach((row,i)=>row.querySelector=selector=>{
   assert.equal(selector,'h3 a');
   return {focus(){assert(row.classList.removed);seen.push(i)},scrollIntoView(o){assert.equal(o.block,'center')}};
 });
 for(let i=0;i<pages.length;i+=20){
   more.listeners.click();
   assert.equal(seen.at(-1),i);
   assert.equal(list.querySelectorAll('.is-paged-out').length,Math.max(0,pages.length-i-20));
 }
 assert.equal(seen.length,Math.ceil((window.VersionCompassSources.sources.length-20)/20));
 assert.equal(more.hidden,true);
});
test('skip navigation preserves the selected URL and uses the active warning when the comparison is withheld',()=>{
 const body={},skip={hash:'#results',addEventListener(k,f){this[k]=f}};
 const main={before(){},querySelector:()=>null,addEventListener(k,f){this[k]=f}};
 const doc={body,activeElement:body,querySelector:s=>s==='main'?main:s==='.skip-link'?skip:null,
   createElement:()=>({setAttribute(){},addEventListener(){},querySelectorAll:()=>[],getBoundingClientRect:()=>({bottom:99})})};
 const destination=id=>({id,hidden:true,textContent:id,closest(){return this.hidden?this:null},getClientRects:()=>[{}],
   hasAttribute(k){return k in this},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},
   removeAttribute(k){delete this[k]},addEventListener(k,f){this[k]=f},
   focus(){doc.activeElement=this},scrollIntoView(o){assert.equal(o.block,'start')}});
 const results=destination('results'),warning=destination('link-notice');
 doc.getElementById=id=>id===results.id?results:id===warning.id?warning:null;
 const location=Object.freeze({search:'?product=platform',hash:'#technical-title'});
 vm.runInNewContext(fs.readFileSync('dist/navigation.js','utf8'),{document:doc,window:{addEventListener(){}},location,URLSearchParams,
   getComputedStyle:()=>({display:'block'}),ResizeObserver:class{observe(){}},MutationObserver:class{observe(){}}});
 let handled=0;const click={preventDefault(){handled++}};
 warning.hidden=false;
 skip.click({...click,ctrlKey:true});assert.equal(handled,0);
 skip.click(click);assert.equal(handled,1);assert.equal(doc.activeElement,warning);assert(results.hidden);
 assert.equal(warning.tabindex,'-1');warning.blur();assert(!('tabindex'in warning));
 results.hidden=false;warning.hidden=true;
 const confirm={target:{id:'accept-link-selections',isConnected:false}};
 main.click(confirm);assert.equal(doc.activeElement,warning,'do not steal focus');
 for(const id of ['accept-link-selections','confirm-forwarder','soar-reset','soar-confirm']){
   doc.activeElement=body;
   main.click({target:{id,isConnected:false}});
   assert.equal(doc.activeElement,results,id);
 }
 results.tabindex='0';results.blur();assert.equal(results.tabindex,'0','preserve later updates');
 assert.equal(location.hash,'#technical-title');
});
test('About section tabs scroll to headings and follow the active section',()=>{
 const headings=new Map([['about-title',210],['automation-title',510],['maintenance-title',810],['sources-title',1110]].map(([id,top])=>[id,{id,top,closest:()=>null,getBoundingClientRect(){return {top:this.top}},setAttribute(k,v){this[k]=v},focus(){this.focused=true},scrollIntoView(opts){this.scrolled=opts}}]));
 let nav;const listeners={};
 const main={before(n){nav=n},querySelector:s=>headings.get(s.slice(1))};
 const document={querySelector:s=>s==='main'?main:s==='#about-title'?headings.get('about-title'):null,getElementById:id=>headings.get(id),createElement:tag=>({tagName:tag.toUpperCase(),dataset:{},children:[],setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},addEventListener(k,fn){this[k]=fn},replaceChildren(...v){this.children=v},querySelectorAll(){return this.children},getBoundingClientRect:()=>({bottom:150})}),documentElement:{style:{setProperty(){}}}};
 const window={addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(fs.readFileSync('dist/navigation.js','utf8'),{window,document,location:{search:'?view=about'},URLSearchParams,getComputedStyle:()=>({display:'block'}),ResizeObserver:class{observe(){}},MutationObserver:class{observe(){}},requestAnimationFrame:f=>f(),matchMedia:()=>({matches:true})});
 assert.deepEqual(nav.children.map(x=>x.textContent),['Overview','Automation','Maintenance','Sources']);
 assert.equal(nav.children[0]['aria-current'],'location');
 headings.get('sources-title').top=120;listeners.scroll();assert.equal(nav.children[3]['aria-current'],'location');
 nav.click({target:{closest:()=>nav.children[2]}});
 assert.equal(headings.get('maintenance-title').focused,true);assert.equal(headings.get('maintenance-title').scrolled.block,'start');
});
test('Header snapshot availability follows the guarded print export',()=>{
 const observers=[];
 const created=[];const element=tag=>{const node={tagName:tag.toUpperCase(),dataset:{},children:[],classList:{add(){}},style:{},before(){},append(...items){this.children.push(...items);},addEventListener(k,fn){this[k]=fn;},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},replaceChildren(...items){this.children=items;},querySelectorAll(){return []},getBoundingClientRect(){return {top:200,bottom:100,height:40}},closest(){return null}};created.push(node);return node;};
 const main=element('main'),header=element('header'),copy=element('button'),print=element('button'),status=element('span');print.disabled=true;
 main.before=()=>{};main.querySelector=()=>null;header.querySelector=()=>null;
 const document={
  querySelector(selector){return {'main':main,'.site-header':header,'#edition-title':null,'#about-title':null,'.report-actions':null,'.hero':null}[selector]??null;},
  getElementById(id){return {'copy-link':copy,'print-report':print,'share-status':status}[id]??null;},
  createElement:element,
  documentElement:{style:{setProperty(){}}}
 };
 class MutationObserver{constructor(callback){this.callback=callback;}observe(target,options){observers.push({target,options,callback:this.callback});}}
 vm.runInNewContext(fs.readFileSync('dist/navigation.js','utf8'),{window:{addEventListener(){}},document,location:{search:''},URLSearchParams,getComputedStyle:()=>({display:'block'}),ResizeObserver:class{observe(){}},MutationObserver,requestAnimationFrame:f=>f(),matchMedia:()=>({matches:true})});
 const toolbar=created.find(child=>child.className==='report-toolbar');assert(toolbar,'Report actions have a distinct toolbar');assert.equal(header.children.length,0,'Report actions must not crowd the masthead');
 const save=toolbar.children[1].children.find(child=>child.dataset?.saveSnapshot==='');
 assert.equal(save.disabled,true);
 const guardObserver=observers.find(item=>item.target===print);
 assert.equal(guardObserver.options.attributes,true);assert.equal(String(guardObserver.options.attributeFilter),'disabled');
 print.disabled=false;guardObserver.callback();assert.equal(save.disabled,false);
 print.disabled=true;guardObserver.callback();assert.equal(save.disabled,true);
});
