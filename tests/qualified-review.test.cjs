'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const current=require('../scripts/lib/qualified-review.cjs'),prior=require('../scripts/lib/stage2-review.cjs');
const health=require('../scripts/lib/source-health.cjs'),history=require('../scripts/lib/editorial-history.cjs');
const root=process.cwd();

test('Every qualified assignment is bound to this reader with no transfer or new clearance',()=>{
  const {scope:s,audit}=current.load(root);
  const {claims}=health.graph();
  assert.deepEqual(s.approvedCorrections,['CX','ES','I3','O1','O2']);
  assert.deepEqual(s.reassessOnly,['I1','I2','I4','O3','O4','PS']);
  assert.equal(Object.keys(s.bindings).length,11);
  assert.equal(s.deferred,'SPL-313801');
  assert.equal(s.bindings.I3.verdict,'withhold');
  assert.equal(claims.filter(c=>c.holds.length).length,8);
  assert.deepEqual(health.trusted(),[]);
  for(const [id,b] of Object.entries(s.bindings)){
    const c=claims.find(x=>x.key===b.key);
    assert.deepEqual([b.binding,b.payload,b.pointer],[c.binding,c.payload,c.pointer],id);
    assert.equal(b.binding===b.prior,['ES','CX'].includes(id));
    assert.equal(c.holds.length,0);
    assert.deepEqual(b.uses.filter(u=>!u.supplemental).map(u=>u.id).sort(),c.sources.map(x=>x.id).sort());
    assert.equal(Date.parse(b.until),Math.min(...b.uses.map(u=>Date.parse(u.until))));
  }
  assert.deepEqual(s.supplements,current.supplements(root));
  assert.equal(s.expiresAt,prior.load(root).scope.expiresAt);
  assert.deepEqual([audit.sourceApproval,audit.transfer,audit.technicalApproval,audit.publicationAllowed,audit.reviewCredit],
    [false,false,false,false,0]);
});

test('A changed decision, document, scope, record or deadline invalidates the assessment',()=>{
  const {scope,audit}=current.load(root);
  for(const change of [
    s=>s.approvedCorrections.pop(),s=>s.reassessOnly.pop(),s=>s.limits.holds--,s=>s.heldSection.alternativeAccepted=true,
    s=>s.deferred=null,s=>s.ownerDecisionSHA256=s.subjectSHA256,s=>s.stage2Scope=s.inputsSHA256,
    s=>s.bindings.PS.binding=s.bindings.PS.prior,s=>s.bindings.O4.uses.pop(),s=>s.bindings.I3.verdict='qualified',
    s=>s.bindings.CX.uses[0].body='a'.repeat(64),s=>s.expiresAt=s.bindings.O2.until,
    s=>delete s.supplements.ES,s=>delete s.supplements.CX,s=>s.answers.pop(),s=>s.reader.reader='vc-6f84011e7abaa141'
  ]){
    const copy=structuredClone(scope);
    change(copy);
    assert.throws(()=>current.validateAudit(copy,audit),undefined,change.toString());
  }
  for(const patch of [{role:'owner'},{signed:true},{publicationAllowed:true},{sourceApproval:true},
    {technicalApproval:true},{transfer:true},{reviewCredit:1},{editorialAuthority:true},{holds:7},
    {restrictedArchives:3},{sourceDatesAdvanced:1},{checkedAt:scope.expiresAt},{guidance:prior.guidance}]){
    assert.throws(()=>current.validateAudit(scope,{...audit,...patch}));
  }
});

test('ES and Cloud notes omitted from registered pointers are directly covered',t=>{
  const {scope:s}=current.load(root),read=fs.readFileSync;
  for(const [dataset,code,pointer,edit] of [
    ['editions','ES','conflicts',x=>x.notes.find(n=>n.id==='cloud-connect').details+=' Changed'],
    ['editions','ES','conflicts',x=>x.capabilities[2].desc+=' Changed'],
    ['environment','CX','experiences',x=>x.records.find(r=>r.id==='maintenance-gov').detail+=' Changed'],
    ['environment','CX','experiences',x=>x.records.find(r=>r.id==='acs-fr-h-victoria').detail+=' Changed'],
    ['soar','PS','records',x=>x.regions.aws.push('Changed')]
  ]){
    const file=path.resolve(root,'content/datasets/'+dataset+'.json');
    const before=JSON.parse(read(file)),after=structuredClone(before);
    edit(after);
    assert.deepEqual(after[pointer],before[pointer]);
    const mock=t.mock.method(fs,'readFileSync',(p,...args)=>p===file?Buffer.from(JSON.stringify(after)):read(p,...args));
    try{
      assert.notEqual(current.supplements(root)[code],s.supplements[code]);
      assert.throws(()=>history.requireIndependentReview(root),/fresh independent/);
    }finally{mock.mock.restore()}
  }
});

test('Qualified ES Editions keeps setup limits with their exact sources and rejects withdrawn notices',()=>{
  const data=JSON.parse(fs.readFileSync('content/datasets/editions.json','utf8'));
  const note=data.notes.find(n=>n.id==='cloud-connect');
  const links=note.src.map(k=>data.sources[k].u);
  const {required,sources}=current.editionsCheck(note.details,links);
  assert.equal(required.length,4);assert.equal(sources.length,3);
  assert.deepEqual(sources,['socTask88','saiaCloudConnect240','saiaCloudConnected'].map(k=>data.sources[k].u));
  for(const phrase of required)assert.throws(()=>current.editionsCheck(note.details.replace(phrase,''),links),/setup qualifications/);
  for(const url of sources)assert.throws(()=>current.editionsCheck(note.details,links.filter(v=>v!==url)),/setup reference/);
  for(const old of ['standalone agentic SOC setup link returned 404 on November 17','publisher-indexed text'])
    assert.throws(()=>current.editionsCheck(note.details+' '+old.toUpperCase().replaceAll(' ','\n'),links),/Stale ES/);
  assert.throws(()=>current.editionsCheck(note.details.replace('2.4+','2.3+'),links),/setup qualifications/);
  assert.throws(()=>current.editionsCheck(note.details.replace('do not confirm','confirm'),links),/setup qualifications/);
  assert.doesNotThrow(()=>current.editionsCheck(note.details.replaceAll(' ','\n'),links));
});
