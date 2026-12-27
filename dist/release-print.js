/* Print presentation of the existing, validated route view; no duplicate facts. */
(function () {
  'use strict';
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Remove only repeated text inside one report section.
 * One complete warning stays in its original slot next to the citation.
 * Keep each blocker, decision, scope, date and source independently readable. */
function lessRepetition(source) {
  const record={notice:0,claim:0,takeaway:0};
  const unchanged=()=>({html:source,record});
  if(typeof DOMParser==='undefined'||!source.includes('compatibility-copy'))return unchanged();
  const doc=new DOMParser().parseFromString(source,'text/html');
  const hits=doc.querySelectorAll('.report-section > .compatibility-copy');
  if(hits.length!==1)return unchanged();
  const panel=hits[0],section=panel.parentElement;
  const heading=panel.querySelector(':scope > strong'),body=panel.querySelector(':scope > span');
  const citation=panel.querySelector(':scope > .claim-evidence > a.report-citations');
  if(!heading||!body||!citation||body.children.length||heading.children.length)return unchanged();
  const title=heading.textContent,detail=body.textContent;
  if(!title||!detail||!citation.hash)return unchanged();
  const exact=title+'. '+detail;
  const list=section.querySelector(':scope > strong + ul');
  const notice=list?.previousElementSibling;
  const rows=Array.from(list?.children||[]).filter(li=>li.tagName==='LI'&&!li.attributes.length&&
    !li.children.length&&li.textContent===exact);
  if(rows.length===1&&notice.textContent==='Shared-link context'&&!notice.attributes.length&&!notice.children.length&&
     !list.attributes.length&&section.firstElementChild?.nextElementSibling===notice){
    rows[0].remove();record.notice=1;
    if(!list.children.length&&!list.textContent.trim()){list.remove();notice.remove()}
  }
  const evidence=panel.querySelector(':scope > .claim-evidence > .evidence-context');
  const label=evidence?.firstChild,copy=label?.nextSibling,br=copy?.nextSibling;
  if(label?.tagName==='STRONG'&&label.outerHTML==='<strong>Claim:</strong>'&&copy?.nodeType===3&&
     copy.textContent===' '+title+': '+detail&&br?.outerHTML==='<br>'&&br.nextSibling?.textContent==='Applies to:'){
    label.remove();copy.remove();br.remove();record.claim=1;
  }
  for(const block of section.querySelectorAll('.decision-grid > div')){
    const h=block.querySelector(':scope > h3'),p=h?.nextElementSibling,ref=p?.nextElementSibling;
    if(h?.textContent==='What must happen first'&&p?.tagName==='P'&&!p.children.length&&
       p.textContent===exact&&ref?.matches('a.report-citations')&&ref.getAttribute('href')===citation.getAttribute('href')){
      p.textContent=title+'.';record.takeaway++;
    }
  }
  return {html:Object.values(record).some(Boolean)?doc.body.innerHTML:source,record};
}
  window.VersionCompassReleasePrint = { build(document, url) {
    // The PDF and the saved report body share the snapshot's privacy boundary.
    url=window.VersionCompassReports?.selectionUrl?.(url)||'/';
    // A same-page URL ending in a fragment becomes a PDF destination in
    // Chromium. Make the return link external while retaining the exact
    // section and every selection. Move only the unique product parameter.
    if (url.includes('#') && url.includes('?')) {
      const [route, ...fragment] = url.split('#');
      const start = route.indexOf('?') + 1;
      const fields = route.slice(start).split('&');
      const product = fields.findIndex(f=>f.startsWith('product='));
      if (start && product!==-1 && fields.filter(f=>f.startsWith('product=')).length===1) {
        const [field] = fields.splice(product,1);
        if(product===0)fields.push(field);else fields.unshift(field);
        url=route.slice(0,start)+fields.join('&')+'#'+fragment.join('#');
      }
    }
    const sources = [], sourceMap = new Map();
    const html = id => { const el=document.getElementById(id); return el ? (el.innerHTML || esc(el.textContent || '')) : ''; };
    const text = id => esc(document.getElementById(id)?.textContent || '');
    function cite(fragment) {
      // Keep only named report targets. The live controls still own the
      // original IDs while printing. A hidden control is not a PDF destination.
      // The report places the status at the actual numbered destination.
      return fragment.replace(/<span class="vc-review-label"> · Needs reconciliation<\/span>/g,'').replace(/\s(id|aria-labelledby|aria-describedby)="([^"]*)"/g,(_,attr,id)=>
        attr==='id'&&['required-checks','decision-questions'].includes(id)?' id="report-'+id+'"':'')
      .replace(/<a\b([^>]*?)href="(https?:\/\/[^" ]+)"([^>]*)>([\s\S]*?)<\/a>/g,(_all,_a,href,_b,label)=>{
        let n=sourceMap.get(href);if(!n){n=sources.length+1;sourceMap.set(href,n);sources.push({href,label:label.replace(/<[^>]*>/g,'').replace(/[↗→]/g,'').trim()});}
        return '<a class="report-citations" href="#release-source-'+n+'">'+label+' ['+n+']</a>';
      });
    }
    const section=(title,body,intro='',id='')=>body?'<section class="report-section"><h2'+(id?' id="report-'+id+'"':'')+'>'+title+'</h2>'+(intro?'<p>'+intro+'</p>':'')+cite(body)+'</section>':'';
    let body='<header class="report-title"><p>VERSION COMPASS / RELEASE GUIDE</p><h1>'+text('print-title')+'</h1><p>'+text('print-subtitle')+'</p></header><p class="report-disclaimer">Independent public-source report. Not an official Cisco or Splunk publication.</p><p>This report includes all curated benefits and technical details for the selected route. Numbered citations refer to the source directory.</p><p class="report-online"><a href="'+esc(url)+'">Open current guidance for these selections</a></p>';
    body+=section('Route assessment',html('print-link-notice')+html('compatibility-gate')+html('route-takeaway'),'','compatibility-gate');
    const envState=window.VersionCompassPage?.getSelection();
    if(envState&&window.VersionCompassEnvironment)body+=section('Cloud environment',window.VersionCompassEnvironment.body(envState,true),'','environment-overview');
    body+=section('Support lifecycle',html('lifecycle-content'));
    body+=section(text('path-title')||'Selected path','<div class="report-path">'+html('path-line')+'</div><p>'+html('path-caption')+'</p>'+html('path-evidence'),text('path-intro'),'path-title');
    if(!document.getElementById('migration-approaches').hidden)body+=section('Migration approaches',html('approach-grid')+'<p>Choose an approach with your account team or delivery partner after discovery; this guide does not collect enough environment detail to prescribe one.</p>'+html('source-actions'));
    body+=section(text('value-title')||'Capabilities and benefits',html('benefit-grid'),text('value-intro'),'value-title');
    body+=section(text('technical-title')||'Technical changes',html('technical-content'),text('technical-intro').replace('A collapsed, route-specific view','A route-specific view'),'technical-title');
    body+=section(text('breaking-title')||'Potential breaking changes',html('breaking-list'),text('breaking-intro'),'breaking-title');
    body+=section(text('readiness-title')||'Readiness',html('readiness-list'),text('readiness-intro'),'readiness-title');
    body+=section('Further official guidance',html('source-actions'));
    body+='<section class="report-section report-references"><h2>Public sources</h2><p>Sources are listed once in order of first citation. Consult the linked documentation for full requirements and environment-specific applicability.</p><ol>'+sources.map((s,i)=>'<li id="release-source-'+(i+1)+'"><strong>'+s.label+'</strong><br><a href="'+s.href+'">'+s.href+'</a></li>').join('')+'</ol></section>';
    const destinations=new Set(Array.from(body.matchAll(/\sid="(report-[a-z-]+)"/g),m=>m[1]));
    body=body.replace(/\shref="#([a-z-]+)"/g,(attr,id)=>destinations.has('report-'+id)?' href="#report-'+id+'"':attr);
    if(envState?.platform==='enterprise'&&['es','itsi'].includes(envState.product))body=lessRepetition(body).html;
    return window.VersionCompassReports?.decorate(body,undefined,{selection:envState})||body;
  }};
}());
