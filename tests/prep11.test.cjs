const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function model(){const c={window:{SPLUNK_DATA:{guidance:JSON.parse(fs.readFileSync('content/datasets/guidance.json'))}},URLSearchParams};vm.runInNewContext(fs.readFileSync('dist/prep11.js','utf8'),c);return c.window.VersionCompassPrep11;}
test('future-release preparation preserves unknown requirements and exact current source conflicts',()=>{
 const a=model(),d=a.data();assert.equal(d.announcements.length,0);assert.match(d.boundary,/No version-specific public 11\.x.*located/);assert.match(d.boundary,/unconfirmed/);assert.equal(d.questions.length,6);
 const r=d.baseline.find(x=>x.id==='prep11-operator-baseline');assert.match(r.text,/1\.32–1\.37/);assert.match(r.text,/1\.32–1\.36/);assert.match(r.text,/September 8.*September 24/);assert.equal(r.src.length,2);
 assert(d.contextUpdates.every(r=>r.kind==='context'&&r.qualification.includes('11.x')));
 for(const r of [...d.baseline,...d.contextUpdates]){assert(r.verified);assert(r.qualification);for(const id of r.src){assert(d.sourceIds.includes(id),id+" missing from PDF and offline HTML citations");const s=a.source(id);assert(s.section);assert(s.checked);assert(s.reviewed);assert(['help.splunk.com','www.splunk.com','newsroom.cisco.com','lantern.splunk.com','splunk.github.io'].includes(new URL(s.url).hostname));}}
});
test('preparation links round-trip selected filters, theme, search and meaningful anchor',()=>{
 const a=model(),state={area:'apps',updates:'context',q:'apps & scripts',theme:'cisco'};
 const url=a.url(state,'#prep11-prepare'),r=a.read(url.slice(url.indexOf('?'),url.indexOf('#')));assert.equal(r.errors.length,0);assert.equal(JSON.stringify(r.state),JSON.stringify(state));assert(url.endsWith('#prep11-prepare'));assert.equal(a.url(r.state),a.url(state));
});
test('ambiguous or comparison inputs retain original input and cannot become a replacement prep report',()=>{
 const a=model();for(const query of ['?view=splunk-11&from=9.4&to=11.0','?view=splunk-11&view=about','?view=splunk-11&area=unknown','?view=splunk-11&theme=other','?view=splunk-11&q=a&q=b','?view=splunk-11&compliance=fr-h']){const r=a.read(query);assert(r.errors.length,query);assert.equal(r.original,query);}
});
test('filtered prep screen leaves full citation-bearing report intact and escapes arbitrary search',()=>{
 const a=model(),d=a.data(),state={area:'apps',updates:'announcement',q:'<script>bad()</script>',theme:''};
 assert.equal(a.matching(d.baseline,state).length,0);const report=a.report(state);
 assert(!report.includes('<script>'));assert(report.includes('&lt;script&gt;'));for(const r of d.baseline)assert(report.includes(a.esc(r.title)));for(const q of d.questions)assert(report.includes(a.esc(q.title)));for(const id of d.sourceIds)assert(report.includes('id="prep11-ref-'+id+'"'));
 for(const r of d.contextUpdates)assert(report.includes(r.sourceDate));assert(report.includes('complete public update inventory'));
});
test('prep route loads its bounded model and renderer without exposing new browser agent tools',()=>{
 const loaded=[],main={},head=[],c={window:{location:{search:'?view=splunk-11'}},URLSearchParams,document:{querySelector:()=>main,querySelectorAll:()=>[],createElement:()=>({}),head:{appendChild:e=>head.push(e)},body:{appendChild:e=>{loaded.push(e.src);e.onload();}}}};
 vm.runInNewContext(fs.readFileSync('dist/site-router.js','utf8'),c);assert(loaded.includes('prep11-ui.js'));assert(!loaded.includes('app.js'));assert(!loaded.includes('webmcp.js'));assert(head.some(e=>e.href==='prep11.css'));
});

test('scoped follow-up refreshes exact workload and migration claims without borrowing other dates',()=>{
 const a=model(),d=a.data(),operator=d.baseline.find(r=>r.id==='prep11-operator-baseline');
 assert.match(operator.version,/10\.0\.12–10\.6\.0/);assert(!operator.text.includes('9.4.15'));
 assert.match(operator.text,/Enterprise 10\.6\.0/);assert.match(operator.qualification,/neither source certifies 11\.x/);
 const workload=d.baseline.find(r=>r.id==='prep11-workload-baseline');assert.equal(workload.verified,'2026-11-03');assert.equal(a.source('prep11workload').checked,'2026-11-03');assert.match(workload.text,/Basic mode supports admission rules only/);assert.match(workload.text,/allow_basic.*false by default/);assert.match(workload.reviewStatus,/Basic does not load categories or pools/);
 const cloud=d.baseline.find(r=>r.id==='prep11-cloud-option');assert.equal(cloud.verified,'2026-11-03');assert.match(cloud.text,/staffing plan.*communications plan.*transition plan/);assert.match(cloud.reviewStatus,/not guaranteed staffing reductions/);
 assert.equal(operator.verified,'2026-11-02');assert.equal(d.contextUpdates.find(r=>r.id==='prep11-news-versioning').verified,'2026-11-02');
 const report=a.report({area:'all',updates:'all',q:'',theme:''});assert(report.includes('Discovery checked 2026-11-03'));assert(report.includes(a.esc(workload.reviewStatus)));assert(report.includes(a.esc(cloud.reviewStatus)));assert(report.includes('not an 11.x promise'));
});
test('current AI product manuals do not relabel the historical Cisco source or imply 11.x',()=>{
 const a=model(),d=a.data(),context=d.contextUpdates.find(r=>r.id==='prep11-news-selfmanaged-ai');
 assert.equal(context.verified,'2026-12-08');assert.equal(context.sourceDate,'2026-11-13');assert.equal(context.effectiveDate,null);
 assert.match(context.reviewStatus,/earlier semantic Site Unavailable/);assert.match(context.qualification,/establish an 11\.x deployment model/);
 assert.match(context.qualification,/September 15, 2026 announcement described AI Assistant as available and Agent Launchpad as coming later in 2026\. That was a forecast, not confirmation of delivery\./);
 const receipt=JSON.parse(fs.readFileSync('docs/audits/2026-12-06-version-release-watch-review-142432544408292-coverage.json'));
 const proof=receipt.coverage.find(row=>row.capabilityId==='prep11.context-ai').readerReview;
 assert.equal(proof.sourceId,'prep11ainews');
 assert(context.qualification.includes(proof.answer),'Preserve the stored historical reader proof alongside the corrected scope');
 assert.match(context.text,/AI POD.*Enterprise 10\.2.*Assistant 2\.3\.2.*Toolkit 6\.1\.0/);
 assert.match(context.text,/Separately, AI tier 1\.0\.0.*Assistant 2\.3\.6.*but not AI Toolkit Agent Launchpad/);
 assert.equal(a.source('prep11ainews').checked,'2026-11-03');
 assert.equal(a.source('prep11ainews').sourceDate,'2026-09-15');
 const reg=JSON.parse(fs.readFileSync('content/automation-coverage.json'));
 const past=JSON.parse(fs.readFileSync('content/automation-registries/1.5.3.json'));
 const active=reg.capabilities.find(c=>c.id==='prep11.context-ai');
 assert.deepEqual(active.sources.map(s=>s.id), ['prep11aiPod10','prep11aiTier100']);
 assert.deepEqual(reg.readerReview.registryTransition,{effectiveOn:'2026-12-10',previousRegistryVersion:'1.5.3'});
 assert.equal(past.capabilities.find(c=>c.id==='prep11.context-ai').sources[0].id,'prep11ainews');
 assert(!reg.capabilities.flatMap(c=>c.sources).some(s=>s.id==='prep11ainews'));
 assert.deepEqual(reg.publicSourceHosts,past.publicSourceHosts);
 const {registryForDay}=require('../scripts/lib/automation-coverage.cjs');
 assert.equal(registryForDay(reg,'2026-12-09').registryVersion,'1.5.3');
 assert.equal(registryForDay(reg,'2026-12-10').registryVersion,'1.5.4');
 assert.match(d.boundary,/November 3, 2026/);assert.match(d.boundary,/does not prove none exists/);
 const prior=JSON.parse(fs.readFileSync('docs/audits/2026-11-03-release-watch-scheduled-coverage.json'));
 assert.equal(prior.coverage.find(c=>c.capabilityId==='prep11.context-ai').disposition,'blocked');
 assert.equal(prior.claimedComplete,false);
});

test('daily reader inventory keeps retired source assertions historical after the registry transition',()=>{
 const {inventory}=require('../scripts/lib/reader-review.cjs');
 const current=inventory();
 const proofs=current.proofs.filter(proof=>proof.capabilityId==='prep11.context-ai');
 assert(proofs.some(proof=>proof.sourceId==='prep11aiPod10'));
 assert(proofs.some(proof=>proof.sourceId==='prep11aiTier100'));
 assert(current.proofs.some(proof=>proof.capabilityId==='es-editions.licensing' && proof.sourceId==='licensing88'));
 assert(current.sections.some(section=>section.id==='prep11.context-ai'));
 assert(!proofs.some(proof=>proof.sourceId==='prep11ainews'));
});
