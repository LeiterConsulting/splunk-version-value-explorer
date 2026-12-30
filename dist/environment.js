/* Deterministic CSP/region evidence, shared by UI, print and WebMCP. */
(function () {
  'use strict';
  const data=window.VersionCompassEnvironmentData;
  const keys=['csp','region','compliance','experience'];
  const labels={available:'Documented available',conditional:'Available with conditions',unavailable:'Documented unavailable',not_established:'Not established',conflicting:'Conflicting guidance'};
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const enabled=s=>s.product==='observability'||s.platform==='cloud'||s.platform==='migration'||s.view==='es-editions';
  function validate(input) {
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Cloud environment must be an object.');
    const result={};
    for(const key of Object.keys(input)){
      if(!keys.includes(key))throw Error('Unknown environment field: '+key);
      const allowed=key==='csp'?Object.keys(data.providers):key==='region'?data.regions.map(r=>r.id):key==='compliance'?Object.keys(data.regimes):Object.keys(data.experiences);
      if(typeof input[key]!=='string'||!allowed.includes(input[key]))throw Error('Unknown '+key+' selection. Choose a listed value.');
      result[key]=input[key];
    }
    if(result.csp&&result.region&&data.regions.find(r=>r.id===result.region).provider!==result.csp)throw Error('The region does not belong to the selected hosting provider.');
    return result;
  }
  // Keep unresolved URL values private, including duplicate and empty values.
  // A partial edit must never choose one of them for the reader.
  const unresolved=new WeakMap();
  function read(search){
    const p=new URLSearchParams(search),value={},errors=[],pending=new Map();
    for(const key of keys){
      const values=p.getAll(key);
      if(!values.length)continue;
      if(values.length>1)errors.push('The link repeats '+key+'.');
      else {
        try { Object.assign(value,validate({[key]:values[0]}));continue; }
        catch(e){errors.push(e.message);}
      }
      pending.set(key,values);
    }
    // Preserve both independently valid fields when they disagree.
    try{validate(value);}catch(e){errors.push(e.message);}
    if(errors.length)unresolved.set(errors,pending);
    return {value,errors};
  }
  function append(params,env){keys.forEach(k=>{params.delete(k);if(env&&env[k])params.set(k,env[k]);});return params;}
  function selectionText(env){return [env.csp&&data.providers[env.csp],env.region&&data.regions.find(r=>r.id===env.region)?.label,env.compliance&&data.regimes[env.compliance],env.experience&&data.experiences[env.experience]].filter(Boolean).join(' · ')||'All documented environments';}
  // The full reader has a verified register before this script executes.
  // A data-only model has neither a reader revision nor browser delivery.
  const pinned=!!(window.VersionCompassRevision||window.VersionCompassContent||typeof document!=='undefined'&&document.currentScript);
  const areas=['regions','experience','product-services'].map(k=>'cloud-environment.'+k);
  const fed='cloud-environment.fedramp',offers={'fr-m':'Moderate offering','fr-h':'High offering'};
  // An offering, automatic onboarding and feature scope are separate decisions.
  // Keep the decision roles scoped to the rows that actually use them.
  const onboarding='Eligible stack onboarding',aiLimit='High AI feature limits';
  const additional=new Map([['edge-high-unknown',onboarding],['ingest-high-unknown',onboarding],
    ['platform-ai-high-unknown',aiLimit]]);
  const fedParts=[...Object.values(offers),...new Set(additional.values())];
  const originalDecision=window.VersionCompassHealth?.decision;
  const dependencies=row=>JSON.stringify([row.id,row.product,row.feature,row.provider,row.experience,row.regions,row.regimes,row.availability,
    row.authorization,row.detail,row.checked,row.sources.map(k=>[k,data.sources[k]?.url])]);
  const inputs=pinned?new Map(data.records.map(row=>[row.id,dependencies(row)])):null;
  const matches=(u,scope,part)=>u?.scope===scope&&(!part||u.label===part||u.family===part);
  // A missing use used to look exactly like an empty list of objections.
  // Bind the original uses to their scope pins, then compare only the
  // relevant URL (or offering) so a sibling failure stays local.
  function signature(entry,row,scope,part){
    if(!row||!Array.isArray(entry?.usage))return null;
    const uses=entry.usage.filter(u=>matches(u,scope,part));
    return uses.length?JSON.stringify([row.usage,row.outdatedAsOf,entry.check,uses]):null;
  }
  function capture(){
    const result=[];
    for(const scope of [...areas,fed]){
      const urls=window.VersionCompassAnswers?.healthScope?.(scope);
      if(!urls?.length)return null;
      const pin=window.VersionCompassRevision.healthScopes[scope];
      for(const url of urls){
        const entry=window.VersionCompassSources.health.entries[url];
        const row=window.VersionCompassSources.sources.find(r=>r?.url===url);
        for(const part of scope===fed?fedParts:[null]){
          const value=signature(entry,row,scope,part);
          if(value)result.push({url,scope,part,pin,value});
        }
      }
    }
    return fedParts.every(part=>result.some(item=>item.part===part))?result:null;
  }
  let baseline;
  // A late script recovery can retry a failed initial capture. A successful
  // baseline never changes during this page's lifetime.
  function baselineReady(){
    try{return baseline??=capture();}catch{return null;}
  }
  if(pinned)baselineReady();
  function decisionCheck(selected){
    const health=window.VersionCompassHealth;
    const invalid=new Set(),bound=new Set();
    if(pinned){
      const expected=baselineReady();
      if(!expected)return ()=>true;
      try{
        const store=window.VersionCompassSources,rows=new Map();
        for(const row of store.sources)if(row?.url)rows.set(row.url,rows.has(row.url)?null:row);
        for(const {url,scope,part,pin,value} of expected){
          bound.add(part||url);
          try{
            if(window.VersionCompassRevision?.healthScopes?.[scope]!==pin||
               signature(store.health?.entries?.[url],rows.get(url),scope,part)!==value)invalid.add(part||url);
          }catch{invalid.add(part||url);}
        }
      }catch{for(const {url,part}of expected)invalid.add(part||url);}
    }
    function held(scope,part,urls){
      if(!health&&!pinned)return false;
      const reasons=health.decision(scope,part,urls);
      if(!Array.isArray(reasons))throw Error('Missing health decision');
      if(reasons.length)return true;
      // A replacement may add a hold, never remove one from the pinned decision.
      return pinned&&originalDecision!==health.decision&&originalDecision(scope,part,urls).length>0;
    }
    return row=>{
      const urls=row.citations.map(c=>c.url);
      const parts=row.regimes.filter(k=>!selected||selected===k).map(k=>offers[k]).filter(Boolean);
      // The AI paragraph discusses High limits even in the shared Moderate row.
      if(additional.has(row.id))parts.push(additional.get(row.id));
      if(pinned&&row.sources.includes('highAnnouncement20261019')&&!additional.has(row.id))return true;
      if(pinned&&inputs.get(row.id)!==dependencies(row))return true;
      if(urls.some(url=>invalid.has(url))||parts.some(part=>invalid.has(part)))return true;
      try{
        const checks=areas.map(scope=>held(scope,null,urls));
        for(const part of parts)checks.push(held(fed,part));
        return checks.some(Boolean);
      }catch{return !pinned||urls.some(url=>bound.has(url))||parts.some(part=>bound.has(part));}
    };
  }
  function assess(state){
    const environment=state.environment||{},errors=state.environmentErrors||[];
    const active=enabled(state)&&(Object.keys(environment).length>0||errors.length>0);
    const result={active,selection:environment,label:selectionText(environment),errors:errors.slice(),snapshotDate:data.checked,scope:'Current service evidence, separate from the selected historical release interval. Unlisted combinations and unqualified capabilities are not confirmed available. Authorization of an offering does not establish feature scope.',records:[],sources:[]};
    if(!active||errors.length)return result;
    const env=validate(environment),product=state.view==='es-editions'?'es':state.product;
    const products=product==='observability'?['observability']:product==='platform'?['platform']:['platform',product];
    result.records=data.records.filter(r=>products.includes(r.product)&&(!env.csp||r.provider===env.csp)&&(!env.region||r.regions.includes(env.region))&&(!env.compliance||r.regimes.includes(env.compliance))&&(!env.experience||!r.experience||r.experience===env.experience)).map(r=>Object.assign({},r,{availabilityLabel:labels[r.availability],regionLabels:r.regions.map(id=>data.regions.find(x=>x.id===id).label),citations:r.sources.map(key=>Object.assign({key},data.sources[key]))}));
    const requiresReview=decisionCheck(env.compliance);
    for(const row of result.records){
      if(row.id==='federation-azure'&&row.availability==='conflicting')row.recommendation='withhold';
      if(row.product==='observability' && (pinned||window.VersionCompassAnswers) &&
         window.VersionCompassAnswers?.observabilityRealm?.(data,row.regions[0],row.provider,row)!==true){
        // Retain the historical row and its citations, but do not repeat
        // a realm label or component text on an inconsistent mapping.
        delete row.realm;
        row.recommendation='withhold';
        row.availability=row.authorization='not_established';
        row.availabilityLabel='Region mapping needs verification';
        row.detail='Confirm the exact Observability realm, provider and component with Splunk before relying on this location.';
        continue;
      }
      // Retain the original ES 8.7 record without substituting it for ES 8.8.
      const priorRegion=pinned&&row.sources.includes('es');
      if(!priorRegion&&!requiresReview(row))continue;
      row.recommendation='withhold';
      row.recordedAuthorization=row.authorization;
      if(row.authorization==='documented')row.authorization='not_established';
      if(['available','conditional','unavailable'].includes(row.availability)){
        row.recordedAvailability=row.availability;
        row.availability='not_established';
        row.availabilityLabel='Current availability needs verification';
      }
      row.detail=(priorRegion?'Historical ES 8.7 evidence. Verify the exact release, edition and region before relying on this. ':'Confirm this scope before relying on it. ')+
        'Recorded evidence · '+row.detail;
    }
    result.coverageNote=result.records.length?'Only the documented scopes below match these filters. Region lists are explicit; an omitted location is not an exclusion claim.':'No supporting record is established for this combination. This is not an unavailability or authorization determination.';
    if(product==='observability')result.productNote='These filters describe Observability hosting, independently of the connected Splunk platform and monitored workloads. The current evidence set does not establish Moderate or High feature coverage for Observability.';
    else if(product==='itsi')result.productNote='Read the offering-specific Marketplace evidence and its date. Feature availability, entitlement, pairing, rollout and individual customer authorization remain separate.';
    else if(product==='es')result.productNote='Regional rows cite the historical ES 8.7 guide. They do not establish current component availability. Premier Moderate offering evidence does not certify every component, earlier ES release, or High availability.';
    if(env.compliance&&env.compliance!=='commercial')result.freshnessNote='The consolidated compliance matrix is dated February 2026. Its marks were not used to infer feature authorization; newer specific evidence is cited separately.';
    const sourceKeys=new Set(result.records.flatMap(r=>r.sources));sourceKeys.add('compliance');sourceKeys.add(product==='observability'?'o11y':'service');
    result.sources=[...sourceKeys].map(key=>Object.assign({key},data.sources[key]));
    return result;
  }
  function featureRecords(state,feature){
    const name=(feature.title||feature.name||'').toLowerCase();
    const names={ 'machine data lake':/^machine data lake$/, 'agent observability':/agent observability/, 'edge processor':/edge processor/, 'ingest processor':/ingest processor/, 'federated search for splunk':/^federated search workload admission$/, 'federated search for amazon s3':/federat.*s3/, 'federated analytics for amazon security lake':/security lake/, 'ingest actions':/ingest action/, 'security assistant':/ai assistant|security assistant/, 'ai assistant for spl':/ai assistant|agent mode/, 'agentic soc':/agentic|ai soc analyst|malware.*agent/, 'attack analyzer':/attack analyzer|threat analysis|malware|phishing/, 'soar':/soar/, 'database monitoring':/database monitoring/, 'es components beyond siem and soar':/ueba|threat intelligence|detection studio|exposure|assistant|agent|attack analyzer|threat analysis|malware|phishing|connector builder|automation builder|guided response|detection builder|playbook/ };
    return assess(state).records.filter(r=>r.product===(state.view==='es-editions'?'es':state.product)&&names[r.feature.toLowerCase()]?.test(name));
  }
  const link=s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+'</a>';
  // The dated source (src) stays in the history. Only sources in the
  // conflict list belong to the cross-provider question.
  function historicalFederation(r){
    return r.id==='federation-azure'&&r.src==='service'&&r.claims?.[0]?.source===r.src;
  }
  function recordHtml(r){const productLabels={platform:'Cloud Platform',es:'Enterprise Security',itsi:'IT Service Intelligence',observability:'Observability'};return '<article class="env-record"><div class="env-record-head"><h4>'+esc(r.feature)+(window.VersionCompassUpdates?.html('environment:'+r.id)||'')+'</h4><span class="env-status env-'+r.availability+'">'+esc(r.availabilityLabel)+'</span></div><p class="env-scope">'+esc((productLabels[r.product]||r.product)+' · '+data.providers[r.provider]+' · '+r.regimes.map(x=>data.regimes[x]).join(' / ')+(r.experience?' · '+data.experiences[r.experience]+' Experience':'')+(r.realm?' · Realm '+r.realm:''))+'</p><p>'+esc(r.detail)+'</p><p class="env-regions"><strong>Regions:</strong> '+esc(r.regionLabels.join(', '))+'</p><p class="env-authorization"><strong>Authorization scope:</strong> '+(r.regimes.every(x=>x==='commercial')?'Not assessed for this commercial row.':r.authorization==='documented'?'Named offering documented; component scope remains separate.':'Not established for this feature by this record.')+'</p>'+ (r.claims?'<ul>'+r.claims.map(c=>'<li>'+esc(c.text)+' '+link(data.sources[c.source])+'</li>').join('')+'</ul>':'')+'<p class="env-evidence">'+r.citations.map(s=>link(s)+' · '+esc(s.published?'Source date '+s.published:'Source date unspecified')).join('<br>')+'<br>'+(historicalFederation(r)?'Historical 10.6 record checked ':'Checked ')+esc(r.checked)+(r.effective?' · Effective entry '+esc(r.effective):'')+'</p>'+(window.VersionCompassEvidence?.html({claim:r.feature+': '+r.detail,scope:[r.product,data.providers[r.provider],r.regimes.join(' / '),r.regionLabels.join(', ')].join(' · '),urls:r.citations.map(s=>s.url),recordChecked:historicalFederation(r)?r.checked+' (historical Cloud 10.6 only)':r.checked,citations:historicalFederation(r)?r.citations.map(c=>({url:c.url,section:c.scope})):[],qualification:r.authorization==='documented'?'Named offering only; component authorization is separate.':'Feature authorization not established by this record.'})||'')+'</article>';}
  function body(state,printing=false){
    const a=assess(state);if(!a.active)return '';
    if(a.errors.length)return '<div class="env-warning" role="alert"><strong>Cloud environment link needs review</strong><p>'+esc(a.errors.join(' '))+' No environment assessment is shown. Choose filters again or clear them.</p></div>';
    const intro='<p class="env-selection"><strong>'+esc(a.label)+'</strong></p><p>'+esc(a.scope)+'</p>'+(window.VersionCompassAnswers?.contextLink?.('region',state,a)||'')+'<p>'+esc(a.coverageNote)+'</p>'+(a.productNote?'<p>'+esc(a.productNote)+'</p>':'')+(a.freshnessNote?'<p class="env-warning">'+esc(a.freshnessNote)+' '+link(data.sources.compliance)+'</p>':'');
    const conflicts=a.records.filter(r=>r.availability==='conflicting');
    const warning=conflicts.length?'<p class="env-warning"><strong>'+conflicts.length+(conflicts.length===1?' source conflict needs review':' source conflicts need review')+'</strong> · '+esc(conflicts.map(r=>r.feature).join(', '))+'. Both source statements are preserved below.</p>':'';
    const content=a.records.map(recordHtml).join('')||'<p>'+a.sources.map(link).join(' · ')+'</p>';
    return intro+warning+(printing?content:'<details class="env-records"><summary>'+a.records.length+' matching evidence records · availability, regions and sources</summary>'+content+'</details>');
  }
  function availability(state,feature){
    return [['Cloud','commercial'],['CMP',null],['FR-M','fr-m'],['FR-H','fr-h']].map(([label,regime])=>{
      const rows=regime&&!state.environmentErrors?.length?featureRecords({...state,platform:'cloud',environment:{...(state.environment||{}),compliance:regime},environmentErrors:[]},feature).filter(r=>r.feature.toLowerCase()!=='es components beyond siem and soar'):[];
      const states=new Set(rows.map(r=>r.availability)),exactRegion=!!state.environment?.region;
      // A restriction documented for named regions does not exclude the whole offering.
      const status=states.has('conflicting')||(exactRegion&&states.has('unavailable')&&(states.has('available')||states.has('conditional')))?'conflicting':!rows.length?'not_established':states.has('not_established')?'not_established':states.has('available')||states.has('conditional')?'conditional':exactRegion?'unavailable':'not_established';
      return {label,status,rows};
    });
  }
  function annotation(state,feature,report=false){
    // Dialog triggers are removed in preserved reports. Keep the actual deployment and status.
    const label=(name,text)=>report
      ? '<strong class="availability-status">'+esc(text)+'</strong>'
      : '<button type="button" data-evidence-trigger aria-label="'+esc(name)+'">'+esc(text)+'</button>';
    const statusLabels={available:'Available',conditional:'Conditional',unavailable:'Unavailable',not_established:'Not established',conflicting:'Conflicting evidence'};
    const rows=featureRecords(state,feature);
    const selected=rows.length?'<div class="env-feature-note compact-availability"><strong>Selected hosting:</strong> '+rows.map(r=>'<div class="availability-item">'+label('Hosting evidence for '+r.feature,data.providers[r.provider]+' · '+r.availabilityLabel)+'<div class="evidence-context" hidden>'+recordHtml(r)+'</div></div>').join(' · ')+'</div>':'';
    return selected+'<div class="feature-availability" aria-label="Feature availability by environment">'+availability(state,feature).map(a=>'<div class="availability-item">'+label(a.label+' availability details for '+(feature.title||feature.name||'feature'),a.label+' · '+statusLabels[a.status])+'<div class="evidence-context" hidden><p>Current evidence for documented scopes only; not historical release entitlement. CMP means customer-managed Splunk Enterprise. An offering authorization does not establish feature availability. '+(a.rows.length?'Read provider, region, version and prerequisite qualifications below.':'Feature-specific availability for this deployment scope has not been established in this register; this does not mean unavailable.')+'</p>'+a.rows.map(recordHtml).join('')+'</div></div>').join('')+'</div>';
  }
  function controls(){return '<details class="env-controls" id="environment-controls"><summary>Cloud environment <span>Provider · region · Commercial / FR-M / FR-H</span></summary><p>Filter where the Splunk service is hosted, independently of where your workloads run. Leave a field unspecified to compare documented scopes.</p><div class="env-fields">'+[['csp','Hosting provider'],['region','Hosting region'],['compliance','Compliance environment'],['experience','Platform experience']].map(([k,label])=>'<label for="env-'+k+'">'+label+'<select id="env-'+k+'"></select></label>').join('')+'</div><button type="button" id="env-clear">Clear environment filters</button><p id="env-control-status" role="status"></p></details>';}
  function fill(state){
    const env=state.environment||{},panel=document.getElementById('environment-controls');if(!panel)return;
    panel.hidden=!enabled(state)&&!state.environmentErrors?.length;
    const summary=panel.querySelector('summary');
    const description='Cloud environment <span>'+esc(Object.keys(env).length?selectionText(env):'Provider · region · Commercial / FR-M / FR-H')+'</span>';
    if(summary&&summary.innerHTML!==description)summary.innerHTML=description;
    const pending=unresolved.get(state.environmentErrors);
    for(const k of keys){
      const el=document.getElementById('env-'+k),needsChoice=pending?.has(k);
      const opts=k==='csp'?Object.entries(data.providers):k==='compliance'?Object.entries(data.regimes):
        k==='experience'?Object.entries(data.experiences):data.regions
          .filter(r=>!env.csp||r.provider===env.csp||r.id===env.region)
          .map(r=>[r.id,data.providers[r.provider]+' · '+r.label]);
      const options=(needsChoice?'<option disabled value="unresolved">Choose a value</option>':'')+
        '<option value="">All / unspecified</option>'+opts.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('');
      // Keep the native control intact when only the route changed.
      if(el.innerHTML!==options)el.innerHTML=options;
      el.value=needsChoice?'unresolved':env[k]||'';
      el.disabled=k==='experience'&&state.product==='observability'&&!needsChoice;
    }
    if(state.environmentErrors?.length)panel.open=true;
    document.querySelectorAll('[data-site-link]').forEach(link=>{
      const url=new URL(link.getAttribute('href'),window.location.href);append(url.searchParams,enabled(state)?env:{});
      const next=url.pathname+url.search+url.hash;
      if(link.getAttribute('href')!==next)link.setAttribute('href',next);
    });
  }
  function bind(state,render){
    keys.forEach(k=>document.getElementById('env-'+k).addEventListener('change',()=>{
      const prev=state.environment||{},pending=unresolved.get(state.environmentErrors);
      const p=append(new URLSearchParams(),prev);
      if(pending)for(const [key,values] of pending)for(const raw of values)p.append(key,raw);
      const value=document.getElementById('env-'+k).value;
      if(value)p.set(k,value);else p.delete(k);
      const provider=data.regions.find(r=>r.id===prev.region)?.provider;
      let notice='';
      if(k==='csp'&&value&&provider&&provider!==value&&!pending?.has('csp')&&(!prev.csp||prev.csp===provider)){
        p.delete('region');notice='Region cleared because the hosting provider changed.';
      }
      const next=read(p);
      state.environment=next.value;state.environmentErrors=next.errors;
      render();document.getElementById('env-control-status').textContent=notice;
    }));
    document.getElementById('env-clear').addEventListener('click',()=>{state.environment={};state.environmentErrors=[];render();document.getElementById('env-control-status').textContent='';});
  }
  window.VersionCompassEnvironment={data,keys,labels,validate,read,append,enabled,assess,body,controls,fill,bind,annotation,availability,featureRecords,selectionText};
}());
