/* A read-only decision summary. Data and source dates stay in the existing adapters. */
(function () {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function brief(s, engine, report) {
    if (s.environmentErrors?.length || report?.errors?.length) return null;
    const {refs,cite}=window.VersionCompassAnswers.references();
    let title,recorded,limit,next;
    if (s.product === 'soar') {
      const data=window.VersionCompassSOARData;
      const cloud=s.deployment==='cloud';
      const update=report.cloudCoverage;
      if (cloud) {
        title='Check your tenant before planning a change';
        const restricted=s.compliance==='fr-h'||s.compliance==='fr-m';
        const regime=s.compliance==='fr-h'?'FedRAMP High':'FedRAMP Moderate';
        recorded='SOAR Cloud '+s.from+' → '+s.to+'. '+(restricted?regime+' · '+report.availability.status+'. ' : '')+
          (update?.detail || 'This comparison covers service milestones.');
        limit='A published service release cannot establish rollout, feature access or authorization in your tenant. The Cloud issue inventory is incomplete.';
        if(restricted)limit+=' Feature availability in '+regime+' is not established by commercial release notes.';
        next=restricted?'Confirm the authorization boundary, tenant release and each required feature with Splunk.':
          'Confirm the tenant version, service environment and integrations with Splunk.';
        cite('Cloud release notes',update?.source || data.sources.cloud.url,'cloud-publication','milestone');
        cite('Service description',update?.related,'cloud-service-table','qualification');
        for(const id of report.availability.src)cite(data.sources[id].title,data.sources[id].url,'cloud-availability','qualification',
          id==='restricted'?(s.compliance==='fr-h'?'What evidence explicitly covers High? Moderate restrictions cannot establish it.':'Which hosting, automation and recovery restrictions apply to this Moderate tenant?'):null);
      } else {
        const verifyBridge=report.bridgeUnconfirmed===true;
        title=verifyBridge?report.routeStatus:report.path.length?'Check the installation and exact build':'Upgrade path unresolved';
        recorded=report.path.length?(verifyBridge?'Steps to verify':'Conditional route')+' • '+report.path.join(verifyBridge?', ':' → '):report.routeStatus;
        const guide=data.sources[report.pathSource]?.url;
        const unverified=!report.path.length;
        cite(unverified?'8.7 prerequisites':'Upgrade instructions',guide,'soar-upgrade',
          unverified?'context':verifyBridge?'qualification':'route',
          unverified?null:verifyBridge?'Which bridge applies before the 8.6 build threshold?':
          s.to==='8.6.0'?'Does the installed build qualify for the direct 8.6 branch?':
          s.to==='8.8.0'?'Which 8.8 row covers this starting build and any 8.5 bridge?':null);
        const limits=unverified?['The 8.7 prerequisites do not establish a conversion path for this installation. Confirm the exact build and target with Splunk.']:[];
        // An earlier release's caution is not a prohibition on later targets.
        const blocker=report.issues.find(i=>i.id==='credential86'&&i.release===s.to);
        if(blocker){
          limits.push(blocker.detail);
          for(const id of blocker.src)cite(data.sources[id].title,data.sources[id].url,'credential-manager','qualification',
            'Does this installation use an external credential manager?');
        }
        if(report.conditions.length){
          limits.push(...report.conditions);
          cite('Upgrade instructions',guide,'installation-prerequisites','qualification',
            ['8.6.0','8.8.0'].includes(s.to)?'Which OS, database and runtime steps must happen first?':null);
        }
        if(report.issues.some(r=>r.id==='build243'||r.id==='cmp88-watchdog-stall')){
          limits.push('Watchdog fix unconfirmed. Verify PSAAS-36070 and PSAAS-36084 against the exact build.');
          cite('Historical fixed-issue table',data.sources.fixed88.url,'watchdog-history','context');
        }
        if(report.issues.some(r=>r.id==='cmp88-cluster-rabbitmq')){
          limits.push('For clusters, verify the RabbitMQ prerequisite in PSAAS-37235 before upgrading.');
          cite('Historical cluster issue',data.sources.known88.url,'cluster-history','context');
        }
        limits.push('The issue inventory is incomplete. A listed route cannot identify your installation package.');
        limit=limits.join(' ');
        next=report.questions[0] || 'Confirm the OS, archive, build and commit in the authorized download.';
        if (s.to==='8.8.0') cite('Package details',data.sources.get88.url,'installation-package','context');
      }
    } else if (s.product==='platform' && ['cloud','migration'].includes(s.platform)) {
      const condition=engine.routeCondition();
      title=condition.title;
      recorded='Cloud '+s.to+' is a published planning milestone.';
      limit=condition.qualification||'A release announcement cannot establish availability in a particular managed stack.';
      next='Confirm the stack version, app versions, region and entitlements with Splunk.';
      cite('Cloud release notes',condition.source,'cloud-publication','milestone');
      // A contradiction warrants a warning even when the changed technical
      // and blocker records are withheld. Do not project either held record.
      if(s.platform==='migration'){
        const warning='Splunk Lantern gives conflicting instructions about requireClientCert in server.conf. Confirm the supported design with Splunk before migration execution begins.';
        next=warning+' Do not change certificate requirements based on this guide. '+next;
        const page=window.SPLUNK_DATA?.migration?.sources?.prepare;
        const known=typeof page==='string' && /^https:\/\/lantern\.splunk\.com\/Splunk_Cloud_Platform_Migration\/Prepare$/.test(page);
        cite('Forwarding certificates',known?page:null,'forwarding-trust','qualification',
          'Which forwarding certificate design and credentials package does Splunk support for this stack?');
      }
      if(condition.supportingSource||s.to==='10.8')cite('Service Details',condition.supportingSource,'cloud-service-table','qualification',
        'Which platform, ES and ITSI versions are listed for this stack?');
    } else if (s.product==='platform' && s.platform==='enterprise') {
      const steps=engine.selectedPath(),route=engine.enterpriseRoute(steps);
      title=!steps.length?'Route unresolved':steps.length>2?'Plan for intermediate releases':'Check the maintenance releases';
      recorded=steps.length?'Route in the guide • '+steps.join(' → '):'No route is established for this selection.';
      limit='The route alone cannot confirm app support, exact patches or deployment order.';
      if (s.to==='10.6') limit+=' The 10.6.2 known and fixed issue lists still need review.';
      next=steps.length?'Validate each step against the upgrade guide before booking maintenance.':'Confirm a supported route with Splunk before proceeding.';
      const condition=engine.routeCondition(steps);
      if (condition) {
        title=condition.title;
        recorded='General table only • '+steps.join(' → ');
        limit=condition.detail + (s.to==='10.6'?' The 10.6.2 known and fixed issue lists still need review.':'');
        next='Confirm the bridge and exact builds with Splunk before scheduling.';
        cite('KV Store prerequisites',condition.source,'kv-store','qualification',
          'Does the KV Store prerequisite rule out the direct 10.0 to 10.6 step?');
      }
      if(route.kind==='candidate'||route.kind==='final-step'){
        recorded='Candidate route • '+steps.join(' → ');
        limit=route.scope+' '+limit;
      }
      cite('Upgrade guide',route.source,'enterprise-upgrade',route.role,
        route.role==='route'&&s.to==='10.4'?'Does the 10.4 table list the origin of the final step?':null);
      cite('Target release notes',window.SPLUNK_DATA.enterprise.releasesData[s.to].source,'target-release','context');
    } else if (['es','itsi'].includes(s.product)) {
      const d=engine.activeTrack(), a=engine.compatibilityAssessment(), managed=s.platform==='cloud';
      const disputed=!managed && s.host==='10.6';
      const withdrawn=a.title==='Pairing guidance withdrawn';
      if (withdrawn) {
        // Keep the stop and the selected versions. Neither the target
        // matrix nor the intermediate host can restore withdrawn advice.
        title=a.title;
        recorded=d.label+' '+s.from+' → '+s.to+' on '+(managed?'Cloud ':'Enterprise ')+s.host+'.';
        limit='Do not use the earlier pairing guidance to plan this change.';
        next='Stop and confirm the starting and target versions, host and upgrade order with Splunk.'+
          (disputed?' Confirm the KV Store engine before any migration.':'');
        cite('Earlier pairing source',a.source,'withdrawn-pairing','context');
      } else {
        title=managed?'Confirm your managed stack':disputed?'Hold for an exact build check':'Check the app and host together';
        recorded=d.label+' '+s.to+' on '+(managed?'Cloud ':'Enterprise ')+s.host+'. '+a.title+'.';
        if (a.matrix) recorded=d.label+' '+s.to+' on Enterprise '+s.host+'. '+a.matrix.statement;
        limit=managed?'Cloud rollout, region and access require separate confirmation.':
          disputed?'A 10.6 selection cannot establish an exact maintenance pairing. Check the database mode separately.':
          'A version line alone cannot confirm the installed patch, entitlement or rollout.';
        if (disputed && s.product==='es' && s.to==='8.6') limit='The Enterprise 10.6.0 row omits ES 8.6. Do not infer compatibility.';
        if (disputed && s.product==='es' && a.matrix) limit+=' The matrix excludes 10.6.1 and 10.6.2. Check other builds separately.';
        if (disputed && s.product==='itsi' && a.matrix?.entries.length) limit+=' The pairing requires KV Store mode. Stop if already migrated or uncertain.';
        if (a.matrix?.format==='patch-unconfirmed') limit='The listed version does not confirm '+s.to+'. Check the precise maintenance release with Splunk.';
        if (disputed && s.product==='es' && d.hostRequirements?.enterprise?.[s.host]?.releases.includes(s.to))
          limit+=' ES 8.7 and lower cannot use cohosted KV Store 1.0. Stop if already migrated or uncertain.';
        next=managed?'Confirm the exact managed version and maintenance window with Splunk.':
          disputed?'Confirm both build numbers and the KV Store migration plan before scheduling.':
          'Match the exact app and Enterprise builds to the matrix before scheduling.';
        // The host assessment only compares the target. A host-first move
        // creates an intermediate pairing that this result cannot verify.
        const rule=d.hostRequirements?.enterprise?.[s.host];
        if (!managed && s.platform==='enterprise' && d.releases.includes(s.from) &&
            window.SPLUNK_DATA.enterprise.releases.includes(s.host)) {
          const app=s.product==='es'?'ES':'ITSI';
          next+=' This pairing check covers the target app only. If you upgrade Enterprise first, check '+
            app+' '+s.from+' on Enterprise '+s.host+' separately'+(disputed?', including the KV Store engine.':'.');
          // A later app target must not erase the recorded constraint on
          // the starting app while an Enterprise change is in progress.
          if (disputed && s.product==='es' && rule?.releases.includes(s.from) &&
              !rule.releases.includes(s.to) && rule.source===d.compatibilitySource && rule.detail) {
            limit+=' If ES '+s.from+' remains installed during the host change, the recorded restriction still matters. '+rule.detail;
          }
          if (disputed && s.product==='es' && s.from==='7.3') {
            const host=d.enterpriseRows?.[s.host], policy=d.enterprisePatchChecks?.[s.host];
            if (host?.row==='10.6.0' && Array.isArray(host.entries) && host.entries.length &&
                !host.entries.some(v=>v==='7.3'||v.startsWith('7.3.')) &&
                policy?.source===d.compatibilitySource && policy.byTarget?.[s.from]) {
              limit+=' For the starting version, the recorded note says “'+policy.byTarget[s.from]+'”';
            }
          }
        }
        cite(managed?'Service details':'Compatibility matrix',managed?d.cloudServiceSource:d.compatibilitySource,
          'app-pairing',d.releasesData[s.to].comparisonOnly?'context':'qualification');
        if (!managed && a.source!==d.compatibilitySource) cite(disputed?'KV Store requirements':'Package listing',a.source,
          disputed?'kv-store':'package-listing','qualification');
        if (disputed) cite('KV Store requirements',d.enterprisePatchChecks?.[s.host]?.engineSource||d.hostRequirements?.enterprise?.[s.host]?.source,
          'kv-store','qualification');
        if (disputed && s.product==='es' && (s.from==='7.3' ||
            (rule?.releases.includes(s.from) && !rule.releases.includes(s.to)))) {
          cite('Starting app matrix',d.compatibilitySource,'starting-app-host','qualification',
            'If the host changes first, can ES '+s.from+' run on that Enterprise build with the selected KV Store engine?');
        }
      }
      if (s.product==='es' && s.to==='8.8') limit+=' The ES 8.8 known issue list is incomplete. The fixed issue list also needs review.';
      const target=d.releasesData[s.to].source;
      const label=target===d.compatibilitySource?'Enterprise compatibility matrix':
        /^https:\/\/splunkbase\.splunk\.com\/app\/\d+\/?$/.test(target)?'Package listing':'Release notes';
      cite(label,target,'target-release','context');
      const connector=engine.selectedFeatures().find(row=>row.release==='8.7' && row.title==='Connector and Automation Builder agents' && row.supportingSource);
      if (connector) {
        limit+=' The recorded ES 8.7 Connector Builder conditions are Cloud and paired SOAR. Essentials access is disputed for that release.';
        cite('ES 8.7 release notes',connector.source,'connector-eligibility','qualification');
        cite('ES 8.7 agent table',connector.supportingSource,'connector-eligibility','qualification',
          'Does the 8.7 Connector Builder row include Essentials for this deployment?');
      }
    } else return null;
    const result=window.VersionCompassAnswers.answer({title,recorded,limit,next,refs,selection:s});
    if(s.product==='platform' && s.platform==='migration'){
      for(const ref of result.sources)if(ref.uses?.some(u=>u.claim==='forwarding-trust')){
        ref.citation={historyOnly:true,section:'Forwarding certificates',
          qualification:'The checklist contradicts itself. The source review date establishes neither certificate setting.'};
      }
    }
    if(s.product==='soar'&&s.deployment==='cloud'&&report.cloudCoverage){
      for(const ref of result.sources){
        if([report.cloudCoverage.source,report.cloudCoverage.related].includes(ref.url)){
          ref.citation={historyOnly:true,section:report.cloudCoverage.section,
             qualification:'Earlier source reviews do not verify the later release announcement.'};
        }
      }
    }
    return result;
  }
  function render(answer) {
    if (!answer) return '';
    const limits=new Set();
    const links=answer.sources.map(r=>{
      const separate=r.citation?.historyOnly;
      if(separate&&r.citation.qualification&&!r.citation.sectionReview)limits.add(r.citation.qualification);
      const label=separate?'Separate source history':r.reviewHistory?'Recorded review':'Source review';
      const date=r.recordedReviewLabel||r.recordedReview;
      const parts=['<a href="'+esc(r.url)+'" rel="noopener noreferrer" target="_blank">'+esc(r.label)+'</a>'];
      const roles=[...new Set((r.uses||[]).map(u=>u.role))];
      if(roles.length)parts.push(roles.map(role=>esc(window.VersionCompassAnswers.roleLabels[role])).join(' / '));
      if(!['Previously reviewed','Review date unknown'].includes(r.attention))parts.push(esc(r.attention));
      const stamp=r.recordedReview?'<time datetime="'+esc(r.recordedReview)+'">'+esc(date)+'</time>':esc(date);
      parts.push(date?label+' '+stamp:'Review date unknown');
      if(r.citation?.sectionReview)parts.push('Section review <time datetime="'+esc(r.citation.sectionReview)+'">'+esc(r.citation.sectionReview)+'</time>. '+esc(r.citation.qualification));
      if(r.coverageNote)parts.push(esc(r.coverageNote));
      for(const check of r.checks||[])parts.push('<strong>Check</strong> '+esc(check.question));
      return '<li data-roles="'+esc(roles.join(' '))+'">'+parts.join(' · ')+'</li>';
    }).join('');
    return '<aside class="route-brief" aria-label="Decision summary"><p class="brief-eyebrow">Before you proceed</p><h2>'+esc(answer.title)+'</h2>'+
      '<p class="brief-selection">'+esc(answer.recorded)+'</p><div class="brief-pair"><div><strong>Still open</strong><p>'+esc(answer.limit)+
      '</p></div><div><strong>Next check</strong><p>'+esc(answer.next)+'</p></div></div>'+
      (links?'<ul aria-label="Evidence for this decision">'+links+'</ul>':'')+
      [...limits].map(note=>'<p>'+esc(note)+'</p>').join('')+
      (!links||answer.unmappedCount?'<p>Source mapping pending. Confirm with Splunk.</p>':'')+'</aside>';
  }
  window.VersionCompassBrief={brief,render};
}());
