(function(){
'use strict';
const a=window.VersionCompassExactReleases,v=window.VersionCompassExactView,d=window.SPLUNK_DATA.guidance,g=d.exactReleases,parsed=a.read(location.search,g),s=parsed.state,esc=a.esc,main=document.querySelector('main');
document.body.classList.add('editions-preview','exact-view');document.title='Version Compass | Compare exact releases';document.querySelector('.skip-link').href='#exact-selection';
const options=(rows,current)=>rows.map(([id,label])=>'<option value="'+esc(id)+'"'+(id===current?' selected':'')+'>'+esc(label)+'</option>').join('');
main.innerHTML='<section class="hero"><p class="eyebrow">EXACT RELEASES · LIMITED COVERAGE</p><h1 id="exact-title">Compare exact releases</h1><div id="exact-finding" aria-live="polite"></div><div class="report-actions"><button type="button" id="copy-link">Copy link</button><button type="button" id="print-report">Print / PDF</button><span id="share-status" role="status"></span></div></section><section id="exact-selection" class="exact-section"><h2>Select exact releases</h2><div class="exact-controls"><label>Component<select id="exact-component">'+options([['enterprise','Splunk Enterprise'],['universal-forwarder','Universal Forwarder']],s.component)+'</select></label><label>From<select id="exact-from"></select></label><label>Target<select id="exact-to"></select></label><label>Evidence as of<input id="exact-date" type="date" value="'+esc(s.asOf)+'"></label></div><p>Only assessed catalog entries can be selected. A four-component version retains its full identity. Unlisted versions are never rounded.</p><details><summary>What this pilot covers</summary><p>'+esc(g.boundary)+'</p></details></section><aside id="exact-warning" class="exact-warning" role="alert" hidden></aside><div id="exact-content"><section class="exact-section exact-decision" aria-labelledby="exact-decision-title"><h2 id="exact-decision-title">At a glance</h2><div id="exact-decision" aria-live="polite"></div></section><section id="exact-examples" class="exact-section"><h2>Explore the bounded evidence</h2><p id="exact-example-links"></p></section><section id="exact-results" class="exact-section"><p class="kicker">01 / ENDPOINT STATES</p><h2>Net differences at target</h2><p>Unknown is distinct from unavailable. Conflicting sources remain visible; stale evidence retains its original date.</p><div id="exact-cards"></div></section><section id="exact-timeline" class="exact-section"><p class="kicker">02 / RELEASE HISTORY</p><h2>Release timeline</h2><div id="exact-events"></div></section><section id="exact-route" class="exact-section"><p class="kicker">03 / UPGRADE ROUTE</p><h2>Changes encountered on an upgrade route</h2><p id="exact-path"></p><p>A regression can be encountered on an installed route and fixed at the target. Endpoint differences and route changes answer different questions.</p></section><section id="exact-corrections" class="exact-section"><h2>Documentation corrections</h2><ul id="exact-documentation"></ul><p>Documentation corrections are scoped to the selected component and endpoint branches. They are assessed separately from software changes and do not renew verification dates.</p></section><section id="exact-sources" class="exact-section"><h2>Sources and bounded coverage</h2><div id="exact-directory"></div><p>Only the named public sections were assessed. Coverage is limited to this assessed set and the listed review dates. No broader historical coverage is promised.</p></section></div><div id="exact-report-slot"></div>';
const get=id=>document.getElementById(id);let result=null;
function selectors(){const rows=g.releases.filter(r=>r.component===s.component).map(r=>[r.version,r.version]);for(const field of ['from','to']){const values=rows.some(([id])=>id===s[field])?rows:[[s[field],s[field]+' (outside pilot)'],...rows];get('exact-'+field).innerHTML=options(values,s[field]);}}
let shareGeneration=0;
function headline(r){
 const title=get('exact-title'),finding=get('exact-finding');
 if(!r){
  title.textContent='Check your selection';
  finding.innerHTML='<a href="#exact-warning">Review the invalid selection ↓</a>';
  return;
 }
 const uf=r.to.release.component==='universal-forwarder';
 title.textContent=(uf?'UF ':'Enterprise ')+r.from.release.version+' → '+r.to.release.version;
 const row=uf&&r.rows.find(item=>item.entity==='uf-useack-default');
 const match=row&&row.net==='same assessed state'&&[row.from,row.to].every(endpoint=>
  endpoint.claims.some(c=>c.entity===row.entity&&c.assessment.status==='supported'&&c.state==='disabled-by-default'&&c.brief));
 const stale=r.rows.some(item=>item.from.freshness==='stale'||item.to.freshness==='stale');
 const compared=r.rows.some(item=>['different assessed state','same assessed state'].includes(item.net));
 const limit=(r.path.status==='unknown'?' · Exact path unverified':'')+(stale?' · Review overdue':'');
 const count=r.rows.filter(row=>row.net==='different assessed state').length;
 const summary=!compared?'No topic is assessed for both builds at this cutoff. Do not infer that they match.':
  match?'Both specifications default useACK to false. Check effective settings separately.':
  count?count+' documented difference'+(count===1?'':'s')+' across the assessed topics.':'No documented difference across the assessed topics. Gaps remain possible.';
 finding.innerHTML='<p>Evidence through '+esc(r.to.asOf)+limit+'</p><strong>'+(stale?'Retained findings only. ':'')+esc(summary)+'</strong>'+
  (match?'<a href="#exact-defaults">See useACK limits and sources ↓</a>':'<a href="#exact-decision">See findings and limits ↓</a>');
}
function render(initial=false){
 shareGeneration++;
 get('share-status').textContent='';
 let errors=initial?[...parsed.errors]:[];try{if(!errors.length)result=a.compare(g,d.sources,a.input(s));}catch(e){errors.push(e.message);}const invalid=!!errors.length;get('exact-warning').hidden=!invalid;get('exact-content').hidden=invalid;get('print-report').disabled=invalid;get('copy-link').disabled=invalid;get('exact-report-slot').innerHTML='';if(invalid){result=null;headline(null);get('exact-warning').innerHTML='<h2>This exact-release link needs correction</h2><p>'+errors.map(esc).join('<br>')+'</p><p>Original input: <code>'+esc(location.search)+'</code></p><p>No substitute comparison has been produced.</p><p>Correct this pair before choosing a separate release-line comparison.</p><a href="/?view=exact-releases">Open a fresh exact-release comparison</a>';return;}
 headline(result);
 // Examples must preserve the same evidence cutoff. Never disclose a later finding in a link title.
 const pairs=[['9.4.15','9.4.16'],['9.4.0','10.4.0'],['10.4.2','10.4.3','universal-forwarder'],['10.6.0.5','10.6.1.1','universal-forwarder'],['9.4.2','9.4.8']];
 get('exact-example-links').innerHTML=pairs.map(([from,to,component='enterprise'])=>{
   const label=(component==='enterprise'?'Enterprise ':'UF ')+from+' to '+to;
   return '<a href="'+esc(a.url({...s,from,to,component}))+'">'+esc(label)+'</a>';
 }).join(' · ');
 get('exact-directory').innerHTML=v.directory(result.to.asOf);
 get('exact-decision').innerHTML=v.decision(result,{theme:s.theme});get('exact-cards').innerHTML=v.cards(result);get('exact-events').innerHTML=v.timeline(result);get('exact-path').textContent=result.path.reason;get('exact-documentation').innerHTML=v.corrections(result);get('exact-report-slot').innerHTML=v.report(result,s.theme);if(!initial)history.replaceState(null,'',a.url(s)+location.hash);
}
// Back must retain the original UTC cutoff even if a default comparison
// was opened without a date. Never forward invalid controls or stale choices.
get('exact-decision').addEventListener('click',event=>{
 const link=event.target.closest('[data-line-receiver]');
 if(!link)return;
 if(!result||!link.isConnected||s.component!=='universal-forwarder')return;
 const guide=link.closest('#exact-line-choice')?.dataset.guide;
 const receiver=link.dataset.lineReceiver;
 if(guide!==v.releaseLineLink(s.component,s.theme)||!['10.4','10.5'].includes(receiver))return;
 const route=new URL(guide,location.origin);
 // Separate example with specified sender lines, destination and receiver.
 // The fragment stays client-side and never changes the receiver checks.
 for(const [key,value] of Object.entries({from:'9.4',to:'10.4',topology:'direct',destination:'cloud',receiver})){
  route.searchParams.set(key,value);
 }
 route.hash='vc-uf-return='+[s.from,s.to,s.asOf].join('~');
 history.replaceState(history.state,'',a.url(s)+location.hash);
 location.assign(route.href);
});
selectors();render(true);
for(const field of ['from','to','date'])get('exact-'+field).addEventListener('change',e=>{s[field==='date'?'asOf':field]=e.target.value;render();});
get('exact-component').addEventListener('change',e=>{s.component=e.target.value;s.from=s.component==='enterprise'?'9.4.15':'10.4.2';s.to=s.component==='enterprise'?'10.4.4':'10.4.3';selectors();render();});
get('print-report').addEventListener('click',()=>{if(result)window.print();});
// Pin both endpoints and the evidence cutoff even on a first visit without
// explicit parameters. A clipboard denial must preserve the identical link.
const comparisonUrl=()=>new URL(a.url(s)+location.hash,location.origin).href;
get('copy-link').addEventListener('click',async()=>{
 if(!result)return;
 const target=comparisonUrl(),generation=++shareGeneration;
 try{
  await navigator.clipboard.writeText(target);
  if(generation===shareGeneration)get('share-status').textContent='Link copied.';
 }catch{
  if(generation===shareGeneration)get('share-status').textContent=target;
 }
});
window.VersionCompassSnapshotUrl=comparisonUrl;
window.VersionCompassBuildSnapshot=()=>{if(!result)throw Error('Correct the exact-release selection before exporting');return v.report(result,s.theme);};
}());
