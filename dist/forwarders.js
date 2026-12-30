/* DOM-free model, shared by the forwarder UI, reports and read-only tool. */
(function(){'use strict';
const d=window.VersionCompassForwarderData;
const labels={available:'Available',conditional:'Conditional',unavailable:'Unavailable',not_established:'Not established',conflicting:'Conflicting evidence'};
const defaults={type:'uf',from:'9.4',to:'10.4',destination:'cmp',receiver:'10.4',cloudReceiver:'10.5',os:'unspecified',arch:'unspecified',provider:'unspecified',region:'unspecified',topology:'direct'};
const receiverVersions=['unspecified','9.3','9.4','10.0','10.1','10.2','10.3','10.4','10.5','10.6'];
const cloudReceiverVersions=[...receiverVersions,'10.7'];
const receiverOptions=destination=>['cmp','hybrid'].includes(destination)?receiverVersions:cloudReceiverVersions;
const options={type:['uf','hf'],from:d.releases,to:d.releases,destination:['cmp','cloud','hybrid','fr-m','fr-h'],receiver:cloudReceiverVersions,cloudReceiver:cloudReceiverVersions,os:['unspecified',...new Set([...d.osRows,...(d.osRows106||[])].map(r=>r[0])),'other'],arch:['unspecified','x86_64','arm64','other'],provider:['unspecified','aws','azure','gcp'],topology:['direct','intermediate','edge']};
function read(search){const p=new URLSearchParams(search),s={...defaults},errors=[];for(const k of Object.keys(defaults)){if(!p.has(k))continue;const v=p.get(k);if(p.getAll(k).length!==1)errors.push('Repeated '+k+' selection.');if(k==='region'){if(!/^[a-z0-9-]{1,50}$/.test(v))errors.push('Invalid region.');else s[k]=v;}else if(!options[k].includes(v))errors.push('Unrecognized '+k+': '+v);else s[k]=v;}if(!receiverOptions(s.destination).includes(s.receiver)){errors.push('Cloud 10.7 cannot be selected as an Enterprise receiver.');s.receiver=defaults.receiver;}if(p.getAll('product').length>1)errors.push('Repeated product selection.');return {state:s,errors};}
function url(s){const p=new URLSearchParams({product:'forwarders'});for(const k of Object.keys(defaults))if(k!=='cloudReceiver'||s.destination==='hybrid')p.set(k,s[k]);return '?'+p;}
function claim(title,status,detail,source){return {title,status,detail,source,reviewed:source?d.sources[source]?.reviewed:null};}
// The Cloud table is indexed by the line that actually connects to the stack.
// Keep omissions explicit. Future forwarders must not inherit the 10.0 row.
const cloudLines={
 '9.4':['9.3','10.0','10.1','10.2','10.3','10.5','10.6'],
 '10.0':['9.3','10.0','10.1','10.2','10.3','10.5','10.6'],
 '10.2':['10.1','10.2','10.3','10.4','10.5','10.6'],
 '10.4':['10.1','10.2','10.3','10.4','10.5','10.6'],
 '10.6':['10.6']
};
function listedCloudPair(line,stack){
 return stack==='10.7'?d.cloud107ForwarderLines.includes(line):cloudLines[line]?.includes(stack)===true;
}
function senderRole(path,i){
 return i===0?'current':i===path.length-1?'target':'intermediate';
}
function checkDirectPath(claim,path,receiver,statusFor,type){
 if(!path.length||receiver==='unspecified')return;
 const checks=path.map((sender,i)=>({
  sender,receiver,role:senderRole(path,i),
  status:statusFor(sender)
 }));
 // Keep the original UF connection list separate from Enterprise-package senders.
 if(type==='hf')claim.senderChecks=checks;
 else claim.connections=checks;
 const gaps=checks.filter(c=>c.status==='not_established');
 if(!gaps.length)return;
 claim.status='not_established';
 const lines=gaps.map(c=>c.role+' '+type.toUpperCase()+' '+c.sender).join(' and ');
 const detail='The table does not list '+lines+' for '+claim.title+' '+receiver+'. Confirm each version that will connect before relying on this route.';
 claim.condition={id:'unlisted-direct-pairing',status:'hold_for_verification',source:d.sources[claim.source].url,detail};
 claim.detail=detail+' '+claim.detail;
}
// The Cloud-facing HF support column is independent of stack version listings.
// Only the sender actually connecting to Cloud can be assessed on this route.
function heavyCloudSupport(path){
 const rule=d.claimSources['lifecycle.hf-cloud'];
 const asOf=window.VersionCompassGuidance?.today()||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
 const senders=path.map((sender,i)=>{
  const until=rule?.fullSupportUntil?.[sender]||null;
  return {sender,role:senderRole(path,i),until,
    status:!until?'not_established':until<=asOf?'expired':'within_window'};
 });
 const status=senders.some(c=>c.status==='expired')?'unavailable':
   senders.some(c=>c.status==='not_established')?'not_established':'conditional';
 const deadlines=senders.map(c=>{
  const name='the '+c.role+' Heavy Forwarder '+c.sender+'.x';
  if(!c.until)return 'Verify the full support deadline for '+name+'.';
  return 'Full support for '+name+(c.until<asOf?' ended on ':' ends on ')+c.until+'.';
 }).join(' ');
 const detail=deadlines+' A listed Cloud connection does not extend full support. The P3 extension applies only to Universal Forwarders. Confirm support with Splunk for each sender before relying on this route.';
 return {...claim(rule?.title||'Heavy Forwarder full support',status,detail,rule?.src||'cloud107'),asOf,senders,clearance:false};
}
function renewal(s){
 const region=window.VersionCompassEnvironmentData?.regions?.find(r=>r.id===s.region);
 let status='not_established';
 if(s.destination!=='hybrid'){
   if(s.destination!=='cloud'||s.topology!=='direct'||d.excludedRenewalRegions.includes(s.region)||['azure','gcp'].includes(s.provider))status='unavailable';
   else if(s.provider==='aws'&&region?.provider==='aws'&&!region.id.startsWith('us-gov-'))status='conditional';
 }
 return claim('Automatic Cloud certificate renewal',status,(s.destination==='hybrid'?'Eligibility for the combined Enterprise and Cloud output configuration is not established here. Check the Cloud-facing forwarder and its output group separately. ':status==='not_established'?'A matching commercial AWS region and provider are required. ':'')+'UF / HF 9.3.0+; Cloud 9.2.2406+; commercial AWS only; direct output, not an intermediate forwarder or Edge Processor. Excludes '+d.excludedRenewalRegions.join(', ')+'. Enable autoCertRotation explicitly; one eligible Cloud output group. Confirm exact stack and region before enabling.','renewal');}
// A pointer to issue tables is distinct from an assessment of the issues.
function issueScope(s){
 const target=(s.type==='uf'?'Universal Forwarder ':'Heavy Forwarder ')+s.to;
 const registered=d.claimSources['issues.uf-10.4']?.sources||[];
 const targetPath=/^https:\/\/help\.splunk\.com\/en\/splunk-cloud-platform\/forward-and-process-data\/universal-forwarder-manual\/10\.4\/release-notes\/(known|fixed)-issues$/;
 const directories=s.type==='uf'&&s.to==='10.4'?['known','fixed'].filter(key=>
   registered.includes(key)&&targetPath.exec(d.sources[key]?.url)?.[1]===key):[];
 const detail=directories.length
   ?target+' only. These links point to issue directories. Check the release notes for your exact patch.'
   :'Check known and fixed issues for '+target+' in the release notes for your exact patch. This report has no matching issue directory.';
 return {target,directories,detail,clearance:false};
}
function assess(s){
 const errors=[];for(const k of Object.keys(options))if(!options[k].includes(s[k]))errors.push('Invalid '+k);if(!/^[a-z0-9-]{1,50}$/.test(s.region||''))errors.push('Invalid region');
 if(options.receiver.includes(s.receiver)&&!receiverOptions(s.destination).includes(s.receiver))errors.push('Cloud 10.7 cannot be selected as an Enterprise receiver.');
 if(d.releases.indexOf(s.from)>=d.releases.indexOf(s.to))errors.push('Select a target after the current release. Same-line patch planning is not modeled; consult the exact patch notes.');
 if(errors.length)return {errors};
 const enterprise=window.SPLUNK_DATA.enterprise;
 const selected={product:'platform',platform:'enterprise',from:s.from,to:s.to};
 const engine=window.VersionCompassComparison.create(window.SPLUNK_DATA,selected);
 const path=s.type==='hf'?engine.selectedPath():engine.shortestPath(s.from,s.to,d.ufEdges);
 const hfSource=s.to==='10.6'?'enterprise106':'enterprise';
 const steps=path.slice(1).map((to,i)=>({from:path[i],to,source:s.type==='hf'?hfSource:{'10.0':'upgrade100','10.2':'upgrade102','10.4':'upgrade104','10.6':'upgrade106'}[to]}));
 const condition=s.type==='hf'?engine.routeCondition(path):null;
 const scope=s.type==='hf'?engine.enterpriseRoute(path):null;
 const route=claim('Upgrade support',path.length?'conditional':'not_established',
   path.length?'General release-line path: '+path.join(' → ')+'. Check each maintenance release and OS separately.'+
     (scope?' '+scope.scope:''):'No documented path is recorded for this selection.',steps.at(-1)?.source||null);
 if(condition)route.condition=condition;
 // These five × five ordinary positions are populated for UF and HF.
 // Keep the sender axis explicit so adding a release cannot grant coverage.
 const axis=['9.4','10.0','10.2','10.4','10.6'];
 const listedEnterpriseReceiver=axis.includes(s.to)&&axis.includes(s.receiver);
 let enterpriseDetail = 'The selected pairing is outside the recorded sender and receiver positions. Check the exact Enterprise indexer column.';
 if (listedEnterpriseReceiver) enterpriseDetail = 'The sender row and Enterprise receiver column show events, metrics and HTTPOUT forwarding. Splunk recommends an indexer version at least as recent as the sender. Check lifecycle separately.'+
   (s.receiver==='10.6'?' The 10.6 column is identified by position. The group heading ends at 10.4. Confirm this pairing with Splunk.':'');
 if (s.receiver==='9.3') enterpriseDetail = '9.3.x appears as a forwarder row in the ordinary matrix. Receiver columns start at 9.4.x. The separate Edge Processor table has different pairings.';
 if (s.topology==='edge') enterpriseDetail = 'This selection requires the separate Edge Processor pairing. The ordinary UF/HF receiver result does not establish it.';
 const positionOnly=listedEnterpriseReceiver && s.topology!=='edge' && s.receiver==='10.6';
 const enterpriseReceiver=claim('Splunk Enterprise receiver',
   !listedEnterpriseReceiver||s.topology==='edge'?'not_established':positionOnly?'conditional':'available',
   enterpriseDetail,'receiver');
 if(s.topology==='intermediate'){
   const detail='This matrix covers a single connection. Check the intermediate forwarding tier to Enterprise separately. Confirm the sender and receiver on each leg before relying on this route.';
   enterpriseReceiver.detail=detail+' '+enterpriseReceiver.detail;
   enterpriseReceiver.relay={status:'not_established',clearance:false,detail};
 }
 if(positionOnly)enterpriseReceiver.condition={id:'receiver-column',status:'hold_for_verification',
   source:d.sources.receiver.url,detail:'Confirm the 10.6 receiver header before relying on this position.'};
 const cloudVersion=s.destination==='hybrid'?s.cloudReceiver:s.receiver;
 const cloud107=cloudVersion==='10.7';
 const listed=listedCloudPair(s.to,cloudVersion);
 const commercialDirect=['cloud','hybrid'].includes(s.destination)&&s.topology==='direct';
 const cloudEvidence=cloud107?'Splunk Cloud Platform 10.7 Service Details lists '+d.cloud107ForwarderLines.map(line=>line+'.x').join(', ')+' for Cloud 10.7.x. ':'The versioned Cloud 10.6 service table supplies the earlier pairing rows. ';
 const cloudReceiver=claim('Splunk Cloud stack',commercialDirect&&listed?'conditional':'not_established',cloudEvidence+'The table applies to the forwarder directly connected to the stack. For an intermediate tier, assess that outgoing forwarder separately. In hybrid, confirm each receiving leg and the combined output configuration. The table does not establish exact patch support, tenant rollout, FR-M / FR-H pairing or authorization.',cloud107?'cloud107':'cloud');
 if(s.topology==='direct'){
  if(commercialDirect)checkDirectPath(cloudReceiver,path,cloudVersion,
    line=>listedCloudPair(line,cloudVersion)?'conditional':'not_established',s.type);
  if((s.destination==='hybrid'||(s.type==='uf'&&s.destination==='cmp'))&&listedEnterpriseReceiver)
   checkDirectPath(enterpriseReceiver,path,s.receiver,
    line=>!axis.includes(line)?'not_established':positionOnly?'conditional':'available',s.type);
 }
 if(s.type==='hf'&&['cloud','hybrid'].includes(s.destination)&&s.topology==='intermediate'){
  cloudReceiver.detail+=' Verify the version and full support deadline of the outgoing tier that connects to Cloud.';
 }
 const authorization=claim('Authorization','not_established',s.destination==='cmp'?'Customer-managed Splunk Enterprise can run on premises or in your own cloud. No authorization determination is made for that deployment.':s.destination==='hybrid'?'Check the Enterprise deployment and the exact Cloud offering, region and entitlement independently. A supported receiver on either leg does not authorize the other.':'Confirm the exact '+s.destination.toUpperCase()+' offering boundary, region, feature and entitlement. Receiver compatibility and FIPS configuration do not establish FedRAMP authorization.',null);
 const routing=claim('Two destination routing','conditional','Multiple output groups can clone data to both destinations or route selected data. This comparison does not inspect outputs.conf or guarantee that the same events arrive in both places. Assess each leg and any intermediate tier separately.','routing');
 const receivingClaims=s.destination==='hybrid'?[enterpriseReceiver,cloudReceiver,authorization,routing]:[s.destination==='cmp'?enterpriseReceiver:cloudReceiver,authorization];
 const osRows=s.to==='10.6'?(d.osRows106||[]):s.to==='10.4'?d.osRows:[];
 const osRow=osRows.find(r=>r[0]===s.os&&r[1]===s.arch);
 const osSource=s.to==='10.6'?'os106':'os';
 const os=claim('Target OS / architecture',osRow?osRow[s.type==='uf'?2:3]:'not_established',osRow?(osRow[4]||(s.to==='10.4'&&s.os==='Windows 11'&&s.type==='uf'?'UF 10.4.0 on Windows 11 ARM uses Prism x64 emulation on a best-efforts basis; not certified. Event Log and kernel-driver inputs and performance have unsupported or unvalidated scope.':s.to+' package matrix: '+s.os+' / '+s.arch+'. Conditional rows retain the qualification in Splunk\'s table; check vendor lifecycle and required input support separately.')):'Exact package support is not recorded for this selection. The curated matrix covers selected 10.4 and 10.6 platforms only; check the target-version OS table.',osRow?osSource:null);
 // An HF review applies to a use of an Enterprise record, never a replacement for its origin.
 const technical=[],targetRuntime=[];
 if(s.type==='hf'){
   const history={...selected,from:enterprise.releases[0]};
   const all=window.VersionCompassComparison.create(window.SPLUNK_DATA,history).selectedTechnicalChanges();
   for(const record of all){
     const release=record.milestone.slice('Enterprise '.length);
     if(!d.releases.includes(release))continue;
     const inRoute=enterprise.releases.indexOf(release)>enterprise.releases.indexOf(s.from);
     // The same OS boundary applies to the on-screen changes and saved runtime history.
     const windows=s.os.startsWith('Windows');
     const unknown=s.os==='unspecified'||s.os==='other';
     if(!unknown&&((/Windows/.test(record.component)&&!windows)||(/Unix/.test(record.component)&&windows)))continue;
     const selectedComponent=inRoute&&d.hfComponents.includes(record.component);
     const runtime=/Python|Node\.js/.test(record.component);
     if(!runtime&&!selectedComponent)continue;
     const verified=window.VersionCompassTechnical.present(record,history);
     if(selectedComponent)technical.push({...verified,release});
     if(runtime){
       const {milestone,...fields}=verified;
       targetRuntime.push({...fields,release});
     }
   }
 }
 for(const t of [...technical,...targetRuntime]){
   const release=t.release;
   if(t.held){
     t.claimEvidence={status:'review required',clearance:false,references:[],recorded:null};
     continue;
   }
   t.claimEvidence=window.VersionCompassAnswers?.linkedEvidence({path:'forwarders: borrowed.',release,component:t.component,primary:t.source})
     ||{status:'mapping required',clearance:false,references:[],recorded:null};
 }
 const risks=[];
 if(s.type==='hf'&&commercialDirect&&path.length){
  const support=heavyCloudSupport(path);
  if(support.status!=='conditional')risks.push(support);
  else receivingClaims.push(support);
  cloudReceiver.detail+=' Check full support separately for each Heavy Forwarder that connects to Cloud during the upgrade.';
 }
 if(s.to==='10.4'){
  // A receiving heavy forwarder does not make this an HF sender issue.
  if(s.type==='uf')risks.push(claim('Universal Forwarder 10.4.2 acknowledged forwarding','conditional',
   'Avoid UF 10.4.2 for acknowledged forwarding. Forwarding can stall when acknowledgments are enabled on the receiving heavy forwarder or indexer (tcpout useACK=true). Splunk lists UF 10.4.3 as fixing this specific blockage. Check the exact receiver and any other patch separately.','ack'));
  risks.push(claim('Splunk Enterprise 10.4 maintenance reference','conditional','Splunk’s download catalog lists Enterprise 10.4.6 (build 9074c80013a8), checked December 8, 2026. This confirms a listed Enterprise package, not Universal Forwarder availability or exact receiver qualification. Enterprise 10.4.4 remains the October 21 advisory-specific fixed floor. Check exact package security and both sides of the receiving link separately.','maintenance'));
 }
 if (s.type === 'uf' && s.to === '10.6') {
  risks.push(claim('Universal Forwarder 10.6 acknowledged forwarding', 'conditional',
   'Avoid Universal Forwarder 10.6.0. Splunk identifies 10.6.1 and later as fixing the useAck forwarding issue.', 'uf106Ack'));
 }
 if(os.status==='unavailable')risks.push(os);
 for(const notice of Object.values(d.securityNotices||{})){
  if(notice.types&&!notice.types.includes(s.type))continue;
  if(!notice.versions){risks.push(claim(notice.title,'conditional',notice.detail,notice.source));continue;}
  const named=[...new Set([s.from,...path,s.to])].filter(v=>notice.versions[v]).map(v=>notice.versions[v]);
  if(named.length)risks.push(claim(notice.title,'conditional',notice.detail+' Fixed versions on this route: '+named.join(', ')+'.',notice.source));
 }
 const security=claim(s.type==='uf'?'UF security patch floors · SVD-2026-0404':'HF / Enterprise security patch floors · SVD-2026-0505','conditional',s.type==='uf'?'CVE-2026-22796 fixes: 9.4.10, 10.0.4 and 10.2.1 on their respective lines. These are advisory-specific floors, not current-patch recommendations or a complete vulnerability assessment.':'Selected package fixes: 9.4.11, 10.0.6 and 10.2.3 on their respective lines. Apply component-specific advisory footnotes; these are not universal safe-patch guarantees.',s.type==='uf'?'ufSecurity':'hfSecurity');
 const requiredChecks=['Validate exact patch and OS at every upgrade step.','Back up configuration and input checkpoints; rehearse recovery and validate event delivery, duplication, latency and acknowledgements.','Check each deployed add-on and premium-app integration against its own runtime and exact platform / app patch matrix. No premium-app pairing is inferred from forwarder compatibility.','Confirm credentials, trust chains, receiver endpoints and network connectivity for the complete forwarding chain.'];
 if(s.destination==='hybrid')requiredChecks.push('Validate the Enterprise and Cloud output groups separately; confirm whether events are cloned or routed, and assess the Cloud-facing tier if an intermediate forwarder is used.');
 return {errors,scope:{...s},path,steps,claims:[route,...receivingClaims],os,features:s.destination==='cmp'?[]:[renewal(s)],technical,targetRuntime,risks,security,issueScope:issueScope(s),requiredChecks,coverage:'Selected 9.4–10.6 release lines and source-backed highlights. Historical coverage, patch issues and OS coverage are not exhaustive.'};
}
window.VersionCompassForwarders={defaults,options,labels,receiverOptions,read,url,assess,renewal};
}());
