'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const current=require('../scripts/lib/soar-review.cjs'),prior=require('../scripts/lib/qualified-review.cjs');
const history=require('../scripts/lib/editorial-history.cjs'),health=require('../scripts/lib/source-health.cjs');
const root=process.cwd();
test('The two SOAR scopes use separate sections and confer no eligibility on the shared documents',()=>{
 const {scope:s,audit}=current.load(root);
 assert.deepEqual(s.approvedCorrections,['A','B']);
 assert.deepEqual(s.reassessOnly,['S1','C6']);
 assert.deepEqual(current.additions(root),s.additions);
 assert.deepEqual(prior.supplements(root),prior.load(root).scope.supplements);
 assert.deepEqual(health.trusted(),[]);
 const g=health.graph();
 assert.equal(g.claims.filter(c=>c.holds.length).length,8);
 for(const code of s.reassessOnly){
   const b=s.bindings[code],claim=g.claims.find(c=>c.key===b.key);
   assert.deepEqual([b.binding,b.pointer,b.payload],[claim.binding,claim.pointer,claim.payload]);
   assert.deepEqual(b.uses.filter(u=>!u.contextOnly).map(u=>u.id).sort(),claim.sources.map(t=>t.id).sort());
   assert.equal(b.disposition,'recommend-retention');
 }
 const {A,B,S1,C6}=s.bindings;
 for(const [proposal,other,key] of [[A,S1,'cloud88Service'],[A,C6,'cloud88Service'],[B,S1,'cloud88Ga']]){
   const u=proposal.uses[0],v=other.uses.find(r=>r.id===key);
   assert.equal(u.body,v.body);assert.equal(u.urlSHA256,v.urlSHA256);
   assert.notEqual(u.sectionSHA256,v.sectionSHA256);
 }
 assert.deepEqual([audit.editorialAuthority,audit.reassessmentApproval,audit.reviewCredit,audit.transfer,audit.publicationAllowed],[false,false,0,false,false]);
 assert.equal(s.deferred,'SPL-313801');
});
test('SOAR predecessor, new sections and both windows remain pinned',()=>{
 const {scope:s,audit}=current.load(root);
 for(const edit of [
   v=>v.approvedCorrections.pop(),v=>v.reassessOnly.pop(),v=>v.bindings.C6.uses.pop(),
   v=>v.bindings.A.uses[0].sectionSHA256=v.bindings.S1.uses[1].sectionSHA256,
   v=>v.bindings.B.uses[0].body='0'.repeat(64),v=>v.additions.A=v.additions.B,
   v=>v.limits.holds--,v=>v.limits.reassessmentApproval=true,v=>v.expiresAt=v.localExpiresAt,
   v=>v.expiresAt=v.renewal.inheritedExpiresAt,v=>v.renewal.inheritedExpiresAt=v.expiresAt,
   v=>v.localExpiresAt=v.expiresAt,v=>v.qualifiedScope='a'.repeat(64),v=>v.answers.pop(),
   v=>v.deferred='',v=>v.reader.reader='vc-9e3ecf632b98e10f']){
   const copy=structuredClone(s);edit(copy);assert.throws(()=>current.validateAudit(copy,audit),undefined,edit.toString());
 }
 for(const changed of [{role:'owner'},{editorialAuthority:true},{sourceDatesAdvanced:1},{holds:7},{transfer:true},
   {checkedAt:s.localExpiresAt},{publicationAllowed:true},{localOnly:false},{reassessmentApproval:true},{reviewCredit:1}]){
   assert.throws(()=>current.validateAudit(s,{...audit,...changed}));
 }
 const inherited=prior.load(root).scope.expiresAt;
 const stage2=require('../scripts/lib/stage2-review.cjs').load(root).scope;
 assert.equal(inherited,'2026-12-30T14:18:51Z');
 assert.equal(stage2.expiresAt,inherited);
 assert.equal(stage2.packetExpiresAt,'2026-12-31T00:38:12Z');
 assert.equal(s.renewal.inheritedExpiresAt,inherited);
 assert(Date.parse(inherited)<Date.parse(audit.checkedAt));
 assert(Date.parse(s.expiresAt)<=Math.min(Date.parse(s.localExpiresAt),Date.parse(stage2.packetExpiresAt)));
});
test('SOAR exports must start and finish inside the independently reviewed interval',t=>{
 const real=history.requireIndependentReview(root);
 const {scope,audit}=current.load(root);
 assert.equal(real.checkedAt,audit.checkedAt);
 assert.equal(real.expiresAt,scope.expiresAt);
 assert.equal(real.localExpiresAt,scope.localExpiresAt);
 const start=Date.parse(real.checkedAt),end=Date.parse(real.expiresAt);
 assert(start<end);
 const clock=t.mock.method(Date,'now',()=>start-1);
 const before=new Date(start-1).toISOString(),last=new Date(end-1).toISOString();
 assert.throws(()=>current.requireCurrent(real),/outside current window/);
 clock.mock.mockImplementation(()=>start);
 const first={startedAt:real.checkedAt,completedAt:real.checkedAt};
 assert.doesNotThrow(()=>current.requireCurrent(real,first));
 assert.throws(()=>current.requireCurrent(real,{...first,completedAt:new Date(start+1).toISOString()}),/outside reviewed window/);
 clock.mock.mockImplementation(()=>end-1);
 assert.doesNotThrow(()=>current.requireCurrent(real,{...first,completedAt:last}));
 for(const [startedAt,completedAt] of [[before,last],[last,real.checkedAt],[real.checkedAt,real.expiresAt],
     [scope.renewal.inheritedExpiresAt,real.checkedAt]]){
   assert.throws(()=>current.requireCurrent(real,{startedAt,completedAt}),/outside reviewed window/);
 }
 clock.mock.mockImplementation(()=>end);
 assert.throws(()=>current.requireCurrent(real),/outside current window/);
 assert.throws(()=>current.requireCurrent(real,first),/outside current window/);
});
test('Changing selector-only or technical data cannot borrow the unchanged PS supplement',t=>{
 const file=path.resolve(root,'content/datasets/soar.json'),read=fs.readFileSync,original=JSON.parse(read(file));
 for(const edit of [d=>d.sources.awsCommercialAdditions.locations.push('Other'),d=>d.sources.cloudFunction88.reviewed='2026-12-30',
   d=>d.records.find(x=>x.id==='cloud88-function').detail='Up to 512 KiB',d=>d.records.find(x=>x.id==='cloud88-function').regions=['Oregon']]){
   const copy=structuredClone(original);edit(copy);
   const mock=t.mock.method(fs,'readFileSync',(name,...args)=>name===file?Buffer.from(JSON.stringify(copy)):read(name,...args));
   try{
     assert.deepEqual(prior.supplements(root),prior.load(root).scope.supplements);
     assert.throws(()=>history.requireIndependentReview(root),/fresh independent/);
   }finally{mock.mock.restore()}
 }
});
test('All prior SOAR records retain historical scope. New technical evidence does not assert a regional launch',()=>{
 const {records}=JSON.parse(fs.readFileSync('content/catalog.json'));
 const extra=records.find(x=>x.payload?.id==='cloud88-function');
 assert.deepEqual(extra.scope,{release:'8.8.0',deployments:['cloud'],regions:[]});
 assert.equal(extra.verification.date,null);assert.equal(extra.evidence[0].sourceVerified,null);
 const city=['Stockholm','Jakarta','São Paulo'],old=records.filter(x=>x.dataset==='soar'&&x!==extra);
 assert.equal(old.length,36);
 for (const entry of old)for(const label of city)assert(!entry.scope.regions.aws.includes(label));
 const c={window:{},URLSearchParams};
 for (const name of ['soar-data','soar'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),c);
 const api=c.window.VersionCompassSOAR;
 for(const region of city)for(const provider of api.options.provider)for(const compliance of api.options.compliance){
   const state={...api.defaults,deployment:'cloud',from:'8.7.0',to:'8.8.0',region,provider,compliance};
   const m=api.assess(state),listed=provider==='aws'&&compliance==='commercial';
   assert.equal(api.selectable('region',state).includes(region),listed);
   assert.equal(api.sourceIds(m).includes('awsCommercialAdditions'),listed);
   assert.equal(api.read(api.url(state)).state.region,region);
   const fn=m.technical.filter(x=>x.id==='cloud88-function');assert.equal(fn.length,1);
   assert.match(fn[0].detail,/less than 512 KiB/);assert.equal(fn[0].verified,null);
   assert.equal(m.issues.some(x=>x.status==='Evidence gap'),true);
   if(listed){assert.equal(m.availability.status,'Pending review');assert.doesNotMatch(m.availability.detail,/2026-10-22/)}
 }
});
