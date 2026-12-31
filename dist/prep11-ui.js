(function () {
  'use strict';
  const a=window.VersionCompassPrep11,d=a.data(),parsed=a.read(location.search),state=parsed.state,esc=a.esc;
  const main=document.querySelector('main');
  document.documentElement.classList.add('perspective-enabled');
  document.body.classList.add('editions-preview','prep11-view');
  document.title='Version Compass | Prep for Splunk 11.x';
  document.querySelector('.skip-link').href=parsed.errors.length?'#prep11-warning':'#prep11-prepare';
  const agentNote=document.querySelector('.agent-note');if(agentNote)agentNote.hidden=true;
  const options=(rows,value)=>Object.entries(rows).map(([key,label])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>').join('');
  const checklist=parsed.errors.length?'':window.VC21?.checklist?.('Planning checklist',d.baseline.map(r=>r.title),'prep11-plan')||'';
  const guide=window.VersionCompassTheme?.href('/?product=platform&platform=enterprise')||'/?product=platform&platform=enterprise';
  // Match the public register by exact record. A historical update or a
  // baseline assessment must never clear the separate discovery question.
  const reviewScopes={
    'prep11-operator-baseline':'prep11.operator',
    'prep11-architecture-baseline':'prep11.architecture',
    'prep11-app-delivery':'prep11.app-delivery',
    'prep11-workload-baseline':'prep11.workload',
    'prep11-cloud-option':'prep11.cloud-option',
    'prep11-news-versioning':'prep11.context-versioning',
    'prep11-news-selfmanaged-ai':'prep11.context-ai'
  };
  function review(scope){
    const reasons=scope&&window.VersionCompassAnswers?.healthReasons?.(scope);
    return Array.isArray(reasons)?reasons.join(' · '):'Source review status unavailable';
  }
  const discovery=parsed.errors.length?'':review('prep11.discovery');
  main.innerHTML=`
    <section class="hero prep11-hero" aria-labelledby="prep11-title">
      <div class="eyebrow">ENTERPRISE READINESS</div>
      <h1 id="prep11-title">Prep for Splunk 11.x</h1>
      <p class="dek">${esc(d.summary)}</p>
      <div class="report-actions"><button id="copy-link" type="button">Copy report link</button><button id="print-report" type="button">Print / save PDF</button><span id="share-status" role="status"></span></div>
    </section>
    <div class="prep11-body">
      <aside id="prep11-warning" class="prep11-warning" role="alert" hidden></aside>
      <div id="prep11-content">
        <section class="vc21-note neutral prep11-boundary">
          <h2>${esc(d.evidenceStatus)}</h2>
          <p>${esc(d.boundary)}</p>
          <p class="prep11-independent">Discovery checked ${esc(d.checked)} · ${d.announcements.length} version-specific announcements recorded${discovery?' · '+esc(discovery):''}</p>
          ${parsed.errors.length?'':window.VersionCompassAnswers?.contextLink?.('baseline',state,d)||''}
        </section>
        <aside class="prep11-plan" aria-label="Plan and next step">
          ${checklist}
          <section class="vc21-next"><h2>Next step</h2>
            <p>Check released versions separately. An 11.x upgrade path needs a release-specific guide.</p>
            <a href="${esc(guide)}">Compare released Enterprise versions →</a>
          </section>
        </aside>
        <section id="prep11-prepare" class="prep11-section">
          <h2>Build your preparation plan</h2>
          <p>These planning actions use evidence about released products. Future requirements remain open.</p>
          <div class="prep11-controls">
            <label>Preparation area<select id="prep11-area">${options(a.tracks,state.area)}</select></label>
            <label>Find a topic<input id="prep11-search" type="search" maxlength="200" value="${esc(state.q)}" placeholder="Storage, apps, recovery…"></label>
          </div>
          <p id="prep11-count" role="status"></p>
          <div id="prep11-records"></div>
        </section>
        <section id="prep11-questions" class="prep11-section">
          <h2>Open questions <span class="vc21-tag">${d.questions.length}</span></h2>
          <p>Look for version-specific evidence before treating any of these decisions as settled.</p>
          <div class="prep11-question-grid">${a.questions()}</div>
        </section>
        <section id="prep11-updates" class="prep11-section">
          <h2>Public updates</h2>
          <p>${esc(d.announcementPolicy)}</p>
          <div class="prep11-controls">
            <label>Update type<select id="prep11-update-type">${options(a.kinds,state.updates)}</select></label>
          </div>
          <div id="prep11-update-list"></div>
        </section>
        <section id="prep11-sources" class="prep11-section">
          <h2>Sources and review scope</h2>
          <p>Source access, source dates and claim verification are recorded separately. Existing 10.x and Kubernetes evidence remains current-release context. Saved HTML preserves this report. Its external source links may change.</p>
          <details><summary>View the complete source directory</summary>${a.directory()}</details>
          <p>Review dates describe past assessments. Check current documentation before planning a change. ${esc(d.monitoring.scope)}</p>
        </section>
      </div>
    </div>`+a.report(state);
  const get=id=>document.getElementById(id);
  if(parsed.errors.length){
    get('prep11-warning').hidden=false;
    get('prep11-warning').innerHTML='<h2>This preparation link needs correction</h2><ul>'+parsed.errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul><p>Original input: <code>'+esc(parsed.original)+'</code></p><p>No replacement report or exports are available until you choose a fresh preparation view.</p><a href="'+esc(a.url({area:'all',updates:'all',q:'',theme:state.theme==='cisco'?'cisco':''}))+'">Open a fresh preparation view</a>';
    get('prep11-content').hidden=true;get('copy-link').disabled=true;get('print-report').disabled=true;
    document.querySelector('main>.prep11-report').remove();
  }
  // Screen filters affect the reading list only. Keep the entire checklist
  // mounted, in stable record order, and derive the report separately.
  function presentRecords(container,rows,renderRow,empty){
    const list=get(container);
    list.innerHTML=rows.length?rows.map(r=>renderRow(r)).join(''):'<p class="prep11-empty">'+esc(empty)+'</p>';
    list.querySelectorAll('.prep11-record').forEach((item,index)=>{
      const status=review(reviewScopes[rows[index].id]);
      if(status)item.querySelector('.prep11-label').append(' · '+status);
    });
  }
  function render(){
    if(parsed.errors.length)return;
    const records=a.matching(d.baseline,state);
    presentRecords('prep11-records',records,a.record,'No matching preparation topics. Change the area or search to see more.');
    get('prep11-count').textContent=records.length+' of '+d.baseline.length+' preparation areas';
    const updates=[...d.announcements,...(d.contextUpdates||[])].filter(r=>state.updates==='all'||r.kind===state.updates).sort((x,y)=>(y.sourceDate||'').localeCompare(x.sourceDate||''));
    presentRecords('prep11-update-list',updates,a.update,'No version-specific 11.x announcement is recorded in the public evidence checked '+d.checked+'. See the preparation areas and open questions above.');
    history.replaceState(null,'',a.url(state,location.hash));
    document.querySelector('main>.prep11-report').outerHTML=a.report(state);
  }
  get('prep11-area').addEventListener('change',e=>{state.area=e.target.value;render();});
  get('prep11-update-type').addEventListener('change',e=>{state.updates=e.target.value;render();});
  get('prep11-search').addEventListener('input',e=>{state.q=e.target.value;render();});
  get('copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(new URL(a.url(state,location.hash),location.origin).href);get('share-status').textContent='Link copied.';}catch{get('share-status').textContent='Copy this address: '+location.href;}});
  get('print-report').addEventListener('click',()=>window.print());
  window.VersionCompassBuildSnapshot=()=>{if(parsed.errors.length)throw Error('Correct the preparation link before exporting.');return a.report(state);};
  const header=document.querySelector('.site-header');
  new ResizeObserver(()=>document.documentElement.style.setProperty('--perspective-header-height',header.getBoundingClientRect().height+'px')).observe(header);
  render();
}());
