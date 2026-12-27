/* Private, one-use context. Never supplies comparison selections. */
(function () {
  'use strict';
  // A stored due date is a claim to check. Reconstruct the limited decision
  // using the same pinned dependencies as the sender, both then and now.
  function valid(note,now=Date.now()){
    try{
      const a=window.VersionCompassAdvisor,reader=window.VersionCompassRevision?.id;
      if(!reader||!window.VersionCompassContent?.loaded||!a||note?.reader!==reader||
        typeof note.reportedVersion!=='string'||typeof note.createdAt!=='string'||
        !Number.isFinite(now)||!(Date.parse(note.createdAt)<=now&&now<Date.parse(note.expiresAt)))return false;
      const state={goal:'agent-mode',deployment:'enterprise',compliance:'commercial',platformVersion:note.reportedVersion};
      const initial=a.evaluate(state,{now:note.createdAt});
      if(!initial.review?.ok||!initial.handoff)return false;
      const expected={...initial.handoff,reader,reviewDue:initial.review.due};
      if(Object.keys(expected).length!==Object.keys(note).length||
         !Object.keys(expected).every(k=>Object.hasOwn(note,k)&&note[k]===expected[k]))return false;
      const current=a.evaluate(state,{now:new Date(now).toISOString()});
      return current.review?.ok===true&&current.review.due===note.reviewDue&&
        current.handoff?.documentedMinimum===note.documentedMinimum;
    }catch{return false;}
  }
  function show(note){
    const guide=window.VersionCompassPage;
    const enterprise=()=>{
      const selected=guide?.getSelection?.();
      return selected?.product==='platform'&&selected.platform==='enterprise';
    };
    if(!enterprise()||!guide.getLinkContext()?.needsConfirmation||!valid(note))return;
    const panel=document.createElement('aside');
    panel.className='advisor-guide-context';
    panel.setAttribute('aria-label','Private Advisor decision context');
    const events=new AbortController(),options={signal:events.signal};
    const until=Math.min(Date.parse(note.expiresAt),Date.parse(note.reviewDue+'T00:00:00Z')+86400000);
    const timer=window.setTimeout(close,Math.max(0,until-Date.now()));
    function close(){
      window.clearTimeout(timer);
      events.abort();
      panel.replaceChildren();
      panel.remove();
    }
    function refresh(){if(!enterprise()||!valid(note))close();}
    for(const name of ['pageshow','focus','beforeprint'])window.addEventListener(name,refresh,options);
    for(const name of ['pagehide','popstate'])window.addEventListener(name,close,options);
    document.addEventListener('visibilitychange',refresh,options);
    document.addEventListener('change',event=>{
      if(event.target.matches?.('input[name="product"],input[name="platform"]'))close();
      else refresh();
    },{capture:true,...options});
    const label=document.createElement('p');
    label.className='private-label';
    label.textContent='Private Advisor note · '+note.createdAt.slice(0,10)+' UTC';
    const title=document.createElement('h2');title.textContent='You reported Enterprise '+note.reportedVersion;
    const copy=document.createElement('p');
    copy.textContent='The brief lists '+note.documentedMinimum+' as a minimum. Choose your own target. Agent Mode also requires a supported Cloud Connect pairing, an eligible AWS region and Model Runtime.';
    const boundary=document.createElement('p');
    boundary.textContent='The guide opens with example releases. Your note stays in this tab. Only the comparison you choose goes into links and reports.';
    const focus=document.createElement('button');focus.type='button';focus.textContent='Choose comparison releases';
    focus.addEventListener('click',()=>{
      refresh();
      const select=document.getElementById('from-release');
      select?.focus();select?.scrollIntoView({block:'center'});
    },options);
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='Dismiss private note';
    dismiss.addEventListener('click',()=>{close();document.getElementById('from-release')?.focus();},options);
    panel.append(label,title,copy,boundary,focus,dismiss);
    // Keep the Release Guide's explicit confirmation action and its refusal
    // to share or export until the visitor chooses the comparison.
    const box=document.getElementById('link-notice');
    const accept=box?.querySelector('#accept-link-selections');
    if(!accept){close();return;}
    box.before(panel);
    const prompt=document.createElement('strong');
    prompt.textContent='Confirm your comparison';
    const detail=document.createElement('p');
    detail.textContent='The initial selections are guide defaults, not an Advisor recommendation. Change them below or confirm them to enable sharing and saving.';
    box.replaceChildren(prompt,detail,accept);
  }
  window.VersionCompassAdvisorNote=Object.freeze({valid,show});
}());
