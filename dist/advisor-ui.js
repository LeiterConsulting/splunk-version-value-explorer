/* Explicit decision -> relevant context -> captured brief. All profiles remain local. */
(function () {
  'use strict';
  const a=window.VersionCompassAdvisor,esc=a.esc,parsed=a.read(location.search);
  const main=document.querySelector('main'),profileKey='versioncompass-advisor-profile-v1',handoffKey='versioncompass-advisor-handoff-v1';
  let state=parsed.state,brief=null,binding=null,omitProfile=false;
  const theme=new URLSearchParams(location.search).get('theme')==='cisco'?'cisco':'';
  document.documentElement.classList.add('perspective-enabled');
  document.body.classList.add('editions-preview','advisor-view');
  document.title='Version Compass | Advisor decision briefs';
  const skip=document.querySelector('.skip-link');skip.href='#advisor-decisions';skip.textContent='Skip to Advisor decisions';
  document.querySelector('.agent-note')?.setAttribute('hidden','');
  // Only the evaluator decides whether the documentation can support this goal.
  // Preview its boundary before requesting facts. Never keep the result as a brief.
  const pausedFor=goal=>a.evaluate({goal:goal.id}).status==='needs_review';
  function refreshCards(){
    // A tab can be reopened after a review deadline. Update card labels in place
    // without replacing buttons used by the keyboard or the section navigator.
    for(const button of document.querySelectorAll('[data-advisor-goal]')){
      const goal=a.definition(button.dataset.advisorGoal);
      const held=pausedFor(goal);
      const stamp=button.querySelector('.advisor-card-status');
      if(stamp.dataset.paused===String(held))continue;
      stamp.dataset.paused=String(held);
      stamp.textContent=held?'Evidence review needed':'Assessed public documentation';
      button.querySelector('.advisor-card-scope strong').textContent=held?'Scope after review':'Can answer';
      button.querySelector('.advisor-card-action').firstChild.textContent=held?'See what to verify ':'Choose this decision ';
    }
  }
  function card(goal){
    const paused=pausedFor(goal);
    return '<button type="button" class="advisor-decision-card" data-advisor-goal="'+goal.id+'" aria-pressed="false" aria-controls="advisor-context" aria-describedby="coverage-'+goal.id+' boundary-'+goal.id+'">'+
      '<span class="advisor-card-status vc21-tag" data-paused="'+paused+'">'+(paused?'Evidence review needed':'Assessed public documentation')+'</span>'+
      '<span class="advisor-card-title">'+esc(goal.title)+'</span><span class="advisor-card-question">'+esc(goal.question)+'</span>'+
      '<span id="coverage-'+goal.id+'" class="advisor-card-scope"><strong>'+(paused?'Scope after review':'Can answer')+'</strong> '+esc(goal.coverage)+'</span>'+
      '<span id="boundary-'+goal.id+'" class="advisor-card-boundary"><strong>Does not establish</strong> '+esc(goal.exclusions)+'</span>'+
      '<span class="advisor-card-action">'+(paused?'See what to verify':'Choose this decision')+' <span aria-hidden="true">→</span></span></button>';
  }
  main.innerHTML='<section class="hero advisor-hero"><p class="eyebrow">ADVISOR / WORK IN PROGRESS</p><h1 id="advisor-title">Decision briefs</h1><p class="dek">Check the evidence for a Splunk decision and see what still needs verification.</p><p class="advisor-hero-note">You can review a pause without entering any information.</p><div class="report-actions"><button id="copy-link" type="button">Copy decision link</button><button id="print-report" type="button" disabled aria-describedby="advisor-export-status">Print / save PDF</button><span id="share-status" role="status"></span></div></section>'+
  '<div class="advisor-body"><aside id="advisor-warning" class="advisor-warning" role="alert" hidden></aside><div id="advisor-content">'+
  '<div id="advisor-preflight" role="region" aria-labelledby="advisor-pause-title" hidden>'+
    '<div class="vc21-note warning"><h2 id="advisor-pause-title" tabindex="-1">Assessment paused</h2><p id="advisor-reason"></p><p>Your environment remains unassessed. Availability is unknown.</p>'+
      '<button type="button" id="advisor-review-only" class="advisor-primary" aria-describedby="advisor-skip-privacy">View review-only brief</button>'+
      '<p id="advisor-skip-privacy">No inputs needed. Downloads exclude your reported values.</p></div>'+
    '<aside class="vc21-next"><h2>What to verify next</h2><p id="advisor-follow-up"></p><div id="advisor-tasks"></div></aside>'+
  '</div>'+
  '<section id="advisor-decisions" class="advisor-section"><p class="kicker">01 / DECISION</p><h2>What are you deciding?</h2><p>Choose a question to check its scope, evidence and limits.</p><button type="button" id="advisor-card-toggle" aria-expanded="false" aria-controls="advisor-cards" hidden>Show all decision scopes</button><div class="advisor-decision-grid" id="advisor-cards" role="group" aria-label="Choose a decision">'+a.registry.goals.map(card).join('')+'</div>'+
  '<aside id="advisor-legacy" class="advisor-legacy" hidden></aside><details class="advisor-coverage"><summary>Not covered yet, and how coverage will grow</summary><ul>'+a.registry.notCovered.map(row=>'<li><strong>'+esc(row.title)+'</strong><p>'+esc(row.reason)+'</p></li>').join('')+'</ul><p>Coverage grows when assessed documentation supports a useful decision and its limitations. The ideas below are opportunities, not answered decisions or promised availability.</p><ol>'+a.registry.expansionBacklog.map(row=>'<li><strong>'+esc(row.opportunity)+'</strong><p>'+esc(row.publicNote)+'</p></li>').join('')+'</ol></details></section>'+
  '<section id="advisor-context" class="advisor-section" hidden><p class="kicker">02 / DECISION SCOPE</p><h2 id="advisor-context-title" tabindex="-1"></h2>'+
  '<h3 id="advisor-input-title">Reported context</h3><p id="advisor-context-scope"></p><form id="advisor-form" autocomplete="off"><div id="advisor-context-fields" class="advisor-fields"></div><p class="advisor-fineprint">Leave unknown versions blank. Reported access cannot prove entitlement or authorization. A saved brief from this form includes your reported values.</p><button type="submit" id="advisor-build" class="advisor-primary">Build decision brief</button></form><div class="advisor-profile-actions" role="group" aria-label="Local profile"><button id="advisor-save" type="button">Save context on this device</button><button id="advisor-load" type="button">Load saved context</button><button id="advisor-clear" type="button">Clear context</button></div><p id="advisor-profile-status" class="advisor-fineprint" role="status">Saving is optional. Context stays in this browser. Copied decision links exclude it.</p></section>'+
  '<section id="advisor-results" class="advisor-section" aria-labelledby="advisor-brief-title"><p class="kicker">03 / YOUR DECISION BRIEF</p><h2 id="advisor-brief-title">Start with a decision</h2><p id="advisor-brief-status" role="status">Choose a covered decision above, add what you know, then build your brief.</p><p id="advisor-export-status" class="advisor-fineprint">Build a brief before printing or saving. Downloads include your self-reported context; a copied link does not.</p><div id="advisor-result"></div></section>'+
  '<section id="advisor-sources" class="advisor-section" hidden><p class="kicker">04 / EVIDENCE AND DATES</p><h2>What this brief relies on</h2><div id="advisor-review"></div><details class="advisor-source-details"><summary>Read the sources and their assessed sections</summary><div id="advisor-source-list"></div></details></section>'+
  '<section id="advisor-scope" class="advisor-section"><p class="kicker">THE BOUNDARY</p><h2>A brief for the next decision, not a readiness certificate</h2><p>Advisor uses previously assessed published Splunk documentation and deterministic rules. It does not discover your environment or establish complete compatibility, entitlement, tenant availability, health, compliance or customer authorization.</p><p>Licensing, sizing, ingest troubleshooting and operational recommendations without sufficient assessed evidence remain outside this build. A matching local record does not prove its upstream page is unchanged.</p><p><a href="/?view=ai-availability'+(theme?'&amp;theme=cisco':'')+'">Explore the broader AI evidence</a> · <a href="/'+(theme?'?theme=cisco':'')+'">Open the Release Guide</a></p></section></div></div><div class="edition-report advisor-report" hidden></div>';
  const get=id=>document.getElementById('advisor-'+id);
  const resume=document.createElement('button');resume.type='button';resume.className='advisor-resume';resume.textContent='Resume a saved context';get('decisions').append(resume);resume.addEventListener('click',()=>get('load').click());
  const hints={
    deployment:'Choose the deployment path you are considering. Unknown keeps the path unresolved.',
    compliance:'Commercial capability evidence does not establish a regulated offering or your organization’s authorization.',
    edition:'The aggregate workflow and an individual component have different scope; do not infer edition access.',
    access:'Has capability access and enablement been confirmed with your organization and Splunk? This is self-reported.',
    platformVersion:'Enter the reported numeric Platform version, for example 9.4 or 10.4.0. A minimum is not an upgrade recommendation.',
    itsiVersion:'Enter the installed ITSI version, or leave this blank for Unknown.',
    saiaVersion:'Enter the installed SAIA app version, or leave this blank for Unknown.',
    mcpVersion:'Enter the installed Splunk MCP Server version, or leave this blank for Unknown.',
    esVersion:'Enter the installed ES version. Known source discrepancies are not resolved by entering a version.',
    cloudConnectVersion:'Enter the installed Splunk Cloud Connect version.',
    region:'Where would the assistant’s AI service run? This may differ from your Splunk hosting region. Base-assistant locations and feature-specific requirements are assessed separately.'
  };
  function options(rows,value){return Object.entries(rows).map(([key,label])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>').join('');}
  function regionOptions(){let html=options({unknown:'Unknown / not confirmed',other:'Another location / not in this list'},state.region);
    for(const provider of ['aws','azure']){const rows=a.locations().filter(row=>row.provider===provider);html+='<optgroup label="'+(provider==='aws'?'AWS AI service locations':'Azure AI service locations')+'">'+rows.map(row=>'<option value="'+esc(row.id)+'"'+(state.region===row.id?' selected':'')+'>'+esc(row.label)+'</option>').join('')+'</optgroup>';}return html;}
  function renderFields(){
    const focused=document.activeElement?.id;
    get('context-fields').innerHTML=a.fields(state).map(key=>'<div class="advisor-field"><label for="advisor-'+key+'">'+esc(a.labels[key])+(key.endsWith('Version')?' <span class="advisor-optional">optional if unknown</span>':'')+'</label>'+
      (key==='region'?'<select id="advisor-region" aria-describedby="advisor-region-help">'+regionOptions()+'</select>':a.choices[key]?'<select id="advisor-'+key+'" aria-describedby="advisor-'+key+'-help">'+options(a.choices[key],state[key])+'</select>':'<input id="advisor-'+key+'" type="text" maxlength="40" value="'+esc(state[key])+'" placeholder="Unknown" aria-describedby="advisor-'+key+'-help">')+
      '<p id="advisor-'+key+'-help" class="advisor-field-help">'+esc(hints[key])+'</p></div>').join('');
    if(focused&&get('context-fields').querySelector('#'+focused))document.getElementById(focused).focus({preventScroll:true});
  }
  // A goal-wide hold can be inspected without the profile. A hold caused only
  // by this pairing must never be bypassed with a blank-input evaluation.
  let contextNumber=0;
  function clearProgress(){
    // Never carry a checked prerequisite over to another reported environment.
    // Use a local counter so the key cannot disclose reported values.
    contextNumber++;
    get('tasks').replaceChildren();
  }
  function preflight(){
    const goal=a.definition(state.goal);
    if(!goal){
      get('preflight').hidden=true;
      get('title').textContent='Decision briefs';
      return false;
    }
    const base=a.evaluate({goal:goal.id});
    const goalHeld=base.status==='needs_review';
    const selected=goalHeld?base:a.evaluate(state);
    const held=selected.status==='needs_review';
    get('title').textContent=held?goal.title:'Decision briefs';
    get('preflight').hidden=!held;
    get('review-only').hidden=get('skip-privacy').hidden=!goalHeld;
    // The report preserves the complete evaluator text, including repeated hold labels.
    get('reason').textContent=held?selected.summary.replace('Evidence for this decision needs independent review. Independent verification required.', 'Independent verification required.'):'';
    get('follow-up').textContent=held?selected.actions[0].detail:'';
    const tasks=get('tasks');
    if(held&&goal.id==='itsi-versions'){
      if(!tasks.firstChild)tasks.innerHTML=window.VC21?.checklist?.('Questions to resolve',[
        'Confirm the exact ITSI, SAIA and MCP Server pairing.',
        'Check subagent availability in your region.',
        'Verify tool access and permissions.'
      ],['advisor-itsi-versions',contextNumber])||'';
    }else tasks.replaceChildren();
    get('input-title').textContent=held?'Optional context for your records':'Reported context';
    get('context-scope').textContent=(goalHeld?'Entering versions cannot clear this pause. ':held?'This combination needs separate review. ':goal.coverage+' ')+goal.exclusions;
    get('build').textContent=held?'Build brief with reported values':'Build decision brief';
    return held;
  }
  function resetBrief(message){
    brief=null;binding=null;omitProfile=false;
    window.VersionCompassReports?.clearSnapshot?.();
    get('review').replaceChildren();get('source-list').replaceChildren();
    get('sources').querySelector('details').open=false;
    document.body.classList.remove('advisor-has-brief');document.getElementById('print-report').disabled=true;get('result').replaceChildren();get('sources').hidden=true;document.querySelector('main>.advisor-report').innerHTML='';
    const held=preflight();
    get('brief-title').textContent=held?'Assessment paused':a.definition(state.goal)?'Ready to build your brief':'Start with a decision';
    get('export-status').textContent='Build a brief before printing or saving. Downloads include the context used in the brief. Copied links exclude it.';
    get('brief-status').textContent=message||(held?'Review the evidence limits and next steps above. No environment has been evaluated.':'Review your context, then build a brief.');
  }
  function compactCards(compact){
    get('decisions').classList.toggle('advisor-compact',compact);
    get('card-toggle').setAttribute('aria-expanded',String(!compact));
    get('card-toggle').textContent=compact?'Show all decision scopes':'Hide decision scopes';
  }
  get('card-toggle').addEventListener('click',()=>compactCards(get('card-toggle').getAttribute('aria-expanded')==='true'));
  function selectGoal(id,moveFocus=false,push=true){
    clearProgress();
    state=a.normalize({...state,goal:id});
    document.querySelectorAll('[data-advisor-goal]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.advisorGoal===state.goal)));
    const goal=a.definition(state.goal),old=a.legacy[state.goal];
    get('legacy').hidden=!old;
    get('legacy').innerHTML=old?'<h3>'+esc(old.title)+'</h3><p>'+esc(old.detail)+'</p>'+(old.replacement?'<button type="button" data-advisor-replacement="'+old.replacement+'">Review the dependency-check coverage</button>':''):'';
    get('context').hidden=get('card-toggle').hidden=!goal;
    compactCards(!!goal);
    if(goal){get('context-title').textContent=goal.question;renderFields();}
    else get('context-fields').replaceChildren();
    resetBrief(old?'This earlier decision is not treated as a new assessment. Choose a covered decision to continue.':goal?'':'Choose a covered decision above to review its evidence.');
    if(push)history.pushState(null,'',a.url(state,theme));
    if(moveFocus&&goal){
      const showPause=!get('preflight').hidden;
      get(showPause?'pause-title':'context-title').focus({preventScroll:true});
      get(showPause?'preflight':'context').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
  }
  main.addEventListener('click',event=>{
    if(event.target.closest('[data-review-trail]')&&brief?.trail){
      const details=get('sources').querySelector('details');
      details.open=true;details.querySelector('summary').focus({preventScroll:true});
      details.querySelector('summary').scrollIntoView({block:'center',behavior:'instant'});return;
    }
    const card=event.target.closest('[data-advisor-goal]');if(card){selectGoal(card.dataset.advisorGoal,true);return;}
    const replacement=event.target.closest('[data-advisor-replacement]');if(replacement){selectGoal(replacement.dataset.advisorReplacement,true);return;}
    if(event.target.closest('[data-advisor-guide]')&&brief?.handoff){
      if(!validBrief())return;
      const now=Date.now(),ticket=brief.handoff;
      if(!(Date.parse(ticket.createdAt)<=now&&now<Date.parse(ticket.expiresAt))||!window.VersionCompassRevision?.id){
        resetBrief('This private handoff expired. Build a new brief before continuing.');return;
      }
      const context={...ticket,reader:window.VersionCompassRevision.id,reviewDue:brief.review.due};
      try{sessionStorage.setItem(handoffKey,JSON.stringify(context));location.href='/?product=platform&platform=enterprise'+(theme?'&theme=cisco':'');}
      catch{
        try{sessionStorage.removeItem(handoffKey);}catch{}
        get('brief-status').textContent='This browser could not carry private context. Your reported version stays in this brief. You can open the Release Guide from the main navigation.';
      }
    }
  });
  get('context-fields').addEventListener('change',event=>{
    const key=event.target.id.replace('advisor-','');if(!Object.hasOwn(a.defaults,key))return;
    // Text inputs already invalidated the brief on input. Replacing the
    // button label again between pointer-down and click drops WebKit submits.
    if(key.endsWith('Version') && state[key]===event.target.value)return;
    clearProgress();
    state[key]=event.target.value;
    if(key==='deployment')renderFields();resetBrief('Context changed. Build a new brief to review the evidence and its limits.');
  });
  get('context-fields').addEventListener('input',event=>{const key=event.target.id.replace('advisor-','');if(!key.endsWith('Version'))return;clearProgress();state[key]=event.target.value;resetBrief('Context changed. Build a new brief to review the evidence and its limits.');});
  function buildBrief(reviewOnly){
    if(parsed.errors.length||!a.definition(state.goal))return;
    resetBrief();
    state=a.normalize(state);
    const candidate=a.evaluate(reviewOnly?{goal:state.goal}:state);
    const paused=candidate.status==='needs_review';
    // Evidence may have changed since the reader selected a decision.
    // Do not convert a request for a review-only brief to an active assessment.
    if(reviewOnly&&!paused){
      get('brief-status').textContent='The evidence status changed. Review the current scope before building a new brief.';
      return;
    }
    brief=candidate;
    omitProfile=reviewOnly===true;
    binding=evidenceKey(brief);
    document.body.classList.add('advisor-has-brief');
    get('brief-title').textContent=reviewOnly?'Review-only brief':paused?'Paused decision brief':'Decision brief';
    get('brief-status').textContent=paused?'No recommendation is available. Your reported environment was not evaluated.':'Brief built from your reported context and the dated evidence below.';
    get('export-status').textContent=reviewOnly?'Downloads exclude your reported values. The link shares this decision only.':'Downloads include your self-reported context. The link shares this decision only.';
    const history=brief.trail;
    get('sources').querySelector('h2').textContent=paused?'Evidence awaiting review':'What this brief relies on';
    get('sources').querySelector('summary').textContent=history?'Inspect historical sections and source health':paused?'See the evidence limits':'Read the sources and their assessed sections';
    get('result').innerHTML=a.resultHTML(brief);get('review').innerHTML=a.reviewHTML(brief);get('source-list').innerHTML=a.sources(brief);get('sources').hidden=false;
    const report=document.querySelector('main>.advisor-report');report.outerHTML=a.report(brief,{omitProfile});document.getElementById('print-report').disabled=false;
    get('brief-title').setAttribute('tabindex','-1');get('brief-title').focus({preventScroll:true});get('results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  }
  get('review-only').addEventListener('click',()=>buildBrief(true));
  get('form').addEventListener('submit',event=>{event.preventDefault();buildBrief(false);});
  get('save').addEventListener('click',()=>{try{localStorage.setItem(profileKey,JSON.stringify({schemaVersion:2,profile:state}));get('profile-status').textContent='Context saved in this browser only. A new brief still needs to be built.';}catch{get('profile-status').textContent='This browser could not save context. You can continue without saving.';}});
  get('load').addEventListener('click',()=>{try{const saved=JSON.parse(localStorage.getItem(profileKey));if(![1,2].includes(saved?.schemaVersion)||!saved.profile)throw Error();state=a.normalize(saved.profile);selectGoal(state.goal,false);get('profile-status').textContent='Saved self-reported context loaded. Review the coverage and current values, then build a new brief.';}catch{get('profile-status').textContent='No usable saved context is available in this browser.';}});
  get('clear').addEventListener('click',()=>{try{localStorage.removeItem(profileKey);}catch{}state=a.normalize();selectGoal('unknown');get('profile-status').textContent='Saved context cleared. No assessment has been made.';});
  window.addEventListener('popstate',()=>{const next=a.read(location.search);if(next.errors.length){location.reload();return;}selectGoal(next.state.goal,false,false);});
  document.getElementById('copy-link').addEventListener('click',async()=>{const link=new URL(a.url(state,theme),location.origin).href;try{await navigator.clipboard.writeText(link);document.getElementById('share-status').textContent='Decision link copied. Your private context is excluded.';}catch{document.getElementById('share-status').textContent='Decision link: '+link;}});
  // Keep the captured creation time. Compare evidence and decisions on every
  // export, including paused decisions whose original references can change.
  function evidenceKey(result){
    const {createdAt,review,handoff,...facts}=result;
    return JSON.stringify([facts,{...review,day:undefined},!!handoff]);
  }
  function validBrief(){
    if(parsed.errors.length||!brief)return false;
    try{if(binding===evidenceKey(a.evaluate(brief.state)))return true;}catch{}
    resetBrief('Evidence changed or became overdue. Build a new brief to continue.');
    return false;
  }
  function exportBrief(){
    if(!validBrief())throw Error('Build the current decision brief before exporting.');
    return a.report(brief,{omitProfile});
  }
  a.briefUrl=()=>new URL(a.url(brief?.state||a.defaults,theme),location.origin).href;
  window.addEventListener('beforeprint',validBrief);
  function refreshAvailability(){
    if(parsed.errors.length)return;
    refreshCards();
    if(brief)validBrief();
    else preflight();
  }
  window.addEventListener('pageshow',refreshAvailability);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAvailability();});
  // A retained download action must obey the same rules as the Save button.
  for(const name of ['click','auxclick','contextmenu'])document.addEventListener(name,event=>{
    if(event.target.closest?.('.snapshot-status a[download]')&&!validBrief())event.preventDefault();
  },true);
  document.getElementById('print-report').addEventListener('click',()=>{try{exportBrief();window.print();}catch(error){get('brief-status').textContent=error.message;}});
  window.VersionCompassBuildSnapshot=exportBrief;
  if(parsed.errors.length){get('warning').hidden=false;get('warning').innerHTML='<h2>This Advisor link needs correction</h2><ul>'+parsed.errors.map(row=>'<li>'+esc(row)+'</li>').join('')+'</ul><a href="/?view=advisor'+(theme?'&amp;theme=cisco':'')+'">Open a fresh Advisor view</a>';get('content').hidden=true;document.getElementById('copy-link').disabled=true;}
  else selectGoal(state.goal,false,false);
}());
