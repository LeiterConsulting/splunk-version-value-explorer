/* Sources stay beside claims; one shared dialog holds verification context. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;'}[c]));
// A missing dependency cannot silently erase the warning beside a citation.
// Keep only the number of uses, never an old decision or a visitor selection.
const registeredUses=new Map(Object.entries(window.VersionCompassSources?.health?.entries||{}).map(
 ([url,item])=>[url,item?.usage?.length||0]));
window.VersionCompassAnswers?.bindSources?.();
function html({claim,scope,urls=[],qualification='',technicalRecord,recordChecked,citations=[],selection,sourceBeside=false}){
 // The checked date for a document or availability record is never proof
 // of a generated route. Accept only the matching, dated technical row.
 const r=technicalRecord;
 const trail=r&&window.VersionCompassTechnical?.context(r,scope,claim,urls,qualification,selection);
 const verified=trail?.verified||null;
 if(r){
   urls=trail?.refs.map(ref=>ref.url)||[];
   if(!urls.length){
     claim='Technical guidance withheld';
     qualification='Keep this step on hold until the evidence is confirmed.';
   }
 }
 if(trail?.note)qualification=trail.refs.length?[qualification,trail.note].filter(Boolean).join(' '):trail.note;
 const health=window.VersionCompassHealth;
 const sourceStore=window.VersionCompassSources;
 const records=Array.isArray(sourceStore?.sources)?sourceStore.sources:[];
 const pinned=!!window.VersionCompassRevision;
 let incomplete=false,attention;
 const unique=[...new Set(urls.filter(Boolean))];
 const links=unique.map(url=>{
  const r=records.find(item=>item?.url===url),href=window.VersionCompassTheme?.href('?view=about&source_search='+encodeURIComponent(url)+'#sources-title')||'?view=about&source_search='+encodeURIComponent(url)+'#sources-title';
  const citation=citations.find(c=>c.url===url);
  const use=window.VersionCompassAnswers?.citation?.(url,selection);
  let d;
  const api=window.VersionCompassAnswers;
  try{d=api?.sourceDetail?api.sourceDetail(url):health?.describe?.(url);}catch{}
  const uses=registeredUses.get(url);
  function unavailable(){
   incomplete=true;
   const history=d?.unavailable?d:api?.unavailableHealth?.(url);
   const notes=history?.descriptions||['Check this source before relying on the claim.'];
   const review=r?.reviewedLabel||r?.reviewed;
   return '<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(citation?.title||r?.title||'Official source')+'</a> · <strong>Source health unavailable</strong>'+
     (review?' · Recorded review '+esc(review):'')+notes.map(note=>'<p>'+esc(note)+'</p>').join('')+
     '<a href="'+esc(href)+'">Source history & usage</a></li>';
  }
  if(d?.unavailable||pinned&&(!r||!d||typeof health?.badges!=='function'||typeof health?.detail!=='function'||
      (uses>0&&d.usage?.length!==uses)))return unavailable();
  if(d?.attention&&!attention)attention=d;
  let detail=d;
  // Keep all document-level flags and deadlines. An unrelated workflow's
  // thresholds must not be presented as conditions of the named capability.
  if(d && citation?.separateWorkflow){
   const separate=d.usage.filter(u=>u.scope===citation.separateWorkflow && u.family==='ai-es-soc' &&
     u.finding==='conflict' && u.note?.includes('Triage and Autonomous Response'));
   const descriptions=d.descriptions.map(line=>
     separate.some(u=>u.note===line) && !d.usage.some(u=>!separate.includes(u) && u.note===line)
       ? 'A separate SOC workflow on this page has conflicting prerequisites. Its version thresholds do not apply to Detection Builder.' : line);
   detail={...d,descriptions};
  }
  const record=d?.dateGap&&!use?.historyOnly?'<strong>'+esc(d.dateGap)+'</strong>':
    '<strong>'+(use?.historyOnly?'Separate source history':d?.reviewHistory?'Recorded review':'Source last verified')+':</strong> '+esc(r?.reviewed||'Not recorded')+' · '+esc(r?.status||'Review date unknown');
  let state;
  try{state=d?.concise?' · '+esc(d.descriptions[0]):d?'<div class="health-context">'+health.badges(d)+health.detail(detail)+'</div>':'';}
  catch{return unavailable();}
  const role=trail?.refs.filter(ref=>ref.url===url).map(ref=>window.VersionCompassTechnical.labels[ref.role]).join(' · ');
  return '<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(citation?.title||r?.title||'Official source')+'</a>'+(role?' · <strong class="technical-source-role">'+esc(role)+'</strong>':'')+'<br>'+record+state+
  '<p><strong>Supporting section:</strong> '+esc(citation?.section||use?.section||r?.section||'Exact section not yet recorded; open the cited document.')+'</p>'+
  (use?.historyOnly?'<p>'+esc(use.qualification)+'</p>':r?.verificationScope?'<p><strong>'+(d?.reviewHistory?'Historical scope':'Verification scope')+':</strong> '+esc(r.verificationScope)+'</p>':'')+
  (r?.reason?'<p>'+esc(r.reason)+'</p>':'')+'<a href="'+esc(href)+'">Source history & usage</a>'+
  (d?'<span class="health-feedback" data-public-source="'+esc(url)+'"></span>':'')+'</li>';
 }).join('');
 const primary=unique[0];
 const warning=incomplete?{labels:['Source health unavailable']}:attention;
 return '<div class="claim-evidence">'+(primary&&!sourceBeside?'<a class="claim-source" href="'+esc(primary)+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':'')+
 (warning?'<span class="health-indicator">'+esc(warning.labels[0])+'</span>':'')+
 '<button type="button" class="evidence-trigger" data-evidence-trigger aria-label="Source context for '+esc(claim)+'">Context</button>'+
 '<div class="evidence-context" hidden><strong>Claim:</strong> '+esc(claim)+'<br><strong>Applies to:</strong> '+esc(scope)+'<br><strong>Claim last verified:</strong> '+esc(verified||'Not separately recorded')+
 (recordChecked?'<br><strong>Availability record checked:</strong> '+esc(recordChecked):'')+
 (qualification?'<p><strong>Qualification:</strong> '+esc(qualification)+'</p>':'')+'<ul>'+links+'</ul><p class="evidence-note">Source review dates apply only to the recorded scope. A reviewed document does not verify every claim that cites it.</p></div></div>';
}
document.addEventListener('click',event=>{
 const trigger=event.target.closest?.('[data-evidence-trigger]');if(!trigger)return;
 const context=trigger.parentElement.querySelector('.evidence-context');if(!context)return;
 let dialog=document.getElementById('evidence-dialog');
 if(!dialog){dialog=document.createElement('dialog');dialog.id='evidence-dialog';dialog.className='evidence-dialog';dialog.setAttribute('aria-labelledby','evidence-context-title');dialog.innerHTML='<div class="evidence-dialog-head"><h2 id="evidence-context-title">Source context</h2><button type="button" aria-label="Close source context">Close</button></div><div class="evidence-dialog-body"></div>';document.body.append(dialog);dialog.querySelector('button').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});}
 dialog.querySelector('.evidence-dialog-body').innerHTML=context.innerHTML;
 dialog.querySelectorAll('[data-public-source]').forEach(node=>{
  let actions;
  try{actions=window.VersionCompassHealth?.links?.(node.dataset.publicSource);}catch{actions='';}
  if(actions)node.innerHTML='GitHub drafts are public when submitted. Omit private details.'+actions;
 });
 dialog.showModal();dialog.querySelector('button').focus();
});
window.VersionCompassEvidence={html};
}());
