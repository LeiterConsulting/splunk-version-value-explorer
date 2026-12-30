(function () {
  'use strict';
  const original = window.VersionCompassEditions;
  const data = window.VersionCompassAnswers?.heldEditions?.(original) || original;
  const params = new URLSearchParams(location.search);
  const environment=window.VersionCompassEnvironment, envLink=environment.read(location.search);
  const envState={product:'es',platform:'cloud',view:'es-editions',to:data.release,environment:envLink.value,environmentErrors:envLink.errors};
  const themed = value => {const u=new URL(value,'https://versioncompass.com/');environment.append(u.searchParams,envState.environment);const url=u.pathname+u.search+u.hash;return window.VersionCompassTheme ? window.VersionCompassTheme.href(url) : url;};
  const allowedFilters = ['all','essentials','premier','changed','review'];
  const state = { filter: allowedFilters.includes(params.get('filter')) ? params.get('filter') : 'all', query: (params.get('q') || '').slice(0,200), release: Object.hasOwn(data.history,params.get('release')) ? params.get('release') : data.release };
  const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const selectionErrors = [];
  for (const key of ['view','preview','release','filter','q','product']) if (params.getAll(key).length > 1) selectionErrors.push('Repeated '+key+' values require an explicit selection.');
  if (params.has('view') && (params.get('view') !== 'es-editions' || params.has('preview'))) selectionErrors.push('Conflicting view markers require an explicit selection.');
  if (params.has('release') && !Object.hasOwn(data.history,params.get('release'))) selectionErrors.push('The history release is empty or unsupported.');
  if (params.has('filter') && !allowedFilters.includes(params.get('filter'))) selectionErrors.push('The capability filter is unsupported.');
  if (['from','to','host','platform'].some(key=>params.has(key)) || params.has('product') && params.get('product') !== 'es') selectionErrors.push('This link contains comparison fields that cannot be converted to edition history.');
  if (selectionErrors.length) {
    document.title = 'Version Compass | Resolve ES editions selection';
    document.querySelector('.skip-link').href = '#edition-comparison';
    document.querySelector('main').innerHTML = '<section class="hero edition-hero" id="edition-comparison"><p class="eyebrow">ENTERPRISE SECURITY · LINK RECOVERY</p><h1 id="edition-title">Choose the intended history release</h1><div class="edition-caution" role="alert"><p>The original selection cannot produce a confirmed comparison. Copy Link, PDF and saved HTML are unavailable until you explicitly choose a release.</p><ul>'+selectionErrors.map(error=>'<li>'+esc(error)+'</li>').join('')+'</ul></div><p><strong>Original link</strong></p><p class="edition-qualification">'+esc(location.search+(location.hash||''))+'</p><label class="edition-history-control">History release<select id="edition-recover-history"><option value="">Choose a release</option>'+Object.keys(data.history).map(version=>'<option value="'+esc(version)+'">ES '+esc(version)+'</option>').join('')+'</select></label><p>Opening the chosen history clears ambiguous history/search fields and foreign comparison fields. Cloud environment values are preserved, including values that still require warning resolution. Valid theme, perspective, search, filter and anchor values are retained.</p><button id="edition-recover-open" type="button" disabled>Open chosen history</button><div class="edition-toolbar"><button id="edition-copy" type="button" disabled>Copy comparison link</button><button id="edition-print" type="button" disabled>Print / save PDF</button></div></section>';
    const choice=document.getElementById('edition-recover-history'), open=document.getElementById('edition-recover-open');
    document.getElementById('edition-copy').disabled=true;document.getElementById('edition-print').disabled=true;open.disabled=true;
    choice.addEventListener('change',()=>{open.disabled=!Object.hasOwn(data.history,choice.value);});
    open.addEventListener('click',()=>{
      if(!Object.hasOwn(data.history,choice.value))return;
      const recovered=new URLSearchParams({view:'es-editions',release:choice.value});
      for(const key of ['theme','perspective','q','filter']) if(params.getAll(key).length===1 && (key!=='filter'||allowedFilters.includes(params.get(key)))) recovered.set(key,params.get(key));
      // A history choice never confirms or clears a Cloud environment choice.
      for(const key of environment.keys) for(const value of params.getAll(key)) recovered.append(key,value);
      location.href=location.pathname+'?'+recovered+(location.hash||'');
    });
    window.VersionCompassBuildSnapshot=()=>{throw Error('Resolve the ES editions selection before exporting.');};
    return;
  }
  const links = keys => keys.map(key => '<a href="'+esc(data.sources[key].u)+'" target="_blank" rel="noopener noreferrer">'+esc(data.sources[key].t)+' ↗</a>').join(' · ');
  // The edition column answers inclusion. Version, quota and deployment
  // questions stay attached to their specific uses, regardless of inclusion.
  // Scope links are part of the recorded evidence. The health renderer is
  // optional and cannot remove a question from search, print or the matrix.
  const cards=window.VersionCompassSources?.health?.questions?.cards;
  function related(id){
    if(Array.isArray(cards))return cards.filter(q=>q?.area==='editions'&&q.targets?.includes(id));
    try{return window.VersionCompassHealth?.questions?.('editions',id)||[];}catch{return [];}
  }
  function scopeLinks(id,report=false){
    const entries=related(id);
    if(!entries.length)return '';
    return '<div class="edition-scope-links"><strong>Confirm scope</strong><ul>'+entries.map(c=>
      '<li><a href="#'+(report?'report-':'')+'conflict-'+esc(c.id)+'">'+esc(c.label)+'</a> · '+esc(c.title)+'</li>').join('')+'</ul></div>';
  }
  function includeCapability(c){
    const qs=related(c.id);
    const eligible=state.filter==='all'||
      state.filter==='essentials'&&['yes','part'].includes(c.ess.v)||
      state.filter==='premier'&&c.ess.v==='no'&&c.prem.v!=='no'||
      state.filter==='changed'&&['new','updated'].includes(c.tag)||
      state.filter==='review'&&(qs.length>0||c.ess.v==='review'||c.prem.v==='review');
    const text=[JSON.stringify(c),...qs.flatMap(q=>[q.label,q.title,q.limit])].join(' ');
    return eligible&&text.toLowerCase().includes(state.query.toLowerCase());
  }
  const sources = keys => '<p class="edition-sources">'+links(keys)+'</p>';
  const jump = ids => '<p class="edition-jumps">'+ids.map(id=>'<a href="'+esc(themed('?view=es-editions&q='+encodeURIComponent(data.capabilities.find(c=>c.id===id).name)+'#edition-matrix-title'))+'">'+esc(data.capabilities.find(c=>c.id===id).name)+' →</a>').join('')+'</p>';
  const status = cell => '<strong class="edition-status status-'+esc(cell.v)+'">'+({yes:'Included',no:'Not included',part:'Conditional',review:'Confirm scope'}[cell.v])+'</strong><span>'+esc(cell.n || '')+'</span>';
  const evidence=c=>window.VersionCompassEvidence?.html({claim:c.name+': '+c.desc,scope:'ES '+data.release+' · Essentials / Premier · '+c.lane,urls:c.src.map(k=>data.sources[k].u),
    citations:c.id==='detection-builder' ? c.src.map(k=>{
      const source=data.sources[k];
      return {url:source.u, title:source.t, section:k==='agentic88' ? source.section+' · Detection Builder Agent row' : source.section,
        separateWorkflow:k==='agentic88' ? 'advisor.soc-workflow' : null};
    }) : [],qualification:c.flag||'Edition inclusion is separate from deployment, activation and pairing requirements.'})||'';
  const refKeys = Object.keys(data.sources);
  const sourceRegister = new Map((window.VersionCompassSources?.sources || []).map(source => [source.url, source]));
  function sourceCheckDate(source) {
    const entry = sourceRegister.get(source.u);
    return entry?.reviewedLabel && entry.reviewed === source.reviewed ? entry.reviewedLabel : source.reviewed;
  }
  const refs = keys => '<span class="report-citations">'+keys.map(key=>'<a href="#report-ref-'+esc(key)+'">['+(refKeys.indexOf(key)+1)+']</a>').join(' ')+'</span>';
  const reportCell = cell => '<strong>'+({yes:'Included',no:'Not included',part:'Conditional',review:'Confirm scope'}[cell.v])+'</strong><br>'+esc(cell.n || '');
  const releaseLabel = () => 'ES '+esc(data.release)+(data.releaseStage?' · '+esc(data.releaseStage):'');
  function historyScope(entry){
    if(!entry.src)return 'Historical grouping from the ES 8.7 Cloud matrix. No separate review of this release is recorded here.';
    return entry.src.map(key=>data.sources[key].t+' · Review recorded '+(data.sources[key].reviewed||'without a date')).join(' · ');
  }
  const reportHistory = () => {const entry=data.history[state.release],historySources=entry.src||['matrix'];return '<h2>Edition release history · ES '+esc(state.release)+'</h2><p>Selected release-specific edition highlights; not a complete entitlement, deployment or compatibility assessment. '+esc(historyScope(entry))+' · '+refs(historySources)+'</p>'+[['Essentials (also in Premier)',entry.e],['Premier column',entry.p]].map(([title,items])=>'<h3>'+title+'</h3><ul>'+items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>').join('')+'<p>'+(entry.qualification?esc(entry.qualification):'Earlier entries preserve the cited Cloud matrix grouping and do not define every current entitlement.')+' '+refs(historySources)+'</p>';};
  // Screen controls are hidden on paper and absent offline. Link to the matching report sections.
  const decisionReport=()=> (document.getElementById('edition-decision-summary')?.innerHTML||'')
    .replace(/ id="([^"]*)"/g,(_,id)=>id==='decision-questions'?' id="report-decision-questions"':'')
    .replace(/href="#(edition-matrix-title|edition-deployment|decision-questions|conflict-[a-z0-9-]+)"/g,'href="#report-$1"')
    .replace(/href="#environment-overview"/g,'href="#edition-environment-report"');
  function report(){const html=rawReport();const complete=window.VersionCompassReports?.decorate(html)||html;return '<div class="edition-report">'+complete.replace('class="edition-report"','class="edition-report-body"')+'</div>';}
  function rawReport() { return `<article class="edition-report" aria-label="Printable ES editions report">
    <header class="report-title"><p>VERSION COMPASS / ENTERPRISE SECURITY</p><h1>Essentials &amp; Premier</h1><p class="report-subtitle">Capability comparison and deployment guidance</p><p>${releaseLabel()} · Matrix baseline reviewed ${esc(data.reviewed)} · Public-source edition comparison</p></header>
    <p class="report-disclaimer">Independent public-source comparison. Not an official Cisco or Splunk publication. <a href="${esc(themed('https://versioncompass.com/?view=es-editions'))}">Online comparison ↗</a></p>
    <p>This report includes all ${data.capabilities.length} capabilities and their qualifications, regardless of screen filters. Numbered citations link to the source directory. History reflects the selected release.</p>
    <section id="edition-environment-report" class="report-section">${environment.assess(envState).active ? "<h2>Cloud environment</h2>"+printEnvironment() : ""}</section>
    <section class="report-section"><h2>Decision context</h2><div id="edition-decision-print">${decisionReport()}</div></section><h2>Edition overview</h2><p><strong>Essentials:</strong> the shared SIEM foundation includes Detection Studio, TIM, Exposure Analytics and the ES AI Assistant. The editions overview lists the assistant on Cloud and on-premises through Cloud Connect for both editions. Verify the exact deployment, region and component prerequisites. Cloud Connect lists TIM, but its Cloud compatibility table marks on-premises use unavailable. Confirm access with Splunk. ${refs(['editions','cloudcx88','regions88'])}</p>
    <p><strong>Premier in ES ${esc(data.release)}:</strong> adds native SOAR, UEBA and Automated Threat Analysis. Check release history for later changes to Essentials. SOAR-dependent capabilities still require a supported, configured pairing. ${refs(['editions','regions'])}</p>
    <h2>What changed in ES ${esc(data.release)}</h2>${data.highlights.map(h=>'<div class="report-block"><h3>'+esc(h.title)+'</h3><p>'+esc(h.text)+' '+refs(h.src)+'</p></div>').join('')}
    <p class="report-callout"><strong>Availability questions:</strong> The ES 8.8 agent table lists Connector Builder for both editions on Cloud with paired SOAR. The earlier 8.7 disagreement remains historical. Confirm Guided Response for the exact release and enhancement.</p>
    <section class="report-section"><h2 id="report-edition-matrix-title">Capability comparison</h2><p>“Included” describes edition scope, not automatic activation. Read deployment and pairing requirements alongside each status.</p>
    <table class="report-matrix"><colgroup><col style="width:54%"><col style="width:23%"><col style="width:23%"></colgroup><thead><tr><th scope="col">Capability and requirements</th><th scope="col">Essentials</th><th scope="col">Premier</th></tr></thead><tbody>${data.capabilities.map(c=>`<tr><td><h3>${esc(c.name)}${window.VersionCompassUpdates?.html("edition:"+c.id)||""}</h3><p>${esc(c.desc)}</p>${c.flag ? '<p class="report-row-note">'+esc(c.flag)+'</p>' : ''}${scopeLinks(c.id,true)}${refs(c.src)}${evidence(c)}${environment.annotation(envState,c,true)}</td><td>${reportCell(c.ess)}</td><td>${reportCell(c.prem)}</td></tr>`).join('')}</tbody></table></section>
    <section class="report-section"><h2>Source questions</h2>${data.conflicts.map(c=>`<div class="report-block report-question" id="report-conflict-${esc(c.id)}"><p class="report-label">${esc(c.kind)}</p><h3>${esc(c.title)}</h3>${c.claims.map((claim,i)=>'<p><strong>Source '+(i+1)+':</strong> '+esc(claim.text)+' '+refs(claim.src)+'</p>').join('')}<p><strong>Interpretation:</strong> ${esc(c.meaning)}</p><p><strong>Open question:</strong> ${esc(c.question)}</p></div>`).join('')}
    <h2>Capabilities in context</h2><p>These workflow groupings are editorial, not entitlement definitions.</p>${data.workflows.map(w=>'<div class="report-block"><h3>'+esc(w.title)+'</h3><p>'+esc(w.text)+' '+refs(w.src)+'</p></div>').join('')}</section>
    <section class="report-section"><h2 id="report-edition-deployment">Deployment and licensing</h2>${data.notes.map(n=>'<div class="report-block"><h3>'+esc(n.title)+'</h3><p>'+esc(n.text)+'</p><p>'+esc(n.details)+' '+refs(n.src)+'</p>'+scopeLinks(n.id,true)+'</div>').join('')}</section>
    <section class="report-section" id="edition-report-history">${reportHistory()}</section>
    <section class="report-section report-references"><h2>Public sources</h2><p>Review dates belong to this evidence set. Conflicting or incomplete claims remain qualified. Links are clickable in PDF exports that preserve hyperlinks.</p><ol>${refKeys.map(key=>'<li id="report-ref-'+esc(key)+'"><strong>'+esc(data.sources[key].t)+'</strong> · Checked '+esc(sourceCheckDate(data.sources[key]))+'<br><a href="'+esc(data.sources[key].u)+'">'+esc(data.sources[key].u)+'</a></li>').join('')}</ol></section>
  </article>`; }
  document.title = 'Version Compass | ES editions comparison';
  const agentNote = document.querySelector('.agent-note'); if (agentNote) agentNote.hidden = true;
  document.querySelector('.skip-link').href = '#edition-comparison';
  document.querySelector('main').innerHTML = `
    <section class="hero edition-hero" aria-labelledby="edition-title">
      <div class="eyebrow">ENTERPRISE SECURITY · EDITION COMPARISON</div>
      <h1 id="edition-title">Essentials and Premier. <span>Compare the differences.</span></h1>
      <p class="dek">Essentials and Premier, with deployment boundaries, prerequisites, and the public sources behind every comparison.</p>
      <div class="edition-preview-note">Independent Version Compass comparison. Not an official Cisco or Splunk tool.</div>
      ${environment.controls()}
      <div id="edition-decision-summary"></div><div class="edition-toolbar"><a href="${esc(themed('./'))}">← Release upgrade guide</a><button id="edition-copy" type="button">Copy comparison link</button><button id="edition-print" type="button">Print / save PDF</button><span id="edition-share-status" role="status"></span></div>
    </section>
    <div class="edition-body" id="edition-comparison">
      <section id="environment-overview" class="env-overview" aria-label="Cloud environment guidance" hidden></section>
      <p class="edition-asof">Edition snapshot: ${releaseLabel()} · Matrix baseline reviewed ${esc(data.reviewed)} · ${links([data.release==='8.8'?'rn88':'rn87','editions'])}</p>
      <nav class="edition-section-nav" aria-label="Editions sections"><a href="#edition-matrix-title">Compare</a><a href="#edition-conflicts">Source questions</a><a href="#edition-workflows">Workflows</a><a href="#edition-deployment">Deployment &amp; licensing</a><a href="#edition-history-title">History</a></nav>
      <div class="edition-cards">
        <article><p class="kicker">THE SHARED FOUNDATION</p><h2>Essentials</h2><p>The core SIEM workflow spans detection, triage, investigation, response and case management.</p><ul><li><strong>Detection and intelligence:</strong> Detection Studio runs on Cloud with Cloud Connect access. The Cloud Connect guide and TIM Cloud table differ on on-premises TIM access. Confirm the deployment and region.</li><li><strong>Exposure context:</strong> Exposure Analytics is listed for Cloud and on-premises.</li><li><strong>AI assistance:</strong> The overview lists the ES assistant on Cloud and on-premises through Cloud Connect. Verify the deployment and region. Individual agents have separate requirements.</li></ul>${sources(['editions','cloudcx88','regions88'])}</article>
        <article class="edition-premier"><p class="kicker">EXTENDS ESSENTIALS</p><h2>Premier</h2><p>Includes the Essentials foundation and adds automation, behavioral analytics and threat analysis.</p><ul><li><strong>SOAR:</strong> included natively, with a supported, configured pairing still required for dependent agents.</li><li><strong>UEBA:</strong> native behavioral analytics on Cloud and on-premises; coverage differs by deployment.</li><li><strong>Threat analysis:</strong> powered by Attack Analyzer, Cloud only where available.</li><li><strong>AI assistant:</strong> Cloud Connect prerequisites apply separately to each deployment.</li></ul>${sources(['editions','ueba','regions'])}</article>
      </div>
      <section class="edition-highlights"><p class="kicker">RELEASE SPOTLIGHT · ${releaseLabel()}</p><h2>What changed in ${esc(data.release)}</h2><div class="edition-three-grid">${data.highlights.map(h=>`<article><h3>${esc(h.title)}</h3><p>${esc(h.text)}</p>${sources(h.src)}</article>`).join('')}</div></section>
      <aside class="edition-caution"><strong>${data.conflicts.length} source questions need clarification.</strong> Edition scope, agent-version prerequisites and commercial eligibility have distinct qualifications. <a href="#edition-conflicts">Read the evidence side by side ↓</a></aside>
      <section class="edition-matrix-section" aria-labelledby="edition-matrix-title">
        <div class="edition-heading"><div><p class="kicker">01 / COMPARE CAPABILITIES</p><h2 id="edition-matrix-title">Essentials → Premier · ES ${esc(data.release)}</h2><p>The history selector changes the release highlights only. This comparison stays on ES ${esc(data.release)}.</p></div><p>Read the purpose and deployment scope at a glance; follow the linked evidence for implementation guidance. These rows describe the current ${releaseLabel()} snapshot.</p></div>
        <div class="edition-controls"><label>Find a capability<input id="edition-search" type="search" maxlength="200" placeholder="Search capabilities and prerequisites" value="${esc(state.query)}"></label><label>Show<select id="edition-filter"><option value="all">All capabilities</option><option value="essentials">Included in Essentials</option><option value="premier">Premier additions</option><option value="changed">Recent additions and updates</option><option value="review">Confirm scope</option></select></label></div>
        <label class="edition-share-search"><input type="checkbox" id="edition-share-search" autocomplete="off" disabled>Include this search in the next copied link</label>
        <p id="edition-count" role="status"></p><p id="edition-scope-note" hidden>Questions can concern a particular version, deployment or limit. Inclusion alone does not settle those questions. <a href="#conflict-activity-pricing">Check commercial terms separately</a>.</p><p class="edition-print-note">Printed report includes every capability and its citations. Search filters do not omit content.</p>
        <div class="edition-column-labels" aria-hidden="true"><span>Capability / public sources</span><span>Essentials</span><span>Premier</span></div>
        <div id="edition-rows">${data.capabilities.map(c => `<article class="edition-row" data-id="${esc(c.id)}"><div class="edition-row-grid"><div><h3>${esc(c.name)}${window.VersionCompassUpdates?.html("edition:"+c.id)||""}</h3><small>${esc(c.lane)}${c.tag ? ' · '+({new:'New',updated:'Updated',conf:'Announcement context'}[c.tag]) : ''}</small><p class="edition-description">${esc(c.desc)}</p>${scopeLinks(c.id)}${sources(c.src)}${evidence(c)}<div id="env-cap-${esc(c.id)}"></div></div><div class="edition-cell"><span class="edition-mobile-label">Essentials</span>${status(c.ess)}</div><div class="edition-cell"><span class="edition-mobile-label">Premier</span>${status(c.prem)}</div></div>${c.ess.v === 'review' ? '<p class="edition-qualification"><strong>'+ (c.id==='connector-builder'?'Edition conflict: ':'Scope question: ')+'</strong><a href="#conflict-'+esc(c.id==='triage-agent'?'triage-edition-88':c.id)+'">Compare the two source statements and what remains unresolved ↓</a></p>' : ''}${c.flag && (c.ess.v !== 'review'||c.id==='triage-agent') ? '<details><summary>Additional qualification</summary><p>'+esc(c.flag)+'</p>'+sources(c.src)+'</details>' : ''}</article>`).join('')}</div>
        <p id="edition-empty" hidden>No matching capabilities. Try another search or filter.</p>
      </section>
      <section class="edition-detail-section" id="edition-conflicts"><p class="kicker">02 / READ THE EVIDENCE</p><h2>What is unresolved—and why</h2><p>These are different kinds of uncertainty. None is silently converted into an inclusion or exclusion claim.</p>${data.conflicts.map(c=>`<article class="edition-conflict" id="conflict-${esc(c.id)}"><p class="kicker">${esc(c.kind)}</p><h3>${esc(c.title)}</h3><div class="edition-cards">${c.claims.map((claim,i)=>`<article><strong>Source ${i+1} says</strong><p>${esc(claim.text)}</p>${sources(claim.src)}</article>`).join('')}</div><p><strong>How to read this:</strong> ${esc(c.meaning)}</p><p class="edition-qualification"><strong>Open question:</strong> ${esc(c.question)}</p></article>`).join('')}</section>
      <section class="edition-detail-section" id="edition-workflows"><p class="kicker">03 / PUT FEATURES IN CONTEXT</p><h2>How the capabilities fit the work</h2><p>Version Compass groups these capabilities to explain their roles. These groupings are editorial; use the comparison for edition and deployment scope.</p><div class="edition-note-grid">${data.workflows.map(w=>`<article><h3>${esc(w.title)}</h3><p>${esc(w.text)}</p>${sources(w.src)}${jump(w.ids)}</article>`).join('')}</div></section>
      <section class="edition-detail-section" id="edition-deployment"><p class="kicker">04 / DEPLOYMENT & LICENSING</p><h2>The boundaries that matter</h2><div class="edition-note-grid">${data.notes.map(note => `<article id="note-${esc(note.id)}"><h3>${esc(note.title)}</h3><p>${esc(note.text)}</p><details><summary>Read the practical details</summary><p>${esc(note.details)}</p></details>${scopeLinks(note.id)}${sources(note.src)}</article>`).join('')}</div></section>
      <section class="edition-history-section"><p class="kicker">05 / RELEASE HISTORY</p><h2 id="edition-history-title">How the editions evolved</h2><p>Release-specific edition highlights from the cited source—not complete entitlements, deployment coverage or a compatibility assessment. Earlier entries use the Cloud matrix. The ES 8.8 history uses its versioned release table and preserves the earlier Controlled Availability milestone. Selecting a release changes only this history panel.</p><label class="edition-history-control">History release<select id="edition-history">${Object.keys(data.history).map(v=>'<option value="'+v+'">ES '+v+'</option>').join('')}</select></label><div id="edition-timeline"></div><p class="edition-qualification">The 8.7 matrix grouping, the 8.8 release table and agent-specific sources have different scopes. The history preserves each cited statement instead of silently converting it into a broader entitlement.</p>${sources(['matrix','agentic','rn87','rn88'])}</section>
      <details class="edition-provenance"><summary>Public sources and review scope</summary><p>Source checks apply to the edition snapshot above. The header links to the latest site release note; it does not imply every source was rechecked on that date. Unknown or conflicting entitlements remain unresolved.</p><ul>${Object.values(data.sources).map(s=>'<li><a href="'+esc(s.u)+'" target="_blank" rel="noopener noreferrer">'+esc(s.t)+'</a> · checked '+esc(sourceCheckDate(s))+'</li>').join('')}</ul></details>
      <p class="edition-print-url"></p>
    </div>${report()}`;
  const query = document.getElementById('edition-search'), filter = document.getElementById('edition-filter'), release = document.getElementById('edition-history');
  filter.value = state.filter; release.value = state.release;
  const shareSearch=document.getElementById('edition-share-search');
  const shareStatus=document.getElementById('edition-share-status');
  let shareGeneration=0;
  function resetShare(){
    shareGeneration++;
    shareStatus.textContent='';
    shareSearch.checked=false;
    shareSearch.disabled=!state.query||envState.environmentErrors.length>0;
  }
  function url(includeSearch=false) { const p = new URLSearchParams({view:'es-editions'}); if(state.filter!=='all')p.set('filter',state.filter);if(includeSearch&&state.query)p.set('q',state.query);p.set('release',state.release);return themed(location.pathname+'?'+p); }
  function syncUrl() {
    resetShare();
    if(envState.environmentErrors.length)return;
    // Existing q links still populate the local search. Never write search text
    // into browsing history or a printed or saved report.
    const route=url();
    history.replaceState(null,'',route+(location.hash || ''));
    document.querySelector('.edition-print-url').textContent='Comparison link: https://versioncompass.com'+route;
  }
  function apply() {
    let count=0;document.getElementById('edition-scope-note').hidden=state.filter!=='review';
    data.capabilities.forEach(c=>{const match=includeCapability(c);document.querySelector('[data-id="'+c.id+'"]').hidden=!match;if(match)count++;});
    document.getElementById('edition-count').textContent=count+' of '+data.capabilities.length+' capabilities';document.getElementById('edition-empty').hidden=count>0;syncUrl();
  }
  function timeline() {
    document.getElementById('edition-report-history').innerHTML = reportHistory();
    const entry = data.history[state.release];
    const cards = [['Essentials (also in Premier)', entry.e], ['Premier column', entry.p]];
    const cardHtml = cards.map(([title, items]) => `<article><h3>${title}</h3><ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul></article>`).join('');
    const qualification = entry.qualification ? `<p class="edition-qualification">${esc(entry.qualification)}</p>` : '';
    document.getElementById('edition-timeline').innerHTML = `<h3>ES ${esc(state.release)} · edition highlights</h3><div class="edition-cards">${cardHtml}</div>${qualification}<p>${esc(historyScope(entry))}</p>${sources(entry.src || ['matrix'])}`;
    syncUrl();
  }
  query.addEventListener('input',()=>{state.query=query.value.trim();apply();});filter.addEventListener('change',()=>{state.filter=filter.value;apply();});release.addEventListener('change',()=>{state.release=release.value;timeline();});
  shareSearch.addEventListener('change',()=>{shareGeneration++;shareStatus.textContent='';});
  window.addEventListener('pagehide',resetShare);
  document.getElementById('edition-copy').addEventListener('click',async()=>{
    if(envState.environmentErrors.length)return;
    const include=shareSearch.checked&&!!state.query;
    const target=new URL(url(include),'https://versioncompass.com');
    const perspective=new URLSearchParams(location.search).get('perspective');
    if(['overview','security','platform','application','all'].includes(perspective))target.searchParams.set('perspective',perspective);
    resetShare();
    const generation=shareGeneration;
    try{
      await navigator.clipboard.writeText(target.href);
      if(generation===shareGeneration)shareStatus.textContent=include?'Comparison link copied with search text.':'Comparison link copied.';
    }catch{
      if(generation===shareGeneration)shareStatus.textContent='Copy this link: '+target.href;
    }
  });
  function printEnvironment(){
    let html=environment.body(envState,true);const urls=[],numbers=new Map();
    html=html.replace(/<a href="(https?:[^" ]+)"[^>]*>([\s\S]*?)<\/a>/g,(_a,url,label)=>{if(!numbers.has(url)){numbers.set(url,urls.length+1);urls.push({url,label});}return '<a href="#env-source-'+numbers.get(url)+'">'+label+' [E'+numbers.get(url)+']</a>';});
    return html+'<h3>Environment sources</h3><ol>'+urls.map((s,i)=>'<li id="env-source-'+(i+1)+'">[E'+(i+1)+'] '+s.label+'<br><a href="'+s.url+'">'+s.url+'</a></li>').join('')+'</ol>';
  }
  function renderEnvironment(){
    environment.fill(envState);const a=environment.assess(envState),box=document.getElementById('environment-overview');
    box.hidden=!a.active;box.innerHTML=a.active?'<h2>Cloud environment</h2>'+environment.body(envState):'';
    document.getElementById('edition-environment-report').innerHTML=a.active?'<h2>Cloud environment</h2>'+printEnvironment():'';
    data.capabilities.forEach(c=>{document.getElementById('env-cap-'+c.id).innerHTML=environment.annotation(envState,c);});
    document.getElementById('edition-copy').disabled=envState.environmentErrors.length>0;document.getElementById('edition-print').disabled=envState.environmentErrors.length>0;
    syncUrl();
    window.VersionCompassPerspective?.describe(envState);
    window.VersionCompassDecision?.mount('edition-decision-summary',envState,null,data);
    const decisionPrint=document.getElementById('edition-decision-print');if(decisionPrint)decisionPrint.innerHTML=decisionReport();
  }
  window.VersionCompassPerspective?.setRenderer(renderEnvironment);
  environment.bind(envState,renderEnvironment);renderEnvironment();
  let beforePrint=null;
  function expandPrint(){if(beforePrint||envState.environmentErrors.length)return;const printable=document.querySelector('main>.edition-report');if(printable){
      printable.outerHTML=report();
      window.VersionCompassReports?.paper?.(document.querySelector('main>.edition-report'));
    }
    beforePrint=[...document.querySelectorAll('main details')].map(el=>[el,el.open]);beforePrint.forEach(([el])=>el.open=true);}
  function restorePrint(){if(!beforePrint)return;beforePrint.forEach(([el,open])=>el.open=open);beforePrint=null;}
  window.addEventListener('beforeprint',expandPrint);window.addEventListener('afterprint',restorePrint);
  document.getElementById('edition-print').addEventListener('click',()=>{if(envState.environmentErrors.length)return;expandPrint();window.print();});
  window.VersionCompassBuildSnapshot=()=>{if(envState.environmentErrors.length)throw Error('Resolve environment warnings first.');return report();};
  apply();timeline();
}());
