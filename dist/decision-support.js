/* Decision summaries are projections of maintained evidence, not readiness scores. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(u,label)=>u?'<a href="'+esc(u)+'">'+esc(label)+'</a>':'';
function prepare(state,engine,editions){
 const environment=window.VersionCompassEnvironment?.assess(state)||{records:[],active:false};
 const features=engine?engine.selectedFeatures():[],technical=engine?engine.selectedTechnicalChanges().map(row=>window.VersionCompassTechnical.present(row,state)):[];
 const readiness=engine?engine.selectedReadinessItems():[],compat=engine?.compatibilityAssessment();
 const issues=[];
 const condition=engine?.routeCondition?.();
 if(condition?.id==='kv-store-bridge')issues.push({title:condition.title,impact:condition.detail,
   question:'What intermediate build and KV Store version does this deployment require before 10.6?',
   source:condition.source,target:'#path-title'});
 if(compat&&compat.status!=='ok')issues.push({title:compat.title,impact:compat.detail,question:state.product==='observability'?'What host versions and prerequisites apply to each selected integration?':'For '+state.product+' '+state.to+' on '+state.platform+' '+state.host+', what exact supported pairing and deployment prerequisites must we satisfy?',source:compat.source,target:'#compatibility-gate'});
 for(const r of environment.records.filter(r=>['conflicting','not_established'].includes(r.availability)||(r.regimes.some(x=>x!=='commercial')&&r.authorization!=='documented'))){
  issues.push({title:r.feature,impact:r.detail,question:'Is '+r.feature+' supported for '+r.provider+' in '+r.regionLabels.join(', ')+' under '+r.regimes.join(' / ')+'? Please confirm feature scope separately from offering authorization.',source:r.citations[0]?.url,target:'#environment-overview'});
 }
 if(environment.active&&!environment.records.length&&!environment.errors?.length)issues.push({title:'Environment evidence missing',impact:'No supporting record matches these filters. Availability is not established.',question:'Can Splunk provide dated evidence for this exact provider, region, compliance scope and product?',target:'#environment-overview'});
 if(editions)for(const c of editions.conflicts)issues.push({title:c.title,impact:c.meaning,question:c.question,source:editions.sources[c.claims[0].src[0]].u,target:'#conflict-'+c.id});
 const risks=engine?.selectedBreakingChanges()||[];
 const sources=new Set([...features,...technical,...readiness,...risks].flatMap(r=>[r.source,r.supportingSource]).filter(Boolean));if(compat)sources.add(compat.source);
 const incomplete=[],unavailable=[];
 const register=window.VersionCompassSources?.sources;
 const known=new Set(Array.isArray(register)?register.map(r=>r?.url):[]);
 for(const url of sources){
   if(!known.has(url))continue;
   let d;
   try{
     const api=window.VersionCompassAnswers;
     d=api?.sourceDetail?api.sourceDetail(url):window.VersionCompassHealth?.describe?.(url);
   }catch{}
   if(d?.unavailable||!Array.isArray(d?.flags))unavailable.push(url);
   else if(d.flags.includes('unverified'))incomplete.push(url);
 }
 if(unavailable.length)issues.push({title:'Source health unavailable',impact:'Some citations have no usable health summary. Their history cannot establish current support.',question:'Can the affected sections be confirmed before this decision?',source:unavailable[0],target:'?view=about&source_search='+encodeURIComponent(unavailable[0])+'#sources-title'});
 if(incomplete.length)issues.push({title:'Source check incomplete',impact:'Some cited evidence could not be checked automatically. This does not establish that a link is broken.',question:'Which affected claims need current confirmation before we act?',source:incomplete[0],target:'?view=about&source_health=unverified#sources-title'});
 const unverified=(Array.isArray(register)?register:[]).filter(r=>r&&sources.has(r.url)&&(!r.reviewed||['Needs reconciliation','Out of date'].includes(r.status)));
 if(unverified.length)issues.push({title:'Evidence needs review',impact:unverified.length+' cited sources have no recorded verification date or have unresolved findings. This does not prove their claims are wrong.',question:'Before approving this plan, can the affected version-specific requirements be checked against the current official documents?',source:unverified[0].url,target:'?view=about&source_search='+encodeURIComponent(unverified[0].url)+'#sources-title'});
 const keys=new Set([...features.map(f=>'feature:'+state.product+':'+f.title),...technical.filter(t=>!t.held).map(t=>'technical:'+state.product+':'+t.component),...environment.records.map(r=>'environment:'+r.id)]);
 if(state.product==='es' && state.to==='8.8' && state.platform==='enterprise')keys.add('compatibility:es:8.8-enterprise');
 if(editions)editions.capabilities.forEach(c=>keys.add('edition:'+c.id));
 const changes=Object.entries(window.VersionCompassUpdates?.entries||{}).filter(([key,e])=>keys.has(e.recordKey||key)&&(!e.milestones||technical.some(t=>'technical:'+state.product+':'+t.component===(e.recordKey||key)&&window.VersionCompassUpdates.applicable(e,t)))).map(([entryKey,e])=>({...e,key:e.recordKey||entryKey,entryKey})).sort((a,b)=>b.date.localeCompare(a.date)||a.entryKey.localeCompare(b.entryKey));
 // Preserve the original dated record. Readers of today's plan must be able
 // to distinguish a withdrawn interpretation from a current recommendation.
 const supersededEnterprise = new Map([
  ['technical-history:platform:Enterprise 10.4 October security floor:2026-10-09-cycle16','2026-10-09'],
  ['technical-history:platform:Enterprise 10.4 maintenance target:2026-09-26','2026-09-26'],
  ['technical:platform:Enterprise 10.4 maintenance target','2026-09-30']
 ]);
 for(const change of changes){
  if(supersededEnterprise.has(change.entryKey) && supersededEnterprise.get(change.entryKey)===change.date){
   change.version='Superseded · Historical only · '+change.version;
  }
  if((change.entryKey==='technical:platform:ES cohosted KV Store boundary' && change.cycle===36) ||
     (change.entryKey==='compatibility:es:8.8-enterprise' && change.cycle===30)){
   change.version='ES host guidance superseded';
   change.detail='Historical entry. The December 22, 2026 source comparison supersedes the October interpretation. The current matrix gives no separate ruling for 10.6.1.0 or 10.6.1.1. No patch exception is listed. Hold packages such as 10.6.1.1 and 10.6.2.5 unless Splunk confirms support.';
  }
 }
 const blockers=[...risks,...readiness].filter(i=>i.level==='Blocker');
 const requiredChecks=[...risks,...readiness].filter(i=>i.level==='Required').concat(technical.filter(i=>
  (i.held || i.actionLevel==='Required') &&
  !risks.some(r=>r.technicalComponent===i.component && r.milestone===i.milestone)).map(i=>({
  title:i.component,detail:i.action,source:i.source,
  ...(i.component==='Enterprise 10.4 maintenance target' && i.supportingSource ? {supportingSource:i.supportingSource} : {})
 })));
 return {decision:{features,readiness,issues,changes,environment,compat,blockers,requiredChecks},technical,risks};
}
function model(state,engine,editions){
 return prepare(state,engine,editions).decision;
}
function questions(items){return items.length?items.map(i=>'<article class="decision-question"><h4>'+esc(i.title)+'</h4><p><strong>Decision affected:</strong> '+esc(i.impact)+'</p><p><strong>Ask / verify:</strong> '+esc(i.question)+'</p><p>'+link(i.target,'View affected guidance')+' '+link(i.source,'Official evidence')+'</p></article>').join(''):'<p>No explicit unresolved issue is recorded for these selections. This is not confirmation that the environment is ready.</p>';}
const expanded=new Map();
function mount(id,state,engine,editions,report){
 const box=report||document.getElementById(id);if(!box)return;
 const {decision:m,technical,risks}=prepare(state,engine,editions),summary=engine?window.VersionCompassGuidance.takeaway(state):null;
 const gainsList = summary?.highlights ?? (editions?.highlights || []).map(item => ({
   text: item.title, source: editions.sources?.[item.src?.[0]]?.u
 }));
 const gains = gainsList.length ? gainsList.map(item => '<li>'+esc(item.text)+' '+link(item.source,'Source')+'</li>').join('') : editions ? '<li>Compare documented Essentials and Premier capabilities, with deployment and entitlement qualifications.</li>' : '<li>No curated capability milestone in this interval.</li>';
 const before=summary?.prerequisite;
 const validation=m.readiness.filter(i=>/Validate|Test/i.test(i.level)).slice(0,3);
 const brief=engine && window.VersionCompassBrief;
 box.innerHTML=(brief?brief.render(brief.brief(state,engine)):'')+'<h2 id="takeaway-title">'+(editions?'This comparison':'This route')+' at a glance</h2><p class="decision-compact">'+esc((editions?editions.capabilities.length:m.features.length)+' capabilities covered')+' · '+link(editions?'#edition-deployment':'#breaking-title',m.blockers.length+' potential blockers')+' · '+link(editions?'#edition-deployment':'#required-checks',m.requiredChecks.length+' required checks')+' · '+link('#decision-questions',m.issues.length+' evidence questions')+'</p><details class="decision-details"'+(expanded.get(id)?' open':'')+'><summary><span class="decision-expand-label">Expand details</span><span class="decision-collapse-label">Hide details</span></summary><div class="decision-grid"><div><h3>'+(editions?'Edition highlights':'Release highlights')+'</h3><ul>'+gains+'</ul>'+link(editions?'#edition-matrix-title':'#value-title','Explore capabilities')+'</div><div><h3>What must happen first</h3><p>'+esc(before?.text||'Confirm deployment, licensing and supported service pairing before choosing an edition or planning rollout.')+'</p>'+link(before?.source,'Source')+' '+link(editions?'#edition-deployment':'#readiness-title','Review prerequisites')+'</div><div><h3>What needs validation</h3>'+(validation.length?'<ul>'+validation.map(i=>'<li>'+esc(i.title)+' '+link(i.source,'Source')+'</li>').join('')+'</ul>':'<p>Validate exact maintenance versions, integrations, permissions and deployment-specific requirements.</p>')+link(editions?'#edition-deployment':'#readiness-title','Review validation work')+'</div><div><h3>What remains uncertain</h3><p>'+esc(m.issues.length?m.issues.length+' recorded questions need resolution.':'No explicit unresolved question is recorded. Environment-specific validation is still required.')+'</p><a href="#decision-questions">Review questions</a></div></div><section id="required-checks" class="decision-list"><h3>Required checks · '+m.requiredChecks.length+'</h3>'+m.requiredChecks.map(i=>'<p><strong>'+esc(i.title)+'</strong> '+esc(i.detail)+' '+link(i.source,'Source')+(i.supportingSource?' '+link(i.supportingSource,'Supporting advisory'):'')+'</p>').join('')+'</section><section id="decision-questions" class="decision-list"><h3>Questions to resolve · '+m.issues.length+'</h3>'+questions(m.issues)+'</section><details id="comparison-changes"><summary>What changed for this comparison?</summary><p>Guide changes relevant to these selections, including markers that have rolled off. History begins September 25, 2026; absence of an entry is not proof of no upstream change.</p><label>On or after <input type="date" id="changes-since" value="2026-09-25" min="2026-09-25"></label><div id="comparison-change-list"></div></details><div class="report-provenance"><p>'+(window.VersionCompassDelivery?.message?'Static fallback':'Live guidance')+' · Content revision <code>'+esc(window.VersionCompassRevision?.id||'Not recorded')+'</code>. Shared links may change as evidence evolves.</p><button type="button" data-save-snapshot'+(state.environmentErrors?.length?' disabled':'')+'>Save dated snapshot (.html)</button><span class="snapshot-status" role="status"></span></div></details>';
 box.querySelector('.decision-compact').addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const t=document.getElementById(a.hash.slice(1));if(t){let p=t;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}t.setAttribute('tabindex','-1');t.focus();}});
 // Render additional controls only in the interactive page. Keep the
 // existing brief, assessments and citation roles intact in every format.
 if (!report && window.VC21 && engine && state.product==='platform' &&
     state.platform==='enterprise' && !state.environmentErrors?.length) {
   const panel=box.querySelector('.route-brief');
   if(panel){
     const tasks=[...new Set([...m.issues.map(r=>r.question), ...m.blockers.map(r=>r.title),
       ...m.readiness.map(r=>r.title)].filter(Boolean))].slice(0,4);
     const check=window.VC21.checklist('Review checklist',tasks,[state.product,state.platform,state.from,state.to]);
     if(check){
       const wrapper=document.createElement('div');
       wrapper.className='vc21-overview';
       panel.before(wrapper);wrapper.append(panel);
       wrapper.insertAdjacentHTML('beforeend',check);
       if(engine.routeCondition?.())wrapper.classList.add('vc21-caution');
     }
   }
 }
 const disclosure=box.querySelector('.decision-details');if(!report)disclosure.addEventListener('toggle',()=>expanded.set(id,disclosure.open));
 const input=box.querySelector('#changes-since'),list=box.querySelector('#comparison-change-list');
 function draw(){const rows=m.changes.filter(c=>!input.value||c.date>=input.value);list.innerHTML='<p>Guide changes on or after '+esc(input.value||'the start of recorded history')+'.</p><p role="status">'+rows.length+' recorded changes match this date and comparison.</p>'+rows.map(c=>'<article><h4>'+esc(c.date+' · '+c.kind+' · '+c.version)+'</h4><p>'+esc(c.detail)+'</p>'+link(c.source,'Supporting source')+'</article>').join('');}
 if(report){
   // Use current editorial data. Only presentation choices come from the
   // live panel. Do not clone its old claims, focus, blob links or status.
   const live=document.getElementById(id);
   const since=live.querySelector('#changes-since');
   if(since)input.value=since.value;
   for(const selector of ['.decision-details','#comparison-changes']){
     const open=live.querySelector(selector)?.open;
     if(open!==undefined)box.querySelector(selector).open=open;
   }
 }else input.addEventListener('change',draw);
 draw();
 // Only this synchronous render consumes the same screened rows. No caller
 // may submit prevalidated inputs, and the next render starts from scratch.
 if(engine)return {summary,technical,risks,features:m.features,readiness:m.readiness};
}
window.VersionCompassDecision={model,mount,questions};
}());
