(function(root){
'use strict';
const a=root.VersionCompassExactReleases,esc=a.esc;
function data(){return root.SPLUNK_DATA.guidance;}
function refs(ids){return ids.map(id=>'<a href="'+esc(data().sources[id].url)+'" target="_blank" rel="noopener noreferrer">'+esc(a.publicSource(id,data().sources[id]).title)+'</a>').join(' · ');}
function evidence(row){return '<p>'+esc(row.explanation)+'</p>'+(row.claims.length?row.claims.map(c=>'<div class="exact-evidence"><p><strong>'+esc(c.state)+'</strong> — '+esc(c.text)+'</p><p>'+esc(c.qualification)+'</p><p>Claim '+esc(c.id)+' · Assessed '+esc(c.assessment.date)+' · Verification basis '+esc(c.assessment.verificationDate)+' · '+esc(c.assessment.status)+'</p><p>Scope: '+esc(c.scope.product)+' / '+esc(c.scope.component)+' / '+esc(c.scope.branch)+' / '+esc(c.scope.versions?.join(', ')||c.scope.from+' through '+c.scope.through)+'</p><p>Section: '+esc(c.assessment.section)+' · '+refs(c.assessment.src)+'</p></div>').join(''):'<p>Evidence needed: an assessed public claim for this component, branch and release.</p>');}
const state=row=>row.status.replace(/-/g,' ');
function label(row){return row.status==='unknown'?'No exact evidence':state(row);}
function releaseLineLink(component,theme=''){
 const query=component==='universal-forwarder'?'product=forwarders&type=uf':'product=platform&platform=enterprise';
 return '/?'+query+(theme==='cisco'?'&theme=cisco':'');
}
// Screen only. Use the evaluator's cutoff-filtered claims, never current source metadata.
function exactSummary(r){
 const title=(r.to.release.component==='universal-forwarder'?'UF ':'Enterprise ')+
   r.from.release.version+' → '+r.to.release.version;
 const row=r.rows.find(item=>item.entity==='uf-useack-default');
 const items=row?[...row.from.claims,...row.to.claims].filter(c=>c.entity===row.entity && c.assessment.status==='supported' && c.brief):[];
 const notes=[...new Set(items.map(c=>c.qualification).filter(Boolean))];
 const sources=[...new Set(items.flatMap(c=>c.assessment.src))];
 const summaries=items.map(c=>'<p>'+esc(c.brief)+' <small>Assessed '+esc(c.assessment.date)+'</small></p>').join('');
 return '<div class="exact-pair"><strong>'+esc(title)+'</strong><span>Evidence through '+esc(r.to.asOf)+'</span></div>'+
  (r.path.status==='unknown'?'<div class="vc21-note warning"><h3>Exact upgrade path unverified</h3><p>Check the target upgrade instructions and the exact builds separately. The comparison covers only the catalog topics below.</p></div>':'')+
  (items.length?'<div class="vc21-exact-limits" id="exact-defaults"><h3>'+esc(row.title)+'</h3>'+summaries+
    notes.map(note=>'<p>'+esc(note)+'</p>').join('')+'<p class="exact-refs">'+refs(sources)+'</p></div>':'');
}
function separateGuide(r,theme){
 const component=r.to.release.component;
 if(component!=='universal-forwarder')return '<p><a href="'+esc(releaseLineLink(component,theme))+'">Open the broader release-line guide</a> for a separate comparison. Choose your own release lines there. Its initial selections are independent of these exact builds.</p>';
 // A component-specific destination, never an inferred patch-to-line mapping.
 // Create the new comparison only after a reader selects an example.
 return '<details id="exact-line-choice" data-guide="'+esc(releaseLineLink(component,theme))+'"><summary>Choose a separate Forwarder comparison</summary>'+
  '<p>The release-line guide cannot check a same-line patch change. Start a separate UF 9.4 → 10.4 example, then adjust the sender and receiver there. That guide uses its own evidence dates. Return here to keep this exact pair and cutoff.</p>'+
  '<div class="exact-line-links">'+['10.4','10.5'].map(receiver=>'<button type="button" data-line-receiver="'+receiver+'">Check direct to Cloud '+receiver+' →</button>').join('')+'</div></details>';
}
function decision(r,{theme='',includeGuide=true}={}){
 const changed=r.rows.filter(row=>row.net==='different assessed state');
 const stable=r.rows.filter(row=>row.net==='same assessed state');
 const unresolved=r.rows.filter(row=>row.net==='exact difference not established'&&(row.from.status!=='unknown'||row.to.status!=='unknown'));
 const missing=r.rows.length-changed.length-stable.length-unresolved.length;
 const stale=r.rows.some(row=>row.from.freshness==='stale'||row.to.freshness==='stale');
 const outcome=changed.length===1?'1 documented difference':changed.length+' documented differences';
 const summary=changed.length?'<ul>'+changed.map(row=>{
   const claims=[...row.from.claims,...row.to.claims];
   const links=[...new Set(claims.flatMap(c=>c.assessment.src))];
   const qualifications=[...new Set(claims.map(c=>c.qualification).filter(Boolean))];
   return '<li><strong>'+esc(row.title)+'</strong>: '+esc(label(row.from))+' → '+esc(label(row.to))+
     (qualifications.length?'<p>'+qualifications.map(esc).join(' ')+'</p>':'')+'<p>Evidence: '+refs(links)+'</p></li>';
 }).join('')+'</ul>':'<p>No difference was established by evidence for both releases. That does not mean the releases are identical.</p>';
 // Scope limits remain visible even when values match or one side lacks evidence.
 const cautions=r.rows.filter(row=>!changed.includes(row)).map(row=>{
   const items=[...row.from.claims,...row.to.claims].filter(c=>c.assessment.status==='supported' && c.qualification &&
     (c.id.startsWith('kvstore-startup-migration-10.6.') || ['html-deprecated','filter-before','uf-fixed'].includes(c.id)));
   if(!items.length)return '';
   const notes=[...new Set(items.map(c=>c.qualification))], links=[...new Set(items.flatMap(c=>c.assessment.src))];
   return '<p><strong>'+esc(row.title)+'</strong> · '+notes.map(esc).join(' ')+' '+refs(links)+'</p>';
 }).join('');
 const gaps=unresolved.length?'<p><strong>Not settled for both releases:</strong> '+unresolved.map(row=>esc(row.title)+' ('+esc(label(row.from))+' → '+esc(label(row.to))+')').join('; ')+'.</p>':'';
 return (includeGuide?exactSummary(r):'')+'<p><strong>'+outcome+'</strong> · '+stable.length+' matching assessed '+(stable.length===1?'state':'states')+' · '+(unresolved.length+missing)+' unresolved '+(unresolved.length+missing===1?'topic':'topics')+'.</p>'+summary+cautions+gaps+
  (missing?'<p>'+missing+' '+(missing===1?'catalog topic has':'catalog topics have')+' no exact evidence for either release.</p>':'')+
  (stale?'<p><strong>Review overdue:</strong> Some cited evidence is outside its review window. Treat it as a retained finding, not current upgrade clearance.</p>':'')+
  '<p><strong>Upgrade path:</strong> '+(r.path.status==='unknown'?'Not verified for this exact pair.':esc(r.path.reason))+' This compares only the catalog topics shown, not every change.</p>'+
  (includeGuide?separateGuide(r,theme):'');
}
function specificationBrief(row){
 const claims=[...row.from.claims,...row.to.claims].filter(c=>c.entity==='uf-useack-default'&&c.brief);
 return claims.length?'<p>'+claims.map(c=>esc(c.brief)).join(' ')+'</p><p>'+esc(claims[0].assessment.reason)+'</p>':'';
}
function cards(r,print=false){return r.rows.map(row=>'<article class="exact-card"><h3>'+esc(row.title)+'</h3><p class="exact-states"><span>From '+esc(r.from.release.version)+'<strong>'+esc(row.from.status)+'</strong><small>'+esc(row.from.freshness)+'</small></span><span>Target '+esc(r.to.release.version)+'<strong>'+esc(row.to.status)+'</strong><small>'+esc(row.to.freshness)+'</small></span></p><p>'+esc(row.net)+'.'+(row.net==='same assessed state'?' A matching state does not prove identical software or complete evidence.':'')+'</p>'+specificationBrief(row)+(print?'<h4>Why the source state applies</h4>'+evidence(row.from)+'<h4>Why the target state applies</h4>'+evidence(row.to):'<details><summary>Why these findings apply</summary><h4>Source release</h4>'+evidence(row.from)+'<h4>Target release</h4>'+evidence(row.to)+'</details>')+'</article>').join('');}
function event(e,asOf){
 const g=data().exactReleases,r=g.releases.find(r=>r.id===e.release),claims=a.eventClaims(g,e,asOf);
 if(!claims.length)return '';
 const complete=e.complete!==false&&claims.length===e.claims.length;
 return '<li><strong>'+esc(r.version)+' / '+esc(r.component)+' · '+esc(e.type)+'</strong>'+claims.map(c=>'<p>'+esc(c.text)+'</p>'+(c.qualification?'<p>'+esc(c.qualification)+'</p>':'')+'<p>Claim '+esc(c.id)+' · Assessed '+esc(c.assessment.date)+' · Section: '+esc(c.assessment.section)+' · '+refs(c.assessment.src)+'</p>').join('')+(e.type==='backport'?'<p>'+esc(e.relationshipQualification)+'</p>':'')+(complete&&e.detail?'<p>'+esc(e.detail)+'</p>':'')+(!complete?'<p>Some event claims are not supported at the selected evidence date. Their assessment history remains in the catalog.</p>':'')+'</li>';
}
function timeline(r){const rows=r.intervalEvents.map(e=>event(e,r.to.asOf)).filter(Boolean);return '<p>The following catalog events fall within the selected version interval. Branch version order is separate from publication dates. These entries are not installed hops.</p><ol class="exact-timeline">'+(rows.length?rows.join(''):'<li>No supported catalog event recorded in this interval as of the selected evidence date. This is not proof of no software changes.</li>')+'</ol>';}
function eligible(asOf){
 return a.directorySources(data().sources,asOf);
}
function directory(asOf){
 const rows=eligible(asOf);
 if(!rows.length)return '<p>No source section in this pilot had both a check and a review by the selected date.</p>';
 return '<p>Across the pilot, only sections checked and reviewed by the selected date appear below. See each claim for the sections that support it.</p><ul class="exact-directory">'+rows.map(([id,s])=>'<li><strong>'+esc(s.title)+'</strong><p>'+refs([id])+'</p><p>Assessed section: '+esc(s.section)+' · Source checked '+esc(s.checked)+' · Scope assessed '+esc(s.reviewed)+'</p>'+(['ufOutputs10605','ufOutputs10611'].includes(id)?'<p>'+esc(s.qualification)+'</p>':'')+'</li>').join('')+'</ul>';}
function corrections(report){
 const g=data().exactReleases,selected=report.to.release,branches=new Set([report.from.release.branch,selected.branch]);
 const rows=g.events.filter(e=>{const r=g.releases.find(r=>r.id===e.release);return e.type==='documentation-correction'&&r.product===selected.product&&r.component===selected.component&&branches.has(r.branch);}).map(e=>event(e,report.to.asOf)).filter(Boolean);
 return rows.length?rows.join(''):'<li>No currently supported documentation correction matches the selected component, branches and evidence date. Historical assessments remain in the catalog.</li>';
}
function report(r,theme=''){const html='<header class="report-title"><p>VERSION COMPASS / EXACT RELEASE PILOT</p><h1>Exact release comparison</h1><p>'+esc(r.from.release.component)+' · '+esc(r.from.release.version)+' to '+esc(r.to.release.version)+' · Evidence as of '+esc(r.to.asOf)+'</p></header><p>'+esc(r.boundary)+'</p><section class="report-section exact-decision"><h2>At a glance</h2>'+decision(r,{theme,includeGuide:false})+'</section><section class="report-section"><h2>Net differences at target</h2>'+cards(r,true)+'</section><section class="report-section"><h2>Release timeline</h2>'+timeline(r)+'</section><section class="report-section"><h2>Changes encountered on an upgrade route</h2><p>'+esc(r.path.reason)+'</p><p>Supported exact upgrade route: '+esc(r.path.status)+'. No route changes are asserted when the route is unknown.</p></section><section class="report-section"><h2>Documentation corrections</h2><p>Documentation-only events for the selected component and endpoint branches remain separate from software changes and retain their assessment dates.</p><ul>'+corrections(r)+'</ul><p>A documentation update does not create another software change or renew an assessment.</p></section><section class="report-section"><h2>Sources and bounded coverage</h2><p>These public sections define this assessed pilot. Dates apply only to the named claim scopes.</p>'+directory(r.to.asOf)+'<p>No customer context is collected. Existing release-line guidance remains independently available.</p></section>';
 return '<article class="edition-report exact-report">'+(root.VersionCompassReports?.decorate(html,eligible(r.to.asOf).map(([,s])=>s.url),{cutoff:r.to.asOf})||html)+'</article>';}
const api={decision,releaseLineLink,cards,evidence,timeline,directory,corrections,report};root.VersionCompassExactView=api;
if(typeof module==='object'&&module.exports)module.exports=api;
}(typeof window==='object'?window:globalThis));
