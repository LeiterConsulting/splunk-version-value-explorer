/* One public evidence model for the AI screen, comparison, print and saved HTML. */
(function () {
  'use strict';
  const data = () => window.SPLUNK_DATA.guidance.aiAvailability;
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const products = {all:'All products',platform:'Splunk Platform · SAIA',es:'Enterprise Security',itsi:'IT Service Intelligence',observability:'Observability Cloud'};
  const deployments = {cloud:'Splunk Cloud',enterprise:'Enterprise · cloud-connected AI'};
  const regimes = {commercial:'Commercial','fr-m':'FedRAMP Moderate','fr-h':'FedRAMP High'};
  const editions = {all:'Any ES edition',essentials:'ES Essentials',premier:'ES Premier'};
  const modes = {environment:'AI for my environment',compare:'Compare environments'};
  const statuses = {conditional:'Available with conditions',available:'Documented available',unavailable:'Documented unavailable',not_established:'Not established',conflicting:'Conflicting guidance'};
  const providers = () => ({all:'Any provider',...window.VersionCompassEnvironmentData?.providers});
  const regions = () => [...(window.VersionCompassEnvironmentData?.regions||[]),...data().serviceRegions];
  const versions = product => ['all',...new Set(data().capabilities.filter(r=>product==='all'||r.product===product).map(r=>r.evidenceVersion))];
  function read(search) {
    const p=new URLSearchParams(search),errors=[];
    const allowed=['view','theme','aiProduct','deployment','compliance','csp','region','edition','mode','aiVersion','q'];
    for(const key of new Set(p.keys())){
      if(!allowed.includes(key))errors.push('The field “'+key+'” is not part of AI Availability. The original link is retained.');
      if(p.getAll(key).length>1)errors.push('The field “'+key+'” appears more than once.');
    }
    if(p.get('view')!=='ai-availability')errors.push('This link does not identify AI Availability.');
    const defaults={aiProduct:'all',deployment:'cloud',compliance:'commercial',csp:'all',region:'all',edition:'all',mode:'environment',aiVersion:'all',q:'',theme:''};
    const state=Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,p.has(key)?p.get(key):value]));
    for(const [key,options]of Object.entries({aiProduct:products,deployment:deployments,compliance:regimes,csp:providers(),edition:editions,mode:modes})){
      if(!Object.hasOwn(options,state[key]))errors.push('The '+key+' selection is not recognized.');
    }
    if(!versions(state.aiProduct).includes(state.aiVersion))errors.push('The evidence version does not match this product.');
    const region=regions().find(r=>r.id===state.region);
    if(state.region!=='all'&&!region)errors.push('The service region is not recognized.');
    if(region&&state.csp!=='all'&&region.provider!==state.csp)errors.push('The service region and provider do not match.');
    if(p.has('theme')&&state.theme!=='cisco')errors.push('The requested theme is not recognized.');
    if(state.q.length>200)errors.push('Search is limited to 200 characters.');
    return {state,errors,original:search};
  }
  function url(state,hash=''){
    const p=new URLSearchParams({view:'ai-availability'});
    const defaults={aiProduct:'all',deployment:'cloud',compliance:'commercial',csp:'all',region:'all',edition:'all',mode:'environment',aiVersion:'all',q:'',theme:''};
    for(const key of Object.keys(defaults))if(state[key]!==defaults[key]&&state[key])p.set(key,state[key]);
    return '/?'+p+hash;
  }
  function source(id){return window.SPLUNK_DATA.guidance.sources[id];}
  const guarded=()=>window.VersionCompassRevision||window.VersionCompassContent||
    window.VersionCompassAnswers||typeof document!=='undefined';
  function realmConflictReviewed(){
    const env=window.VersionCompassEnvironmentData;
    if(!guarded())return true; // Historical data-only fixture.
    try{
      return typeof window.VersionCompassAnswers?.observabilityRealm==='function' &&
        window.VersionCompassHash?.(JSON.stringify(data().observabilityRealmConflict))===
          '3460c105b22cee6bfb25a0348ba9999d7ca423b07f4deaeec2b812057d5ac0ef' &&
        !Object.hasOwn(env.realms,'us3') && !!env.sources?.o11y?.url &&
        env.sources.o11y.url===source('aiObsServiceDetails')?.url;
    }catch{return false;}
  }
  function qualification(r){
    if(r.id!=='ai-observability-assistant'||realmConflictReviewed())return r.qualification;
    // Do not restate the stale equivalence note from the details panel.
    const hold='The us3 mapping needs review. Confirm the provider and region independently.';
    const prior='The page lists us3, but the service description does not map that realm; only mapped realms are applied here.';
    return r.qualification?.startsWith(prior)?hold+r.qualification.slice(prior.length):hold;
  }
  function matching(state){
    const q=state.q.toLocaleLowerCase();
    return data().capabilities.map(r=>window.VersionCompassAnswers?.heldCapability?.(r)||r).filter(r=>(state.aiProduct==='all'||r.product===state.aiProduct)&&(state.aiVersion==='all'||r.evidenceVersion===state.aiVersion)&&(!q||[r.title,r.description,r.requirements,r.runtime,r.qualification].flat().join(' ').toLocaleLowerCase().includes(q)));
  }
  function assess(record,state){
    const notice=window.VersionCompassAnswers?.triageNotice;
    if(record.id==='ai-es-soc'&&notice&&state.compliance==='commercial'&&state.edition==='essentials'&&
       !(state.deployment==='cloud'&&state.region?.startsWith('us-gov-'))){
      return {availability:'conflicting',detail:notice,authorization:'not_established',recommendation:'withhold',
        src:[...new Set([...record.src,'aiEsEditions'])],verified:record.verified};
    }
    const answer=recordedAssessment(record,state);
    if(record.id==='ai-es-soc'&&notice&&answer.availability==='conditional')
      return {...answer,availability:'not_established',detail:notice+' '+answer.detail,recommendation:'withhold'};
    if(answer.availability!=='conditional')return answer;
    // Unbundled model fixtures test the historical data alone.
    if(typeof document==='undefined'&&!window.VersionCompassSources&&!window.VersionCompassRevision&&!window.VersionCompassHealth)return answer;
    const scope=record.product==='es'?'ai.es-capabilities':record.product==='observability'?'ai.observability-capabilities':'ai.saia-itsi';
    const needs=[{scope,family:record.id,refs:record.src.map(source)}];
    const region=(area,family)=>needs.push({scope:'ai.regional-'+area,family});
    if(data().serviceRegions.some(r=>r.id===state.region))region('platform','ai-service-region-mappings');
    if(record.product==='es'){
      if(state.deployment==='enterprise')region('es','es-cloud-connect-ai-regions');
      else for(const edition of state.edition==='all'?['essentials','premier']:[state.edition]){
        region('es','es-'+edition+'-ai-regions');
      }
    }else if(record.product==='observability'){
      region('observability','observability-ai-regions');
      region('observability','observability-ai-realm-conflict');
    }else if(record.id==='ai-saia-agent')region('platform','saia-agent-service-regions');
    else{
      region('platform','saia-spl-service-regions');
      if(record.product==='itsi')region('platform','itsi-subagent-regional-qualification');
    }
    if(window.VersionCompassAnswers?.dependenciesClear?.(needs)===true)return answer;
    return {...answer,availability:'not_established',recommendation:'withhold',
      detail:'Current availability needs independent verification. Recorded evidence · '+answer.detail};
  }
  function recordedAssessment(record,state){
    const d=data(),region=regions().find(r=>r.id===state.region);
    const provider=region?.provider||(state.csp==='all'?'':state.csp);
    const pairing = record.id === 'ai-itsi-subagent' ? d.itsiPairQualification : null;
    const result = (availability, detail, extra = []) => ({
      availability,
      detail: pairing ? detail + ' ' + pairing.detail : detail,
      authorization: 'not_established',
      src: [...new Set([...record.src, ...extra, ...(pairing ? [pairing.sourceId] : [])])],
      verified: record.verified
    });
    if(record.product==='es'){
      if(state.deployment==='cloud'&&region?.id.startsWith('us-gov-'))return result('unavailable','The ES 8.8 regional table excludes Security AI Assistant and Agentic SOC in both GovCloud regions. Offering authorization remains a separate question.',['aiEsRegions88']);
      if(state.compliance!=='commercial')return result('not_established','No capability-specific '+regimes[state.compliance]+' availability or authorization is established here. A hosting or offering listing is insufficient.');
      if(state.edition!=='all'&&!record.editions.includes(state.edition))return result('unavailable','The cited agent table lists this capability for '+record.editions.map(k=>editions[k]).join(' / ')+'.',['aiEsAgents88']);
      if(state.deployment==='enterprise'&&!record.deployments.includes('enterprise'))return result('unavailable','The cited capability row is Cloud only. This restriction is specific to this capability.',['aiEsAgents88']);
      if(state.deployment==='cloud'&&['gcp','azure'].includes(provider))return result('unavailable','The ES 8.8 GCP/Azure section lists ES and SOAR only; other components are unavailable.',['aiEsRegions88']);
      if(record.id==='ai-es-assistant'&&state.deployment==='enterprise'&&state.edition==='essentials')return result('not_established','The editions overview lists Security AI Assistant with Cloud Connect for Essentials, but the regional table does not establish this edition and region combination.',['aiEsEditions','aiEsRegions88']);
      if(record.id==='ai-es-assistant'&&state.deployment==='enterprise'&&state.edition!=='premier')return result('not_established','Confirm edition-specific Cloud Connect entitlement. Generic compatibility does not establish Essentials access.',['aiEsEditions']);
      if(record.id==='ai-es-sop'){
        const prerequisite=assess(d.capabilities.find(r=>r.id==='ai-es-assistant'),state);
        if(['unavailable','not_established','conflicting'].includes(prerequisite.availability))return result(prerequisite.availability,'Required Security AI Assistant: '+prerequisite.detail,prerequisite.src);
      }
      if(region){
        if(state.edition==='all')return result('not_established','Select an ES edition to apply its specific 8.8 regional table. Essentials, Premier and Cloud Connect have distinct component exceptions.',['aiEsRegions88']);
        const policy=state.deployment==='enterprise'?d.esCloudConnect:state.edition==='essentials'?d.esEssentials:d.esPremier;
        if(state.deployment==='enterprise'&&record.id!=='ai-es-assistant')return result('not_established','The Cloud Connect regional component table does not independently establish this 8.8 agent’s regional rollout.',['aiEsRegions88','aiEsAgents88']);
        if(state.deployment==='cloud'&&state.edition==='premier'&&region.id==='me-central-1')
          return result('not_established','The recorded ES 8.8 Premier table flagged AWS service disruption in the UAE. Check current service status and component support before relying on this location.',['aiEsRegions88']);
        const exclusions=record.id==='ai-es-assistant'?policy.assistantExcluded:policy.agenticExcluded;
        if(exclusions.includes(region.id))return result('unavailable','The selected ES 8.8 table explicitly excludes this component in '+region.label+'.',['aiEsRegions88']);
        if(!policy.regions.includes(region.id))return result('not_established','The selected service region is not established by this capability’s scoped regional table.',['aiEsRegions88']);
      }else if(provider&&provider!=='aws')return result('not_established','A supported AI service region for this deployment has not been established.');
      return result('conditional',(region?'Regional evidence matches. ':'Select an exact service region to narrow the evidence. ')+record.condition+' Component release stage, entitlement and enablement still need confirmation.',['aiEsRegions88']);
    }
    if(record.product==='observability'){
      if(state.deployment!=='cloud')return result('unavailable','The cited capability is an Observability Cloud service and does not establish an Enterprise-hosted deployment.');
      if(state.compliance!=='commercial'||region?.id.startsWith('us-gov-'))return result('unavailable','The capability documentation limits this feature to non-Governmental realms. Offering and customer authorization remain separate.');
      if(provider&&provider==='azure')return result('not_established','The reviewed Observability capability evidence lists AWS excluding GovCloud and GCP realms; Azure availability is not established.');
      // Bind the us3 qualification to the reviewed conflict record. A
      // changed conflict cannot silently become a new provider mapping.
      const env=window.VersionCompassEnvironmentData;
      const uncertain=()=>({...result('not_established',
        'The Observability realm evidence needs review. Confirm the exact provider and region with Splunk. Do not infer availability.',
        ['aiObsServiceDetails']),recommendation:'withhold'});
      if(!env?.realms || !Array.isArray(d.observabilityRegions) ||
         (state.region && state.region!=='all' && !region))return uncertain();
      if(!realmConflictReviewed())return uncertain();
      if(guarded()){
        try{
          if(region){
            const count=d.observabilityRegions.filter(id=>id===region.id).length;
            const mapped=window.VersionCompassAnswers?.observabilityRealm?.(env,region.id,region.provider);
            if(count>1 || (count===1 && mapped!==true) ||
               (!count && (mapped || Object.values(env.realms).includes(region.id))))return uncertain();
          }
        }catch{return uncertain();}
      }
      if(region&&!d.observabilityRegions.includes(region.id))return result('not_established','The selected platform region is not mapped to a realm in the current Observability service description. The AI page also lists us3, whose provider and region remain unresolved.',['aiObsServiceDetails']);
      if(!region&&provider&&!['aws','gcp'].includes(provider))return result('not_established','This provider is not established by the reviewed Observability capability evidence.');
      return result('conditional',(region?'The selected region maps to a documented commercial Observability realm. ':'Select an exact AWS or GCP service region. ')+record.condition+' Entitlement, organization enablement and customer authorization remain separate.');
    }
    if(state.compliance!=='commercial'||region?.id.startsWith('us-gov-')){
      return result('not_established',d.regulatedQualification+(record.id==='ai-saia-agent'?' The documented IL2 assistant excludes Agent Mode.':''),['aiSaiaInstall','aiHighAnnouncement20261019','aiSaiaRelease240']);
    }
    if(record.id==='ai-saia-agent'){
      if(state.deployment==='enterprise')return result('not_established','The 2.3.6 Cloud Connected installation guide excludes SAIA 2.2.0–2.3.6 and says the 2.1.1 fallback lacks Agent Mode; SAIA-9918 records the access issue. The feature guide still describes a 2.1+ path. For the separate 2.4.0 release, the installer documents a fresh setup on Enterprise 10.4+ with Cloud Connect 2.0+. Confirm the exact AWS service region and Model Runtime.',['aiSaiaCloudConnected','aiSaiaKnownIssues','aiSaiaAgentMode','aiSaiaRelease240','aiSaiaCloudConnected240']);
      if(!Array.isArray(d.agentModeRegions)||region&&!d.agentModeRegions.includes(region.id)||!region&&provider&&provider!=='aws')return result('not_established','The Agent Mode feature guide lists specific AWS locations. Base SAIA and Azure Model Runtime regions do not establish this feature; an absent listing is not a universal unavailability claim.',['aiSaiaAgentMode','aiSaiaModelRuntime']);
      const regionalRuntime = d.agentModeRegionQualifications?.[region?.id];
      const runtimeScope = regionalRuntime ? ' ' + regionalRuntime.detail : '';
      const runtimeSources = regionalRuntime ? [regionalRuntime.sourceId] : [];
      const assessment = result('conditional',(region?'The selected AWS location is listed specifically for Agent Mode. ':'Confirm an exact AWS location from the Agent Mode feature list. ')+record.condition+' Model Runtime may process requests beyond the selected region; the broad Cloud Connected assurance and feature-specific external-processing scope remain distinct.'+runtimeScope,['aiSaiaAgentMode','aiSaiaModelRuntime','aiSaiaCloudConnected',...runtimeSources]);
      if (regionalRuntime) assessment.verified = regionalRuntime.checked;
      return assessment;
    }
    const disagreement = state.deployment === 'cloud' && region && d.saiaRegionDisagreements?.[region.id];
    if (disagreement) {
      const itsi = record.product === 'itsi';
      const detail = itsi ? disagreement.detail + ' The ITSI subagent has no separately documented Dublin rollout.' : disagreement.detail;
      return {...result(itsi ? 'not_established' : 'conflicting', detail, disagreement.src), verified:disagreement.checked};
    }
    if(region&&!d.saiaRegions.includes(region.id))return result('not_established','The selected region is not listed in the reviewed SAIA service table. Absence is not an unavailability claim.',['aiSaiaInstall']);
    if(!region&&provider&&!['aws','azure'].includes(provider))return result('not_established','This provider is not established by the reviewed SAIA region table.',['aiSaiaInstall']);
    if(record.product==='itsi'&&region)return result('not_established','The base SAIA service has regional evidence, but the ITSI subagent’s specific regional rollout is not independently established here. Its version prerequisites are documented.',['aiSaiaAbout']);
    return result('conditional',(region?'The SAIA service region is listed. ':'Select a listed SAIA service region. ')+record.condition);
  }
  function context(state){
    const region=regions().find(r=>r.id===state.region);
    return [products[state.aiProduct],deployments[state.deployment],regimes[state.compliance],providers()[state.csp],region?.label||'Any service region',editions[state.edition],state.aiVersion==='all'?'All evidence versions':'Evidence '+state.aiVersion].join(' · ');
  }
  function refs(ids,print=false){return ids.map(id=>{
    const s=source(id),n=data().sourceIds.indexOf(id)+1;
    return '<a href="'+esc(print?'#ai-ref-'+id:s.url)+'"'+(print?'':' target="_blank" rel="noopener noreferrer"')+'>['+n+']'+(print?'':' '+esc(s.title))+'</a>';
  }).join(' · ');}
  function recordedDates(r,a){
    const pair=data().itsiPairQualification;
    const dates=['Capability review recorded '+(r.verified||'without a date')];
    if(a.verified&&a.verified!==r.verified)dates.push('Regional evidence checked '+a.verified);
    if(pair?.checked&&a.src.includes(pair.sourceId))dates.push('Pairing evidence checked '+pair.checked);
    return esc(dates.join(' · '));
  }
  function record(r,state,print=false){
    const a=assess(r,state);
    return '<article class="ai-card" id="'+(print?'report-':'')+esc(r.id)+'"><div class="ai-card-meta"><span>'+esc(products[r.product])+'</span><span class="ai-status ai-'+esc(a.availability)+'">'+esc(statuses[a.availability])+'</span></div><h3>'+esc(r.title)+'</h3><p>'+esc(r.description)+'</p><p class="ai-version">'+esc(r.version)+' · '+esc(r.stage)+'</p><p class="ai-assessment">'+esc(a.detail)+'</p><details'+(print?' open':'')+'><summary>Requirements and evidence</summary><h4>Requirements</h4><ul>'+r.requirements.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p><strong>AI service:</strong> '+esc(r.runtime)+'</p><p><strong>Scope:</strong> '+esc(qualification(r))+'</p><p><strong>Authorization:</strong> Not established by this feature assessment.</p><p class="ai-evidence">'+recordedDates(r,a)+' · '+refs(a.src,print)+'</p></details></article>';
  }
  function comparison(records,state,print=false){
    const columns=[['cloud','commercial','Commercial Cloud'],['enterprise','commercial','Enterprise / connected AI'],['cloud','fr-m','FedRAMP Moderate'],['cloud','fr-h','FedRAMP High']];
    return '<div class="ai-table-scroll" role="region" aria-label="AI environment comparison" tabindex="0"><table class="ai-matrix"><caption>Same product, region and edition filters; deployment and compliance vary by column. Not an authorization matrix.</caption><thead><tr><th scope="col">Capability</th>'+columns.map(c=>'<th scope="col">'+c[2]+'</th>').join('')+'</tr></thead><tbody>'+records.map(r=>'<tr><th scope="row">'+esc(r.title)+'</th>'+columns.map(([deployment,compliance])=>{const a=assess(r,{...state,deployment,compliance});return '<td><strong>'+esc(statuses[a.availability])+'</strong><p>'+esc(a.detail)+'</p><p class="ai-evidence">'+recordedDates(r,a)+'</p>'+refs(a.src,print)+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  function directory(print=false){return '<ol class="ai-sources">'+data().sourceIds.map(id=>{const s=source(id);return '<li id="'+(print?'ai-ref-':'ai-screen-ref-')+esc(id)+'"><strong>'+esc(s.title)+'</strong><br><a href="'+esc(s.url)+'">'+esc(s.url)+'</a><p>Supporting section: '+esc(s.section)+' · Source checked '+esc(s.checked)+' · Scope reviewed '+esc(s.reviewed)+(s.retrieval?' · '+esc(s.retrieval):'')+'</p></li>';}).join('')+'</ol>';}
  function report(state){
    const rows=matching(state);
    const html='<article class="ai-report-body"><header class="report-title"><p>VERSION COMPASS / AI AVAILABILITY</p><h1>AI Availability</h1><p>'+esc(context(state))+'</p></header><p>Independent public-source feature guidance. Not a tenant-readiness or authorization certificate.</p><p>'+esc(data().boundary)+'</p><p>'+(state.q?'Search applied. Search text omitted from this file. ':'')+rows.length+' matching capabilities. Evidence versions are documentation scopes, not a test of your installed stack.</p>'+(state.mode==='compare'?'<section class="report-section"><h2>Environment comparison</h2>'+comparison(rows,state,true)+'</section>':'')+'<section class="report-section"><h2>Capabilities, requirements and limitations</h2>'+(rows.length?rows.map(r=>record(r,state,true)).join(''):'<p>No capabilities match these filters. This does not establish that no AI capabilities exist.</p>')+'</section><section class="report-section"><h2>Sources and verification scope</h2>'+directory(true)+'</section></article>';
    return '<div class="edition-report ai-report">'+(window.VersionCompassReports?.decorate(html)||html)+'</div>';
  }
  window.VersionCompassAIAvailability={data,esc,products,deployments,regimes,editions,modes,statuses,providers,regions,versions,read,url,source,matching,assess,context,refs,record,comparison,directory,report};
}());
