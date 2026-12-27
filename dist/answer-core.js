/* Shared VersionCompass source and decision contract. No network, persistence or authority. */
(function(root){
 'use strict';
 // Scopes are routing, never evidence. Several views can consume one scope.
 const surfaces={
  enterprise:['release-guide.enterprise'],cloud:['release-guide.cloud','cloud-environment.*'],
  migration:['release-guide.enterprise-to-cloud','cloud-environment.*'],
  es:['release-guide.es','cloud-environment.*'],itsi:['release-guide.itsi','cloud-environment.*'],
  observability:['release-guide.observability','cloud-environment.*'],
  soar:['release-guide.soar','cloud-environment.*'],
  forwarders:['release-guide.universal-forwarder','release-guide.heavy-forwarder'],
  'es-editions':['es-editions.*','cloud-environment.*'],'ai-availability':['ai.*','cloud-environment.*'],
  'splunk-11':['prep11.*'],advisor:['advisor.*'],'exact-releases':['exact.*'],
  about:['*'],ripple:[]
 };
 for(const values of Object.values(surfaces))Object.freeze(values);
 Object.freeze(surfaces);
 function uses(view,scope) {
   return Object.hasOwn(surfaces,view)&&surfaces[view].some(rule=>rule.endsWith('*')?scope.startsWith(rule.slice(0,-1)):rule===scope);
 }
 function view(params) {
   const product=params.get('product')||'platform';
   const name=params.get('view')||params.get('preview')||(product==='platform'?params.get('platform')||'enterprise':product);
   return Object.hasOwn(surfaces,name)?name:null;
 }
 const db=()=>root.VersionCompassSources?.sources||[];
 function registered(url) {
   // An array can lose, replace or duplicate a row without changing identity.
   // Read current membership before giving an address any document history.
   const records=db();
   if(!Array.isArray(records)||!url)return;
   let found;
   for(let i=0;i<records.length;i++){
     const row=records[i];
     if(row?.url!==url)continue;
     if(found)return;
     found=row;
   }
   return found;
 }
 // The bootstrap can load this script before the register. Capture only
 // the public use counts and questions from that page, never a verdict,
 // visitor input, or approval. A module interruption must not erase a hold.
 let sourceBounds;
 function bindSources(){
   if(sourceBounds)return;
   const health=root.VersionCompassSources?.health;
   if(!health?.entries||!Array.isArray(health.questions?.cards))return;
   const counts=new Map(),cards=new Map();
   for(const [url,entry]of Object.entries(health.entries))counts.set(url,entry?.usage?.length);
   for(const q of health.questions.cards){
     if(!Array.isArray(q?.urls))continue;
     for(const url of q.urls){
       if(!cards.has(url))cards.set(url,[]);
       cards.get(url).push({id:q.id,label:q.label,held:!!q.heldAt?.includes(url)});
     }
   }
   sourceBounds={counts,cards};
 }
 bindSources();
 function unavailableHealth(url){
   const questions=(sourceBounds?.cards.get(url)||[]).map(q=>({...q}));
   const holds=questions.filter(q=>q.held);
   const descriptions=['Check coverage is unknown for this citation. Check this source before relying on the claim.'];
   for(const q of questions)descriptions.push((q.held?'Guidance on hold · ':'Open question · ')+q.label);
   return {unavailable:true,coverage:'unknown',reviewHistory:true,attention:true,descriptions,
     labels:['Source health unavailable'],flags:['unavailable'],usage:[],questions,holds};
 }
 function sourceDetail(url,now=Date.now()){
   try{
     bindSources();
     const health=root.VersionCompassHealth;
     const d=health?.describe?.(url,now);
     const cards=sourceBounds?.cards.get(url)||[];
     const uses=sourceBounds?.counts.get(url);
     if(d?.url===url&&Array.isArray(d.flags)&&d.flags.length&&Array.isArray(d.labels)&&
        d.labels.length===d.flags.length&&Array.isArray(d.descriptions)&&Array.isArray(d.usage)&&
        Array.isArray(d.holds)&&Array.isArray(d.questions)&&
        cards.every(q=>d.questions.some(v=>v?.id===q.id)&&(!q.held||d.holds.some(v=>v?.id===q.id)))&&
        (!uses||d.usage.length===uses&&root.VersionCompassSources?.health?.entries?.[url]?.usage===d.usage)&&
        typeof health.detail==='function'&&typeof health.badges==='function')return d;
   }catch{}
   return unavailableHealth(url);
 }
 // Verify just the requested scope. A changed or missing record in a
 // different product cannot block an unaffected reader.
 // Cache only public, successfully verified digest inputs in this page.
 // Each lookup reconstructs the exact bytes from the current register.
 // The decision, its deadline, and the user's input are never cached.
 let previousRevision,previousHash;
 const verifiedInputs=new Map();
 function verifiedScope(revision,expected,values){
   const hash=root.VersionCompassHash;
   if(previousRevision!==revision || previousHash!==hash){
     verifiedInputs.clear();
     previousRevision=revision;
     previousHash=hash;
   }
   const text=JSON.stringify(values);
   if(typeof text!=='string')return false;
   if(verifiedInputs.get(expected)===text)return true;
   if(root.VersionCompassHash(text)!==expected)return false;
   if(text.length<=16384 && typeof expected==='string' && /^[a-f0-9]{64}$/.test(expected)){
     if(verifiedInputs.size>=64)verifiedInputs.delete(verifiedInputs.keys().next().value);
     verifiedInputs.set(expected,text);
   }
   return true;
 }
 function healthScope(scope,family=null){
   const revision=root.VersionCompassRevision;
   const expected=family===null?revision?.healthScopes?.[scope]:revision?.healthFamilies?.[scope]?.[family];
   const entries=root.VersionCompassSources?.health?.entries;
   if(!expected||!entries||!root.VersionCompassHash)return null;
   const values=[],byURL=new Map();
   // Collect just the requested uses. Always inspect all rows and all
   // source URLs so duplicates, removals and changes remain observable.
   for(const url of Object.keys(entries)){
     const row=entries[url];
     if(!Array.isArray(row?.usage))continue;
     for(const use of row.usage){
       if(use?.scope!==scope||(family!==null&&use.family!==family))continue;
       byURL.set(url,undefined);
       values.push([url,null,null,row.check,use]);
     }
   }
   if(!values.length)return null;
   for(const r of db()){
     const url=r.url;
     if(!byURL.has(url))continue;
     if(byURL.get(url)!==undefined)return null;
     byURL.set(url,r);
   }
   for(const value of values){
     const r=byURL.get(value[0]);
     if(!r)return null;
     value[1]=r.usage;
     value[2]=r.outdatedAsOf;
   }
   if(!verifiedScope(revision,expected,values))return null;
   return [...new Set(values.map(v=>v[0]))];
 }
 // An empty list means no recorded holds. A failed lookup is never that list.
 function healthReasons(scope,family=null,now=Date.now()){
   try{
     const urls=healthScope(scope,family);
     if(!urls?.length||!Number.isFinite(now))return null;
     const reasons=root.VersionCompassHealth?.decision?.(scope,family,urls,now);
     return Array.isArray(reasons)&&reasons.every(x=>typeof x==='string'&&x)?reasons:null;
   }catch{return null;}
 }
 // A recommendation can depend on several separately reviewed families.
 // References must belong to the designated family, including their section.
 // A document used elsewhere is never a substitute. This only adds holds.
 function dependenciesClear(needs,now=Date.now()){
   try{
     if(!Number.isFinite(now)||!Array.isArray(needs)||!needs.length)return false;
     for(const item of needs){
       const {scope,family,refs=[]}=item;
       if(!scope||!family||!Array.isArray(refs))return false;
       const urls=healthScope(scope,family);
       if(!urls?.length)return false;
       for(const ref of refs){
         if(!ref?.section||!urls.includes(ref.url))return false;
         const uses=root.VersionCompassSources.health.entries[ref.url].usage;
         if(uses.filter(u=>u.scope===scope&&u.family===family&&u.section===ref.section).length!==1)return false;
       }
       const reasons=root.VersionCompassHealth?.decision?.(scope,family,urls,now);
       if(!Array.isArray(reasons)||reasons.length)return false;
     }
     return true;
   }catch{return false;}
 }
 // Read-only history for a paused decision. The caller supplies only records
 // that passed its own checks. Matching a URL never transfers a section's role.
 function reviewTrail(scope,history){
   const entries=root.VersionCompassSources?.health?.entries;
   if(!entries||!Array.isArray(history)||!history.length||!scope)return null;
   const docs=new Map(),ids=new Set();
   function include(url){
     if(docs.has(url))return docs.get(url);
     const rows=db().filter(r=>r.url===url);
     if(rows.length!==1||rows[0].usage!=='In use')return null;
     try{
       const u=new URL(url);
       if(u.protocol!=='https:'||u.username||u.password||u.search||url!==u.href)return null;
     }catch{return null;}
     const doc={url,history:[],health:[]};
     docs.set(url,doc);return doc;
   }
   for(const {id,title,url,section,checked,reviewed} of history){
     const doc=include(url);
     if(!doc||!id||!title||!section||!checked||!reviewed||ids.has(id))return null;
     ids.add(id);
     doc.history.push({id,title,section,checked,reviewed});
   }
   for(const [url,row] of Object.entries(entries)){
     if(!Array.isArray(row?.usage))continue;
     for(const h of row.usage){
       if(h?.scope!==scope)continue;
       const doc=include(url);
       if(!doc||!h.section)return null;
       const matched=doc.history.filter(s=>s.section===h.section);
       const relation=!doc.history.length?'health-only':matched.length===1?'exact-section':'url-only';
       doc.health.push({section:h.section,reviewBy:h.reviewBy||null,finding:h.finding||null,
         relation,sourceId:relation==='exact-section'?matched[0].id:null});
     }
   }
   return Array.from(docs.values());
 }
 // Document history never establishes a review of the selected answer.
 // describe() puts its exact coverage limitation ahead of check results.
 function history(row,d){
   const coverage=d?.coverage||'unknown';
   const reviewHistory=coverage!=='assigned';
   const coverageNote=reviewHistory&&d?.reviewHistory&&d.descriptions?.[0];
   return {coverage,reviewHistory,
     coverageNote:reviewHistory?(coverageNote||'Check coverage is unknown for this citation.'):null,
     recordedReview:row?.reviewed||null,recordedReviewLabel:row?.reviewedLabel||null};
 }
 function source(url,now=Date.now()) {
   const row=registered(url);
   if(!row)return {url:null,flags:['unmapped'],attention:'Source mapping pending',...history(),scopeCount:0,clearance:false};
   const health=sourceDetail(url,now);
   const flags=health?.flags?.slice()||['unknown'];
   // A different use of a shared URL may have a scoped approval.
   const attention=['approved','alternative'].includes(flags[0])?'Scoped review only':health?.labels?.[0];
   return {url:row.url,flags,attention:attention||'Review scope unknown',
     ...history(row,health),scopeCount:health?.usage?.length||0,clearance:false};
 }
 // An exact citation can have open questions. Do not transfer a page's
 // status to a sibling fragment, or transfer its history to a claim.
 function reviewUrls(){
   const rows=db(),urls=new Set();
   if(Array.isArray(rows))for(const row of rows){
     if(row?.usage==='In use'&&row.status==='Needs reconciliation')urls.add(row.url);
   }
   return urls;
 }
 function needsReview(url){
   // Keep a warning even if another copy makes review history ambiguous.
   const records=db();
   return Array.isArray(records)&&records.some(row=>row?.url===url&&row?.usage==='In use'&&row.status==='Needs reconciliation');
 }
 function sourceHealth(urls,now=Date.now()){
   return [...new Set(urls.filter(Boolean))].map(url=>{
     const row=registered(url),d=row&&sourceDetail(url,now);
     return {url:row?.url||null,status:d?.labels||[row?.status||'No register entry'],
       checkedAt:d?.check?.at||null,notes:d?.descriptions||[],grantsApproval:false,
       ...history(row,d),heldQuestionIds:(d?.holds||[]).map(q=>q.id),
       needsReconciliation:needsReview(url),questionIds:(d?.questions||[]).map(q=>q.id)};
   });
 }
 // The report builder owns the markup and translates numbered citations
 // before this pass. Preserve original link text, order and exact hrefs.
 const notice=' · Needs reconciliation';
 const marker='<span class="vc-review-label">'+notice+'</span>';
 // One fresh label lookup per synchronous list. Later register changes
 // cannot clear an earlier question by updating just one copy of a URL.
 function reviewLabels(){
   const urls=reviewUrls();
   return url=>urls.has(url)?marker:'';
 }
 function markReport(html){
   return html.replace(/(<a\b[^>]*?\shref="(https:\/\/[^"]+)"[^>]*>)([\s\S]*?)<\/a>/gi,
     (all,open,href,text)=>!needsReview(href.replace(/&amp;/g,'&'))||text.includes(marker)?
       all:open+text+marker+'</a>');
 }
 function markScreen(main){
   // Restrict updates to rendered result links. Dialogs and the register
   // already have their own full status. No document-wide redraw.
   function mark(link,warnings){
     // Native print sections already carry the exact reconciliation markers.
     // The screen observer must not remove them when a report is mounted.
     if(link.closest('#release-report,.edition-report'))return;
     const label=link.querySelector(':scope > .vc-review-label');
     const show=!link.closest('.vc-tools,#source-list,.evidence-context,dialog,#release-report,.edition-report,.claim-evidence,.route-brief')
        && warnings.has(link.getAttribute('href'));
     if(label&&!show)label.remove();
     else if(!label&&show){
       const badge=document.createElement('span');badge.className='vc-review-label';
       badge.textContent=notice;link.append(badge);
     }
   }
   function visit(el,warnings){
     if(el.nodeType!==1)return;
     if(el.matches('a'))mark(el,warnings);
     else if(!el.matches('.vc-review-label'))el.querySelectorAll('a[href]').forEach(link=>mark(link,warnings));
   }
   visit(main,reviewUrls());
   if(typeof MutationObserver!=='undefined'){
     new MutationObserver(records=>{
       const warnings=reviewUrls();
       for(const e of records){
         if(e.target.matches('a'))mark(e.target,warnings);
         else e.addedNodes.forEach(el=>visit(el,warnings));
       }
     }).observe(main,{subtree:true,childList:true,attributeFilter:['href']});
   }
 }
 function inventory(urls,now=Date.now()){
   const entries=[...new Set(urls)].map(u=>source(u,now));
   const count=flag=>entries.filter(x=>x.flags.includes(flag)).length;
   return {total:entries.length,unmapped:entries.filter(x=>!x.scopeCount).length,
     missing:entries.filter(x=>!x.url).length,unknownReview:entries.filter(x=>x.url&&!x.recordedReview).length,
     unknownDeadline:count('undated'),
     disputed:entries.filter(x=>x.flags.some(f=>['conflict','changed','obsolete'].includes(f))).length,
     expired:count('expired'),broken:count('broken'),incomplete:count('unverified'),unavailable:count('unavailable'),clearance:false};
 }
 function summary(urls){
   const s=inventory(urls);
   if(!s.total)return 'No registered citations in this selection. Check the evidence before acting.';
   const parts=[[s.total-s.missing,'registered citations'],[s.missing,'unregistered citations'],[s.disputed,'disputed or changed'],[s.expired,'past review'],
     [s.incomplete,'incomplete checks'],[s.unavailable,'source health unavailable'],[s.broken,'confirmed broken'],[s.unknownReview,'without a review date'],[s.unknownDeadline,'without a deadline'],[s.unmapped-s.missing-s.unavailable,'without a mapped review scope']];
   return parts.filter(([n])=>n).map(([n,label])=>n+' '+label).join(' · ')+'. Counts may overlap. A failed check alone cannot establish a broken link.';
 }
 // A shared matrix's historical annotation covers a single product and row.
 // Carry the selected section separately. Never inherit a claim review date.
 function citation(url,selection){
   // The public register describes the document. The product adapter may
   // have a different historical assessment for the selected section.
   if(selection?.product==='soar'){
     const table=root.VersionCompassSOARData?.sources;
     const restricted=selection.deployment==='cloud' && ['fr-m','fr-h'].includes(selection.compliance);
     const floor=selection.deployment==='cmp'&&selection.installation==='unprivileged'&&selection.to==='8.6.0';
     const section=restricted?table?.restricted:floor?table?.path86:null;
     if(section?.url===url && section.reviewed && section.section){
       return {historyOnly:true,section:section.section,sectionReview:section.reviewed,
         qualification:restricted?'This section describes Moderate restrictions. It cannot establish a current authorization.':
           'The 8.6 build threshold applies only to the direct unprivileged branch.'};
     }
   }
   const s=selection,track=root.SPLUNK_DATA?.productTracks?.[s?.product];
   if(!track||!['es','itsi'].includes(s.product)||url!==track.compatibilitySource)return null;
   const name=s.product==='itsi'?'ITSI':'ES';
   const row=track.enterpriseRows?.[s.host];
   const managed=s.platform!=='enterprise';
   const section=managed?'Customer-managed Enterprise matrix only. Managed Cloud pairing needs separate service evidence.':
     row?'Enterprise '+row.row+' · '+name+' column. Check the exact target '+s.to+' and the row notes.':
     'No Enterprise '+s.host+' row is recorded here for '+name+'.';
   return {section,historyOnly:managed||s.product!=='es'||s.host!=='10.6'||track.releasesData?.[s.to]?.comparisonOnly===true,
     qualification:'The historical ES 10.6 annotation does not verify this selection.'};
 }
 // The same document can serve more than one purpose. Keep each
 // claim/role pair, but give the reader only one link for an exact URL.
 // These are pointers for verification. They convey no approval.
 const roleLabels=Object.freeze({
   route:'Route', qualification:'Condition', milestone:'Release milestone', context:'Background'
 });
 // Reuse a citation only for a named role in the originating record. This
 // adds a navigation aid, never a source date, conclusion or approval. Keep
 // the real primary link and the full, unmodified source directory.
 // Resolve one exact, registered use. Labels alone do not confer currency.
 // All anchors come from the input register. No aliasing or date inference.
 function contextLink(kind,state,item,print=false){
   const data=root.SPLUNK_DATA;
   let label,scope,section,local,accept;
   if(kind==='baseline'){
     if(!item||item!==data?.guidance?.preparation11||!item.sourceIds?.includes('prep11enterprise'))return '';
     scope='prep11.discovery';
     section='Release introduction; upgrade and system-requirement links';
     accept=(u,path)=>u===data.guidance.sources?.prep11enterprise?.url&&path.endsWith('/10.6/whats-new/welcome-to-splunk-enterprise-10.6');
     label='Enterprise 10.6 release notes · background only';
     if(print)local='#report-prep11-ref-prep11enterprise';
   }else if(kind==='service'){
     if(state?.product!=='platform'||!['cloud','migration'].includes(state.platform)||
        item?.held||item?.milestone!=='Cloud 10.8')return '';
     scope='release-guide.cloud';
     if(item.component==='10.8 release and managed service versions'){
       if(item.from!=='Service Details lists Cloud Platform 10.7 with ES 8.7 and ITSI 5.0.')return '';
       const previous=data?.cloud?.releasesData?.['10.7']?.technicalChanges;
       section='Splunk Cloud Platform versions and feature availability';
       accept=(u,path)=>path.endsWith('/10.7/information-about-the-service/splunk-cloud-platform-service-details')&&
          item.source===u.replace('/10.7/','/10.8/')&&Array.isArray(previous)&&previous.some(row=>row?.source===u);
       label='Cloud 10.7 service details · version comparison';
     }else if(item.component==='Federated knowledge bundle delivery'){
       // A neighboring issue's citation cannot establish the location of
       // this one. Keep the original address and the reviewed one distinct.
       if(item.to!=='SPL-313801 documents a missing full knowledge bundle on some deployments.')return '';
       section='Cloud maintenance issue tables';
       accept=(u,path)=>path==='/en/splunk-cloud-platform/release-notes/10.8/splunk-cloud-platform-release-notes/known-and-fixed-issues-for-splunk-cloud-platform'&&
          item.source===u.replace('/en/','/');
       label='Cloud 10.8 issue table · SPL-313801';
     }else return '';
   }else if(kind==='region'){
     const env=item?.selection;
     if(state?.product!=='platform'||state.platform!=='cloud'||!item?.active||item.errors?.length||
        env?.csp!=='aws'||env.region!=='il-central-1'||env.experience!=='victoria'||env.compliance!=='commercial')return '';
     const rows=item.records?.filter?.(r=>r.id==='victoria-aws-israel'&&r.sources?.includes('service107Israel'));
     if(rows?.length!==1)return '';
     scope='cloud-environment.regions';
     section='Available regions and region differences';
     const fragment='#id_599802a1_7358_493f_851f_15dfde0fbe0e--en__Available_regions_and_region_differences';
     accept=(u,path)=>path.endsWith('/10.7/information-about-the-service/splunk-cloud-platform-service-details')&&
        item.sources?.some(s=>s.key==='service107Israel'&&s.url===u+fragment);
     label='Cloud 10.7 service details · new Victoria stacks only';
   }else if(kind==='pairing'){
     const track=data?.productTracks?.itsi,requirement=track?.hostRequirements?.enterprise?.['10.2'];
     if(state?.product!=='itsi'||state.platform!=='enterprise'||state.host!=='10.2'||state.to!=='5.0.3'||
        item?.status!=='warning'||!requirement?.detail||item.source!==requirement.source||
        item.matrix?.host!=='10.2.x'||item.matrix.format!=='patch-unconfirmed'||
        item.matrix.entries?.length!==1||item.matrix.entries[0]!=='5.0'||
        item.matrix.source!==track.compatibilitySource||!item.detail?.startsWith(requirement.detail))return '';
     scope='release-guide.itsi';
     section='ITSI compatibility rows';
     accept=(u,path)=>u===item.matrix.source&&path.endsWith('/splunk-products-version-compatibility-matrix');
     label='Splunk compatibility matrix · release lines only';
   }else return '';
   const entries=root.VersionCompassSources?.health?.entries;
   if(!entries)return '';
   const candidates=Object.keys(entries).filter(u=>{
     const uses=entries[u]?.usage;
     return Array.isArray(uses)&&uses.some(v=>v?.scope===scope&&v.section===section&&!v.broken);
   });
   if(candidates.length!==1)return '';
   const [url]=candidates;
   if(registered(url)?.usage!=='In use'||!/^[a-z0-9.:/+-]+$/.test(url))return '';
   let parsed;
   try{parsed=new URL(url)}catch{return ''}
   if(parsed.origin!=='https://help.splunk.com'||parsed.href!==url||!accept(url,parsed.pathname))return '';
   const attrs=local?'':' target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"';
   return '<small class="vc-background-source"><a href="'+(local||url)+'"'+attrs+'>'+label+'</a></small>';
 }
 function references(){
   const refs=new Map();
   function cite(label,url,claim,role,question){
     if(!url){
       if(question)refs.missing=(refs.missing||0)+1;
       return;
     }
     if(!Object.hasOwn(roleLabels,role)||typeof claim!=='string'||!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(claim))throw Error('Invalid citation use');
     if(!refs.has(url))refs.set(url,{label,uses:[]});
     const ref=refs.get(url),uses=ref.uses;
     if(question){
       if(typeof question!=='string'||!question.trim()||!['route','qualification'].includes(role))throw Error('Invalid decision check');
       if(!ref.checks)ref.checks=[];
       if(!ref.checks.some(q=>q.claim===claim&&q.role===role&&q.question===question))ref.checks.push({claim,role,question});
     }
     if(!uses.some(u=>u.claim===claim&&u.role===role))uses.push({claim,role});
   }
   return {refs,cite};
 }
 function answer(input){
   const {title,recorded,limit,next,refs}=input;
   if(![title,recorded,limit,next].every(x=>typeof x==='string'&&x.trim()))throw Error('Incomplete decision context');
   const sources=[];
   let unmappedCount=refs.missing||0;
   for(const [url,ref] of refs){
     const r=source(url);
     if(r.url){
       const {label,uses}=typeof ref==='string'?{label:ref,uses:[]}:ref;
       const use=citation(url,input.selection);
       const checks=ref.checks?.map(x=>({...x}));
       sources.push({...r,label,uses,...(checks?{checks}:{}),...(use?{citation:use}:{})});
     } else unmappedCount++;
   }
   return {title,recorded,limit,next,sources,unmappedCount,status:'verification-required',clearance:false};
 }
 // Match the primary reference first. A shared document alone cannot bind
 // an assessment to a different component, release, or product.
 function linkedEvidence({path,release,component,primary}){
   const missing={status:'mapping required',clearance:false,references:[],recorded:null};
   if(![path,release,component,primary].every(v=>typeof v==='string'&&v.trim()))return missing;
   const matches=[];
   for(const row of db()){
     if(row.usage!=='In use')continue;
     for(const c of row.claimReferences||[]){
       if(c.path?.startsWith(path)&&c.release===release&&c.component===component&&c.claimId)
         matches.push({row,c});
     }
   }
   const start=matches.filter(x=>x.row.url===primary);
   if(start.length!==1)return missing;
   const anchor=start[0].c;
   const items=matches.filter(x=>x.c.path===anchor.path&&x.c.claimId===anchor.claimId);
   if(items.some(({c})=>!c.section?.trim()||c.outcome!==anchor.outcome||
      c.qualification!==anchor.qualification||c.claimVerified!==anchor.claimVerified))return missing;
   const status=anchor.outcome==='conflicting-evidence-preserved'?'conflicting evidence':
     anchor.outcome==='independent-review-pending'?'independent review pending':
     ['confirmed','supporting-section-confirmed'].includes(anchor.outcome)?'recorded scope':'mapping required';
   return {status,clearance:false,claimId:anchor.claimId,recorded:anchor.claimVerified||null,
     qualification:anchor.qualification||'',references:items.map(({row,c})=>({
       url:row.url,section:c.section,primary:row.url===primary,sourceRecorded:row.reviewed||null
     })).sort((a,b)=>Number(b.primary)-Number(a.primary))};
 }
 function mount(){
   const main=document.querySelector('main'),heading=main?.querySelector('h1');
   if(!heading||main.querySelector('.vc-tools'))return;
   const tools=document.createElement('div');tools.className='vc-tools';
   const go=document.createElement('button');go.type='button';go.textContent='Jump to decision';
   const button=document.createElement('button');button.type='button';button.textContent='Evidence overview';
   const panel=document.createElement('div');panel.id='vc-overview';panel.hidden=true;
   button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
   function target(){return [...main.querySelectorAll('.route-brief')].find(el=>el.getClientRects().length&&!el.closest('[hidden],#release-report,.edition-report'))}
   function reset(){
     go.hidden=!target();panel.hidden=true;panel.replaceChildren();button.setAttribute('aria-expanded','false');
   }
   go.addEventListener('click',()=>{
     const el=target();if(!el)return reset();
     el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'start',behavior:'instant'});
   });
   button.addEventListener('click',()=>{
     if(!panel.hidden)return reset();
     // Count only known public source links. Never include form values, visitor URLs or profile data.
     const urls=[...main.querySelectorAll('a[href]')].filter(el=>!el.closest('[hidden],#release-report,.edition-report,.vc-tools,dialog')&&el.getClientRects().length)
       .map(el=>el.href).filter(url=>source(url).url);
     const p=document.createElement('p');p.textContent='Visible links at opening · '+summary(urls);
     const link=document.createElement('a');link.href=root.VersionCompassTheme?.href('?view=about#sources-title')||'?view=about#sources-title';
     link.textContent='Search the source register';
     panel.replaceChildren(p,link);
     const flagged=[...new Set(urls)].filter(url=>needsReview(url)||sourceDetail(url).holds.length);
     if(flagged.length){
       const group=document.createElement('details'),title=document.createElement('summary');
       title.textContent='Sources with open questions ('+flagged.length+')';
       const list=document.createElement('ul');
       for(const url of flagged){
         const row=registered(url),node=document.createElement('li'),a=document.createElement('a');
         const dest='?view=about&source_search='+encodeURIComponent(row.url)+'#sources-title';
         a.href=root.VersionCompassTheme?.href(dest)||dest;
         a.textContent=row.title;
         node.append(a);
         const d=sourceDetail(row.url);
         if(d?.holds?.length)node.append(' · Guidance on hold for '+d.holds.map(q=>q.label).join(', '));
         if(d?.outside)node.append(' · Outside the document check plan');
         list.append(node);
       }
       group.append(title,'Check the cited section. An open question may concern a different use of the source.',list);
       panel.append(group);
     }
     panel.hidden=false;button.setAttribute('aria-expanded','true');
   });
   tools.addEventListener('keydown',event=>{
     if(event.key!=='Escape'||panel.hidden||event.defaultPrevented)return;
     event.preventDefault();
     reset();
     button.focus();
   });
   tools.append(go,button,panel);heading.after(tools);reset();markScreen(main);
   main.addEventListener('change',()=>queueMicrotask(reset));
   main.addEventListener('click',e=>{if(!tools.contains(e.target))queueMicrotask(reset)});
   root.addEventListener('popstate',()=>queueMicrotask(reset));
 }
 // A disputed statement stays available in the historical dataset only.
 // Use one read-only qualification for the affected views and reports.
 const triageNotice='Triage edition conflict. The retained editions overview lists Triage in both editions. The ES 8.8 agent table and task guide specify Premier. Confirm entitlement before relying on Triage. Autonomous Response is a separate Premier component under Controlled Availability.';
 function heldCapability(row){
   if(row.id!=='ai-es-soc')return row;
   return {...row,stage:'Triage release stage needs confirmation · Autonomous Response Controlled Availability',
     src:[...new Set([...row.src,'aiEsEditions'])],
     qualification:triageNotice+' The Response availability column lists Cloud only, while its prerequisites mention CMP. Connected availability, Triage quotas and repeat analysis remain unresolved.',
     condition:'Verify each task, deployment, paired SOAR version, permission and regional limit separately.',
     requirements:row.requirements.map(t=>t==='Premier, paired SOAR and representative enablement.'?
         'Check paired SOAR and component access. The older 8.7 activation instructions do not establish an 8.8 requirement.':
         t.replace('Triage: Premier on Cloud and Cloud Connected CMP.', 'The 8.8 table lists Premier for Cloud and Cloud Connected CMP. The overview differs.'))};
 }
 function heldEditions(data){
   return {...data,capabilities:data.capabilities.map(c=>c.id==='ai-soc-analyst'?
      {...c,desc:c.desc.replace('Triage is Premier on Cloud and Cloud Connected CMP;', 'Triage has conflicting edition guidance for Cloud and Cloud Connected CMP.'),
       flag:triageNotice+' '+c.flag,src:[...new Set([...c.src,'editions'])]}:c.id!=='triage-agent'?c:
      {...c,ess:{v:'review',n:'Conflicting edition evidence'},flag:triageNotice}),
     conflicts:data.conflicts.map(q=>q.id!=='triage-edition-88'?q:
      {...q,kind:'Unresolved edition scope',meaning:triageNotice,
       claims:q.claims.map(c=>c.src.includes('editions')?{...c,text:'The retained overview lists Triage Agent under both Essentials and Premier.'}:c)}),
     workflows:data.workflows.map(w=>!w.ids.includes('triage-agent')?w:{...w,text:triageNotice+' Verify the SOAR pairing, region and permissions separately.'})};
 }
 // A region list alone cannot establish a realm or enable a feature.
 // Check only the selected service row and provider, independently of
 // component-specific access, authorization and source health decisions.
 function observabilityRealm(data,id,provider,row){
   try{
     if(!data?.realms || typeof id!=='string' || !id)return false;
     const regions=data.regions.filter(x=>x?.id===id);
     if(regions.length!==1 || regions[0].provider!==provider || !['aws','gcp'].includes(provider))return false;
     const mappings=Object.entries(data.realms).filter(([,value])=>value===id);
     if(mappings.length!==1)return false;
     const key=mappings[0][0];
     if(!key || key==='us3')return false;
     const service=data.records.filter(r=>r?.product==='observability' && r.id==='o11y-'+key);
     if(service.length!==1)return false;
     const base=service[0];
     const aligned=r=>r.realm===key && r.provider===provider &&
       Array.isArray(r.regions) && r.regions.length===1 && r.regions[0]===id;
     return aligned(base) && base.sources.includes('o11y') && (!row || aligned(row));
   }catch{return false;}
 }
 root.VersionCompassAnswers=Object.freeze({observabilityRealm,triageNotice,heldCapability,heldEditions,surfaces,uses,view,source,inventory,summary,answer,citation,references,reviewTrail,healthScope,healthReasons,dependenciesClear,roleLabels,contextLink,linkedEvidence,needsReview,reviewUrls,reviewLabels,sourceHealth,markReport,mount,bindSources,sourceDetail,unavailableHealth});
})(window);
