/* Regenerate after evidence changes. Review dates are never inferred from publication dates. */
const fs=require('node:fs'),vm=require('node:vm');
const files=['data.js','product-data.js','guidance-data.js','environment-data.js','editions-data.js','forwarders-data.js','soar-data.js'];
const day=process.env.SOURCE_REGISTER_DATE||new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const context={window:{}};vm.createContext(context);
for(const f of files)vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),context);
const target='dist/source-register.js';
let previous={sources:[]};if(fs.existsSync(target)){const c={window:{}};vm.runInNewContext(fs.readFileSync(target,'utf8'),c);previous=c.window.VersionCompassSources;}
const notes=JSON.parse(fs.readFileSync('docs/source-annotations.json','utf8'));
const rows=new Map(),date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v:null;
// The legacy 'reviews' array contains mixed observation dates and is part of
// the sealed reader identity. Keep it as recorded history only. No displayed
// date, approval, eligibility or freshness calculation may use that array.
const reviewsBySource=new Map(),checksBySource=new Map();
function add(url,obj,area,path){
 if(!/^https:\/\//.test(url))return;
 const old=rows.get(url)||{url,title:obj.title||obj.t||decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop()||new URL(url).hostname).replace(/[-_]/g,' '),areas:[],references:[],reviews:[]};
 if(!old.areas.includes(area))old.areas.push(area);
 if(!old.references.includes(path))old.references.push(path);
 // A retrieval and an editorial assessment can occur on different days. Keep
 // path-local context on shared URLs. Only explicit reviews enter review history.
 const reviewed=obj.outcome==='unavailable'?null:date(obj.reviewed);
 const checked=date(obj.checked);
 const historical=obj.outcome==='unavailable'?null:checked||reviewed;
 if(historical&&!old.reviews.includes(historical))old.reviews.push(historical);
 if(reviewed){
   if(!reviewsBySource.has(url))reviewsBySource.set(url,new Set());
   reviewsBySource.get(url).add(reviewed);
 }
 if(checked||reviewed){
   const observation={path,checked,reviewed,section:obj.section||'',scope:obj.verificationScope||'',outcome:obj.outcome||null};
   if(!checksBySource.has(url))checksBySource.set(url,[]);
   checksBySource.get(url).push(observation);
 }
 rows.set(url,old);
}
function walk(value,area,path,parent={}){
 if(typeof value==='string'){if(value.startsWith('https://'))add(value,parent,area,path);return;}
 if(!value||typeof value!=='object')return;
 for(const [key,v] of Object.entries(value))walk(v,area,path+'.'+key,value);
}
walk(context.window.SPLUNK_DATA,'Release guide','release');
if(context.window.SPLUNK_DATA.guidance.aiAvailability)walk(context.window.SPLUNK_DATA.guidance.aiAvailability,'AI Availability','ai-availability');
walk(context.window.VersionCompassEnvironmentData,'Cloud environment','environment');
walk(context.window.VersionCompassEditions,'ES editions','editions');
walk(context.window.VersionCompassForwarderData,'Splunk Forwarders','forwarders');
walk(context.window.VersionCompassSOARData,'Splunk SOAR','soar');
// Include directly embedded official citations as well as data-driven citations.
for(const f of fs.readdirSync('dist').filter(f=>f.endsWith('.js')&&!['source-register.js','about.js',...files].includes(f))){
 const text=fs.readFileSync('dist/'+f,'utf8');
 for(const m of text.matchAll(/https:\/\/(?:[a-z0-9-]+\.)*(?:splunk\.com|cisco\.com|fedramp\.gov|nist\.gov)\/[^\s"'\x60<>]+/g))add(m[0],{},'Shared guidance',f);
}
// Resolve catalog identifiers to the records that consume them and surface disagreements.
function resolveReferences(root,area,retainClaimSections=false){
 const catalog=root.sources||{};
 function visit(value,path,conflict=false){
  if(!value||typeof value!=='object')return;
  conflict=conflict||value.availability==='conflicting'||path.includes('.conflicts.');
  for(const [key,v] of Object.entries(value)){
   if(['src','sources'].includes(key)&&Array.isArray(v))for(const id of v){
    const source=catalog[id],row=source&&rows.get(source.url||source.u);
    if(row){const location=area+': '+path;if(!row.references.includes(location))row.references.push(location);if(retainClaimSections){const claim={path:location,section:source.section||''};row.claimReferences=row.claimReferences||[];if(!row.claimReferences.some(x=>x.path===claim.path&&x.section===claim.section))row.claimReferences.push(claim);}if(conflict)row.conflict=true;}
   }
   if(key==='src'&&typeof v==='string'){
    const source=catalog[v],row=source&&rows.get(source.url||source.u);
    if(row){const location=area+': '+path;if(!row.references.includes(location))row.references.push(location);if(retainClaimSections){const claim={path:location,section:source.section||''};row.claimReferences=row.claimReferences||[];if(!row.claimReferences.some(x=>x.path===claim.path&&x.section===claim.section))row.claimReferences.push(claim);}if(conflict)row.conflict=true;}
   }
   if(key!=='sources'||Array.isArray(v))visit(v,path+'.'+key,conflict);
  }
 }
 visit(root,area);
}
resolveReferences(context.window.SPLUNK_DATA.guidance,'guidance',true);
resolveReferences(context.window.VersionCompassEnvironmentData,'environment');
resolveReferences(context.window.VersionCompassEditions,'editions');
resolveReferences(context.window.VersionCompassForwarderData,'forwarders',true);
resolveReferences(context.window.VersionCompassSOARData,'soar',true);
// HF reports also consume Enterprise technical records outside the Forwarder catalog.
// Keep their per-record sections separate from source-level review dates.
const borrowedFile='docs/forwarder-source-mappings.json';
for(const claim of JSON.parse(fs.readFileSync(borrowedFile,'utf8')).claims){
 const record=context.window.SPLUNK_DATA.enterprise.releasesData[claim.release]?.technicalChanges?.find(t=>t.component===claim.component);
 if(!record||record.source!==claim.url||!claim.sections?.length||claim.sections.some(s=>!s.trim()))throw Error('Stale borrowed HF mapping: '+claim.claimId);
 const row=rows.get(claim.url);if(!row)throw Error('Unregistered borrowed HF source: '+claim.claimId);
 if(!row.areas.includes('Splunk Forwarders'))row.areas.push('Splunk Forwarders');
 const path='forwarders: borrowed.'+claim.claimId;
 row.references.push(path);
 row.claimReferences=row.claimReferences||[];
 row.claimReferences.push({path,claimId:claim.claimId,release:claim.release,component:claim.component,section:claim.sections.join('; '),claimVerified:claim.claimVerificationDate,outcome:claim.outcome,qualification:claim.qualification});
 for(const source of claim.supportingSources||[]){
  if(source.url===claim.url||!source.section?.trim()||!/^https:\/\/help\.splunk\.com\//.test(source.url))throw Error('Invalid supporting HF source: '+claim.claimId);
  add(source.url,{},'Splunk Forwarders',path);
  const supporting=rows.get(source.url);
  supporting.claimReferences||=[];
  supporting.claimReferences.push({...row.claimReferences.at(-1),section:source.section});
  if(claim.outcome==='conflicting-evidence-preserved')supporting.conflict=true;
 }
}
const prior=new Map(previous.sources.map(r=>[r.url,r]));
const sources=[...rows.values()].map(r=>{
 const p=prior.get(r.url),note=notes[r.url]||{},events=p?.events||[];
 if(!p)events.push({date:day,event:'First recorded in source register; earlier usage date not established'});
 else if(p.usage!=='In use')events.push({date:day,event:'Returned to use'});
 if(!note.reviewed)r.reviews.sort();
 const reviewed=note.reviewed||Array.from(reviewsBySource.get(r.url)||[]).sort().at(-1)||null;
 const reviewedLabel=reviewed && note.reviewedUtc===reviewed ? {reviewedLabel:reviewed+' UTC'} : {};
 const status=note.outdatedAsOf?'Out of date':(note.conflict||r.conflict)?'Needs reconciliation':reviewed?'Reviewed':'Review date unknown';
 if(p&&(p.status!==status||p.reviewed!==reviewed||p.verificationScope!==(note.verificationScope||''))){
   const classified=p.reviewed!==reviewed&&checksBySource.get(r.url)?.some(d=>d.checked===p.reviewed&&d.reviewed!==p.reviewed);
   events.push({date:day,event:classified?'Date classification corrected. Check recorded '+p.reviewed+'. '+(reviewed?'Recorded review '+reviewed+'.':'Review date unknown.'):'Review status updated: '+status+(reviewed?' · '+reviewed:'')});
 }
 return {...r,usage:'In use',reviewed,...reviewedLabel,status,firstRecorded:p?.firstRecorded||day,firstUsed:note.firstUsed||p?.firstUsed||null,outdatedAsOf:note.outdatedAsOf||null,reason:note.reason||'',section:note.section||'',verificationScope:note.verificationScope||'',events};
});
for(const p of previous.sources)if(!rows.has(p.url))sources.push({...p,usage:'Retired',events:p.usage==='Retired'?p.events:[...p.events,{date:day,event:'No longer cited in the maintained datasets'}]});
sources.sort((a,b)=>a.url.localeCompare(b.url));
const health=require('./lib/public-health.cjs').project(sources);
const checkDetails=Object.fromEntries(sources.flatMap(r=>{
 const items=r.usage==='Retired'?previous.checkDetails?.[r.url]:checksBySource.get(r.url);
 return items?.length?[[r.url,items]]:[];
}));
const output='/* Generated by scripts/sync-source-register.cjs; retain historical entries. */\nwindow.VersionCompassSources = '+JSON.stringify({schemaVersion:1,trackingSince:previous.trackingSince||day,sources,health,checkDetails})+';\n'+fs.readFileSync('client/source-health.js','utf8');
if(process.argv.includes('--check')){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output){console.error('Source register needs synchronization');process.exit(1)}}else fs.writeFileSync(target,output);
console.log(sources.length+' sources registered');
