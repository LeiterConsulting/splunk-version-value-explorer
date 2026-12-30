'use strict';
// Evidence preparation only. Neither source receipts nor this plan can sign a review.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ms = 86400000;
const stamp = s => typeof s==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().replace('.000Z','Z')===s;
const digest = s => typeof s==='string' && /^[0-9a-f]{64}$/.test(s);
const fresh = (t,now,days) => stamp(t) && Date.parse(t)<=now && now-Date.parse(t)<days*ms;
const unique = (a,label) => assert.equal(new Set(a).size,a.length,'Duplicate '+label);
const site = url => {
  const u = new URL(url);
  assert(u.protocol==='https:' && !u.username && !u.password && !u.port && u.href===url,'Noncanonical public source');
  return u.hostname;
};
function pointer(d,p) {
  const value=p.slice(1).split('/').reduce((v,k)=>v?.[k.replace(/~1/g,'/').replace(/~0/g,'~')],d);
  assert.notEqual(value,undefined,'Missing maintained claim '+p);
  return value;
}
// Bind each supplemental section to its exact release or relationship.
function validateDetail(model,family,detail,sources) {
  const named=id=>sources.find(x=>x.id===id);
  for(const id of detail.inputs)assert(model.sources[id] && named(id)?.url===model.sources[id].url,'Source binding changed: '+id);
  for(const {id,url,section} of detail.requiredUnverified||[]) {
    assert(!named(id) && model.sources[id]?.url===url && model.sources[id].section===section,'Unresolved source changed');
  }
  for(const item of detail.items||[]) {
    const row=pointer(model,item.pointer);
    assert.equal(row.id,item.item);
    if(family==='exact-release-catalog') {
      assert.deepEqual([row.product,row.component,row.branch,row.version,row.src],['splunk',item.component,item.branch,item.version,[item.sourceId]]);
      assert.equal(named(item.sourceId).section,item.section);
      const spec=row.component==='enterprise'?'server':'outputs';
      assert.equal(item.section,spec+'.conf.spec # Version '+row.version);
    } else {
      assert.equal(family,'exact-ordering-and-backport');
      assert.deepEqual([row.type,row.from,row.to,row.src],['precedes',item.from,item.to,[item.fromSourceId,item.toSourceId]]);
      for(const [id,source] of [[row.from,item.fromSourceId],[row.to,item.toSourceId]]) {
        const release=model.exactReleases.releases.find(r=>r.id===id);
        assert.equal(release.component,'enterprise');
        assert.deepEqual(release.src,[source]);
        assert.equal(named(source).section,'server.conf.spec # Version '+release.version);
      }
    }
  }
}
// Existing registry pointers name the component and region lists. Their
// decisions also depend on the reader rows below. Bind those values to the
// same assignment without turning supplemental citations into monitored URLs.
function heavyForwarderPayload(model,components,sources) {
  const lifecycle=pointer(model,'/claimSources/lifecycle.hf-cloud');
  const source=pointer(model,'/sources/cloud107');
  assert.equal(lifecycle.src,'cloud107');
  assert.equal(source.url,sources.find(s=>s.id==='cloud107')?.url);
  assert(source.section?.trim(),'Missing Heavy Forwarder support section');
  const senders=pointer(model,'/releases'),listed=pointer(model,'/cloud107ForwarderLines');
  unique(senders,'sender line');unique(listed,'Cloud 10.7 sender line');
  assert.deepEqual(Object.keys(lifecycle.fullSupportUntil).sort(),[...senders].sort());
  for(const date of Object.values(lifecycle.fullSupportUntil))assert(stamp(date+'T00:00:00Z'),'Invalid support cutoff');
  return hash({components,senders,listed,lifecycle,source});
}
function regionPayload(model,regions) {
  // Resolve by stable ID so unrelated products and their ordering cannot
  // renew a decision or cause a regional approval to be silently reused.
  const ids=['victoria-aws','victoria-aws-israel','victoria-gcp','victoria-azure',
    'classic-gcp','classic-aws','federation-azure'];
  const records=ids.map(id=>{
    const matches=model.records.filter(r=>r.id===id);
    assert.equal(matches.length,1,'Expected one regional record '+id);
    return matches[0];
  });
  const azure=records.find(r=>r.id==='federation-azure');
  assert.equal(azure.src,'service');
  assert.deepEqual(azure.sources,['federationNotes108','federationService108']);
  assert.deepEqual(azure.claims.map(c=>c.source),[azure.src,...azure.sources]);
  const idsUsed=new Set(records.flatMap(r=>r.sources).concat(azure.src));
  const citations=Array.from(idsUsed,id=>{
    const source=model.sources[id];
    assert(source?.url && source.scope?.trim(),'Missing regional evidence '+id);
    return [id,source];
  });
  return hash({regions,records,citations,providers:model.providers,
    commercial:model.regimes.commercial,experiences:model.experiences});
}
function graph() {
  const registry=json('content/automation-coverage.json'), policy=json('content/source-health/policy.json');
  const {capabilities:caps,publicSourceHosts:hosts}=registry;
  const issues=require('./issue-bindings.cjs').issueBindings(json('scripts/section-expectations.json'),hash);
  assert.equal(policy.registryVersion,registry.registryVersion);
  const claims=[], references=[], data=new Map();
  const details=policy.assignmentDetails;
  const guide='release-guide.universal-forwarder/release-guide.universal-forwarder/release-guide.universal-forwarder';
  const catalog='exact.identity/exact-release-catalog/exact-release-catalog';
  const order='exact.identity/exact-ordering-and-backport/exact-ordering-and-backport';
  assert.deepEqual(Object.keys(details).sort(),[guide,catalog,order].sort());
  assert.deepEqual(details[guide].requiredUnverified.map(s=>s.id),['uf106Ack']);
  assert.deepEqual([details[catalog].items.length,details[order].items.length],[5,2]);
  assert.deepEqual(Object.keys(policy.originalReviewBy).sort(),caps.map(c=>c.id).sort());
  assert(digest(policy.deadlineInventoryDigest));
  for (const c of caps) {
    const {id:scope,primaryOwner:owner,independentVerification:reviewers}=c;
    assert(reviewers.length && !reviewers.includes(owner));
    const reviewBy=policy.originalReviewBy[scope];
    assert(reviewBy===null || stamp(reviewBy+'T00:00:00Z'));
    const refs=c.sources.map(({id,url,section})=>({id,url,section}));
    references.push(...refs.map(r=>({scope,...r})));
    const extras=Object.entries(policy.supplements[scope]||{}).map(([id,url])=>({
      id,url,section:policy.sections[id]||c.title+' • '+new URL(url).pathname.split('/').at(-1).replaceAll('-',' ')
    }));
    const all=[...refs,...extras];
    unique(all.map(r=>r.id),'source ID within '+scope);
    for (const r of all) assert(hosts.includes(site(r.url)) && r.section.trim(),'Invalid public source '+r.id);
    const partitions=policy.partitions[scope];
    if (partitions) assert.equal(c.claimFamilies.length,1);
    for (const f of c.claimFamilies) {
      if (!data.has(f.dataset)) data.set(f.dataset,json('content/datasets/'+f.dataset+'.json'));
      const model=data.get(f.dataset);
      const project=issues.project(scope,f,model,pointer(model,f.pointer));
      const detail=details[[scope,f.id,f.id].join('/')];
      const supporting=extras.filter(x=>{
        if(detail)return detail.inputs.includes(x.id);
        if(scope==='ai.es-capabilities')return f.id==='ai-es-detection';
        if(scope==='ai.regional-platform')return f.id==='ai-regulated-boundaries';
        if(scope==='ai.saia-itsi'){
          if(['aiSaiaMcp236','itsiRelatedApps'].includes(x.id))return f.id==='ai-itsi-subagent';
          if(x.id==='prep11aiTier100')return f.id==='ai-saia-spl';
          assert(x.id.endsWith('240'),'Unassigned Assistant evidence');
          return f.id==='ai-saia-agent';
        }
        return true;
      });
      if(scope==='ai.saia-itsi'&&f.id==='ai-saia-spl')supporting.push(refs.find(r=>r.id==='aiSaiaCloudConnected'));
      const parts=partitions||{[f.id]:[...f.sourceIds,...supporting.map(r=>r.id)]};
      for (const [part,ids] of Object.entries(parts)) {
        unique(ids,'claim input'); assert(ids.length);
        const sources=ids.map(id=>{const s=all.find(r=>r.id===id);assert(s,'Unknown source '+id);return s;});
        const key=[scope,f.id,part].join('/');
        if(detail) {
          assert.deepEqual(ids,[...f.sourceIds,...detail.inputs]);
          validateDetail(model,f.id,detail,sources);
        }
        const risk=/release notes|package identity|^on-premises release$|^prep11[.-](release-scope|news-versioning)/i.test(part)?'reference':'decision';
        // The release list alone cannot bind the wording of this individual issue.
        const {payload,issue}=project(key,sources);
        let claimPayload=payload;
        if(scope==='release-guide.heavy-forwarder'){
          assert.deepEqual([f.id,f.dataset,f.pointer],[scope,'forwarders','/hfComponents']);
          claimPayload=heavyForwarderPayload(model,payload,sources);
        }
        if(scope==='cloud-environment.regions'){
          assert.deepEqual([f.id,f.dataset,f.pointer],[scope,'environment','/regions']);
          claimPayload=regionPayload(model,payload);
        }
        if(scope==='release-guide.soar' && part==='Cloud availability'){
          const model=data.get(f.dataset), records=model.records.filter(r=>r.id==='cloud88-stage');
          assert.equal(records.length,1);
          claimPayload=hash({releases:payload,record:records[0],coverage:model.cloudCoverage});
        }
        const base={key,scope,reviewBy,family:f.id,part,title:c.title,owner,reviewers,scopeText:detail?.scope||f.scope,risk,...(detail?{detail}:{}),
          windows:c.freshness,sources,dataset:f.dataset,pointer:f.pointer,payload:claimPayload,...(issue?{issue}:{}),registry:registry.registryVersion};
        const alternatives=policy.fallbacks.filter(x=>x.scope===scope&&x.family===f.id&&x.part===part);
        for (const alt of alternatives) {
          const original=sources.find(r=>r.id===alt.sourceId);
          assert(original && original.url!==alt.url && hosts.includes(site(alt.url)) && alt.section && alt.excludes);
          // An alternate is eligible for consideration only for this exact role.
          assert.equal(site(alt.url),site(original.url),'Cross-authority alternative requires new policy');
        }
        unique(alternatives.map(x=>x.url),'alternative');
        const holds=policy.holds.filter(([s,p])=>s===scope&&p===part).map(([, ,kind,reason,targets=ids])=>{
          assert(['conflict','obsolete','unverified'].includes(kind)&&reason&&targets.length&&targets.every(id=>ids.includes(id)));
          return {kind,reason,targets};
        });
        claims.push({...base,alternatives,holds,binding:hash({base,alternatives,holds})});
      }
    }
    assert(all.every(r=>claims.some(x=>x.scope===scope&&x.sources.some(y=>y.id===r.id))),'Uncovered input '+scope);
  }
  issues.complete();
  unique(claims.map(x=>x.key),'assignment');
  assert.equal(claims.flatMap(x=>x.holds).length,policy.holds.length);
  assert.equal(claims.flatMap(x=>x.alternatives).length,policy.fallbacks.length);
  for (const key of [...Object.keys(policy.supplements),...Object.keys(policy.partitions)]) assert(caps.some(x=>x.id===key));
  return {registry:registry.registryVersion,claims,references,locations:policy.locations,hosts,
    families:caps.reduce((n,c)=>n+c.claimFamilies.length,0),scopes:caps.length};
}

// Receipts are read from previously reviewed Git objects, never from a report, issue,
// draft PR, environment variable or CLI argument. Adding pins is an editorial change.
// One entry per decision, in chronological order. Deliberately no real approvals.
const anchors = Object.freeze([]);
function trusted() {
  return anchors.map(({owner,audit})=>{
    assert(owner!==audit && [owner,audit].every(x=>/^[a-f0-9]{40}$/.test(x)));
    function git(...args){return execFileSync('git',['--no-replace-objects',...args],{encoding:'utf8'});}
    git('merge-base','--is-ancestor',owner,audit);
    git('merge-base','--is-ancestor',audit,'HEAD');
    const receipt=rev=>JSON.parse(git('show',rev+':docs/audits/source-health-decision.json'));
    return {owner:receipt(owner),audit:receipt(audit)};
  });
}
function validatePair(pair,g) {
  const {owner:o,audit:a}=pair;
  const c=g.claims.find(c=>c.binding===o.binding);
  assert(c && c.key===o.key && c.owner===o.role && c.reviewers.includes(a.role),'Wrong claim or owner');
  assert(o.evidence!==a.evidence && o.person.toLowerCase()!==a.person.toLowerCase() && [o.person,a.person].every(p=>typeof p==='string' && p.trim()===p && p.length>1),'Independent reviewer required');
  assert(a.key===o.key && a.agreesWith===hash(o) && a.binding===o.binding && a.verdict===o.verdict && a.sourceId===o.sourceId);
  assert(stamp(o.at) && stamp(a.at) && a.at>o.at && Date.parse(a.at)<=Date.now());
  assert(['approve','reject','broken','obsolete','conflict','restored'].includes(o.verdict));
  const original=c.sources.find(s=>s.id===o.sourceId);
  assert(original);
  const alt=c.alternatives.find(s=>s.sourceId===o.sourceId && s.url===o.url);
  assert(o.url===original.url || (alt && ['approve','reject'].includes(o.verdict)));
  for (const r of [o,a]) {
    assert(r.url===o.url && r.section===(alt||original).section && digest(r.evidence) && r.reason?.trim());
    assert(stamp(r.observedAt) && r.observedAt<=r.at && fresh(r.observedAt,Date.parse(a.at),c.windows.sourceCheckDays));
    if (o.verdict==='broken') assert([404,410].includes(r.http) && a.observedAt>o.at,'No independently confirmed missing link');
    if (['approve','restored'].includes(o.verdict)) {
      assert(r.http===200 && r.assessed===true && r.documentDigest===o.documentDigest && digest(r.documentDigest));
    }
  }
  return {key:c.key,binding:c.binding,id:o.sourceId,url:o.url,section:o.section,verdict:o.verdict,
    at:a.at,ownerAt:o.at,observedAt:[o.observedAt,a.observedAt].sort()[0],proof:hash(pair),
    documentDigest:o.documentDigest,alternative:!!alt};
}
function observations(rows,g,now) {
  const allowed=new Set([...g.claims.flatMap(c=>[...c.sources,...c.alternatives].map(s=>s.url)),...g.locations.map(m=>m.checked)]);
  const index=new Map();
  for (const r of rows) {
    assert(allowed.has(r.url) && stamp(r.at) && Date.parse(r.at)<=now && !index.has(r.url),'Unexpected, duplicate or future source');
    assert(['received','matched','unverified','changed','incomplete','denied','timeout','redirect','invalid','unreachable','rate-limited'].includes(r.outcome));
    if (['received','matched'].includes(r.outcome)) assert(digest(r.digest),'No body identity');
    index.set(r.url,r);
  }
  // HTTP does not transmit fragments. A failed document check also affects
  // its named fragments. A success never verifies a different section.
  for (const u of allowed) {
    const base=u.split('#')[0], common=index.get(base);
    if (common && !['matched','received'].includes(common.outcome) && (!index.has(u)||index.get(u).at<common.at))index.set(u,common);
  }
  return index;
}
function prepare(g,rows,now=Date.now(),pairs=trusted(),deferrals=[]) {
  const index=observations(rows,g,now);
  // A provider pause does not constitute a check. Preserve the previous
  // diagnostic on its original clock, even when an attempt is still owed.
  const paused=new Map(),unknown=new Set();
  const registered=new Set([...g.claims.flatMap(c=>[...c.sources,...c.alternatives].map(s=>s.url)),...g.locations.map(x=>x.checked)]);
  for(const item of deferrals){
    assert(registered.has(item.url) && stamp(item.at) && Date.parse(item.at)<=now &&
      !paused.has(item.url) && (!index.has(item.url)||index.get(item.url).at<item.at),'Invalid deferral');
    paused.set(item.url,item.at);
    if(item.indeterminate===true)unknown.add(item.url);
  }
  const quarantined=[], decisions=[];
  for (const p of pairs) {
    if (!g.claims.some(c=>c.key===p.owner.key && c.binding===p.owner.binding)) {
      quarantined.push({proof:hash(p),reason:'superseded-binding'});
      continue;
    }
    decisions.push(validatePair(p,g));
  }
  unique(decisions.map(x=>x.proof),'decision');
  const receipts=new Map();
  for(const d of decisions){
    const k=JSON.stringify([d.key,d.id,d.url]);
    assert(Date.parse(d.at)<=now && (!receipts.has(k)||receipts.get(k).at<d.at),'Future or reordered review');
    const previous=receipts.get(k);
    if (previous && ['broken','obsolete','conflict','reject'].includes(previous.verdict) && !d.alternative && ['approve','restored'].includes(d.verdict)) {
      assert(d.verdict==='restored' && d.observedAt>previous.at,'Recovery requires a new assessment');
    }
    receipts.set(k,d);
  }
  const assignments=g.claims.map(c=>{
    const states=c.sources.map(source=>{
      const lookup=url=>receipts.get(JSON.stringify([c.key,source.id,url]));
      const primary=lookup(source.url);
      const hold=c.holds.find(h=>h.targets.includes(source.id));
      const mapped=g.locations.find(m=>m.original===source.url);
      const direct=index.get(source.url),target=mapped && index.get(mapped.checked);
      // A trusted assessment of the original URL stands on its own in the
      // absence of a collection. A partial route must never renew that assessment.
      const hasRoute=!!(mapped && (direct || target));
      const routeOK=!hasRoute || !!(direct?.outcome==='redirect' && direct.verifiedTarget===mapped.checked &&
        fresh(direct.at,now,c.windows.sourceCheckDays) && ['received','matched'].includes(target?.outcome) &&
        fresh(target.at,now,c.windows.sourceCheckDays));
      const check=mapped && routeOK ? target : direct;
      const deferredAt=[paused.get(source.url),mapped&&paused.get(mapped.checked)].filter(Boolean).sort().at(-1);
      const indeterminate=unknown.has(source.url)||!!(mapped&&unknown.has(mapped.checked));
      const route=hasRoute?{originalAt:direct?.at||null,checkedAt:target?.at||null,checked:mapped.checked,
        confirmed:routeOK&&!deferredAt}:null;
      // A page-level success cannot establish either package. Bind the parser
      // result to this exact policy section and raw document independently.
      const candidates=c.alternatives.filter(a=>a.sourceId===source.id).map(a=>{
        const seen=index.get(a.url);
        const matches=Array.isArray(seen?.packages)?seen.packages.filter(p=>
          p && a.part===p.version+' package identity' &&
          a.section==='Splunk Enterprise '+p.version+' package filenames and build '+p.build+' only'):[];
        const proof=matches.length===1?matches[0]:null;
        const qualified=!!(!paused.has(a.url) && proof && proof.digest===seen.digest && digest(seen.digest) &&
          proof.matched===6 && proof.conflictingBuild===false && proof.eligibleForReview===true &&
          proof.accepted===false && proof.reviewCredit===0 && ['received','matched'].includes(seen.outcome) &&
          fresh(seen.at,now,c.windows.sourceCheckDays));
        return {url:a.url,section:a.section,at:seen?.at||null,digest:seen?.digest||null,
          matched:proof?.matched??0,conflict:proof?.conflictingBuild??false,eligibleForReview:qualified};
      });
      const usable=d=>{
        const observed=d && (d.alternative?index.get(d.url):check);
        return !!(d && (d.alternative ? !paused.has(d.url) : routeOK && !deferredAt) && ['approve','restored'].includes(d.verdict) &&
          (!c.reviewBy || d.ownerAt.slice(0,10)>c.reviewBy || now<Date.parse(c.reviewBy+'T00:00:00Z')+ms) &&
          fresh(d.observedAt,now,c.windows.sourceCheckDays) && fresh(d.ownerAt,now,c.windows.claimAssessmentDays) &&
          (!observed || observed.at<d.observedAt || (observed.url===d.url && ['received','matched'].includes(observed.outcome)&&observed.digest===d.documentDigest)));
      };
      const alt=c.alternatives.filter(a=>a.sourceId===source.id).map(a=>lookup(a.url)).filter(Boolean);
      const active=alt.find(d=>usable(d)&&(!primary||d.at>primary.at)&&candidates.some(a=>
        a.url===d.url && a.eligibleForReview && a.digest===d.documentDigest && a.at>=d.observedAt));
      const changed=check && (!primary || check.at>=primary.observedAt) && (['changed','incomplete'].includes(check.outcome) ||
        (primary?.documentDigest && check.digest && check.at>=primary.observedAt && check.digest!==primary.documentDigest));
      const stop=primary && ['conflict','obsolete'].includes(primary.verdict);
      const gap=check && !['received','matched'].includes(check.outcome);
      let state='unobserved';
      if (stop) state=primary.verdict;
      else if (hold && primary?.verdict!=='restored') state=hold.kind;
      else if (indeterminate) state='indeterminate';
      else if (deferredAt) state='provider-deferred';
      else if (mapped&&!routeOK) state='route-unconfirmed';
      else if (usable(primary)) state='approved';
      // Only a fresh independent pair, assessed after the incomplete read,
      // can cover this exact historical reference. Keep the primary diagnostic.
      else if (active && c.risk==='reference' && check?.outcome==='incomplete' &&
        active.observedAt>=check.at && primary?.verdict!=='reject') state='alternative';
      else if (changed) state=check.outcome==='incomplete'?'incomplete':'changed';
      else if (active && primary?.verdict!=='reject') state='alternative';
      else if (primary?.verdict==='broken') state='broken';
      else if (primary?.verdict==='reject') state='rejected';
      else if (gap) state=check.outcome;
      else if (check && fresh(check.at,now,c.windows.sourceCheckDays)) state='awaiting-assessment';
      else if (primary||check) state='expired';
      const approved=state==='approved'?primary:state==='alternative'?active:null;
      return {...source,state,note:hold && primary?.verdict!=='restored'?hold.reason:null,confirmedBroken:primary?.verdict==='broken',check:check?.outcome||null,
        checkedAt:check?.at||null,...(deferredAt?{deferredAt}:{}),...(indeterminate?{indeterminate:true}:{}),...(route?{route}:{}),
        candidates,accepted:approved||null,alternatives:alt.map(d=>({url:d.url,verdict:d.verdict,at:d.at}))};
    });
    const missing=states.filter(x=>!x.accepted);
    const withdrawn=states.some(x=>x.state==='obsolete');
    const pending=states.some(x=>x.state==='conflict');
    // Checks of all eleven available sections cannot settle the missing
    // twelfth section or promote an unaccepted alternative.
    const unresolved=c.detail?.requiredUnverified;
    const ready=!missing.length && !unresolved?.length;
    const action=withdrawn?'withdraw':pending?'hold-conflict':ready?'prepare-reviewed':
      c.risk==='reference'?'historical-only':'withhold-recommendation';
    return {key:c.key,scope:c.scope,family:c.family,part:c.part,binding:c.binding,owner:c.owner,reviewers:c.reviewers,risk:c.risk,originalReviewBy:c.reviewBy,
      action,ready,states,...(unresolved?{unresolved}:{}),next:ready?'Validate candidate independently':withdrawn?'Withdraw affected advice and reassess':
        pending?'Resolve conflicting sources':unresolved?.length?'Review inaccessible required section separately':missing.every(x=>x.state==='awaiting-assessment')?'Assess named sections':'Recover missing evidence'};
  });
  const scopes=[...new Set(assignments.map(x=>x.scope))].map(scope=>{
    const parts=assignments.filter(x=>x.scope===scope);
    return {scope,ready:parts.every(x=>x.ready),held:parts.filter(x=>!x.ready).map(x=>x.key)};
  });
  return {asOf:new Date(now).toISOString(),registry:g.registry,scopes,assignments,prepared:assignments.filter(x=>x.ready).map(x=>x.key),
    quarantined,reviewCredit:0,coverageComplete:false,publicationAllowed:false};
}
// Packet identity is local to its claim. Never include run time, global
// coverage or unrelated exceptions in a deduplication key.
function packets(plan) {
  const prepared=[], held=[];
  for (const a of plan.assignments) {
    const body={key:a.key,originalReviewBy:a.originalReviewBy,binding:a.binding,reviewers:a.reviewers,owner:a.owner,action:a.action,
      ...(a.unresolved?{unresolved:a.unresolved}:{}),evidence:a.states.map(s=>({original:s.url,id:s.id,section:s.section,accepted:s.accepted,
        state:s.state,checkedAt:s.checkedAt,check:s.check,...(s.deferredAt?{deferredAt:s.deferredAt}:{}),
        ...(s.indeterminate?{indeterminate:true}:{}),...(s.route?{route:s.route}:{}),...(s.candidates.length?{candidates:s.candidates}:{}),confirmedBroken:s.confirmedBroken,note:s.note}))};
    const packet={id:hash(body),...body};
    if(a.ready && a.states.every(s=>s.accepted))prepared.push(packet);
    else held.push({...packet,reason:a.next});
  }
  return {asOf:plan.asOf,registry:plan.registry,prepared,held,quarantined:plan.quarantined,
    reviewCredit:0,publicationAllowed:false};
}
module.exports={graph,prepare,packets,validatePair,hash,trusted,stamp,site};
