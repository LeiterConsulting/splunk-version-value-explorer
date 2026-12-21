(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function decorate(html,sourceUrls,options={}){
 // A report is a preserved view, not an interactive copy of the screen.
 // Open nested history too: closed details otherwise disappear from native PDFs.
 html=html.replace(/<details\b([^>]*)>/g,(_tag,attrs)=>'<details'+attrs.replace(/\sopen(?:="[^"]*")?/g,'')+' open>')
  .replace(/<summary><span class="decision-expand-label">[\s\S]*?<\/summary>/g,'')
  .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g,'')
  .replace(/<span class="snapshot-status"[^>]*>[\s\S]*?<\/span>/g,'')
  .replace(/<input\b([^>]*\btype="date"[^>]*)>/g,(_tag,attrs)=>'<span class="report-filter-date">'+esc(attrs.match(/\bvalue="([^"]*)"/)?.[1]||'Not recorded')+'</span>');
 const relevant=(window.VersionCompassSources?.sources||[]).filter(r=>sourceUrls?sourceUrls.includes(r.url):html.includes(esc(r.url)));
 const dataset=window.VersionCompassContent;
 const provenance=dataset?.revision?' Dataset '+esc(dataset.revision)+' · Rules '+esc(dataset.engineRevision||'Not recorded')+' · Delivery '+esc(dataset.status)+'.':'';
 const rows=relevant.map(r=>'<li><a href="'+esc(r.url)+'">'+esc(r.title)+'</a> · Last verified '+esc(r.reviewedLabel||r.reviewed||'not recorded')+' · '+esc(r.status)+(r.verificationScope?' · '+esc(r.verificationScope):'')+'</li>');
 const heading='<h2>Verification dates for cited sources</h2><p>Dates apply only to recorded verification scope, not every dependent claim.</p>';
 // Prep11 opts in: WebKit ignores break-after avoidance, so keep the heading,
 // qualification and first actual source together in a normal block.
 const leadKind=options.sectionLeadKind==='advisor'?'advisor':'prep11';
 const verification=options.keepSectionLeads
  ?'<div class="'+leadKind+'-section-lead">'+heading+(rows.length?'<ul>'+rows[0]+'</ul>':'')+'</div>'+(rows.length>1?'<ul class="'+leadKind+'-source-continuation">'+rows.slice(1).join('')+'</ul>':'')
  :heading+'<ul>'+rows.join('')+'</ul>';
 return '<p class="report-revision"><strong>Content revision '+esc(window.VersionCompassRevision?.id||'Not recorded')+'</strong> · Publication '+esc(window.VersionCompassRevision?.publication||'Not recorded')+'.'+provenance+' Live links show evolving guidance; a saved snapshot preserves this report.</p>'+html+'<section class="report-section">'+verification+'</section>';
}
function snapshotDocument(html,url,captured){
 const revision=window.VersionCompassRevision?.id||'unknown';
 const cisco=document.documentElement.classList.contains('theme-cisco');
 const theme=cisco?'body{background:#05070e;color:#e9edf6}a{color:#8ed9ff}.report-revision,aside{background:#14213a}td,th{border-color:#526c91}':'';
 const parsed=new DOMParser().parseFromString(html,'text/html');
 parsed.querySelectorAll('script,iframe,object,embed,form,button,input,select,link,style,.technical-summary-action,.technical-summary-icon').forEach(el=>el.remove());
 parsed.querySelectorAll('*').forEach(el=>{for(const a of [...el.attributes])if(a.name.startsWith('on')||a.name==='srcdoc')el.removeAttribute(a.name);if(el.tagName==='DETAILS')el.open=true;});
 parsed.querySelectorAll('.evidence-context').forEach(el=>el.removeAttribute('hidden'));
 parsed.querySelectorAll('a[href]').forEach(a=>{try{const original=a.getAttribute('href');if(original.startsWith('#')&&parsed.getElementById(original.slice(1)))return;const u=new URL(original,url);if(!['https:','http:'].includes(u.protocol))a.removeAttribute('href');else a.href=u.href;}catch{a.removeAttribute('href');}});
 const soarStyles=parsed.querySelector('.soar-requirements')?'.technical-summary-copy{display:grid;gap:4px}.technical-summary-copy>span{font-size:14px;opacity:.85}.soar-path{display:flex;flex-wrap:wrap;gap:12px;list-style:none;padding:0}.soar-path li{display:flex;align-items:center;gap:12px}.soar-path li span{border:1px solid #718779;border-radius:6px;padding:6px 12px;font-weight:700}.soar-path b{font-weight:400}.soar-summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.soar-record{padding:16px 0;border-bottom:1px solid #718779;break-inside:avoid}.soar-meta,.soar-source-scope{font-size:14px;opacity:.85}.soar-outcome{font-weight:600}.soar-qualification{padding:12px;border-left:3px solid #ad6a20}.soar-source-list{list-style:none;padding:0}.soar-source-list li{margin-bottom:20px;break-inside:avoid}.soar-source-list p{font-size:14px;margin:5px 0}.soar-requirements caption{text-align:left;font-weight:600;margin-bottom:8px}.soar-requirements th,.soar-requirements td{overflow-wrap:anywhere}@media(max-width:700px){.soar-summary-grid{display:block}}@media print{'+(cisco?'@page{background:#05070e}body{background:#05070e!important;color:#e9edf6!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}a{color:#8ed9ff!important}aside,.report-revision{background:#14213a!important}':'body{background:white!important;color:#17243a!important}a{color:#165d3e!important}aside,.report-revision{background:#edf3ef!important}')+'.soar-meta,.soar-source-scope{font-size:8pt}.soar-record{padding:8pt 0}.soar-source-list p{font-size:8pt}}':'';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>Version Compass snapshot '+esc(revision)+'</title><style>body{font:16px/1.55 system-ui,sans-serif;color:#17243a;background:white;max-width:1100px;margin:30px auto;padding:0 24px}h1,h2,h3{line-height:1.2}h2{margin-top:28px}a{color:#125c40;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:14px}td,th{border:1px solid #aabdb3;padding:8px;text-align:left;vertical-align:top}details{margin:12px 0}summary{font-weight:600}.report-revision,aside{padding:12px;background:#edf3ef}.decision-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.content-change-popover,.decision-details>summary,.decision-compact{display:none}.edition-report{display:block!important}svg{max-width:24px}img{display:none}@media(max-width:700px){.decision-grid{display:block}table{font-size:12px}}@media print{body{margin:0;padding:0;font-size:10pt}h2,h3{break-after:avoid}tr{break-inside:avoid}}'+theme+soarStyles+'</style></head><body><aside><strong>Preserved report snapshot</strong><br>Captured '+esc(captured)+' · '+esc(revision)+'<br>This file does not update. Sources linked from it may change. <a href="'+esc(url)+'">Open current guidance for these selections</a></aside>'+parsed.body.innerHTML+'</body></html>';
}
window.VersionCompassReports={decorate,snapshotDocument};
let snapshotObjectUrl=null;
document.addEventListener('click',e=>{
 const button=e.target.closest?.('[data-save-snapshot]');if(!button)return;
 const status=button.parentElement.querySelector('.snapshot-status');
 try{
  const guard=document.getElementById('print-report')||document.getElementById('edition-print');
  if(guard?.disabled)throw Error('Resolve the selection warnings before saving a report.');
  const html=window.VersionCompassBuildSnapshot?.();if(!html)throw Error('No report is ready to save.');
  const date=new Date().toISOString(),content=snapshotDocument(html,location.href,date);
  if(snapshotObjectUrl)URL.revokeObjectURL(snapshotObjectUrl);
  const blob=new Blob([content],{type:'text/html;charset=utf-8'}),u=URL.createObjectURL(blob),a=document.createElement('a');snapshotObjectUrl=u;
  a.href=u;a.download='versioncompass-'+(window.VersionCompassRevision?.id||'snapshot')+'-'+date.slice(0,10)+'.html';document.body.append(a);a.click();a.remove();
  status.textContent='Snapshot prepared. ';const retry=document.createElement('a');retry.href=u;retry.download=a.download;retry.textContent='Download HTML report';status.append(retry);
 }catch(error){status.textContent=error.message;}
});
}());
