(function(){
'use strict';
document.documentElement.classList.add('perspective-enabled');
document.body.classList.add('forwarders-view');
const compactCss=document.createElement('link');compactCss.rel='stylesheet';compactCss.href='perspectives.css';document.head.appendChild(compactCss);
new ResizeObserver(()=>document.documentElement.style.setProperty('--perspective-header-height',document.querySelector('.site-header').getBoundingClientRect().height+'px')).observe(document.querySelector('.site-header'));
const api=window.VersionCompassForwarders,d=window.VersionCompassForwarderData,parsed=api.read(location.search),state=parsed.state;
let linkErrors=parsed.errors,model;
// An explicit Exact Releases handoff contains only a version pair and an
// evidence cutoff. Preserve it on this history entry, never in a copied URL,
// the route state, a report, a public lookup, or browser storage.
const transferPrefix='#vc-uf-return=';
function returnPoint(raw) {
 if(typeof raw!=='string'||raw.length>96)return null;
 const parts=/^(\d+(?:\.\d+){2,3})~(\d+(?:\.\d+){2,3})~(\d{4}-\d{2}-\d{2})$/.exec(raw);
 if(!parts||!Number.isFinite(Date.parse(parts[3]))||new Date(parts[3]).toISOString().slice(0,10)!==parts[3])return null;
 const [,from,to,asOf]=parts;
 return {from,to,asOf,raw};
}
function readReturn(){
 const hash=location.hash||'';
 if(!hash.startsWith(transferPrefix))return returnPoint(history.state?.vcUFReturn);
 const note=returnPoint(hash.slice(transferPrefix.length));
 const params=new URLSearchParams(location.search);
 if(!note||state.type!=='uf'||['type','from','to','destination','receiver','topology'].some(k=>!params.has(k))){
  linkErrors.push('This link does not contain a complete handoff. Check all displayed release lines and both endpoints before starting a separate comparison.');
  return null;
 }
 return note;
}
let previous=readReturn();
function showReturn(){
 const note=document.getElementById('forwarder-return');
 note.hidden=!previous;
 if(!previous){note.innerHTML='';return;}
 const {from,to,asOf}=previous;
 const href=themed('/?'+new URLSearchParams({view:'exact-releases',component:'universal-forwarder',from,to,asOf}));
 note.innerHTML='<a href="'+esc(href)+'">← Return to exact builds</a><span>UF '+esc(from)+' → '+esc(to)+' · Through '+esc(asOf)+'</span><span>Separate question. This guide uses its own evidence dates.</span>';
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;'}[c]));
const themed=u=>window.VersionCompassTheme?.href(u)||u;
const names={uf:'Universal Forwarder',hf:'Heavy Forwarder',cmp:'Splunk Enterprise',cloud:'Splunk Cloud',hybrid:'Enterprise + Cloud', 'fr-m':'FedRAMP Moderate','fr-h':'FedRAMP High',unspecified:'Not specified',x86_64:'x86-64',arm64:'ARM64',aws:'AWS',azure:'Azure',gcp:'Google Cloud',direct:'Direct',intermediate:'Intermediate forwarder',edge:'Edge Processor',other:'Other / not listed'};
const fields={type:'Forwarder',from:'Current',to:'Target',destination:'Deployment',receiver:'Enterprise receiver',cloudReceiver:'Cloud stack',os:'OS (exact release)',arch:'Architecture',provider:'Cloud provider',topology:'Topology'};
const evidence=(claim,key)=>{const s=d.sources[key];return s?window.VersionCompassEvidence.html({claim,scope:s.section,urls:[s.url],citations:key==='ack'||key==='maintenance'?[s]:[]}):'';};
const conditionLink=c=>c.condition?.id==='kv-store-bridge'&&c.condition.source?' <a target="_blank" rel="noopener noreferrer" href="'+esc(c.condition.source)+'">KV Store instructions</a>':'';
const citation=key=>{const s=d.sources[key];return s?'<a href="'+esc(s.url)+'">'+esc(s.title)+'</a> · Source reviewed '+esc(s.reviewed)+' · '+esc(s.section):'';};
const optionsFor=values=>values.map(v=>'<option value="'+esc(v)+'">'+esc(names[v]||v)+'</option>').join('');
const field=k=>'<label data-forwarder-field="'+k+'"'+(k==='cloudReceiver'?' hidden':'')+'><span class="forwarder-field-label">'+esc(fields[k])+'</span><select data-forwarder="'+k+'">'+optionsFor(api.options[k])+'</select></label>';
const products=document.querySelector('.product-switcher').outerHTML;
document.querySelector('main').innerHTML=`<div id="forwarder-return" hidden></div><section class="hero forwarder-hero"><div class="forwarder-intro"><div><div class="eyebrow" id="forwarder-scope">SPLUNK FORWARDERS</div><h1 id="forwarder-title">Check the route</h1><div id="forwarder-answer" aria-live="polite"></div></div><div id="forwarder-map"></div></div><div class="selector-card">${products}<div class="forwarder-primary">${['type','from','to','destination','receiver','cloudReceiver'].map(field).join('')}</div><p class="forwarder-deployment-note" id="forwarder-deployment-note"></p><details class="forwarder-advanced"><summary>Refine for your environment <span id="forwarder-filter-summary">OS, provider, region &amp; topology</span></summary><div class="forwarder-controls">${['os','arch','provider','topology'].map(field).join('')}<label data-forwarder-field="region">Destination region code<input data-forwarder="region" maxlength="50" placeholder="Optional, e.g. us-east-1" aria-describedby="forwarder-scope-note"></label></div><p id="forwarder-scope-note">Splunk Enterprise can be customer-managed on premises or in your cloud. For an intermediate forwarding chain, assess each receiving hop separately. A region alone does not establish feature authorization.</p></details></div><div class="report-actions"><button id="copy-link" type="button">Copy comparison link</button><button id="print-report" type="button">Print / PDF</button><span id="share-status" role="status"></div></div></section><div id="forwarder-warnings" role="alert"></div><div id="results" tabindex="-1"></div><div id="release-report"></div>`;
document.querySelectorAll('input[name="product"]').forEach(el=>{el.checked=el.value==='forwarders';el.addEventListener('change',()=>{location.href=themed('?product='+el.value);});});
function status(c){
 const label=c.relay?'Matrix only · '+api.labels[c.status]+'. Relay path not established':api.labels[c.status];
 return '<span class="forwarder-status status-'+esc(c.relay?'not_established':c.status)+'">'+esc(label)+'</span>';
}
function claim(c,intro){return '<article class="forwarder-fact"><div><h3>'+esc(intro||c.title)+'</h3>'+status(c)+'</div><p>'+esc(c.detail)+'</p>'+evidence(c.title+': '+c.detail,c.source)+'</article>';}
function claimSources(t){
 const c=t.claimEvidence;
 if(!c?.references?.length)return '<p><strong>Source mapping pending.</strong> Confirm the exact release and section before relying on this change.</p><a href="'+esc(t.source)+'">Official source ↗</a>'+(t.supportingSource?' <a href="'+esc(t.supportingSource)+'">Configuration guide ↗</a>':'');
 const warning=c.status==='recorded scope'?'':'<p><strong>'+esc(c.status.charAt(0).toUpperCase()+c.status.slice(1))+'</strong> · '+esc(c.qualification||'Check the scope before proceeding.')+'</p>';
 const links=c.references.map(r=>'<li><a href="'+esc(r.url)+'">'+(r.primary?'Official source ↗':'Supporting source ↗')+'</a> · '+esc(r.section)+'</li>');
 if(t.supportingSource&&!c.references.some(r=>r.url===t.supportingSource))links.push('<li><a href="'+esc(t.supportingSource)+'">Configuration guide ↗</a> · Section mapping pending</li>');
 return '<div class="linked-evidence">'+warning+'<p>Heavy Forwarder · Claim review '+esc(c.recorded||'not recorded')+'</p><ul>'+links.join('')+'</ul></div>';
}
function technical(t){
 if(t.held)return '<article class="forwarder-technical"><h4>'+esc(t.component)+' · '+esc(t.release)+'</h4><p><strong>Guidance withheld</strong> · '+esc(t.action)+'</p></article>';
 return '<article class="forwarder-technical"><h4>'+esc(t.displayName||t.component)+(t.release?' · '+esc(t.release):'')+'</h4><p><strong>'+esc(t.changeType)+' · '+esc(t.actionLevel)+'</strong> · '+esc(t.from)+' → '+esc(t.to)+'</p><p>'+esc(t.implication)+'</p><p><strong>Action:</strong> '+esc(t.action)+'</p>'+(t.coverageUpdate?'<p>'+esc(t.coverageUpdate.detail)+' <a href="'+esc(t.coverageUpdate.related)+'">10.9 notes</a></p>':'')+claimSources(t)+'</article>';}
function issueLinks(m){
 const {directories,detail}=m.issueScope;
 const links=directories.map(citation);
 return '<p>'+esc(detail)+'</p>'+links.map(s=>'<p>'+s+'</p>').join('');
}
// Show the existing per-leg checks. Never use target membership as a proxy
// for earlier senders, an intermediate relay, or independent HF lifecycle.
function receiverHeadline(m){
 const title=document.getElementById('forwarder-title'),scope=document.getElementById('forwarder-scope');
 const answer=document.getElementById('forwarder-answer');
 if(!m){
  scope.textContent='SPLUNK FORWARDERS';
  title.textContent='Check your selection';
  answer.innerHTML='<a href="#forwarder-warnings">Review the warning ↓</a>';
  return;
 }
 const gaps=m.claims.find(c=>c.condition?.id==='unlisted-direct-pairing');
 const column=m.claims.find(c=>c.condition?.id==='receiver-column');
 scope.textContent=state.type.toUpperCase()+' '+state.from+' → '+state.to+' · '+names[state.destination];
 if(gaps){
  const missing=(gaps.connections||gaps.senderChecks).filter(leg=>leg.status==='not_established');
  const versions=missing.map(leg=>leg.sender).join(missing.length===2?' and ':', ');
  const receiver=(gaps.title==='Splunk Cloud stack'?'Cloud ':'Enterprise ')+missing[0].receiver;
  title.textContent=receiver+' table omits '+state.type.toUpperCase()+' '+versions;
  answer.innerHTML='<p>Confirm every unlisted sender before relying on this route.</p><a href="#route-takeaway">Check the sender rows ↓</a>';
 }else{
  title.textContent=!m.path.length?'No documented path':state.topology==='intermediate'?'Check each forwarding hop':
   column?'Verify the 10.6 receiver column':'Check the receiving environment';
  answer.innerHTML='<a href="#route-takeaway">See route and conditions ↓</a>';
 }
}
function legSummary(m){
 const rows=m.claims.filter(c=>c.connections?.length||c.senderChecks?.length);
 return rows.map(c=>{
  const checks=c.connections||c.senderChecks;
  const missing=checks.filter(leg=>leg.status==='not_established');
  const header=c.condition?.id==='receiver-column';
  const reason=missing.length?c.condition?.detail:header?c.condition.detail:'';
  const title=missing.length?missing.length+' connection'+(missing.length>1?'s need':' needs')+' confirmation':
   header?'Verify the receiver column':'Check each sender separately';
  const instructions=reason||'Check the patch, OS and support period for each sender before relying on a table entry.';
  const name=state.type.toUpperCase();
  const list=checks.map(leg=>'<li><span><strong>'+esc(name+' '+leg.sender)+'</strong> · '+esc(leg.role)+'</span>'+
   '<span class="forwarder-status status-'+esc(leg.status)+'">'+esc(leg.status==='available'?'Listed in matrix':api.labels[leg.status])+'</span></li>').join('');
  return '<div class="vc21-note '+(reason?'warning':'neutral')+' forwarder-leg-summary">'+
   '<h3>'+esc(title)+'</h3><p>'+esc(instructions)+'</p>'+
   '<h4>'+esc(c.title+' '+checks[0].receiver)+'</h4><ul>'+list+'</ul>'+
   '<p class="forwarder-leg-source">'+citation(c.source)+'</p>'+
   (reason?evidence(reason,c.source):'')+'</div>';
 }).join('');
}
function briefReport(m){
 // Keep the primary warning and the package reference independently attributable.
 const highlighted=m.risks.filter((r,i)=>i===0||r.source==='ack'||r.source==='maintenance');
 const warnings=highlighted.map(r=>{
  const review=r.reviewed?' <small>Forwarders source review '+esc(r.reviewed)+'</small>':'';
  return '<div class="forwarder-alert"><strong>Watch for:</strong> '+esc(r.detail)+review+evidence(r.title,r.source)+'</div>';
 }).join('');
 const checklist=window.VC21?.checklist?.('Required checks',m.requiredChecks,api.url(state))||
  '<ol class="forwarder-checks">'+m.requiredChecks.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>';
 const route=m.path.length?m.path.map((v,i)=>'<span>'+esc(v)+'</span>').join('<span aria-hidden="true">→</span>'):'<strong>No recorded path</strong>';
 const stepSources=m.steps.map(s=>'<a href="'+esc(d.sources[s.source].url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.from+' → '+s.to)+'</a>').join(' · ');
 const receiving=m.claims.slice(1).map(c=>claim(c,c.title==='Splunk Enterprise receiver'?c.title+' '+(state.receiver==='unspecified'?'not specified':state.receiver):c.title==='Splunk Cloud stack'?c.title+' '+(state.destination==='hybrid'?state.cloudReceiver:state.receiver):c.title)).join('');
 const more=m.risks.filter(r=>!highlighted.includes(r)&&r!==m.os&&r.source!=='novemberAdvance');
 const notices=more.length?'<details><summary>Additional notices for this route ('+more.length+')</summary>'+
    more.map(r=>'<p><strong>'+esc(r.title)+'</strong></p><p>'+esc(r.detail)+'</p>'+evidence(r.title,r.source)).join('')+'</details>':'';
 const advanceNotice=m.risks.find(r=>r.source==='novemberAdvance');
 const advanceEvidence=advanceNotice?'<p><strong>'+esc(advanceNotice.title)+'</strong> '+(window.VersionCompassUpdates?.html('technical:forwarders:'+advanceNotice.title)||'')+'</p><p>'+esc(advanceNotice.detail)+'</p>'+evidence(advanceNotice.title,advanceNotice.source):'';
 const selectedFeature=m.features[0];
 const deploymentInfo=state.destination==='hybrid'?'<p class="forwarder-scope">Hybrid here means one forwarder with Enterprise and Cloud outputs. The two receiving legs are assessed separately. If another forwarder relays to Cloud, assess that outgoing tier as its own route.</p>':'';
 const featureInfo=selectedFeature?'<div><h3 id="value-title">Cloud certificate renewal</h3><p>'+status(selectedFeature)+' '+esc(selectedFeature.detail)+'</p>'+evidence(selectedFeature.title,selectedFeature.source)+'</div>':'';
 return `<section class="section forwarder-overview" id="route-takeaway"><div class="forwarder-section-head"><p class="kicker">YOUR ROUTE · ${esc(names[state.type])}</p><h2 id="path-title">${esc(state.from)} to ${esc(state.to)}</h2></div>${legSummary(m)}<div class="forwarder-path" aria-label="Documented release-line path">${route}</div><p class="forwarder-path-note">${esc(m.claims[0].detail)}${conditionLink(m.claims[0])}</p><p class="forwarder-step-sources">Sources for each step: ${stepSources||citation(m.claims[0].source)}</p>${warnings}</section>
 <section class="section forwarder-compatibility"><h2 id="compatibility-title">Does this combination fit?</h2><div class="forwarder-facts">${receiving}${claim(m.os,'OS and architecture')}</div>${deploymentInfo}<p class="forwarder-scope">Receiver pairing, upgrade support, OS package support and authorization are separate checks. An unlisted combination remains <strong>Not established</strong>.</p></section>
 <section class="section forwarder-actions"><h2 id="readiness-title">Before you move</h2>${checklist}<div class="forwarder-two-col${selectedFeature?'':' single'}">${featureInfo}<div><h3 id="breaking-title">Security and known issues</h3><p>${esc(m.security.detail)}</p>${evidence(m.security.title,m.security.source)}${advanceEvidence}${notices}${issueLinks(m)}</div></div></section>
 <section class="section forwarder-technical-section"><details class="technical-panel" id="technical-panel"><summary><span class="technical-summary-icon" aria-hidden="true">&lt;/&gt;</span><span class="technical-summary-copy"><strong id="technical-title">Technical requirements</strong><span>Target package and changes along this route</span></span><span class="technical-summary-action" aria-hidden="true"><span class="show-label">Show details</span><span class="hide-label">Hide details</span><span class="technical-chevron">⌄</span></span></summary><div class="forwarder-technical-body"><h3>At the target</h3><p>${esc(m.os.detail)}</p>${evidence(m.os.title,m.os.source)}<p>Bundled runtime changes do not establish add-on or app-owned runtime compatibility. Confirm exact premium-app patches separately.</p>${m.targetRuntime.map(technical).join('')}${state.type==='uf'?'<p>UF scripted-input and add-on runtimes require their own review; no Enterprise application-runtime change is assigned to UF.</p>':''}<h3>Along the route</h3>${m.technical.length?m.technical.map(technical).join(''):'<p>No additional component transition is curated for this interval. Review each intermediate release.</p>'}</div></details><p class="forwarder-coverage" id="source-title">${esc(m.coverage)} <a href="${esc(themed('?view=about'))}">Source register ↗</a></p></section>`;
}
function fullReport(m){
 const scope=Object.keys(api.defaults).filter(k=>k!=='cloudReceiver'||state.destination==='hybrid').filter(k=>state.destination!=='cmp'||!['provider','region'].includes(k)).map(k=>(k==='receiver'&&state.destination!=='cmp'&&state.destination!=='hybrid'?'Cloud stack':fields[k]||'Region')+': '+(names[state[k]]||state[k])).join(' · ');
 const steps=m.steps.map(s=>'<p>'+esc(s.from+' → '+s.to)+' · '+citation(s.source)+'</p>');
 const stepList=steps.length?'<div class="vc-report-lead"><h3>Documented steps</h3>'+steps[0]+'</div>'+steps.slice(1).join(''):'';
 const full=c=>'<article class="forwarder-record"><h3>'+esc(c.title)+' · '+esc(c.relay?'Matrix only · '+api.labels[c.status]+'. Relay path not established':api.labels[c.status])+'</h3><p>'+esc(c.detail)+'</p><p>'+citation(c.source)+conditionLink(c)+'</p></article>';
 return '<section class="section"><h2>Selected route</h2><p>'+esc(scope)+'</p><p>'+esc(m.coverage)+'</p>'+m.claims.map(full).join('')+stepList+'</section>'+
 '<section class="section"><h2>Target environment and feature availability</h2>'+full(m.os)+m.features.map(full).join('')+(state.destination==='cmp'?'':'<p>Feature eligibility and authorization remain distinct. FR-M and FR-H are assessed independently.</p>')+'</section>'+
 '<section class="section"><h2>Target requirements</h2><p>Runtime history below identifies successive bundled changes through the target; later releases supersede older defaults. App-owned runtimes and premium-app patches require their own compatibility review.</p>'+m.targetRuntime.map(technical).join('')+(state.type==='uf'?'<p>No bundled Python or premium-app compatibility claim is established here for UF. Check scripted-input and add-on runtimes individually.</p>':'')+'<h2>Changes along the route</h2>'+(m.technical.length?m.technical.map(technical).join(''):'<p>No additional transition curated; this is not proof of no change.</p>')+'</section>'+
 '<section class="section"><h2>Known issues and security</h2>'+m.risks.map(full).join('')+full(m.security)+issueLinks(m)+'<p>'+citation('advisories')+'</p><p>The selected advisories cover only part of the patch history.</p></section>'+
 '<section class="section"><h2>Required checks</h2><ol>'+m.requiredChecks.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><p>'+citation(m.claims[0].source)+'</p></section>';
}
function render(){
 showReturn();
 const map=document.getElementById('forwarder-map');
 map.innerHTML='';
 model=api.assess(state);const errors=[...linkErrors,...model.errors];
 const receiverSelect=[...document.querySelectorAll('[data-forwarder]')].find(el=>el.dataset.forwarder==='receiver');
 receiverSelect.innerHTML=optionsFor(api.receiverOptions(state.destination));
 receiverSelect.value=state.receiver;
 const hybrid=state.destination==='hybrid',enterprise=state.destination==='cmp';
 document.querySelector('[data-forwarder-field="cloudReceiver"]').hidden=!hybrid;
 for(const k of ['provider','region'])document.querySelector('[data-forwarder-field="'+k+'"]').hidden=enterprise;
 document.querySelector('[data-forwarder-field="receiver"] .forwarder-field-label').textContent=enterprise||hybrid?'Enterprise receiver':'Cloud stack';
 document.getElementById('forwarder-deployment-note').textContent=hybrid?'Hybrid: compare an Enterprise receiver and a Cloud stack as separate destinations. An intermediate Cloud-facing tier needs its own assessment.':enterprise?'Customer-managed Splunk Enterprise, on premises or in your own cloud.':'Splunk Cloud: the selected stack is the receiving destination. For an intermediate tier, assess the forwarder that connects to Cloud.';
 document.getElementById('forwarder-warnings').innerHTML=errors.length?'<p>'+errors.map(esc).join('<br>')+'</p><button type="button" id="confirm-forwarder">Use the displayed selections</button>':'';
 for(const id of ['copy-link','print-report'])document.getElementById(id).disabled=!!errors.length;
 const results=document.getElementById('results');results.hidden=!!errors.length;
 document.getElementById('share-status').textContent='';
 document.getElementById('release-report').innerHTML='';
 receiverHeadline(errors.length?null:model);
 if(errors.length){results.innerHTML='';document.getElementById('confirm-forwarder').onclick=()=>{linkErrors=[];render();};return;}
 if(model.path.length>1){
   const hold=model.claims.some(c=>c.condition?.status==='hold_for_verification');
   map.innerHTML=window.VC21?.route?.(model.path,hold)||'';
 }
 const technicalOpen=document.getElementById('technical-panel')?.open||false;
 results.innerHTML=briefReport(model);document.getElementById('technical-panel').open=technicalOpen;
 const refinements=['os','arch',...(enterprise?[]:['provider','region']),'topology'].filter(k=>state[k]!=='unspecified'&&state[k]!=='direct');
 document.getElementById('forwarder-filter-summary').textContent=refinements.length?refinements.map(k=>names[state[k]]||state[k]).join(' · '):enterprise?'OS, architecture & topology':'OS, provider, region & topology';
 document.title='Version Compass | '+names[state.type]+' '+state.from+' → '+state.to;
 const hash=location.hash||'';
 history.replaceState(previous?{vcUFReturn:previous.raw}:null,'',themed(api.url(state))+(hash.startsWith(transferPrefix)?'':hash));
}
document.querySelectorAll('[data-forwarder]').forEach(el=>{el.value=state[el.dataset.forwarder]==='unspecified'&&el.tagName==='INPUT'?'':state[el.dataset.forwarder];el.addEventListener('change',()=>{state[el.dataset.forwarder]=el.value.trim()||'unspecified';if(el.dataset.forwarder==='destination'&&!api.receiverOptions(state.destination).includes(state.receiver))state.receiver='unspecified';render();});});
window.addEventListener('popstate',()=>{const next=api.read(location.search);Object.assign(state,next.state);linkErrors=next.errors;previous=readReturn();document.querySelectorAll('[data-forwarder]').forEach(e=>e.value=state[e.dataset.forwarder]==='unspecified'&&e.tagName==='INPUT'?'':state[e.dataset.forwarder]);render();});
document.getElementById('copy-link').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);document.getElementById('share-status').textContent='Comparison link copied.';}catch{document.getElementById('share-status').textContent='Copy this link: '+location.href;}};
window.VersionCompassBuildSnapshot=()=>{if(linkErrors.length||model.errors.length)throw Error('Resolve selection warnings first.');return window.VersionCompassReports.decorate('<h1>'+esc(document.title)+'</h1><p>Full selected forwarder report with requirements, route changes, issues, actions and citations.</p>'+fullReport(model));};
function prepare(){if(linkErrors.length||model.errors.length)return;document.getElementById('release-report').innerHTML=window.VersionCompassBuildSnapshot();document.documentElement.classList.add('printing-report');}
window.addEventListener('beforeprint',prepare);window.addEventListener('afterprint',()=>document.documentElement.classList.remove('printing-report'));
document.getElementById('print-report').onclick=()=>{prepare();window.print();};
render();
}());
/* Read-only page tool shares the exact report model. */
(function(){
function withEvidence(report){
 const answers=window.VersionCompassAnswers;
 if(!answers||report.errors.length)return report;
 const sources=window.VersionCompassForwarderData.sources;
 const refs=report.issueScope.directories.map(key=>sources[key]?.url);
 for(const item of [...report.steps,...report.claims,...report.features,...report.risks,report.os,report.security]){
   if(item.source)refs.push(sources[item.source]?.url);
   if(item.condition?.source)refs.push(item.condition.source);
 }
 for(const item of [...report.technical,...report.targetRuntime]){
   refs.push(item.source,item.supportingSource);
   for(const ref of item.claimEvidence?.references||[])refs.push(ref.url);
 }
 return {...report,sourceHealth:answers.sourceHealth(refs)};
}
const context=document.modelContext;if(!context?.registerTool)return;const lifecycle=new AbortController();const api=window.VersionCompassForwarders;try{Promise.resolve(context.registerTool({name:'compare_forwarder_routes',title:'Compare forwarder routes',description:'Read evidence-backed forwarder upgrade, receiver, environment and requirements assessments. Does not change selections or certify readiness.',inputSchema:{type:'object',additionalProperties:false,required:['routes'],properties:{routes:{type:'array',minItems:1,maxItems:8,items:{type:'object',additionalProperties:false,properties:Object.fromEntries(Object.keys(api.defaults).map(k=>[k,k==='region'?{type:'string',pattern:'^[a-z0-9-]{1,50}$'}:{type:'string',enum:api.options[k]}]))}}}},annotations:{readOnlyHint:true,untrustedContentHint:true},execute(input){if(!input||!Array.isArray(input.routes)||input.routes.length<1||input.routes.length>8||Object.keys(input).some(k=>k!=='routes'))throw Error('Supply 1–8 routes.');const app=window.VersionCompassRevision;
 // Keep the public application identity separate from the internal manifest pin.
 const revision=app&&{id:app.id,publication:app.publication};
 return {revision,metadata:window.VersionCompassDelivery,reports:input.routes.map(r=>{if(!r||typeof r!=='object'||Object.keys(r).some(k=>!(k in api.defaults)))throw Error('Invalid forwarder fields');return withEvidence(api.assess({...api.defaults,...r}));}),sources:window.VersionCompassForwarderData.sources};}},{signal:lifecycle.signal})).catch(()=>{});}catch{}window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});}());
