(function(){
'use strict';
window.VersionCompassAnswers?.bindSources?.();
function sourceDetail(url){
 try{
   if(window.VersionCompassAnswers?.sourceDetail)return window.VersionCompassAnswers.sourceDetail(url);
   return window.VersionCompassHealth?.describe?.(url);
 }catch{return null;}
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function decorate(html,sourceUrls,options={}){
 // A report is a preserved view, not an interactive copy of the screen.
 // Open nested history too: closed details otherwise disappear from native PDFs.
 html=html.replace(/<span class="health-feedback"[^>]*><\/span>/g,'').replace(/<details\b([^>]*)>/g,(_tag,attrs)=>'<details'+attrs.replace(/\sopen(?:="[^"]*")?/g,'')+' open>')
  .replace(/<summary><span class="decision-expand-label">[\s\S]*?<\/summary>/g,'')
  .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g,'')
  .replace(/<span class="snapshot-status"[^>]*>[\s\S]*?<\/span>/g,'')
  .replace(/<input\b([^>]*\btype="date"[^>]*)>/g,(_tag,attrs)=>'<span class="report-filter-date">'+esc(attrs.match(/\bvalue="([^"]*)"/)?.[1]||'Not recorded')+'</span>');
 if(window.VersionCompassAnswers?.markReport)html=window.VersionCompassAnswers.markReport(html);
 const cited=new Set(Array.from(html.matchAll(/\bhref=["']([^"']+)["']/gi),match=>match[1]));
 const records=window.VersionCompassSources?.sources;
 const relevant=Array.isArray(records)?records.filter(r=>r?.url&&(sourceUrls?sourceUrls.includes(r.url):cited.has(esc(r.url)))):[];
 const dataset=window.VersionCompassContent;
 const provenance=window.VersionCompassDelivery?.message?' '+esc(window.VersionCompassDelivery.message):dataset?.revision?' Dataset '+esc(dataset.revision)+' · Rules '+esc(dataset.engineRevision||'Not recorded')+' · Delivery '+esc(dataset.status)+'.':'';
 function sourceHealth(d){
  if(!d)return '';
  if(d.unavailable)return ' · Source health unavailable<div>'+d.descriptions.map(note=>'<span class="health-note">'+esc(note)+'</span>').join(' ')+'</div>';
  const note=d.flags.includes('unverified')?' · An incomplete check does not establish a broken link.':'';
  const detail=window.VersionCompassHealth.detail(d);
  return ' · Source health · '+esc(d.labels.join(' / '))+(detail?'<div>'+detail+'</div>':note);
 }
 // When scoped history is already present, keep the verification heading
 // but never substitute a later URL-wide date or a second set of links.
 const reviewOnly=options.sectionLeadKind==='advisor'&&options.reviewOnly&&html.includes('advisor-history-docs');
 // A historical directory already carries each original, scoped source date.
 // URL-wide badges can be newer than the comparison itself.
 const asOf=options.cutoff;
 const rows=reviewOnly||asOf?[]:relevant.map(r=>{
   const use=window.VersionCompassAnswers?.citation?.(r.url,options.selection);
   let d=sourceDetail(r.url),health='';
   if(!d?.concise){
     try{health=sourceHealth(d);}
     catch{
       d=window.VersionCompassAnswers?.unavailableHealth?.(r.url);
       health=d?sourceHealth(d):' · Source health unavailable';
     }
   }
   const dateLabel=use?.historyOnly?'Separate source history':d?.reviewHistory?'Recorded review':options.sectionDates?'Source register review':'Last verified';
   const scope=use?.historyOnly?(use.sectionReview?'Section review '+use.sectionReview+' · ':'')+use.section+' '+use.qualification:r.verificationScope;
   const record=d?.dateGap&&!use?.historyOnly?esc(d.dateGap):
     dateLabel+' '+esc(r.reviewedLabel||r.reviewed||'not recorded')+(d?.unavailable?'':' · '+esc(r.status));
   const note=d?.concise?' · '+esc(d.descriptions[0]):'';
   const detail=scope?' · '+(d?.reviewHistory&&!use?.historyOnly?'Historical scope · ':'')+esc(scope):'';
   return '<li><a href="'+esc(r.url)+'">'+esc(r.title)+'</a> · '+record+note+detail+health+'</li>';
 });
 const digest=reviewOnly||asOf?null:window.VersionCompassAnswers?.summary(relevant.map(r=>r.url));
 const heading=asOf?'<h2>Verification dates for cited sources</h2><p>See the assessment dates and evidence sections above. This view excludes later source reviews. Evidence through '+esc(asOf)+'.</p>':reviewOnly?'<h2>Verification dates for cited sources</h2><p>See the section dates above for the '+relevant.length+' linked documents. They preserve prior reviews only. This decision remains paused.</p>':'<h2>Verification dates for cited sources</h2><p>Dates apply only to recorded verification scope, not every dependent claim.</p>'+(digest?'<p class="vc-report-summary">'+esc(digest)+'</p>':'');
 // Prep11 opts in: WebKit ignores break-after avoidance, so keep the heading,
 // qualification and first actual source together in a normal block.
 const leadKind=options.sectionLeadKind==='advisor'?'advisor':'prep11';
 const verification=options.keepSectionLeads
  ?'<div class="'+leadKind+'-section-lead">'+heading+(rows.length?'<ul>'+rows[0]+'</ul>':'')+'</div>'+(rows.length>1?'<ul class="'+leadKind+'-source-continuation">'+rows.slice(1).join('')+'</ul>':'')
  :heading+'<ul>'+rows.join('')+'</ul>';
 return '<p class="report-revision"><strong>Content revision '+esc(window.VersionCompassRevision?.id||'Not recorded')+'</strong> · Publication '+esc(window.VersionCompassRevision?.publication||'Not recorded')+'.'+provenance+' Live links show evolving guidance; a saved snapshot preserves this report.</p>'+html+'<section class="report-section">'+verification+'</section>';
}
function selectionUrl(url){
   // Keep shareable structured filters, never private search text or free-form fragments.
   const target=new URL(url);
   if(target.searchParams.has('q'))target.searchParams.delete('q');
   // A shared comparison may link to a known heading. Freeform fragments,
   // including browser text selections, do not belong in a preserved file.
   if(target.searchParams.has('view') ||
      !/^#(?:path|approach|value|technical|breaking|readiness|source|compatibility)-title$/.test(target.hash))
     target.hash='';
   return target.href;
}
function snapshotDocument(html,url,captured){
 // Derive Advisor backlinks only from the captured decision and theme.
 url=window.VersionCompassAdvisor?.briefUrl?window.VersionCompassAdvisor.briefUrl():selectionUrl(url);
 const revision=window.VersionCompassRevision?.id||'unknown';
 const cisco=document.documentElement.classList.contains('theme-cisco');
 const theme=cisco?'body{background:#05070e;color:#e9edf6}a{color:#8ed9ff}.report-revision,aside{background:#14213a}td,th{border-color:#526c91}':'';
 const parsed=new DOMParser().parseFromString(html,'text/html');
 // Preserve native table semantics and normal word boundaries. Only the
 // table scrolls on small screens. On paper all columns remain in flow.
 // Reuse the native report's lossless source-entry index only on comparison
 // reports. Keep this transformation off the live DOM and off other templates.
 const shared=parsed.querySelector('#report-readiness-title')&&parsed.querySelector('.step-links');
 if(shared)paper(parsed.body,true);
 const detailStyle=shared?'.step-links a{display:block;margin:.4em 0}.step-limit{font-weight:650}.paper-pointer,.paper-label{font-weight:700}.paper-list{list-style:none;padding:0}.paper-list>li{padding:.5em 0}.paper-list>li:has(:target){outline:2px solid currentColor;outline-offset:3px}.paper-label{scroll-margin-top:3em}.paper-use{margin:.25em 0}':'';
 const tables=parsed.querySelectorAll('table');
 tables.forEach((table,i)=>{
   const box=parsed.createElement('div');
   box.className='snapshot-table';
   box.tabIndex=0;
   box.setAttribute('role','region');
   box.setAttribute('aria-label','Table '+(i+1)+'. Scroll horizontally if needed.');
   table.before(box);box.append(table);
 });
 const tableStyle=tables.length?'@media screen{.snapshot-table{overflow-x:auto}.snapshot-table :is(th,td){min-width:8rem;overflow-wrap:break-word}.snapshot-table:focus-visible{outline:2px solid currentColor;outline-offset:2px}}':'';
 // Standalone reports share one stylesheet. Remove only known screen/print
 // decoration on the detached copy. Keep IDs, evidence containers, text,
 // links, roles and any element with a class outside this list intact.
 // The live stylesheet separates consecutive health spans. Give offline
 // readers real text boundaries as well as independent lines for notes.
 const healthLabels=parsed.querySelectorAll('.health-note,.health-badge,.health-indicator');
 for(const el of healthLabels){
   if(el.previousSibling&&!/\s$/.test(el.previousSibling.textContent))el.before(' ');
   if(el.nextSibling&&!/^\s/.test(el.nextSibling.textContent))el.after(' ');
 }
 const healthStyle=healthLabels.length?'.health-note{display:block;margin-block:.25em}.health-badge,.health-indicator{font-weight:600}':'';
 const decoration=/^(report-citations|technical-(arrow|item-head|item-foot|badges|domain|transition|explanation)|readiness-(number|meta|copy)|benefit-(icon|foot|top)|breaking-(marker|meta|copy)|evidence-note|outcome|detail|change-type|action-level|review|validate|plan|blocker)$/;
 for(const el of parsed.querySelectorAll('[class]')){
   if(el.classList.length&&[...el.classList].every(c=>decoration.test(c)))el.removeAttribute('class');
 }
 parsed.querySelectorAll('script,iframe,object,embed,form,button,input,select,link,style,.technical-summary-action,.technical-summary-icon').forEach(el=>el.remove());
 parsed.querySelectorAll('*').forEach(el=>{for(const a of [...el.attributes])if(a.name.startsWith('on')||a.name==='srcdoc')el.removeAttribute(a.name);if(el.tagName==='DETAILS')el.open=true;});
 // Adjacent inline statuses can also lose their spacing when stripped of
 // screen-only decoration. Keep a literal boundary in the saved text.
 for(const el of parsed.querySelectorAll('span + span')){
   const left=el.previousSibling;
   if(left?.nodeName==='SPAN'&&!/\s$/.test(left.textContent)&&!/^\s/.test(el.textContent))el.before(' ');
 }
 parsed.querySelectorAll('.evidence-context').forEach(el=>el.removeAttribute('hidden'));
 parsed.querySelectorAll('a[href]').forEach(a=>{try{const original=a.getAttribute('href');if(original.startsWith('#')&&parsed.getElementById(original.slice(1)))return;const u=new URL(original,url);if(!['https:','http:'].includes(u.protocol))a.removeAttribute('href');else a.href=u.href;}catch{a.removeAttribute('href');}});
 const soarStyles=parsed.querySelector('.soar-requirements')?'.technical-summary-copy{display:grid;gap:4px}.technical-summary-copy>span{font-size:14px;opacity:.85}.soar-path{display:flex;flex-wrap:wrap;gap:12px;list-style:none;padding:0}.soar-path li{display:flex;align-items:center;gap:12px}.soar-path li span{border:1px solid #718779;border-radius:6px;padding:6px 12px;font-weight:700}.soar-path b{font-weight:400}.soar-summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.soar-record{padding:16px 0;border-bottom:1px solid #718779;break-inside:avoid}.soar-meta,.soar-source-scope{font-size:14px;opacity:.85}.soar-outcome{font-weight:600}.soar-qualification{padding:12px;border-left:3px solid #ad6a20}.soar-source-list{list-style:none;padding:0}.soar-source-list li{margin-bottom:20px;break-inside:avoid}.soar-source-list p{font-size:14px;margin:5px 0}.soar-requirements caption{text-align:left;font-weight:600;margin-bottom:8px}.soar-requirements th,.soar-requirements td{overflow-wrap:anywhere}@media(max-width:700px){.soar-summary-grid{display:block}}@media print{'+(cisco?'@page{background:#05070e}body{background:#05070e!important;color:#e9edf6!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}a{color:#8ed9ff!important}aside,.report-revision{background:#14213a!important}':'body{background:white!important;color:#17243a!important}a{color:#165d3e!important}aside,.report-revision{background:#edf3ef!important}')+'.soar-meta,.soar-source-scope{font-size:8pt}.soar-record{padding:8pt 0}.soar-source-list p{font-size:8pt}}':'';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>Version Compass snapshot '+esc(revision)+'</title><style>body{overflow-wrap:anywhere;font:16px/1.55 system-ui,sans-serif;color:#17243a;background:white;max-width:1100px;margin:30px auto;padding:0 24px}h1,h2,h3{line-height:1.2}h2{margin-top:28px}a{color:#125c40;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:14px}td,th{border:1px solid #aabdb3;padding:8px;text-align:left;vertical-align:top}details{margin:12px 0}summary{font-weight:600}.report-revision,aside{padding:12px;background:#edf3ef}.decision-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.content-change-popover,.decision-details>summary,.decision-compact{display:none}.edition-report{display:block!important}svg{max-width:24px}img{display:none}@media(max-width:700px){body{padding:0 12px}td,th{padding:6px 4px}.decision-grid{display:block}table{font-size:12px}}@media print{body{margin:0;padding:0;font-size:10pt}h2,h3{break-after:avoid}tr{break-inside:avoid}}' +theme+soarStyles+tableStyle+healthStyle+detailStyle+'</style></head><body><aside><strong>Preserved report snapshot</strong><br>Captured '+esc(captured)+' · '+esc(revision)+'<br>This file does not update. Sources linked from it may change. <a href="'+esc(url)+'">Open current guidance for these selections</a></aside>'+parsed.body.innerHTML+'</body></html>';
}
// Both paths keep the complete local entry. Print also lays out edition tables.
function paper(root,snapshot=false){
 if(!root||root.querySelector('.paper-sources'))return;
 const doc=root.ownerDocument,editions=root.classList.contains('edition-report');
 const el=(tag,cls,text)=>{
   const n=doc.createElement(tag);
   if(cls)n.className=cls;
   if(text)n.textContent=text;
   return n;
 };
 // Omit the copied feature sentence only when the visible heading and
 // description in the same card reproduce the exact text. Keep every limit.
 for(const card of root.querySelectorAll('.benefit-card')){
   const title=card.querySelector(':scope > h3'),description=card.querySelector(':scope > p.detail');
   const box=card.querySelector(':scope > .claim-evidence > .evidence-context');
   if(!title||!description||!box||title.children.length||description.children.length)continue;
   const label=box.firstChild,copy=label?.nextSibling,br=copy?.nextSibling;
   if(label?.outerHTML==='<strong>Claim:</strong>'&&copy?.nodeType===3&&
      copy.textContent===' '+title.textContent+': '+description.textContent&&
      br?.outerHTML==='<br>'&&br.nextSibling?.textContent==='Applies to:'){
     label.remove();copy.remove();br.remove();
   }
 }
 if(!snapshot){
 // For a single capability, combine adjacent identical availability notes only.
 // Never coalesce evidence records, labels, or notes from different capabilities.
 for(const row of root.querySelectorAll('.feature-availability')){
   let first=null,note=null;
   for(const cell of [...row.children]){
     const [label,context]=cell.children;
     if(cell.children.length!==2||!label.matches('.availability-status')||
        !context.matches('.evidence-context')||context.childNodes.length!==1||
        !context.firstElementChild?.matches('p')||context.firstElementChild.children.length){
       first=note=null;continue;
     }
     if(note===context.outerHTML){
       first.before(' / ',label);
       cell.remove();
     }else{
       first=context;note=context.outerHTML;
     }
   }
 }
 // The matrix prints the exact capability and description immediately above
 // this block. Keep the claim when anything differs, even by one character.
 for(const cell of root.querySelectorAll('.report-matrix td:first-child')){
   const title=cell.querySelector(':scope > h3'),p=cell.querySelector(':scope > h3 + p');
   const box=cell.querySelector(':scope > .claim-evidence > .evidence-context');
   if(!title||!p||!box||p.children.length)continue;
   const label=box.firstChild,copy=label?.nextSibling,br=copy?.nextSibling;
   const heading=title.cloneNode(true);
   heading.querySelectorAll('.content-change').forEach(n=>n.remove());
   if(heading.children.length||label?.outerHTML!=='<strong>Claim:</strong>'||copy?.nodeType!==3||
      copy.textContent!==' '+heading.textContent+': '+p.textContent||
      br?.outerHTML!=='<br>'||br.nextSibling?.textContent!=='Applies to:')continue;
   label.remove();copy.remove();br.remove();
 }
 // Put decision columns beside the capability, with the supporting evidence
 // on a full-width row. Preserve each scope even across a page boundary.
 for(const first of root.querySelectorAll('.report-matrix > tbody > tr > td:first-child')){
   const claim=first.querySelector(':scope > .claim-evidence');
   const heading=first.querySelector(':scope > h3')?.cloneNode(true);
   if(!claim||!heading||first.parentElement.cells.length!==3)continue;
   heading.querySelectorAll('.content-change').forEach(n=>n.remove());
   const row=el('tr','paper-row'),cell=el('td','paper-detail');
   row.append(cell);cell.colSpan=3;
   cell.append(el('strong','paper-feature',heading.textContent+' · Evidence and deployment'));
   let n=claim;
   while(n){
     const next=n.nextSibling;
     cell.append(n);
     n=next;
   }
   first.parentElement.classList.add('paper-question');
   first.parentElement.after(row);
 }

 }
 // The whole rendered source entry is the key. It includes exact URL or local
 // reference, section, history link, dates, exceptions and claim-specific prose.
 const index=new Map();
 function exactStatus(li){
   const href=li.firstElementChild.getAttribute('href');
   if(!href)return null;
   let url=href;
   if(href[0]==='#'){
     if(!/^#(?:release|env)-source-\d+$/.test(href))return null;
     const rows=root.querySelectorAll(href+' > a[href]');
     if(rows.length!==1)return null;
     url=rows[0].getAttribute('href');
   }
   const d=sourceDetail(url);
   return d?.unavailable?null:d;
 }
 for(const li of root.querySelectorAll('.claim-evidence > .evidence-context > ul > li')){
   if(li.attributes.length||li.querySelector('[id],button,input,details')||
      !li.firstElementChild?.matches('a[href]')||
      ![...li.querySelectorAll(':scope > p > strong')].some(s=>s.textContent==='Supporting section:'))continue;
   const key=li.outerHTML;
   if(!index.has(key)){
     const status=exactStatus(li);
     // Keep unknown, ambiguous or inactive entries inline.
     if(!status||!['assigned','outside','unassigned'].includes(status.coverage))continue;
     index.set(key,{status,items:[]});
   }
   index.get(key).items.push(li);
 }
 const copies=[...index.values()].filter(({items})=>editions||items.length>1);
 if(!copies.length||root.querySelector('[id^="paper-source-"]')||
    copies.some((_,i)=>doc.getElementById('paper-source-'+(i+1))))return;
 const block=el('section','report-section paper-sources');
 const list=el('ul','paper-list');
 block.append(el('h2','','Source details by reference'),
   el('p','','Each S number identifies one source entry, including the supporting section, recorded date and any limits. Identical entries appear once. Review dates apply only to the recorded scope.'),list);
 const changes=[];
 copies.forEach(({items,status},i)=>{
   const label='S'+(i+1),id='paper-source-'+(i+1);
   const entry=items[0].cloneNode(true);
   const marker=el('strong','paper-label',label);
   marker.id=id;
   entry.prepend(marker,' · ');
   list.append(entry);
   for(const li of items){
     const source=li.firstElementChild;
     const ref=el('a','paper-pointer',label);
     ref.href='#'+id;
     ref.setAttribute('aria-label',label+' · '+source.textContent);
     const row=el('li','paper-use');
     row.append(ref);
     // Retain local risk cues. Do not borrow generic status prose from
     // the document appendix when this use has a narrower qualification.
     const flags=[...li.querySelectorAll('.health-badge')].map(n=>n.textContent);
     if(status.coverage==='outside')flags.push('Outside check plan');
     if(status.coverage==='unassigned')flags.push('No assigned review');
     if(status.holds.length)flags.push('Scoped hold');
     if(status.dateGap)flags.push('Review date unknown');
     if(li.textContent.includes('Separate source history'))flags.push('Separate source history');
     if(status.flags.includes('conflict'))flags.push('Needs reconciliation');
     const sourceRole=li.querySelector(':scope > .technical-source-role');
     if(sourceRole)flags.unshift(sourceRole.textContent);
     if(snapshot||!flags.length)flags.unshift(source.textContent);
     row.append(' · '+[...new Set(flags)].join(' · '));
     for(const n of li.querySelectorAll('.health-note,:scope > p')){
       if(n.textContent.includes('A separate SOC workflow')||n.textContent.includes('does not verify this selection'))row.append(n.cloneNode(true));
     }
     changes.push([li,row]);
   }
 });
 root.append(block);
 for(const [li,row]of changes)li.replaceWith(row);
 // A standalone file needs a one-to-one link back to every source record.
 if(snapshot){
   // Fold the repeated generic document caveat into one introduction.
   // Preserve any clause with distinct wording, markup or adjacent guidance.
   const notes=[...root.querySelectorAll('.claim-evidence > .evidence-context > p.evidence-note')].filter(
     n=>n.outerHTML==='<p class="evidence-note">Source review dates apply only to the recorded scope. A reviewed document does not verify every claim that cites it.</p>');
   if(notes.length>1){
     const banner=el('p','evidence-note',notes[0].textContent+' Follow an S number for the full entry. Return with your browser’s Back button.');
     const header=root.querySelector('.report-disclaimer');
     if(header){header.after(banner);for(const n of notes)n.remove()}
   }
   return;
 }
 // Share one status caption only for adjacent entries with the same wording.
 for(const ul of root.querySelectorAll('.claim-evidence > .evidence-context > ul')){
   let prev=null;
   for(const row of [...ul.children]){
     if(!row.matches('.paper-use')||row.childNodes.length!==2||row.lastChild.nodeType!==3){
       prev=null;continue;
     }
     if(prev && prev.lastChild.textContent===row.lastChild.textContent){
       prev.lastChild.before(', ',row.firstChild);row.remove();
     }else prev=row;
   }
 }
}
window.VersionCompassReports={decorate,selectionUrl,snapshotDocument,paper,clearSnapshot};
// Chromium can offset named destinations by the screen scroll position at
// print time. Use a single origin for native reports, including browser print.
// Keep the saved HTML path and the reader's selection and fragment untouched.
let printPosition=null,printGeneration=0;
if (typeof window.scrollTo==='function' && typeof window.addEventListener==='function'){
 const move=(left,top)=>window.scrollTo({left,top,behavior:'instant'});
 window.addEventListener('beforeprint',()=>{
   if(!document.querySelector('#release-report,main>.edition-report'))return;
   printGeneration++;
   printPosition??={x:window.scrollX,y:window.scrollY,url:location.href};
   move(0,0);
 },true);
 window.addEventListener('afterprint',()=>{
   const prior=printPosition;
   printPosition=null;
   if(!prior||location.href!==prior.url)return;
   move(prior.x,prior.y);
   // A pending smooth scroll may still deliver one frame after the dialog.
   // Yield to navigation, another print or any new user input.
   if(!window.requestAnimationFrame||!window.removeEventListener)return;
   const generation=printGeneration;
   let interrupted=false;
   const interrupt=()=>{interrupted=true};
   const inputs=['pointerdown','keydown','wheel','touchstart'];
   for(const event of inputs)window.addEventListener(event,interrupt,{capture:true,passive:true});
   window.requestAnimationFrame(()=>{
     for(const event of inputs)window.removeEventListener(event,interrupt,true);
     if(!interrupted&&generation===printGeneration&&location.href===prior.url&&
        (window.scrollX!==prior.x||window.scrollY!==prior.y))move(prior.x,prior.y);
   });
 });
}
// All save controls refer to one current snapshot. Never leave a retry link to
// a previous selection or a revoked blob in another toolbar.
let snapshot=null;
const printGuard=()=>document.getElementById('print-report')||document.getElementById('edition-print');
function clearSnapshot(){
 if(snapshot){
  snapshot.listeners.abort();
  snapshot.observer?.disconnect();
  URL.revokeObjectURL(snapshot.url);
  snapshot=null;
 }
 document.querySelectorAll('.snapshot-status').forEach(el=>el.replaceChildren());
}
function invalidateSnapshot(){
 if(snapshot)clearSnapshot();
}
function monitorSnapshot(url,guard){
 const listeners=new AbortController(),options={capture:true,signal:listeners.signal};
 snapshot={url,guard,listeners,href:location.href,revision:window.VersionCompassRevision?.id};
 // Some context and eligibility changes are deliberately absent from the URL.
 for(const event of ['input','change','reset'])document.addEventListener(event,invalidateSnapshot,options);
 for(const event of ['popstate','hashchange','pagehide'])window.addEventListener(event,invalidateSnapshot,options);
 window.navigation?.addEventListener?.('currententrychange',checkSnapshot,options);
 if(guard){
  snapshot.observer=new MutationObserver(checkSnapshot);
  snapshot.observer.observe(guard,{attributes:true,attributeFilter:['disabled']});
 }
}
function checkSnapshot(){
 if(snapshot&&(snapshot.href!==location.href||snapshot.revision!==window.VersionCompassRevision?.id||
    snapshot.guard!==printGuard()||snapshot.guard?.disabled))clearSnapshot();
}
function guardRetry(e){
 const link=e.target.closest?.('.snapshot-status a[download]');
 if(!link)return;
 checkSnapshot();
 if(!snapshot||link.href!==snapshot.url)e.preventDefault();
}
for(const event of ['click','auxclick','contextmenu'])document.addEventListener(event,guardRetry,true);
document.addEventListener('click',e=>{
 // Button-driven navigation can change history without a popstate event.
 checkSnapshot();
 const button=e.target.closest?.('[data-save-snapshot]');if(!button)return;
 const status=button.parentElement.querySelector('.snapshot-status');
 clearSnapshot();
 try{
  const guard=printGuard();
  if(button.disabled||guard?.disabled)throw Error('Resolve the selection warnings before saving a report.');
  const html=window.VersionCompassBuildSnapshot?.();if(!html)throw Error('No report is ready to save.');
  const date=new Date().toISOString(),content=snapshotDocument(html,window.VersionCompassSnapshotUrl?.()||location.href,date);
  const blob=new Blob([content],{type:'text/html;charset=utf-8'}),u=URL.createObjectURL(blob),a=document.createElement('a');
  monitorSnapshot(u,guard);
  a.href=u;a.download='versioncompass-'+(window.VersionCompassRevision?.id||'snapshot')+'-'+date.slice(0,10)+'.html';document.body.append(a);a.click();a.remove();
  status.textContent='Snapshot prepared. ';const retry=document.createElement('a');retry.href=u;retry.download=a.download;retry.textContent='Download HTML report';status.append(retry);
 }catch(error){clearSnapshot();status.textContent=error.message;}
});
}());
