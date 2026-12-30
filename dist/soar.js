/* Pure SOAR assessment shared by screen and complete reports. */
(function(){
'use strict';
const d=window.VersionCompassSOARData;
const defaults={deployment:'cmp',from:'8.6.0',to:'8.7.0',installation:'unprivileged',os:'unspecified',compliance:'commercial',provider:'unspecified',region:'unspecified'};
// Pending observations are selector choices only. The catalog inherits d.regions for every SOAR record.
const pendingAWS=Array.isArray(d.sources.awsCommercialAdditions?.locations)?d.sources.awsCommercialAdditions.locations:[];
const options={deployment:['cmp','cloud'],installation:['unprivileged','privileged'],os:['unspecified','supported','rhel7','centos7','al2'],compliance:['commercial','fr-m','fr-h'],provider:['unspecified','aws','gcp','azure'],region:['unspecified',...new Set([...Object.values(d.regions).flat(),...pendingAWS])]};
const cmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;};
function targets(deployment){return d.targetsByDeployment?.[deployment]||d.targets;}
function selectable(k,s){if(k==='from')return (d.releases[s.deployment]||[]).filter(v=>cmp(v,s.to)<0);if(k==='region')return s.compliance==='commercial'&&s.provider!=='unspecified'?['unspecified',...(d.regions[s.provider]||[]),...(s.deployment==='cloud'&&s.provider==='aws'?pendingAWS:[])]:['unspecified'];if(k==='provider'&&s.compliance==='fr-m')return ['unspecified','aws'];return k==='to'?targets(s.deployment):options[k];}
function validate(s){const errors=[];for(const k of Object.keys(defaults)){const allowed=k==='from'?d.releases[s.deployment]||[]:k==='to'?targets(s.deployment):options[k];if(!allowed.includes(s[k]))errors.push('Unrecognized '+k+': '+s[k]);}if(!errors.length&&cmp(s.from,s.to)>=0)errors.push('Choose a target newer than the current release.');return errors;}
function read(search){const p=new URLSearchParams(search),state={...defaults},errors=[];if(p.has('platform')){if(p.getAll('platform').length>1||!['enterprise','cloud'].includes(p.get('platform')))errors.push('Unrecognized or repeated platform selection.');else if(!p.has('deployment'))state.deployment=p.get('platform')==='cloud'?'cloud':'cmp';else if((p.get('platform')==='cloud'?'cloud':'cmp')!==p.get('deployment'))errors.push('Conflicting deployment and platform selections.');}for(const k of Object.keys(defaults)){if(p.getAll(k).length>1)errors.push('Repeated '+k+' selection.');if(p.has(k))state[k]=p.get(k);}if(p.getAll('product').length>1)errors.push('Repeated product selection.');if(p.has('from')!==p.has('to'))errors.push('The shared link must include both current and target releases.');return {state,errors:[...errors,...validate(state)]};}
function url(s){const p=new URLSearchParams({product:'soar'});for(const k of Object.keys(defaults))p.set(k,s[k]);return '?'+p;}
function assess(s){const errors=validate(s);if(errors.length)return {selection:{...s},errors,path:[],features:[],requirements:[],technical:[],issues:[]};
 const cloud=s.deployment==='cloud',high=s.compliance==='fr-h',moderate=s.compliance==='fr-m',restricted=cloud&&(high||moderate),pathSource=cloud?'cloud':{'8.6.0':'path86','8.7.0':'path87','8.8.0':'path88'}[s.to];
 const path=[s.from],conditions=[],questions=[];
 const bridgeUnconfirmed=!cloud&&s.installation==='unprivileged'&&s.to==='8.6.0'&&cmp(s.from,'6.4.1')<0;
 let routeStatus=cloud?'Managed service milestones':'Documented with conditions';
 if(!cloud&&s.installation==='privileged'){routeStatus='Path not established';questions.push('Which conversion path applies to this exact privileged build? Use the privileged-installation guide before selecting an unprivileged route.');}
 else if(!cloud){
  if(bridgeUnconfirmed){
   routeStatus='Bridge needs confirmation';
   conditions.push('The direct 8.6 branch starts at SOAR 6.4.1.361. This threshold does not specify a staging version. Confirm the bridge for your earlier build and the OS and database steps before upgrading.');
  }
  if(cmp(s.from,'6.2.1')<0)path.push('6.2.1');
  if(cmp(s.from,'6.2.2')<0)conditions.push('For a cluster or external PostgreSQL 11.x database, manually upgrade PostgreSQL to 15.x at the documented bridge.');
  if(cmp(s.from,'6.3.1')<0)conditions.push('If still on RHEL 7 or CentOS 7, migrate the OS at the documented step before continuing.');
  if(['6.3.1','6.4.0'].includes(s.from)&&['rhel7','centos7'].includes(s.os)){
   conditions.push('Confirm the legacy OS and migration history for this build. Check the required OS transition with Splunk before using this route.');
  }
  if(cmp(s.from,'6.4.1')<0){conditions.push('Amazon Linux 2 requires SOAR 6.4.0, then OS migration, before continuing.');if(s.os==='al2'&&!path.includes('6.4.0'))path.push('6.4.0');}
  if(s.to==='8.6.0'&&s.from==='6.4.1'){routeStatus='Documented with exact-build condition';conditions.push('The direct 8.6 branch starts at SOAR 6.4.1.361. Confirm the installed build is 361 or higher; an unspecified or earlier 6.4.1 build is not established as directly eligible.');}
  if(cmp(s.to,'8.7.0')>=0&&cmp(s.from,'7.0.0')<0)path.push('8.5.0');
  if(cmp(s.to,'8.7.0')>=0)conditions.push('Complete Python 3.13 automation migration before the final '+s.to+' step.');
  if(s.to==='8.8.0'&&s.from==='7.0.0')conditions.push('The recorded 8.8 table lists the 7.0.x line. Confirm the exact 7.0.0 build before relying on a direct step.');
  path.push(s.to);
  if(['rhel7','centos7','al2'].includes(s.os)&&cmp(s.from,'6.4.1')>=0)questions.push('The selected legacy OS is inconsistent with this recent source release. Confirm the actual OS and migration history before using the route.');
 }else{path.push(s.to);conditions.push('Splunk manages the service update. The release interval is a capability comparison, not a customer-executed installation path or confirmed tenant rollout.');}
 if(!cloud&&s.os==='unspecified')questions.push('What exact OS, database topology and installed build are in use? Conditional migration steps remain applicable until checked.');

 const applicable=d.records.filter(r=>r.deployments.includes(s.deployment)&&cmp(r.release,s.to)<=0);
 const inRange=r=>cmp(r.release,s.from)>0;
 const target=r=>r.target&&(r.release===s.to||r.id==='security86'||(r.id==='export-fips'&&['8.6.0','8.7.0'].includes(s.to)));
 const selected=applicable.filter(r=>(!['os86','size86','os87','size87'].includes(r.id)||r.release===s.to)&&(inRange(r)||target(r))).map(r=>({...r,src:r.src.includes('cloud')&&r.src.some(x=>/^on/.test(x))?r.src.filter(x=>cloud?x==='cloud':x!=='cloud'):r.src}));
 const features=selected.filter(r=>r.kind==='feature').map(r=>({...r,status:restricted?'Not established for selected environment':r.status,qualification:restricted?'Commercial release evidence does not establish this feature in '+(high?'FedRAMP High':'FedRAMP Moderate')+'. Confirm exact feature, region, entitlement and tenant release.':''}));
 let availability={status:'Customer-managed',detail:'CMP means customer-managed SOAR, on premises or in your cloud. Hosting it yourself does not establish a FedRAMP authorization.',src:[s.installation==='privileged'?'prepare':pathSource]};
 if(cloud){
  if(high){availability={status:'Not established',detail:'The exact High Marketplace Certified Services list does not name SOAR. Absence is not an exclusion claim, so High remains not established; Cloud Platform, ES and ITSI scope is not inherited by SOAR.',src:['fedrampHigh','restricted']};questions.push('Does the exact SOAR offering and feature belong to the required FR-H authorization boundary? Obtain explicit public evidence.');}
  else if(moderate){availability={...(d.sources.fedrampModerate.availabilitySummary||{status:'Restricted service documented',detail:d.sources.fedrampModerate.section}),src:['fedrampModerate','restricted']};if(s.provider!=='unspecified'&&s.provider!=='aws')availability.status='Not supported by cited scope';if(s.region!=='unspecified')questions.push('Commercial region selection does not identify a GovCloud destination. Confirm the exact FedRAMP Moderate region and tenant.');}
  // Keep these additions separate from the October list even if the new receipt is missing.
  else if(s.provider==='aws'&&pendingAWS.includes(s.region)){
   const ref=d.sources.awsCommercialAdditions, date=ref?.checked;
   const captured=ref?.outcome==='pending-review'&&ref.reviewed===null&&date==='2026-12-30'&&Date.parse(date)<=Date.now();
   availability=captured?{status:'Pending review',detail:'Commercial AWS · '+s.region+' appears in the source checked '+date+'. Confirm current availability, tenant rollout and entitlement separately. This listing does not establish a release date or regulated availability.',src:['awsCommercialAdditions']}:
    {status:'Not established for this region',detail:'The separate AWS source check is unavailable. Confirm this location directly. An omission does not establish unavailability.',src:[]};
  }
  else {
   const reviewed=d.sources.regions?.reviewed;
   const dated=typeof reviewed==='string' && /^\d{4}-\d\d-\d\d$/.test(reviewed) &&
     Number.isFinite(Date.parse(reviewed)) && new Date(reviewed).toISOString().slice(0,10)===reviewed && Date.parse(reviewed)<=Date.now();
   const label=dated?'Commercial region list reviewed '+reviewed+'. ':'Commercial region review date unavailable. ';
   const selected=s.provider!=='unspecified'&&s.region!=='unspecified';
   const listed=selected&&dated&&d.regions[s.provider].includes(s.region);
   const note=!selected?'Select a provider and region. ':s.provider.toUpperCase()+' · '+s.region+
     (listed?' appeared in that list. ':' needs separate confirmation. An omission does not establish unavailability. ');
   availability={status:!selected?'Conditional':listed?'Region listed; confirm rollout':'Not established for this region',
     detail:label+note+'Verify current availability, tenant rollout and entitlement separately. The list does not establish when a release reached a region.',src:['regions']};
  }
 }
 if(restricted)questions.push('Which selected features are enabled in this restricted tenant? Product availability alone does not establish individual feature availability.');
 questions.push('Confirm the exact ES, Splunk App for SOAR, Export, connector and Automation Broker versions together; each has separate compatibility evidence.');
 // Release-note history cannot clear a later, unresolved issue table.
 // Keep source records immutable and expose the conflict even in compact answers.
 const technical=selected.filter(r=>r.kind==='technical').map(r=>{
   if(cloud||!['cmp88-cluster-rabbitmq','cmp88-watchdog-stall'].includes(r.id))return r;
   const cluster=r.id==='cmp88-cluster-rabbitmq';
   return {...r,historyOnly:true,clearance:false,status:'Historical evidence only',
     ...(cluster?{title:'Cluster upgrade risk · check PSAAS-37235',
       detail:'The November 24 on-premises table identified a RabbitMQ feature flag prerequisite for clusters. The later check returned only a heading. Confirm the exact build, cluster health and applicable instructions with Splunk before upgrading.'}:{}),
     qualification:cluster?'The recorded workaround concerned healthy clusters starting at 6.2.2–6.4.1. Its current applicability is unverified.':
       'The 8.7 build note does not identify these issue IDs. A shared symptom cannot establish the same fix.'};
 });
 const issues=selected.filter(r=>r.kind==='issue').map(r=>
  r.id==='build243'&&!cloud?
  {...r,title:'Check the 8.7.0 build history',status:'Historical evidence only',historyOnly:true,clearance:false,
   detail:'The September 22 release note described changes from build 232 to build 243 for granular-label playbook saving and watchdog supervision. Confirm the exact installed build. The note does not establish a verified fix for PSAAS-36070 or PSAAS-36084.',
   qualification:'A later 8.8 table disagreed on the release. Its rows are unavailable for rechecking. Confirm the issue IDs and fixed build with Splunk.',
   src:[...new Set([...r.src,'fixed88'])]}:
  r.id==='credential86'&&!cloud&&s.to!=='8.6.0'?
  {...r,status:'Earlier release only',detail:'The external credential manager restriction applies to SOAR 8.6.0. Check the selected target separately.'}:
  r.id==='credential86'&&!cloud&&s.to==='8.6.0'?
  {...r,detail:'Splunk warns users of external credential managers not to upgrade on-premises SOAR to 8.6.0. The 8.7 alternative requires its own route check.'}:
  r.id==='security86'&&!cloud?{...r,qualification:'For existing affected CyberArk REST credential-manager configurations, enable certificate verification after the upgrade.'}:r);
 for(const r of technical)if(r.historyOnly)issues.push({...r,kind:'issue',originalKind:'technical'});
 // Preserve historical sections and attempts independently. Opening a report
 // performs no vendor check and supplies no current completeness assurance.
 const tables=cloud?['cloudKnown']:s.to==='8.8.0'?['known88','fixed88']:s.to==='8.6.0'?['known86','fixed86']:['known','fixed'];
 const coverage=tables.map(key=>{
   const r=d.sources[key],missing=r.outcome==='unavailable';
   return {key,table:key.startsWith('fixed')?'Fixed issues':'Known issues',
     deployment:cloud?'Cloud':'On premises',release:cloud?null:s.to,
     state:missing?'incomplete extract':'historical section only',
     recorded:missing?null:r.reviewed||null,attempt:r.checked||null,complete:false};
 });
 const note=coverage.map(x=>x.table+' · '+(x.recorded?'Selected entries recorded '+x.recorded+'.':'Complete rows unavailable in the saved extract'+(x.attempt?' from '+x.attempt:'')+'.')).join(' ');
 issues.push({id:'issue-coverage',title:'Issue inventory is incomplete',
   detail:note+' Check the applicable release and deployment in the official tables. Missing rows do not establish zero issues.',
   status:'Evidence gap',src:tables,coverage,verified:null});
 // Cloud exposes only its documented automation runtime; server OS/database,
 // bundled Forwarder and sizing floors are customer-managed requirements.
 const targetRequirements=cloud?{runtime:d.targetRequirements[s.to].runtime,src:['cloud']}:d.targetRequirements[s.to];
 return {...(cloud && d.cloudCoverage ? {cloudCoverage:d.cloudCoverage}:{}),...(bridgeUnconfirmed?{bridgeUnconfirmed}:{}),selection:{...s},errors,path:s.installation==='privileged'&&!cloud?[]:path,routeStatus,pathSource:cloud?'cloud':s.installation==='privileged'?'prepare':pathSource,conditions,questions,availability,features,requirements:selected.filter(r=>r.kind==='requirement'),technical,targetRequirements,issues,coverage:'Selected on-premises targets extend through 8.8.0. Cloud 8.8 General Availability has its own service and activation evidence. Exact builds, tenant rollout, legacy conversions and complete issue inventories require the cited guidance.',sources:d.sources};
}
// Keep a single list of the keyed citations actually used in this selection.
function sourceIds(m,decision=m.decision){
 const used=new Set([m.pathSource,...m.availability.src,...[m.features,m.requirements,m.technical,m.issues]
   .flatMap(rows=>(rows||[]).flatMap(r=>r.src)),...m.targetRequirements.src]);
 // A decision may cite evidence from an omitted detail section. Include
 // its exact document once, without guessing among sibling sections.
 for(const ref of decision?.sources||[]){
   if(!ref.url||[...used].some(k=>d.sources[k].url===ref.url))continue;
   const matches=Object.keys(d.sources).filter(k=>d.sources[k].url===ref.url);
   if(matches.length===1)used.add(matches[0]);
 }
 return [...used];
}
window.VersionCompassSOAR={defaults,options,targets,selectable,validate,read,url,assess,sourceIds};
}());
