(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
document.title='About & sources · Version Compass';
document.querySelector('.skip-link').href='#about-title';
document.querySelector('.skip-link').textContent='Skip to About & sources';
document.documentElement.classList.add('perspective-enabled');
const css=document.createElement('link');css.rel='stylesheet';css.href='perspectives.css';document.head.append(css);
const styles=document.createElement('link');styles.rel='stylesheet';styles.href='about.css';document.head.append(styles);
const header=document.querySelector('.site-header');
new ResizeObserver(()=>document.documentElement.style.setProperty('--perspective-header-height',header.getBoundingClientRect().height+'px')).observe(header);
const data=window.VersionCompassSources;
const health=window.VersionCompassHealth;
const snapshot=data.health||{};
// A description is an enhancement of the exact register entry. If one
// cannot load, retain that entry's own questions and recorded uses only.
function interrupted(r){
 const cards=snapshot.questions?.cards,raw=snapshot.entries?.[r.url]?.usage;
 const questions=Array.isArray(cards)?cards.filter(q=>q?.urls?.includes(r.url)):[];
 const holds=questions.filter(q=>q.heldAt?.includes(r.url));
 const usage=Array.isArray(raw)?raw.filter(u=>u&&typeof u.scope==='string'&&u.scope):[];
 const flags=['unavailable'],labels=['Source health unavailable'];
 if(r.status==='Needs reconciliation'||usage.some(u=>u.finding==='conflict')){
   flags.push('conflict');labels.push('Needs reconciliation');
 }
 if(r.outdatedAsOf||usage.some(u=>u.finding==='obsolete')){
   flags.push('obsolete');labels.push('Out of date');
 }
 if(r.usage==='Retired'){flags.push('retired');labels.push('Historical');}
 return {flags,labels,questions,holds,usage,attention:true,unavailable:true,reviewHistory:true,
   descriptions:['Use this entry as history only. Check the cited section before relying on it.']};
}
function describe(r){
 try{
   const api=window.VersionCompassAnswers;
   const d=api?.sourceDetail?api.sourceDetail(r.url):health?.describe?.(r.url);
   if(d&&!d.unavailable&&[d.flags,d.labels,d.descriptions,d.usage].every(Array.isArray)&&
      typeof health?.badges==='function'&&typeof health?.detail==='function')return d;
 }catch{}
 return interrupted(r);
}
const catalog=new Map(data.sources.map(r=>[r.url,describe(r)]));
const segments={
 all:'All sources', unverified:'Check incomplete', conflict:'Needs reconciliation',
 broken:'Confirmed broken', alternative:'Reviewed alternative'
};
const healthLabels={...health?.labels};
if([...catalog.values()].some(d=>d.unavailable)){
 segments.unavailable='Source health unavailable';
 Object.assign(healthLabels,{conflict:'Needs reconciliation',obsolete:'Out of date',retired:'Historical',unavailable:segments.unavailable});
}
function matches(d,filter) {
 if(!filter||filter==='all')return true;
 if(filter==='attention')return d.attention;
 if(filter==='outside')return !!d.outside;
 if(filter==='held')return !!d.holds?.length;
 if(filter==='unassigned'||filter==='limited')return d.coverage===filter;
 if(filter==='questions')return !!d.questions?.length;
 if(filter==='disputed-gaps')return d.outside&&d.flags.includes('conflict');
 if(filter==='needed')return d.flags.some(k=>['unverified','broken','changed','conflict','obsolete'].includes(k)) && (!d.flags.includes('alternative')||d.needsAlternative) && !d.flags.includes('retired');
 return d.flags.includes(filter);
}
const tally=k=>[...catalog.values()].filter(d=>matches(d,k)).length;
function healthRecord(r){
 let d=catalog.get(r.url),status='',actions='';
 if(!d.unavailable){
   try{status=health.badges(d)+health.detail(d);}catch{d=interrupted(r);}
 }
 if(d.unavailable)status='<span class="health-badge health-unverified">'+esc(d.labels.join(' · '))+'</span><span class="health-note">'+esc(d.descriptions[0])+'</span>';
 try{actions=health?.links?.(r.url)||'';}catch{}
 const pending=d.usage.filter(u=>Array.isArray(u.candidates)&&u.candidates.some(c=>c?.verdict==='pending'));
 const holds=(d.holds||[]).map(q=>'<p class="health-hold"><strong>Guidance on hold · '+esc(q.label)+'</strong> '+esc(q.title)+'</p>').join('');
 const questions=(d.questions||[]).map(c=>'<li><strong>'+esc(c.label)+'</strong> · '+esc(c.title)+
   '<p>'+esc(c.limit)+'</p>'+(c.area==='editions'?'<a href="?view=es-editions'+(document.documentElement?.classList?.contains?.('theme-cisco')?'&amp;theme=cisco':'')+'#conflict-'+esc(c.id)+'">Compare the source statements</a>':'')+'</li>').join('');
 const reviewed=questions?'<details class="source-record-details"><summary>Questions for this citation ('+d.questions.length+')</summary><ul>'+questions+'</ul></details>':'';
 return '<div class="health-record">'+status+holds+reviewed+
   (pending.length?'<span class="health-note">Candidate limited to '+esc(pending.map(u=>u.label).join(', '))+'. Independent review required before use.</span>':'')+
   actions+'</div>';
}
function sourceDates(r){
 const details=data.checkDetails?.[r.url]||[];
 if(!details.length)return '';
 const dates=details.map(c=>'<li><strong>'+esc(c.section||c.path)+'</strong> · '+esc([
  c.checked?(c.outcome==='unavailable'?'Check incomplete ':'Checked ')+c.checked:'',
  c.reviewed?'Recorded review '+c.reviewed:'No review date for this entry',
  c.scope,c.outcome==='superseded-by-definitive-advisories'?'Superseded by definitive advisories. Retained for history only.':''
 ].filter(Boolean).join(' · '))+(c.section?'<br>'+esc(c.path):'')+'</li>');
 return '<h4>Dates by use</h4><p>The source summary covers the URL. Each entry below has its own scope. A check alone gives no review credit.</p><ul data-entry-dates>'+dates.join('')+'</ul>';
}
function impact(r){
 const uses=catalog.get(r.url).usage;
 if(!uses.length)return '';
 return '<h4>Decisions using this source</h4><ul>'+uses.map(u=>'<li><strong>'+esc(u.label)+'</strong> · '+esc(u.section)+(u.reviewBy?' · Original review due '+esc(u.reviewBy):' · No review deadline recorded')+(u.finding?' · '+esc(healthLabels[u.finding]||'Review needed'):'')+'</li>').join('')+'</ul>';
}
document.querySelector('main').innerHTML=`
<div class="about-page">
<section aria-labelledby="about-title"><p class="eyebrow">PURPOSE & PROVENANCE</p><h1 id="about-title">About Version Compass</h1><a class="health-jump" href="#sources-title">Explore Source Health ↓</a>
<p class="about-lead">Understand what changes, what it enables, and what to check before moving between Splunk releases, deployment models and Enterprise Security editions.</p>
<div class="about-columns"><div><h2>Built for decisions</h2><p>The Release Guide compares your current and target versions, highlights benefits and technical changes, and surfaces upgrade paths, compatibility gates and readiness checks. ES Editions compares documented capabilities and their prerequisites.</p><p><a href="/ripple">Ripple</a> is VersionCompass’s public Cisco exposure-research workspace, with its own chrome. It connects third-party CVEs to scoped product evidence, unresolved conditions and next actions. See <a href="/ripple/updates">Ripple updates and roadmap</a> for delivered improvements, measured operations and planned work. Coverage is partial; an upstream match is not proof of Cisco impact.</p><p>Cloud Environment narrows evidence by provider, region, compliance scope and experience. Perspectives prioritize relevant guidance without changing availability claims or hiding the complete comparison.</p></div>
<div><h2>Designed to stay traceable</h2><p>Shared links preserve selections. Print and PDF reports carry supporting evidence. Both visual themes use the same data. Version-specific guidance stays attached to its version; an older document is not automatically an inaccurate document.</p><p>Conflicting sources stay visible. Missing evidence means “not established,” not unavailable. This is independent planning guidance, not a substitute for vendor support, contractual entitlement or an authorization determination.</p></div></div>
</section>
<section aria-labelledby="automation-title"><h2 id="automation-title">Why automatic curation?</h2><p>Product releases, support policies and Cloud availability change on different schedules. Scheduled reviews reduce the gap between a published change and useful planning guidance, while preserving the evidence behind each update.</p>
<div class="about-columns"><div><h3>What gets checked</h3><p>Release notes, upgrade and compatibility documentation, edition matrices, Cloud service details and authorization evidence. Unambiguous supported changes update the shared datasets; ambiguous or contradictory claims stay qualified for review.</p></div><div><h3>When it runs</h3><p>The following is the recorded schedule in Eastern time from November 23, 2026. It does not confirm that any task is active.</p><ul><li>Release Watch runs daily at 3:00 a.m.</li><li>ES Editions runs daily at 4:00 a.m.</li><li>The Cloud and FedRAMP watch runs daily at 5:00 a.m.</li><li>Guidance Audit brings the owner reviews into GitHub daily at 6:15 a.m. On Mondays and Thursdays it also checks the scope and citations of changed guidance.</li><li>Ripple refresh runs daily at 7:00 a.m.</li><li>The steward starts public release checks daily at 9:00 a.m. and publishes eligible updates.</li><li>The independent audit checks public delivery and daily coverage at 9:45 a.m.</li></ul><p>Dated release notes record material changes. Section review receipts show what was assessed. Ripple’s updates page records its research history and operating limits.</p></div></div></section>
<section aria-labelledby="maintenance-title"><h2 id="maintenance-title">Maintenance outcomes</h2><p>These are the last published records, not a live execution monitor. An attempted run does not establish success. A failure that prevents publication may not appear until a later successful publication.</p><div class="maintenance-grid" id="maintenance-outcomes"></div></section>
<section aria-labelledby="sources-title"><div class="health-head"><div><h2 id="sources-title" tabindex="-1">Source Health</h2></div>${snapshot.origin&&snapshot.asOf?'<a href="'+esc(snapshot.origin)+'" target="_blank" rel="noopener noreferrer">Check snapshot · '+esc(snapshot.asOf.slice(0,10))+' UTC ↗</a>':'Source snapshot unavailable'}</div>
<p>${Number.isInteger(snapshot.checked)?'The snapshot covers '+snapshot.checked+' of '+data.sources.length+' sources.':'Snapshot coverage is unknown.'} A check can fail while the link still works. A broken link requires independent confirmation. Review dates apply to the cited section. Counts overlap and include historical entries.</p>
${snapshot.questions?'<p class="coverage-explanation"><strong>'+snapshot.questions.unassignedCount+' of '+snapshot.questions.documents+' active documents are outside the check plan.</strong> Among planned documents, '+(snapshot.questions.sectionGaps||[]).length+' active citations have no review assigned to that exact location. A hold applies only to the named decision. Other uses of the same page can have different evidence.</p>':''}
<div id="health-tiles" class="health-tiles" role="group" aria-label="Filter sources by health">${Object.entries(segments).map(([k,label])=>'<button type="button" data-health="'+k+'" aria-pressed="false"><strong>'+tally(k)+'</strong><span>'+label+'</span></button>').join('')}</div>
<p class="health-privacy"><strong>Help improve a citation.</strong> Report a problem or suggest a public alternative below. Each link opens a draft on GitHub. Issues are public when submitted. Leave out customer details, private links and logs. Suggestions require independent review.</p>
<details class="source-key"><summary>How to read dates and status</summary><p>Dates apply only to the original review scope. An earlier review does not establish current accuracy. Review date unknown means no source-level date was recorded. Out of date requires an explicit finding and date; age or removal alone does not establish inaccuracy.</p><p>Tracking began ${esc(data.trackingSince)}. First recorded is the register baseline, not the original adoption date. Earlier first-use dates remain “Not recorded” unless independently established. Retired sources remain here with their history. Historical records are not a reconstruction of citations removed before tracking began.</p></details>
<div class="source-filters"><div class="source-primary"><label>Find a source<input id="source-search" type="search" placeholder="Title, URL, version or decision"></label><label>Used in<select id="source-area"><option value="">All areas</option>${[...new Set(data.sources.flatMap(r=>r.areas))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')}</select></label><label>Source health<select id="source-health"><option value="">All sources</option><option value="attention">Needs attention</option><option value="needed">Needs an alternative</option><option value="outside">Outside check plan</option><option value="questions">Has a scope question</option><option value="held">Guidance on hold</option><option value="unassigned">Citation without an assigned review</option><option value="limited">Limited archive candidate</option><option value="disputed-gaps">Disputed outside plan</option>${Object.entries(healthLabels).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join('')}</select></label><button id="source-reset" type="button">Reset filters</button></div><details class="source-refine" id="source-refine"><summary id="source-refine-summary">More filters</summary><div class="source-secondary"><label>Usage<select id="source-usage"><option value="">All usage</option><option>In use</option><option>Retired</option></select></label><label>Review status<select id="source-status"><option value="">All statuses</option><option>Reviewed</option><option>Review date unknown</option><option>Needs reconciliation</option><option>Out of date</option></select></label><label>Sort<select id="source-sort"><option value="title">Title A–Z</option><option value="review-new">Review newest</option><option value="review-old">Review oldest</option><option value="first">First recorded</option><option value="status">Review status</option></select></label></div></details></div>
<p id="source-count" role="status" aria-live="polite"></p><div id="source-list"></div><button id="source-more" type="button" hidden></button>
</section></div>`;
const stamp=v=>v?new Date(v).toLocaleString('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'})+' ET':'Not recorded';
const outcomes={'not-recorded':'Outcome not recorded',running:'Attempt recorded · awaiting outcome',changed:'Completed · changes found','no-change':'Completed · no changes',blocked:'Blocked',failed:'Failed'};
document.getElementById('maintenance-outcomes').innerHTML=(window.VersionCompassMaintenance?.watches||[]).map(w=>'<article class="maintenance-card"><h3>'+esc(w.name)+'</h3><p><strong>'+esc(outcomes[w.outcome]||w.outcome)+'</strong></p><dl><div><dt>Last attempted check</dt><dd>'+esc(stamp(w.lastAttempt))+'</dd></div><div><dt>Last successful check</dt><dd>'+esc(stamp(w.lastSuccess))+'</dd></div></dl><p>'+esc(w.summary)+'</p><details><summary>Recorded history</summary><ul>'+w.history.slice().reverse().map(e=>'<li>'+esc(stamp(e.at))+' · '+esc(outcomes[e.outcome]||e.outcome)+': '+esc(e.summary)+'</li>').join('')+'</ul></details></article>').join('');
const daily = window.VersionCompassDailyReviews;
if (daily?.date) {
  const complete = row => ['changed', 'assessed-no-change'].includes(row.disposition);
  const finished = daily.sections.filter(row => row.reviewedOnDate && complete(row)).length;
  const link = (file, label) => file ? ' <a href="https://github.com/LeiterConsulting/splunk-version-value-explorer/blob/main/'+esc(file)+'">'+label+'</a>' : '';
  const labels = {'changed':'Updated','assessed-no-change':'Reviewed, no change','missing':'No receipt','prior-assessment':'Earlier assessment carried forward','out-of-scope':'Outside reviewed scope','deferred':'Deferred','failed':'Check failed','blocked':'Source or review blocked'};
  const items = daily.sections.map(row => {
    const earlier = row.reviewedOnDate && !complete(row) ? ' (reviewed earlier that day)' : '';
    const last = row.lastAssessedAt ? esc(stamp(row.lastAssessedAt)) : 'unknown';
    const followUp = row.followUp ? ' · Next review by '+esc(row.followUp.reviewBy)+' ('+esc(row.followUp.owner)+')' : '';
    return '<li><strong>'+esc(row.title)+'</strong> · '+esc(labels[row.disposition] || row.disposition)+earlier+' · Last assessed '+last+
      link(row.receipt,'Review record')+(row.lastAssessmentReceipt !== row.receipt ? link(row.lastAssessmentReceipt,'Last assessment') : '')+followUp+'</li>';
  });
  const summary = '<details id="daily-section-reviews"><summary>Section reviews for '+esc(daily.date)+' · '+finished+' of '+daily.sections.length+' latest source reviews complete</summary><ul>'+items.join('')+'</ul></details>';
  document.getElementById('maintenance-outcomes').insertAdjacentHTML('beforebegin',summary);
}

const ids=['search','area','usage','status','sort','health'],controls=Object.fromEntries(ids.map(k=>[k,document.getElementById('source-'+k)]));
const list=document.getElementById('source-list'),more=document.getElementById('source-more');
let visibleCount=20,matchingCount=0;
function advancedActive(){return !!(controls.usage.value||controls.status.value||controls.sort.value!=='title');}
function restore(){const p=new URLSearchParams(location.search);ids.forEach(k=>{controls[k].value=p.get('source_'+k)||(k==='sort'?'title':'');if(k!=='search'&&!controls[k].value)controls[k].value=k==='sort'?'title':'';});document.getElementById('source-refine').open=advancedActive();}
function pageStatus(){const shown=Math.min(visibleCount,matchingCount),remaining=matchingCount-shown;document.getElementById('source-count').textContent='Showing '+shown+' of '+matchingCount+(matchingCount===data.sources.length?' sources':' matching sources ('+data.sources.length+' total)');more.hidden=!remaining;more.textContent=remaining?'Show '+Math.min(20,remaining)+' more · '+remaining+' remaining':'';}
function render(sync=true){
 for(const tile of document.getElementById('health-tiles').querySelectorAll('[data-health]'))tile.setAttribute('aria-pressed',String(tile.dataset.health===(controls.health.value||'all')));
 // Preserve ordinary search. A complete registered URL selects just that
 // location, even when other records use fragments on the same document.
 const exact=catalog.has(controls.search.value)?controls.search.value:null;
 let rows=data.sources.filter(r=>matches(catalog.get(r.url),controls.health.value)&&(exact?r.url===exact:!controls.search.value||[r.title,r.url,r.section,r.reason,...(data.checkDetails?.[r.url]||[]).flatMap(c=>[c.checked,c.reviewed,c.section,c.scope]),...r.references,...catalog.get(r.url).labels,...catalog.get(r.url).descriptions,...(catalog.get(r.url).questions||[]).flatMap(q=>[q.label,q.title,q.limit]),...catalog.get(r.url).usage.flatMap(u=>[u.scope,u.label,u.family,u.section])].join(' ').toLowerCase().includes(controls.search.value.toLowerCase()))&&(!controls.area.value||r.areas.includes(controls.area.value))&&(!controls.usage.value||r.usage===controls.usage.value)&&(!controls.status.value||r.status===controls.status.value));
 const sort=controls.sort.value;rows.sort((a,b)=>{if(sort.startsWith('review')){if(!a.reviewed)return b.reviewed?1:0;if(!b.reviewed)return -1;return sort==='review-new'?b.reviewed.localeCompare(a.reviewed):a.reviewed.localeCompare(b.reviewed);}return (sort==='first'?a.firstRecorded:sort==='status'?a.status:a.title).localeCompare(sort==='first'?b.firstRecorded:sort==='status'?b.status:b.title)||a.url.localeCompare(b.url);});
 matchingCount=rows.length;document.getElementById('source-refine-summary').textContent=advancedActive()?'More filters · active':'More filters';
 list.innerHTML=rows.length?rows.map((r,i)=>`<article class="source-entry${i>=visibleCount?' is-paged-out':''}" data-source-url="${esc(r.url)}"><div class="source-heading"><h3><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)} <span aria-hidden="true">↗</span></a></h3><span class="source-badge${r.status==='Needs reconciliation'||r.status==='Out of date'?' source-warning':''}">${esc(r.status)}</span></div><p class="source-summary"><span>${esc(r.areas.join(' · '))}</span><span>${esc(r.usage)}</span><span>${r.reviewed?(catalog.get(r.url).unavailable?'Recorded review ':'Reviewed ')+esc(r.reviewedLabel||r.reviewed):'Review date unknown'}</span></p>${healthRecord(r)}<details class="source-record-details"><summary>Evidence and usage</summary><div class="source-details"><p class="source-url">${esc(r.url)}</p><dl><div><dt>${r.outdatedAsOf?'Out of date as of':catalog.get(r.url).reviewHistory?'Recorded review':r.status==='Needs reconciliation'?'Last verified · disputed scope':'Last verified · recorded scope'}</dt><dd>${esc(r.outdatedAsOf||r.reviewedLabel||r.reviewed||'Not established')}</dd></div><div><dt>First used</dt><dd>${esc(r.firstUsed||'Not recorded')}</dd></div><div><dt>First recorded</dt><dd>${esc(r.firstRecorded)}</dd></div><div><dt>Inaccuracy determined</dt><dd>${esc(r.outdatedAsOf||'No finding recorded')}</dd></div></dl>${r.verificationScope?'<p><strong>'+(catalog.get(r.url).reviewHistory?'Historical scope':'Verified scope')+'</strong> '+esc(r.verificationScope)+'</p>':''}${r.section?'<p><strong>Supporting section:</strong> '+esc(r.section)+'</p>':''}${r.reason?'<p>'+esc(r.reason)+'</p>':''}${sourceDates(r)}${impact(r)}<h4>Usage locations</h4><ul>${r.references.map(p=>'<li>'+esc(p)+'</li>').join('')}</ul><h4>Recorded history</h4><ol>${r.events.map(e=>'<li>'+esc(e.date)+' · '+esc(e.event)+'</li>').join('')}</ol></div></details></article>`).join(''):'<p>No sources match these filters. Reset filters to see the complete register.</p>';
 pageStatus();
 if(sync){const u=new URL(location.href);ids.forEach(k=>{u.searchParams.delete('source_'+k);if(controls[k].value&&(k!=='sort'||controls[k].value!=='title'))u.searchParams.set('source_'+k,controls[k].value);});history.replaceState(null,'',u);}
}
document.getElementById('health-tiles').addEventListener('click',event=>{
 const tile=event.target.closest('[data-health]');if(!tile)return;
 controls.health.value=tile.dataset.health==='all'?'':tile.dataset.health;
 visibleCount=20;render();
});
ids.forEach(k=>controls[k].addEventListener(k==='search'?'input':'change',()=>{visibleCount=20;render();}));
more.addEventListener('click',()=>{
 const batch=[...list.querySelectorAll('.is-paged-out')].slice(0,20);
 visibleCount=Math.min(visibleCount+20,matchingCount);
 batch.forEach(el=>el.classList.remove('is-paged-out'));
 pageStatus();
 // Insertions precede the button, which disappears on the last page.
 // Continue at the first new source, in the existing document order.
 const next=batch[0]?.querySelector?.('h3 a');
 if(next){
   next.focus({preventScroll:true});
   next.scrollIntoView({block:'center',behavior:'instant'});
 }
});
document.getElementById('source-reset').addEventListener('click',()=>{ids.forEach(k=>controls[k].value=k==='sort'?'title':'');visibleCount=20;document.getElementById('source-refine').open=false;render();});
window.addEventListener('popstate',()=>{restore();visibleCount=20;render(false);});
let printOpen=[];
window.addEventListener('beforeprint',()=>{printOpen=[...document.querySelectorAll('#source-list .source-record-details[open]')];document.querySelectorAll('#source-list .source-record-details').forEach(el=>el.open=true);});
window.addEventListener('afterprint',()=>{document.querySelectorAll('#source-list .source-record-details').forEach(el=>el.open=printOpen.includes(el));printOpen=[];});
restore();render(false);
}());
