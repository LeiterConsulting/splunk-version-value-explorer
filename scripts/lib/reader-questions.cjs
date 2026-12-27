'use strict';
// Derive reader questions, never review credit, from public records only.
// A physical document may have multiple fragments. Use exact citations for
// questions, and group only the collection inventory at document level.
const assert=require('node:assert/strict'),fs=require('node:fs');
const load=k=>JSON.parse(fs.readFileSync('content/datasets/'+k+'.json','utf8'));
const doc=url=>url.split('#')[0];
const distinct=items=>[...new Set(items)].sort();
const editionRoutes={
 'triage-edition-88':['ES 8.8 edition scope',['triage-agent']],
 'soc-version':['Workflow prerequisites',['ai-soc-analyst']],
 'malware-version':['Minimum versions',['malware-reversing']],
 'activity-pricing':['Commercial terms',[],['pricing']],
 'connector-builder':['ES 8.7 history',['connector-builder']],
 'guided-response':['ES 8.7 enhancements',['guided-response']],
 'taxii-protocol-scope':['Feed protocol',['tim']],
 'triage-credit-revisions-88':['ES 8.8 quotas',['triage-agent','ai-soc-analyst']]
};
const issues=[
 ['known86','SOAR 8.6.0 on premises','Known issues'],
 ['fixed86','SOAR 8.6.0 on premises','Fixed issues'],
 ['known','SOAR 8.7.0 on premises','Known issues'],
 ['fixed','SOAR 8.7.0 on premises','Fixed issues'],
 ['known88','SOAR 8.8.0 on premises','Known issues'],
 ['fixed88','SOAR 8.8.0 on premises','Fixed issues'],
 ['cloudKnown','SOAR Cloud','Known issues']
];
function questions(rows,g,data=Object.fromEntries(['editions','environment','soar','platform'].map(k=>[k,load(k)]))){
 const registered=new Map(rows.filter(r=>r.usage==='In use').map(r=>[r.url,r]));
 const physical=new Set([...registered.keys()].map(doc));
 const assignments=g.claims.flatMap(c=>c.sources.concat(c.alternatives).map(s=>s.url));
 const plan=new Set(assignments.concat(g.locations.map(l=>l.checked)).map(doc));
 const unassigned=distinct([...physical].filter(u=>!plan.has(u)));
 const cards=[],seen=new Set(),covered=new Set();
 function add(id,area,label,title,limit,targets,urls){
   assert(!seen.has(id)&&/^[a-z0-9.-]+$/.test(id),'Invalid or repeated question '+id);
   for(const s of [label,title,limit,...targets])assert(typeof s==='string'&&s.trim(),'Empty field '+id);
   assert(urls.length&&targets.length,'Unbound question '+id);
   for(const u of urls){
     assert(registered.has(u),'Missing active citation '+id);covered.add(u);
   }
   seen.add(id);cards.push({id,area,label,title,limit,targets:distinct(targets),urls:distinct(urls)});
 }
 const {editions,environment,platform,soar}=data;
 const {es,itsi}=(data.products||load('products')).productTracks;
 const customer=product=>product.releases.filter(v=>!product.releasesData[v].comparisonOnly);
 const exact=es.enterprisePatchChecks['10.6'];
 const modes=itsi.hostRequirements.enterprise;
 assert.equal(exact.source,es.compatibilitySource);
 assert.deepEqual(itsi.enterpriseRows['10.2'].entries,['4.21.1','5.0'],'Reconcile ITSI labels');
 assert.equal(itsi.enterpriseRows['10.2'].requires['4.21.1'],'Python 3.9');
 assert.deepEqual(itsi.enterpriseRows['10.6'].entries,['4.21.x','5.0.x']);
 add('es.host-106','es','Customer-managed builds','Which Enterprise 10.6 builds are covered for ES?',
   exact.detail+' '+exact.engineCheck,customer(es).map(v=>'10.6/'+v),[es.compatibilitySource,exact.engineSource]);
 add('itsi.store-106','itsi','Database mode','Does an ITSI pairing cover cohosted KV Store migration?',
   modes['10.6'].detail,modes['10.6'].releases.map(v=>'10.6/'+v),[itsi.compatibilitySource,modes['10.6'].source,itsi.relatedAppsSource]);
 add('itsi.host-102-patches','itsi','Maintenance versions','Does Enterprise 10.2.x list every ITSI 5.0 patch?',
   'The matrix lists 5.0 without a 5.0.x range. Check each maintenance release separately.',
   customer(itsi).filter(v=>v==='5.0'||v.startsWith('5.0.')).map(v=>'10.2/'+v),[itsi.compatibilitySource]);
 add('itsi.host-102-package','itsi','Package history',modes['10.2'].title,
   modes['10.2'].detail,modes['10.2'].releases.map(v=>'10.2/'+v),[itsi.compatibilitySource,modes['10.2'].source]);
 add('itsi.host-102-python','itsi','Runtime prerequisite','Which ITSI 4.21 build does the 10.2.x row name?',
   'The matrix names 4.21.1 with Python 3.9. Confirm both before relying on the pairing.',
   ['10.2/4.21'],[itsi.compatibilitySource]);
 const index=new Set(editions.capabilities.map(c=>c.id));
 assert.equal(index.size,editions.capabilities.length);
 for(const c of editions.conflicts){
   assert(Object.hasOwn(editionRoutes,c.id),'Specify applicability for '+c.id);
   const [label,ids,notes=[]]=editionRoutes[c.id];
   for(const id of ids)assert(index.has(id),'Unknown capability '+id);
   for(const name of notes)assert(editions.notes.some(n=>n.id===name),'Missing licensing note');
   assert(c.claims.length>=2&&c.claims.every(x=>x.src.length));
   add(c.id,'editions',label,c.title,c.meaning,ids.concat(notes),
     c.claims.flatMap(x=>x.src.map(k=>editions.sources[k].u)));
 }
 assert.equal(editions.conflicts.length,Object.keys(editionRoutes).length,'Reconcile retired edition questions');
 for(const row of environment.records.filter(r=>r.availability==='conflicting')){
   const where=[row.provider,row.experience,...row.regimes,...row.regions].filter(Boolean).join(' · ');
   add('environment.'+row.id,'environment','Deployment scope',row.feature+' · '+where,
     row.detail,[row.id],row.sources.map(k=>environment.sources[k].url));
 }
 for(const [version,component] of [['10.4','Legacy TLS protocols'],['10.6','Legacy TLS protocols'],['10.6','KV Store source-version prerequisite']]){
   const records=platform.enterprise.releasesData[version].technicalChanges.filter(t=>t.component===component);
   assert.equal(records.length,1,'Ambiguous inherited change');
   const t=records[0],q=registered.get(t.source)?.claimReferences?.filter(c=>c.release===version&&c.component===component&&c.outcome==='conflicting-evidence-preserved');
   assert.equal(q?.length,1,'Reconcile borrowed evidence for '+version+' '+component);
   const related=component==='Legacy TLS protocols'?t.supportingSource:platform.enterprise.upgradeSources[version];
   add(q[0].claimId,'enterprise','Enterprise and Heavy Forwarder',component+' · '+version,
     t.implication,[version+'/'+component],[t.source,related]);
 }
 for(const [key,release,name] of issues){
   const s=soar.sources[key];
   assert(s.section&&['confirmed','unavailable'].includes(s.outcome),'Reconcile issue scope for '+key);
   const missing=s.outcome==='unavailable';
   add('soar.'+key.toLowerCase(),'soar',missing?'Issue rows missing':'Partial issue evidence',
     release+' · '+name,missing?'The saved extract lacks complete rows. Check the version and deployment in the official table before relying on it.':
       'An earlier review recorded specific entries. The current issue inventory remains incomplete.',[key],[s.url]);
 }
 // Bind by the exact responsibility and source ID. The same reader-facing
 // question may need more than one citation, including opposing accounts.
 function citation(scope,part,id){
   const claims=g.claims.filter(c=>c.scope===scope&&c.part===part);
   assert.equal(claims.length,1,'Reconcile question scope '+scope+' '+part);
   const refs=claims[0].sources.filter(s=>s.id===id);
   assert.equal(refs.length,1,'Reconcile question citation '+id);
   return refs[0].url;
 }
 const soc=id=>citation('advisor.soc-workflow','ai-es-soc',id);
 const operator=id=>citation('prep11.operator','prep11-operator-baseline',id);
 add('es.regions-88','es','ES 8.8 availability','Which features apply in this region and edition?',
   'Check deployment, region, edition and Cloud Connect prerequisites separately. Certificate trust for hybrid SOAR pairing cannot establish Enterprise patch compatibility or service access.',
   ['8.8/regions'],[soc('aiEsRegions88')]);
 add('es.fixed-88','es','ES 8.8 fixed issues','Does the revised list include BLUERIDGE-26180?',
   'Compare the entry with BLUERIDGE-26142 and ARI-619. Three examples cannot establish a complete list or the shipped retention default.',
   ['8.8/fixed'],[citation('release-guide.es','ES 8.8 fixed issues','doc28')]);
 add('es.known-88','es','ES 8.8 known issues','Which issues are listed for ES 8.8.0?',
   'Check the complete itemized rows or an explicit statement that there are no known issues. A missing table cannot answer this question.',
   ['8.8/known'],[citation('release-guide.es','ES 8.8 known issues','doc29')]);
 add('enterprise.fixed-1062','enterprise','Enterprise 10.6.2 fixed issues','Which fixes apply to this release?',
   'Compare the complete release table with the dated entries SPL-312665, SPL-312663 and SPL-312664. Preserve their original scope and date.',
   ['10.6.2/fixed'],[citation('release-guide.enterprise','10.6.2 fixed issues','doc53')]);
 add('enterprise.known-1062','enterprise','Enterprise 10.6.2 known issues','What does the Windows Python SSL entry cover?',
   'Confirm SPL-313522 and the affected Windows versions in the complete 10.6.2 table. An older entry cannot establish that the list is complete.',
   ['10.6.2/known'],[citation('release-guide.enterprise','10.6.2 known issues','doc55')]);
 add('exact.tls-1040','exact','Enterprise 10.4.0','Does this build retain TLS 1.0 and 1.1?',
   'The release history and upgrade guide disagree. Check the exact Enterprise build and component. The addition of TLS 1.3 cannot settle support for older protocols.',
   ['tls-retained','tls-removed'],[citation('exact.uncertainty-parity','tls-retained','exact104'),
    citation('exact.uncertainty-parity','tls-removed','exactUpgrade')]);
 add('prep11.operator','prep11','Operator 3.2.0','Does the matrix cover Kubernetes 1.37 for this Enterprise build?',
   'The matrix and change log differ on the Kubernetes upper bound, Enterprise versions and release date. Verify the exact combination. Neither establishes 11.x support.',
   ['prep11-operator-baseline'],[operator('prep11operator'),operator('prep11changelog')]);
 add('advisor.runtime','advisor','Agent mode','Is the installed Assistant eligible to use Model Runtime?',
   'Check the installation, deployment and Model Runtime policy before relying on this workflow. A matching release alone cannot establish eligibility.',
   ['ai-saia-agent'],[citation('advisor.agent-mode','ai-saia-agent','aiSaiaModelRuntime')]);
 add('advisor.soc','advisor','ES SOC workflow','Which minimum release applies to each named task?',
   'The Cloud overview and the individual task screens give different release thresholds. Verify Triage and Autonomous Response separately, including edition, deployment and entitlement.',
   ['ai-es-soc'],['aiEsAgents88','aiEsSocTask88'].map(soc));
 // Associate only the affected question with a hold. No private reason, role
 // or redirect is included. Never project a hold to sibling URLs.
 const holdIds=new Map([
   ['advisor.agent-mode/ai-saia-agent','advisor.runtime'],
   ['advisor.soc-workflow/ai-es-soc','advisor.soc'],
   ['release-guide.es/Customer-managed pairing','es.host-106'],
   ['release-guide.es/ES 8.8 known issues','es.known-88'],
   ['release-guide.enterprise/10.6.2 fixed issues','enterprise.fixed-1062'],
   ['release-guide.enterprise/10.6.2 known issues','enterprise.known-1062'],
   ['release-guide.soar/On-premises 8.8 fixed issues','soar.fixed88'],
   ['release-guide.soar/On-premises 8.8 known issues','soar.known88']
 ]);
 for(const c of g.claims)for(const h of c.holds){
   const id=holdIds.get(c.scope+'/'+c.part);
   const card=cards.find(q=>q.id===id);
   assert(card&&!card.heldAt&&h.targets.length,'Reconcile held question '+c.key);
   card.heldAt=distinct(h.targets.map(k=>citation(c.scope,c.part,k)));
   assert(card.heldAt.every(url=>card.urls.includes(url)),'Held target differs from question '+c.key);
 }
 // A changed source status may not silently acquire relevance from a different
 // URL fragment or remain an invisible hole in the discrepancy queue.
 for(const r of registered.values())if(r.status==='Needs reconciliation')
   assert(covered.has(r.url),'Assign a named question to '+r.references[0]);
 const primary=new Set(g.claims.flatMap(c=>c.sources.map(s=>doc(s.url))));
 // Reuse the public usage rows for primary locations. Publish no private
 // candidates or unregistered checked destinations.
 const additional=distinct([...physical].filter(u=>plan.has(u)&&!primary.has(u)));
 const direct=new Set(g.claims.flatMap(c=>c.sources.map(s=>s.url)));
 const limited=distinct(g.claims.flatMap(c=>c.alternatives.map(s=>s.url)).filter(u=>registered.has(u)&&!direct.has(u)));
 const sectionGaps=distinct([...registered.keys()].filter(u=>plan.has(doc(u))&&!assignments.includes(u)&&!g.locations.some(z=>z.checked===u)));
 return {cards,additional,limited,sectionGaps,unassignedCount:unassigned.length,documents:physical.size,assignedInUse:physical.size-unassigned.length};
}
module.exports={questions};
