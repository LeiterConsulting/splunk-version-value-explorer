// Included in the generated register so all views use the same pinned snapshot.
(function () {
  'use strict';
  const store=window.VersionCompassSources;
  const rows=new Map(store.sources.map(r=>[r.url,r]));
  const entries=store.health.entries;
  const contexts=store.health.questions;
  const planned=new Set(contexts?.additional||[]);
  for(const [url,record] of Object.entries(entries))if(record?.usage?.length)planned.add(url.split('#')[0]);
  const exact=new Map(),targets=new Map();
  function bind(index,key,c){
    if(!index.has(key))index.set(key,[]);
    index.get(key).push(c);
  }
  for(const c of contexts?.cards||[]){
    for(const url of c.urls)bind(exact,url,c);
    for(const id of c.targets)bind(targets,c.area+'/'+id,c);
  }
  // A listing identifies where to look. Only the existing signed decision
  // flow can change eligibility. Never attach a question by document prefix.
  const questions=(area,id)=>(targets.get(area+'/'+id)||[]).slice();
  // A previous date is useful history even if the exact citation has no
  // continuing assessment. Reuse the same explanation in every reader.
  const coverageNotes=Object.freeze({
    outside:'Outside the document check plan.',
    unassigned:'The document is in the check plan. This citation has no assigned review of its own.',
    limited:'Archive candidate for filename and build identity only. It cannot establish eligibility, support or compatibility.',
    historical:'Retired citation. Kept for source history only.',
    unknown:'Check coverage is unknown for this citation.'
  });
  const labels={
    unverified:'Check incomplete', received:'Page retrieved', matched:'Content matched', broken:'Confirmed broken',
    conflict:'Needs reconciliation', obsolete:'Out of date', changed:'Content changed',
    previous:'Previously reviewed', unknown:'Review date unknown', retired:'Historical',
    alternative:'Reviewed alternative', approved:'Verified in scope', pending:'Alternative under review', expired:'Review overdue', undated:'Deadline unknown'
  };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pastDue=(u,now)=>!!u.reviewBy && now>=Date.parse(u.reviewBy+'T00:00:00Z')+86400000;
  function describe(url,now=Date.now()) {
    const r=rows.get(url);
    if(!r)return null;
    const {usage:raw=[],check}=entries[url]||{};
    // A pairing must refer to the original, intact use list. Keep its
    // identity when valid. Filter malformed rows for diagnostics only.
    const items=Array.isArray(raw)?raw:[];
    const scoped=items.filter(u=>u&&typeof u.scope==='string'&&u.scope);
    const usage=scoped.length===items.length?items:scoped;
    const flags=[];
    const add=k=>{if(!flags.includes(k))flags.push(k);};
    if(r.usage==='Retired')add('retired');
    if(r.outdatedAsOf || usage.some(u=>u.finding==='obsolete'))add('obsolete');
    // Independent confirmation can apply to the link itself, without a claim scope.
    if(items.some(u=>u?.broken===true))add('broken');
    if(r.status==='Needs reconciliation'||usage.some(u=>u.finding==='conflict'))add('conflict');
    if(usage.some(u=>u.finding==='changed') || check?.outcome==='changed')add('changed');
    if(check && !['received','matched','changed'].includes(check.outcome))add('unverified');
    for(const u of usage){
      if(u.approved && now>=Date.parse(u.approved.at) && now<u.approved.expires) add(u.approved.alternative?'alternative':'approved');
      else if(u.approved||pastDue(u,now))add('expired');
      else if(u.reviewBy===null)add('undated');
      if(!Array.isArray(u.candidates))add('unverified');
      else if(u.candidates.some(a=>a?.verdict==='pending'))add('pending');
    }
    if(usage.some(u=>u.note) && !flags.includes('conflict'))add('unverified');
    if(check && ['received','matched'].includes(check.outcome))add(check.outcome);
    if(!flags.length)add(r.reviewed?'previous':'unknown');
    const descriptions=[];
    if(flags.includes('broken'))descriptions.push('Independent review confirmed that the original link was unavailable. A new assessment is required to clear this finding.');
    if(check){
      const reason=check.outcome==='matched'?'Article text and links matched. This was a comparison only.':
        check.outcome==='received'?'Page retrieved. Claims were not assessed.':
        check.outcome==='changed'?'Content differs from the recorded copy. Review the affected section.':
        flags.includes('broken')?'The automated check was inconclusive.':
        'The automated check could not verify this '+(check.redirectTarget?'redirect destination':'source')+'. The link may still work.';
      descriptions.push(check.at.slice(0,10)+' UTC · '+reason);
    }
    for(const u of usage)if(u.note&&!descriptions.includes(u.note))descriptions.push(u.note);
    if(flags.includes('expired')){
      const overdue=usage.filter(u=>pastDue(u,now)&&!(u.approved && now>=Date.parse(u.approved.at) && now<u.approved.expires));
      const dates=[...new Set(overdue.map(u=>u.reviewBy))].sort();
      descriptions.push(dates.length?'Earliest outstanding review was due '+dates[0]+'. Verification dates are unchanged.':'A reviewed assessment has expired.');
    }
    const needsAlternative=usage.some(u=>(u.note||u.broken||u.finding||flags.includes('unverified'))&&
      !(u.approved && now>=Date.parse(u.approved.at) && now<u.approved.expires));
    const questions=(exact.get(url)||[]).slice();
    const holds=questions.filter(q=>q.heldAt?.includes(url));
    const coverage=r.usage==='Retired'?'historical':!contexts?'unknown':
      !planned.has(url.split('#')[0])?'outside':contexts.limited?.includes(url)?'limited':
      contexts.sectionGaps?.includes(url)?'unassigned':usage.length?'assigned':'unknown';
    const reviewHistory=Object.hasOwn(coverageNotes,coverage);
    if(reviewHistory)descriptions.unshift(coverageNotes[coverage]);
    // Keep check dates distinct from URL-wide review history. Bound the
    // scope to the cited entry, even if other uses of this URL have reviews.
    const checkNotes=new Set();
    for(const item of store.checkDetails?.[url]||[]){
      if(!item.checked||item.checked===item.reviewed&&!item.scope&&!item.outcome)continue;
      const state=item.outcome==='unavailable'?'Check incomplete':'Check recorded';
      const superseded=item.outcome==='superseded-by-definitive-advisories';
      const context=[item.section,item.scope,superseded?'Superseded by definitive advisories. Retained for history only.':''].filter(Boolean).join(' · ');
      checkNotes.add(state+' '+item.checked+(item.reviewed?' · Review for this entry '+item.reviewed:' · No separate review date for this entry')+(context?' · '+context:''));
    }
    descriptions.push(...checkNotes);
    // Never echo "Review date unknown" as both a date and a finding.
    const dateGap=reviewHistory&&!r.reviewed&&!r.reviewedLabel?'Review date unknown'+
      (r.status==='Review date unknown'?'':' · '+r.status):null;
    // Omit only a redundant health label. As soon as a finding, observation or
    // explanation is added, keep its separate source-health detail in the report.
    const concise=coverage==='outside'&&descriptions.length===1&&!check&&!usage.length&&flags.length===1&&
      ({previous:'Reviewed',unknown:'Review date unknown',conflict:'Needs reconciliation'})[flags[0]]===r.status;
    return {url,needsAlternative,coverage,reviewHistory,dateGap,concise,holds,flags,labels:flags.map(k=>labels[k]),usage,check,descriptions,
      outside:coverage==='outside',questions,
      attention:holds.length>0||flags.some(k=>['unverified','broken','changed','conflict','obsolete','expired'].includes(k))};
  }
  function links(url){
    const r=rows.get(url);
    if(!r)return '';
    // Only a URL from the public register. Never use location, search or a selected environment.
    const target='https://github.com/LeiterConsulting/splunk-version-value-explorer/issues/new?';
    function draft(kind,caption,help){
      const title=kind+' · '+Array.from(r.title).slice(0,90).join('');
      const body='Public source\n'+url+'\n\nProduct, release and cited section\n\n'+help+
        '\n\nPublic information only. Omit customer names, private links, logs and account details. Suggestions require independent review.';
      return '<a rel="noopener noreferrer" referrerpolicy="no-referrer" target="_blank" href="'+esc(target+'title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body))+'">'+caption+' ↗</a>';
    }
    return '<span class="health-actions">'+draft('Source report','Report a problem','What failed or changed? Include the date and the public section you expected.')+
      draft('Alternative source','Suggest an alternative','Official public alternative URL and section\n\nWhich claim does it support? Include the version, deployment scope and any limits.')+'</span>';
  }
  function badges(d){
    return d?d.flags.map(k=>'<span class="health-badge health-'+k+'">'+esc(labels[k])+'</span>').join(' '):'';
  }
  function detail(d){
    if(!d)return '';
    const help=d.usage.filter(u=>u.approved?.alternative && d.flags.includes('alternative') &&
      Date.now()>=Date.parse(u.approved.at) && Date.now()<u.approved.expires)
      .map(u=>'<a href="'+esc(u.approved.url)+'" rel="noopener noreferrer" target="_blank">Reviewed alternative ↗</a> · '+esc(u.approved.section)+' · '+esc(u.approved.at.slice(0,10))+' UTC');
    return [...d.descriptions.map(esc),...help].map(t=>'<span class="health-note">'+t+'</span>').join('');
  }
  function decision(scope,part,urls,now=Date.now()){
    if(!urls)urls=Object.keys(entries);
    const reasons=[];
    for(const url of new Set(urls)){
      // Reading all document-wide labels here would make one malformed
      // sibling use disable otherwise independent decisions on the same URL.
      const d=entries[url];
      if(!rows.has(url)||!d)continue;
      if(!Array.isArray(d.usage)){reasons.push('Independent verification required');continue;}
      for(const u of d.usage.filter(u=>u?.scope===scope && (!part||u.label===part||u.family===part))){
        if(u.finding==='obsolete'||rows.get(url).outdatedAsOf) reasons.push('Advice withdrawn pending correction');
        else if(u.finding==='conflict')reasons.push('Conflicting evidence needs review');
        else if(u.approved && now>=Date.parse(u.approved.at) && now<u.approved.expires)continue;
        else if(u.broken||u.note||u.approved||u.finding||d.check||pastDue(u,now)||u.reviewBy===null) {
          reasons.push(u.risk==='reference'?'Historical evidence only':'Independent verification required');
        }
      }
    }
    return [...new Set(reasons)];
  }
  function pauses(goal){
    const scope='advisor.'+goal;
    return decision(scope,null,Object.keys(entries));
  }
  window.VersionCompassHealth={describe,badges,links,detail,labels,decision,pauses,questions};
}());
