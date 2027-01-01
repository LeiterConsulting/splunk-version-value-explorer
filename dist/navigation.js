/* Navigation reflects rendered sections, never changes evidence or route filters. */
(function(){
'use strict';
const main=document.querySelector('main');if(!main)return;
const nav=document.createElement('nav');nav.className='report-navigator';nav.setAttribute('aria-label','Page sections');main.before(nav);
const edition=!!document.querySelector('#edition-title');
const about=!!document.querySelector('#about-title');
const prep11=!!document.querySelector('#prep11-title');
const ai=!!document.querySelector('#ai-title');
const exact=!!document.querySelector('#exact-title');
const advisor=!!document.querySelector('#advisor-title');
// Move the original controls so validation, copy feedback and print handlers stay intact.
const header=document.querySelector('.site-header');
const copy=document.getElementById(edition?'edition-copy':'copy-link');
const print=document.getElementById(edition?'edition-print':'print-report');
const status=document.getElementById(edition?'edition-share-status':'share-status');
if(header&&copy&&print){
 const actions=document.createElement('div');actions.className='header-actions';actions.setAttribute('role','group');actions.setAttribute('aria-label','Share or save report');
 const icons=[
  '<path d="M12 16V3m-4 4 4-4 4 4M7 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/>',
  '<path d="M4 3h13l4 4v14H3V3h1Z"/><path d="M7 3v6h10V3M7 21v-8h10v8M14 5v2"/>'
 ];
 [copy,print].forEach((button,i)=>{
  const label=i?'Print / PDF':'Copy link';
  button.classList.add('header-action');button.setAttribute('aria-label',label);
  button.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+icons[i]+'</svg><span class="header-action-label">'+label+'</span>';
  actions.append(button);
 });
 const save=document.createElement('button');save.type='button';save.className='header-action';save.dataset.saveSnapshot='';save.setAttribute('aria-label','Save dated snapshot');save.innerHTML='<span class="header-action-label">Snapshot</span>';
 // Snapshot and print share the same report guard. Keep their visible states in
 // lockstep so an unresolved or invalid selection never advertises an export.
 const syncSaveAvailability=()=>{save.disabled=Boolean(print.disabled);};
 syncSaveAvailability();
 new MutationObserver(syncSaveAvailability).observe(print,{attributes:true,attributeFilter:['disabled']});
 actions.append(save);
 const snapshotStatus=document.createElement('span');snapshotStatus.className='snapshot-status header-share-status';snapshotStatus.setAttribute('role','status');actions.append(snapshotStatus);
 if(status){status.classList.add('header-share-status');actions.append(status);}
 const toolbar=document.createElement('section');toolbar.className='report-toolbar';toolbar.setAttribute('aria-label','Current report');
 const title=document.createElement('span');title.className='report-toolbar-title';
 const registry=window.VersionCompassNavigation;title.textContent=registry?.destinations.find(item=>item.id===registry.selected(new URL(location.href)))?.label||'Release Guide';
 toolbar.append(title,actions);nav.before(toolbar);
 if(window.VC21){
   if(document.body.classList.contains('forwarders-view'))title.textContent='Forwarders';
   const info=document.createElement('details');
   info.className='vc21-sharing';
   const disclosure=document.createElement('summary');
   disclosure.textContent='Sharing details';
   const scope=document.createElement('p');
   scope.textContent=advisor?'A link includes the goal and theme only. The standard PDF and snapshot include your reported values. A review-only brief omits those values.':
    ai?'Links include your filters, search and selected capability. Reports cover matching capabilities and sources.':
    prep11?'Links include filters and search. Reports cover all updates, actions, questions and sources, even when filtered.':
    exact?'Links preserve the component, both versions and the evidence cutoff. Saved reports use that same cutoff.':
    'Links include the selected comparison and environment filters. Saved reports include the full comparison and citations.';
   if(ai||prep11)scope.textContent+=' The report body and HTML snapshot omit the search text. Turn off browser print headers and footers to keep the URL out of a PDF.';
   scope.textContent+=' Private checklist marks stay on this page.';
   info.append(disclosure,scope);toolbar.insertBefore(info,actions);
   copy.setAttribute('aria-description',scope.textContent);
   save.setAttribute('aria-description',scope.textContent);
   print.setAttribute('aria-description',scope.textContent);
   const hero=main.querySelector('.hero');
   if(hero?.parentElement===main)hero.after(nav);
   const review=document.querySelector('.daily-review-link');
   const updated=header.querySelector('.reviewed');
   if(review || updated){
     const status=document.createElement('details');
     status.className='vc21-evidence';
     const summary=document.createElement('summary');
     const parts=review?.textContent.split('·')||[];
     summary.textContent=parts.length>1?'Source review · '+parts[1].trim():'Review dates';
     status.append(summary);
     if(review)status.append(review);
     if(updated)status.append(updated);
     toolbar.insertBefore(status,actions);
   }
 }
 const empty=document.querySelector('.report-actions');if(empty&&!empty.children.length)empty.remove();
}

if(!window.VC21){const scope=document.createElement('p');scope.className='export-scope';scope.textContent=advisor?'The link shares your decision only. Print / PDF and the dated snapshot include your self-reported context and sources.':'The link keeps your selections. Print / PDF and the dated snapshot include the complete report and sources.';document.querySelector('.hero')?.append(scope);}
const forwarders=new URLSearchParams(location.search).get('product')==='forwarders';
const soar=new URLSearchParams(location.search).get('product')==='soar';
const specs=exact?[['#exact-selection','Selection'],['#exact-results','Endpoint states'],['#exact-timeline','Timeline'],['#exact-route','Upgrade route'],['#exact-sources','Sources']]:advisor?[['.advisor-hero','Overview'],['#advisor-decisions','Decisions'],['#advisor-context','Context'],['#advisor-results','Decision brief'],['#advisor-sources','Evidence'],['#advisor-scope','Scope']]:ai?[['.ai-hero','Overview'],['#ai-selection','Environment'],['#ai-results','Capabilities'],['#ai-boundaries','Scope'],['#ai-sources','Sources']]:prep11?[['.prep11-hero','Overview'],['#prep11-prepare','Prepare now'],['#prep11-questions','Open questions'],['#prep11-updates','Public updates'],['#prep11-sources','Sources']]:soar?[['.hero','Select'],['#path-title','Route'],['#environment-overview','Cloud scope'],['#value-title','Features'],['#technical-title','Requirements'],['#breaking-title','Issues'],['#source-title','Sources']]:about?[['#about-title','Overview'],['#automation-title','Automation'],['#maintenance-title','Maintenance'],['#sources-title','Sources']]:edition?[['.edition-hero','Selection'],['#environment-overview','Cloud scope'],['#edition-matrix-title','Comparison'],['#edition-conflicts','Source questions'],['#edition-workflows','Workflows'],['#edition-deployment','Deployment'],['#edition-history-title','History']]:forwarders?[['.hero','Select'],['#route-takeaway','Route'],['#compatibility-title','Compatibility'],['#readiness-title','Before upgrading'],['#technical-title','Technical']]:[['.hero','Selection'],['#route-takeaway','Summary'],['#environment-overview','Cloud scope'],['#path-title','Upgrade path'],['#migration-approaches','Migration'],['#value-title','Benefits'],['#technical-title','Technical'],['#breaking-title','Risks'],['#readiness-title','Readiness'],['#source-title','Sources']];
// In-page keyboard navigation must not rewrite a shared comparison URL.
// Use the live warning if the requested comparison was withheld. Never
// activate a replacement selection or manufacture a new report here.
function visibleTarget(el){
 return el && !el.closest('[hidden],[inert]') && el.getClientRects().length;
}
function destination(id){
 const t=document.getElementById(id);
 if(visibleTarget(t))return t;
 const warnings=['link-notice','forwarder-warnings','soar-warnings','ai-warning','prep11-warning'];
 return warnings.map(k=>document.getElementById(k)).find(el=>visibleTarget(el)&&el.textContent.trim())||main.querySelector('h1');
}
function moveTo(el){
 if(!visibleTarget(el))return false;
 if(!el.hasAttribute('tabindex')){
   el.setAttribute('tabindex','-1');
   el.addEventListener('blur',()=>{if(el.getAttribute('tabindex')==='-1')el.removeAttribute('tabindex')},{once:true});
 }
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'start',behavior:'instant'});
 return true;
}
const skip=document.querySelector('.skip-link');
skip?.addEventListener('click',event=>{
 if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
 const id=skip.hash?.slice(1);
 if(id&&moveTo(destination(id)))event.preventDefault();
});
main.addEventListener?.('click',event=>{
 if(!['accept-link-selections','confirm-forwarder','soar-reset','soar-confirm'].includes(event.target.id))return;
 // Existing handlers decide whether to reveal a report. Only move focus
 // when the originating control was removed and focus would be lost.
 if(!event.target.isConnected&&document.activeElement===document.body)moveTo(destination('results'));
});
if(about){
 // The heading can be inserted after the browser attempts fragment navigation.
 // Respect anyone who already moved to a different control while loading.
 function sourceJump(){
   if(location.hash!=='#sources-title')return;
   const title=document.getElementById('sources-title'),active=document.activeElement;
   if(active===document.body||active===title||active?.hash==='#sources-title')moveTo(title);
 }
 if(location.hash==='#sources-title')requestAnimationFrame(sourceJump);
 window.addEventListener('hashchange',sourceJump);
}
let targets=[],signature='',queued=false;
function available(el){return el&&!el.closest('[hidden]')&&getComputedStyle(el).display!=='none';}
function rebuild(){queued=false;const next=specs.map(([selector,label],i)=>{const el=main.querySelector(selector);if(!available(el))return null;if(!el.id)el.id='report-section-'+i;return {el,label,id:el.id};}).filter(Boolean);const key=next.map(x=>x.id).join('|');targets=next;if(key!==signature){signature=key;nav.replaceChildren(...next.map(x=>{const b=document.createElement('button');b.type='button';b.textContent=x.label;b.dataset.target=x.id;return b;}));}mark();}
function mark(){
 const edge=nav.getBoundingClientRect().bottom+36;
 let active=targets[0];
 for(const t of targets)if(t.el.getBoundingClientRect().top<=edge)active=t;
 // The closed Forwarder summary is the final target. On a tall screen the
 // document ends before the shared heading can reach the navigation bar.
 const last=targets.at(-1);
 if(forwarders && last?.id==='technical-title' && location.hash==='#technical-title' &&
    (document.activeElement===document.body || document.activeElement===last.el) &&
    scrollY+innerHeight>=document.documentElement.scrollHeight-1){
  const box=last.el.getBoundingClientRect();
  if(box.top>edge && box.bottom<=innerHeight)active=last;
 }
 nav.querySelectorAll('button').forEach(b=>{if(b.dataset.target===active?.id)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')});
}
nav.addEventListener('click',e=>{const b=e.target.closest('button[data-target]');if(!b)return;const t=document.getElementById(b.dataset.target);if(!t)return;if(t.id==='technical-title')document.getElementById('technical-panel').open=true;if(t.id==='environment-overview'){const d=t.querySelector('.perspective-full');if(d)d.open=true;}t.setAttribute('tabindex','-1');t.focus({preventScroll:true});t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(rebuild);}}).observe(main,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
new ResizeObserver(()=>document.documentElement.style.setProperty('--report-nav-height',nav.getBoundingClientRect().height+'px')).observe(nav);
let scrollPending=false;window.addEventListener('scroll',()=>{if(!scrollPending){scrollPending=true;requestAnimationFrame(()=>{scrollPending=false;mark()})}},{passive:true});
rebuild();
}());
