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
function renewal(s){let status='conditional';if(s.destination==='hybrid')status='not_established';else if(s.destination!=='cloud'||s.topology!=='direct'||d.excludedRenewalRegions.includes(s.region)||['azure','gcp'].includes(s.provider))status='unavailable';return claim('Automatic Cloud certificate renewal',status,(s.destination==='hybrid'?'Eligibility for the combined Enterprise and Cloud output configuration is not established here. Check the Cloud-facing forwarder and its output group separately. ':'')+'UF / HF 9.3.0+; Cloud 9.2.2406+; commercial AWS only; direct output, not an intermediate forwarder or Edge Processor. Excludes '+d.excludedRenewalRegions.join(', ')+'. Enable autoCertRotation explicitly; one eligible Cloud output group. Confirm exact stack and region before enabling.','renewal');}
function assess(s){
 const errors=[];for(const k of Object.keys(options))if(!options[k].includes(s[k]))errors.push('Invalid '+k);if(!/^[a-z0-9-]{1,50}$/.test(s.region||''))errors.push('Invalid region');
 if(options.receiver.includes(s.receiver)&&!receiverOptions(s.destination).includes(s.receiver))errors.push('Cloud 10.7 cannot be selected as an Enterprise receiver.');
 if(d.releases.indexOf(s.from)>=d.releases.indexOf(s.to))errors.push('Select a target after the current release. Same-line patch planning is not modeled; consult the exact patch notes.');
 if(errors.length)return {errors};
 const enterprise=window.SPLUNK_DATA.enterprise;
 const engine=window.VersionCompassComparison.create(window.SPLUNK_DATA,{product:'platform',platform:'enterprise',from:s.from,to:s.to});
 const path=s.type==='hf'?engine.selectedPath():engine.shortestPath(s.from,s.to,d.ufEdges);
 const hfSource=s.to==='10.6'?'enterprise106':'enterprise';
 const steps=path.slice(1).map((to,i)=>({from:path[i],to,source:s.type==='hf'?hfSource:{'10.0':'upgrade100','10.2':'upgrade102','10.4':'upgrade104','10.6':'upgrade106'}[to]}));
 const route=claim('Upgrade support',path.length?'conditional':'not_established',path.length?'Documented release-line path: '+path.join(' → ')+'. Use a suitable supported maintenance release at each step; this is not a patch or OS approval.':'No documented path is recorded for this selection.',s.type==='hf'?hfSource:s.to==='10.6'?'upgrade106':'upgrade104');
 const listedEnterpriseReceiver=['9.4','10.0','10.2','10.4','10.6'].includes(s.receiver);
 let enterpriseDetail = 'The selected receiver line is absent from the direct and intermediate Enterprise indexer columns. Compatibility is unverified for this pairing.';
 if (listedEnterpriseReceiver) enterpriseDetail = 'The Enterprise matrix lists events, metrics and HTTPS forwarding for these release lines, including intermediate forwarding tiers. Check support lifecycle separately.';
 if (s.receiver==='9.3') enterpriseDetail = '9.3.x appears as a forwarder row in the ordinary matrix. Its five receiver columns begin at 9.4.x. The separate Edge Processor table has different pairings.';
 if (s.topology==='edge') enterpriseDetail = 'This selection requires the separate Edge Processor pairing. The ordinary UF/HF receiver result does not establish it.';
 const enterpriseReceiver=claim('Splunk Enterprise receiver',listedEnterpriseReceiver && s.topology!=='edge'?'available':'not_established',enterpriseDetail,'receiver');
 const allowed=s.to==='10.6'?['10.6']:['10.2','10.4'].includes(s.to)?['10.1','10.2','10.3','10.4','10.5','10.6']:['9.3','10.0','10.1','10.2','10.3','10.5','10.6'];
 const cloudVersion=s.destination==='hybrid'?s.cloudReceiver:s.receiver;
 const cloud107=cloudVersion==='10.7';
 const listed=cloud107?d.cloud107ForwarderLines.includes(s.to):allowed.includes(cloudVersion);
 const commercialDirect=['cloud','hybrid'].includes(s.destination)&&s.topology==='direct';
 const cloudEvidence=cloud107?'Splunk Cloud Platform 10.7 Service Details lists '+d.cloud107ForwarderLines.map(line=>line+'.x').join(', ')+' for Cloud 10.7.x. ':'The versioned Cloud 10.6 service table supplies the earlier pairing rows. ';
 const cloudReceiver=claim('Splunk Cloud stack',commercialDirect&&listed?'conditional':'not_established',cloudEvidence+'The table applies to the forwarder directly connected to the stack. For an intermediate tier, assess that outgoing forwarder separately. In hybrid, confirm each receiving leg and the combined output configuration. The table does not establish exact patch support, tenant rollout, FR-M / FR-H pairing or authorization.',cloud107?'cloud107':'cloud');
 const authorization=claim('Authorization','not_established',s.destination==='cmp'?'Customer-managed Splunk Enterprise can run on premises or in your own cloud. No authorization determination is made for that deployment.':s.destination==='hybrid'?'Check the Enterprise deployment and the exact Cloud offering, region and entitlement independently. A supported receiver on either leg does not authorize the other.':'Confirm the exact '+s.destination.toUpperCase()+' offering boundary, region, feature and entitlement. Receiver compatibility and FIPS configuration do not establish FedRAMP authorization.',null);
 const routing=claim('Two destination routing','conditional','Multiple output groups can clone data to both destinations or route selected data. This comparison does not inspect outputs.conf or guarantee that the same events arrive in both places. Assess each leg and any intermediate tier separately.','routing');
 const receivingClaims=s.destination==='hybrid'?[enterpriseReceiver,cloudReceiver,authorization,routing]:[s.destination==='cmp'?enterpriseReceiver:cloudReceiver,authorization];
 const osRows=s.to==='10.6'?(d.osRows106||[]):s.to==='10.4'?d.osRows:[];
 const osRow=osRows.find(r=>r[0]===s.os&&r[1]===s.arch);
 const osSource=s.to==='10.6'?'os106':'os';
 const os=claim('Target OS / architecture',osRow?osRow[s.type==='uf'?2:3]:'not_established',osRow?(osRow[4]||(s.to==='10.4'&&s.os==='Windows 11'&&s.type==='uf'?'UF 10.4.0 on Windows 11 ARM uses Prism x64 emulation on a best-efforts basis; not certified. Event Log and kernel-driver inputs and performance have unsupported or unvalidated scope.':s.to+' package matrix: '+s.os+' / '+s.arch+'. Conditional rows retain the qualification in Splunk\'s table; check vendor lifecycle and required input support separately.')):'Exact package support is not recorded for this selection. The curated matrix covers selected 10.4 and 10.6 platforms only; check the target-version OS table.',osRow?osSource:null);
 const technical=s.type==='hf'?engine.selectedTechnicalChanges().filter(r=>d.hfComponents.includes(r.component)&&(!/Windows/.test(r.component)||s.os.startsWith('Windows')||s.os==='unspecified')&&(!/Unix/.test(r.component)||!s.os.startsWith('Windows'))):[];
 const targetRuntime=s.type==='hf'?Object.entries(enterprise.releasesData).filter(([v])=>d.releases.includes(v)&&d.releases.indexOf(v)<=d.releases.indexOf(s.to)).flatMap(([v,r])=>(r.technicalChanges||[]).filter(t=>/Python|Node.js/.test(t.component)).map(t=>({...t,release:v}))).sort((a,b)=>d.releases.indexOf(a.release)-d.releases.indexOf(b.release)):[];
 const risks=[];if(s.to==='10.4')risks.push(claim('Splunk Enterprise 10.4 maintenance reference','conditional','Splunk’s download catalog lists Enterprise 10.4.6 (build 9074c80013a8), checked December 8, 2026. This confirms a listed Enterprise package, not Universal Forwarder availability or exact receiver qualification. Enterprise 10.4.4 remains the October 21 advisory-specific fixed floor. Avoid UF 10.4.2 for acknowledged forwarding. Splunk lists 10.4.3 as fixing that specific blockage. Check exact package security and both sides of the receiving link separately.','maintenance'));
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
 return {errors,scope:{...s},path,steps,claims:[route,...receivingClaims],os,features:s.destination==='cmp'?[]:[renewal(s)],technical,targetRuntime,risks,security,requiredChecks,coverage:'Selected 9.4–10.6 release lines and source-backed highlights. Historical coverage, patch issues and OS coverage are not exhaustive.'};
}
window.VersionCompassForwarders={defaults,options,labels,receiverOptions,read,url,assess,renewal};
}());
