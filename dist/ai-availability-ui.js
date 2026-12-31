(function(){
  'use strict';
  const a=window.VersionCompassAIAvailability,d=a.data(),parsed=a.read(location.search),state=parsed.state,esc=a.esc;
  const main=document.querySelector('main');
  document.documentElement.classList.add('perspective-enabled');
  document.body.classList.add('editions-preview','ai-view');
  document.title='Version Compass | AI Availability';
  document.querySelector('.skip-link').href=parsed.errors.length?'#ai-warning':'#ai-lens';
  const agentNote=document.querySelector('.agent-note');if(agentNote)agentNote.hidden=true;
  const options=(rows,value)=>Object.entries(rows).map(([key,label])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>').join('');
  const control=(label,id,rows,value)=>'<label>'+esc(label)+'<select id="'+id+'">'+options(rows,value)+'</select></label>';
  const firstChoice=rows=>rows.length?{'':'Choose a capability',...Object.fromEntries(rows.map(r=>[r.id,r.title]))}:{'':'No matches'};
  main.innerHTML=`
    <section class="hero ai-hero" aria-labelledby="ai-title">
      <div class="eyebrow">AI AVAILABILITY</div>
      <h1 id="ai-title">Check a capability</h1>
      <div id="ai-lens" class="ai-lens" ${parsed.errors.length?'hidden':''}>
        ${control('Product','ai-product',a.products,state.aiProduct)}
        ${control('Jump to capability','ai-jump',{},'')}
        <button type="button" id="ai-inspect" disabled>View</button>
      </div>
      <div class="report-actions"><button id="copy-link" type="button">Copy report link</button><button id="print-report" type="button">Print / save PDF</button><span id="share-status" role="status"></span></div>
    </section>
    <div class="ai-body">
      <aside id="ai-warning" class="ai-warning" role="alert" hidden></aside>
      <div id="ai-content">
        <section id="ai-selection" class="ai-section" aria-labelledby="ai-filter-title">
          <h2 id="ai-filter-title">Service context</h2>
          <div class="ai-controls">
            ${control('View','ai-mode',a.modes,state.mode)}
            <label>Find a capability<input id="ai-search" type="search" maxlength="200" placeholder="SPL, episodes, investigations…" value="${esc(state.q)}"></label>
            ${control('Deployment','ai-deployment',a.deployments,state.deployment)}
            ${control('Service environment','ai-compliance',a.regimes,state.compliance)}
            ${control('Hosting provider','ai-provider',a.providers(),state.csp)}
            ${control('AI service region','ai-region',{},state.region)}
            ${control('ES edition','ai-edition',a.editions,state.edition)}
            ${control('Evidence version','ai-version',{},state.aiVersion)}
          </div>
          <p id="ai-context-feedback" class="ai-note" role="status"></p>
          <p class="ai-note">Evidence versions identify documentation. Confirm installed versions separately. Region refers to the AI service. Azure labels for SAIA and Platform geography differ.</p>
          <a href="#ai-results" class="ai-jump-link">View matching capabilities ↓</a>
        </section>
        <section id="ai-results" class="ai-section" aria-labelledby="ai-result-title">
          <div class="ai-results-heading"><h2 id="ai-result-title">Capabilities and conditions</h2>
            <p id="ai-count" role="status"></p></div>
          <p id="ai-context" class="ai-note"></p>
          <p id="ai-hidden-capability" class="ai-note" role="status"></p>
          <div id="ai-comparison" hidden></div>
          <div id="ai-cards" class="ai-card-grid"></div>
        </section>
        <section id="ai-boundaries" class="ai-section">
          <h2>What the evidence covers</h2>
          <p>${esc(d.boundary)}</p><p>${esc(d.regulatedQualification)}</p>
          <p>“Not established” means that this exact combination needs more evidence. Model settings can change processing location. Check the product guidance separately.</p>
        </section>
        <section id="ai-sources" class="ai-section">
          <h2>Sources and review scope</h2>
          <p>Catalog check recorded ${esc(d.checked)}. Each capability and citation carries its own dates.</p>
          <details><summary>View sources and supporting sections</summary>${a.directory()}</details>
          <p>Maintained by the existing Release, ES Editions and CSP/FedRAMP watches. Guidance Audit independently checks completeness. ES 8.8 Essentials uses its independently reviewed regional table. ITSI subagent-specific and CMP agent-specific regional rollout remain bounded verification backlog items.</p>
        </section>
      </div>
    </div>`+a.report(state);
  const get=id=>document.getElementById(id);
  function regions(){
    const rows=a.regions().filter(r=>state.csp==='all'||r.provider===state.csp);
    get('ai-region').innerHTML=options({all:'Any service region',...Object.fromEntries(rows.map(r=>[r.id,a.providers()[r.provider]+' · '+r.label]))},state.region);
  }
  function versions(){get('ai-version').innerHTML=options(Object.fromEntries(a.versions(state.aiProduct).map(v=>[v,v==='all'?'All documented versions':v])),state.aiVersion);}
  regions();versions();
  if(parsed.errors.length){
    get('ai-warning').hidden=false;get('ai-warning').innerHTML='<h2>This AI availability link needs correction</h2><ul>'+parsed.errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul><p>Original input: <code>'+esc(parsed.original)+'</code></p><a href="'+esc(a.url({...a.read('?view=ai-availability').state,theme:state.theme==='cisco'?'cisco':''}))+'">Open a fresh AI Availability view</a>';
    get('ai-content').hidden=true;get('copy-link').disabled=true;get('print-report').disabled=true;document.querySelector('main>.ai-report').remove();
  }
  // Use the same held records and scoped assessments as the reports. The
  // jump control is navigation only. It never creates a second report filter.
  function inspect(rows){
    const jump=get('ai-jump'),anchor=location.hash.slice(1);
    const target=rows.some(r=>r.id===anchor);
    jump.innerHTML=options(firstChoice(rows),target?anchor:'');
    jump.disabled=!rows.length;
    get('ai-inspect').disabled=!jump.value;
    get('ai-hidden-capability').textContent=!target&&d.capabilities.some(r=>r.id===anchor)?
      'The linked capability is outside these filters. Change the product, evidence version or search to find it.':'';
    for(const row of rows){
      const card=get(row.id);
      const heading=card.querySelector('h3'),detail=card.querySelector('.ai-assessment');
      const proof=card.querySelector('details'),label=proof.querySelector('summary');
      const evidence=card.querySelector('.ai-evidence');
      const excluded=card.querySelector('.ai-unavailable');
      const needsReview=!excluded&&!card.querySelector('.ai-conditional,.ai-available');
      // Never derive a positive outcome from a minimum or a region. Lift the
      // evaluator's exact explanation, including any conflict, above description.
      const note=document.createElement('div');
      note.className='vc21-note '+(needsReview||excluded?'warning':'neutral');
      const title=document.createElement('h4');
      title.textContent=needsReview?'Review needed':'What applies here';
      note.append(title,detail);
      heading.after(note);
      const next=document.createElement('p');
      next.className='ai-next';
      next.textContent=needsReview?'Check the cited limits for the exact deployment before relying on this capability.'
        :excluded?'Review the documented exclusion for this service context.'
        :'Confirm the specific prerequisites, entitlement and access before enabling this capability.';
      proof.before(next);
      // Move the complete scoped date line from the evidence block. This
      // keeps pairing and regional checks separate from capability reviews.
      const dates=evidence.firstChild;
      if(dates?.nodeType===3&&dates.textContent.trim()){
        const line=document.createElement('p');
        line.className='ai-recorded';
        dates.textContent=dates.textContent.replace(/\s*·\s*$/,'');
        line.append(dates);
        proof.before(line);
      }
      const cited=evidence.querySelectorAll('a').length;
      label.textContent='Requirements and evidence · '+cited+(cited===1?' citation':' citations');
      if(row.id==='ai-itsi-subagent'){
        const link=document.createElement('a');
        const destination='/?view=advisor&goal=itsi-versions';
        link.className='ai-jump-link';
        link.href=window.VersionCompassTheme?.href(destination)||destination;
        link.textContent='Review ITSI dependencies in Advisor →';
        link.rel='noreferrer';
        card.append(link);
      }
      if(row.id===anchor)card.classList.add('ai-picked');
    }
  }
  get('ai-jump').addEventListener('change',event=>{get('ai-inspect').disabled=!event.target.value;});
  get('ai-inspect').addEventListener('click',()=>{
    const id=get('ai-jump').value;
    if(parsed.errors.length||!id||!a.matching(state).some(r=>r.id===id))return;
    const card=get(id);
    get('ai-cards').querySelector('.ai-picked')?.classList.remove('ai-picked');
    card.classList.add('ai-picked');
    get('ai-hidden-capability').textContent='';
    history.replaceState(null,'',a.url(state,'#'+id));
    card.tabIndex=-1;
    card.focus({preventScroll:true});
    card.scrollIntoView({block:'start',behavior:'instant'});
  });
  function render(){
    if(parsed.errors.length)return;
    const rows=a.matching(state);
    get('ai-count').textContent=rows.length+' of '+d.capabilities.length+' curated AI capabilities';
    get('ai-context').textContent=(state.mode==='compare'?'The table compares environments. The individual cards below use the following selection. ':'')+a.context(state);
    get('ai-comparison').hidden=state.mode!=='compare';
    get('ai-comparison').innerHTML=state.mode==='compare'?a.comparison(rows,state):'';
    get('ai-cards').innerHTML=rows.length?rows.map(r=>a.record(r,state)).join(''):'<p class="ai-empty">No capabilities match these filters. Change the product, evidence version or search. This is a curated inventory.</p>';
    inspect(rows);
    get('ai-deployment').disabled=state.mode==='compare';get('ai-compliance').disabled=state.mode==='compare';
    get('ai-edition').disabled=!['all','es'].includes(state.aiProduct);
    history.replaceState(null,'',a.url(state,location.hash));
    document.querySelector('main>.ai-report').outerHTML=a.report(state);
  }
  const fields={'ai-mode':'mode','ai-product':'aiProduct','ai-deployment':'deployment','ai-compliance':'compliance','ai-provider':'csp','ai-region':'region','ai-edition':'edition','ai-version':'aiVersion'};
  for(const [id,key]of Object.entries(fields))get(id).addEventListener('change',e=>{
    state[key]=e.target.value;get('ai-context-feedback').textContent='';
    if(key==='csp'){
      const r=a.regions().find(r=>r.id===state.region);
      if(r&&state.csp!=='all'&&r.provider!==state.csp){state.region='all';get('ai-context-feedback').textContent='The previous service region did not match this provider and was cleared.';}
      regions();
    }
    if(key==='aiProduct'){
      if(!a.versions(state.aiProduct).includes(state.aiVersion)){state.aiVersion='all';get('ai-context-feedback').textContent='The evidence-version filter was reset for the selected product.';}
      versions();
    }
    render();
  });
  get('ai-search').addEventListener('input',e=>{state.q=e.target.value;render();});
  get('copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(new URL(a.url(state,location.hash),location.origin).href);get('share-status').textContent='Link copied.';}catch{get('share-status').textContent='Copy this address: '+location.href;}});
  get('print-report').addEventListener('click',()=>window.print());
  window.VersionCompassBuildSnapshot=()=>{if(parsed.errors.length)throw Error('Correct the AI availability link before exporting.');return a.report(state);};
  const header=document.querySelector('.site-header');
  new ResizeObserver(()=>document.documentElement.style.setProperty('--perspective-header-height',header.getBoundingClientRect().height+'px')).observe(header);
  render();
}());
