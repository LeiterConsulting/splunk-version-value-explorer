'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {inputs,analyze,render}=require('../scripts/lib/technical-evidence.cjs');
const root=path.resolve(__dirname,'..');
const src=inputs(root);
const current=analyze(src);
const revision=src.enterprise104;
const changed=new Map(revision.technical.map(r=>[r.id,r]));
const assignments=new Map(src.assignments.rows.map(r=>[r.id,r]));
function expectedPin(id){
  if(assignments.has(id))return {default:assignments.get(id).proposedPin};
  const binding=changed.get(id);
  return binding?{default:binding.proposedPin}:src.baseline.records[id];
}
function probe(change){
  const m=structuredClone(src);
  change(m);
  const next=analyze(m);
  assert.equal(next.report.reviewCredit,0);
  assert.equal(next.report.publicationAllowed,false);
  for(const h of next.report.held)assert(!Object.hasOwn(next.pins.records,h.id));
  for(const [id,r]of Object.entries(next.pins.records))assert.deepEqual(r,expectedPin(id));
  return next;
}
test('technical projection is reproducible and editing history cannot bless an update',()=>{
  assert.equal(fs.readFileSync(path.join(root,'dist/comparison.js'),'utf8'),render(src.reader,current.pins));
  assert.throws(()=>probe(m=>m.baseline.schema=9),/Independent review required/);
  assert.throws(()=>probe(m=>delete m.baseline.records[Object.keys(m.baseline.records)[0]]),/Independent review required/);
});
test('an added, unreviewed row cannot inherit the approval or date of a nearby row',()=>{
  const next=probe(m=>{
    const r=m.platform.enterprise.releasesData['10.6'].technicalChanges;
    r.push({...r[0],component:'Synthetic test addition',verified:'2026-01-01'});
  });
  assert(next.report.held.some(x=>x.reason==='unregistered'));
  assert.deepEqual(next.pins,current.pins);
});
test('duplicate components and added milestones stay local to their records',()=>{
  const dupe=probe(m=>{
    const r=m.platform.enterprise.releasesData['10.6'].technicalChanges;
    r.push({...r[0],component:' '+r[0].component.toUpperCase()+' '});
  });
  assert(dupe.report.held.filter(x=>x.reason==='ambiguous').length>=2);
  const next=probe(m=>{
    const e=m.platform.enterprise;
    e.releases.push('test-later');
    e.releasesData['test-later']={technicalChanges:[e.releasesData['10.6'].technicalChanges[0]]};
  });
  assert(next.report.held.some(x=>x.reason==='unregistered'));
  assert.deepEqual(next.pins.records,current.pins.records);
});
test('a changed action loses only its own binding and restoring original bytes recovers it',()=>{
  // Also usable during degraded operation. Exercise a surviving, pinned row.
  const rows=src.platform.enterprise.releasesData['10.6'].technicalChanges;
  let altered;
  for(const row of rows){
    const next=probe(m=>{
      m.platform.enterprise.releasesData['10.6'].technicalChanges.find(x=>x.component===row.component).action='Synthetic altered wording';
    });
    if(next.report.retained<current.report.retained){altered=next;break;}
  }
  if(altered){
    assert.equal(altered.report.retained,current.report.retained-1);
    assert(altered.report.held.some(r=>r.reason==='evidence-change'));
  }else assert(rows.length===0||current.report.held.length>=rows.length);
  assert.deepEqual(analyze(inputs(root)),current);
});
test('an absent source register cannot preserve technical approvals',()=>{
  const result=probe(m=>m.registry=null);
  assert.equal(result.report.retained,0);
  assert.deepEqual(result.pins.records,{});
});

test('Enterprise bindings stay separate from reviewed source assignments',()=>{
  assert.equal(changed.size,9);
  assert.equal(revision.technical.filter(x=>x.edited).length,2);
  assert.equal(revision.ownerAt<revision.assessedAt&&revision.assessedAt<revision.validBefore,true);
  assert.equal(revision.sourceAdmission||revision.securityClearance||revision.publicationAllowed,false);
  assert.equal(revision.reviewCredit+revision.sourceDatesAdvanced+revision.newArchiveUses,0);
  for(const r of revision.technical){
    assert.equal(r.edited,r.priorRow!==r.proposedRow);
    assert.equal(r.edited,r.release==='10.4'&&[3,4].includes(r.index));
    assert.deepEqual(src.baseline.records[r.id],{default:r.priorPin});
    assert.notEqual(r.priorPin,r.proposedPin);
    assert.deepEqual(current.pins.records[r.id],{default:r.proposedPin});
  }
  for(const [id,r] of Object.entries(current.pins.records))assert.deepEqual(r,expectedPin(id));
  for(const mutate of [
    m=>delete m.enterprise104,
    m=>m.enterprise104.technical.pop(),
    m=>m.enterprise104.technical[0].proposedPin=m.enterprise104.technical[0].priorPin,
    m=>m.enterprise104.publicationAllowed=true,
    m=>m.enterprise104.validBefore='2099-01-01T00:00:00Z'
  ])assert.throws(()=>probe(mutate),/Independent review required/);
});

test('a changed citation, date, slot or claim does not acquire a replacement pin',()=>{
  const maintenance=revision.technical.find(r=>r.release==='10.4'&&r.index===4);
  const row=m=>m.platform.enterprise.releasesData['10.4'].technicalChanges[4];
  for(const change of [
    m=>delete row(m).supportingSource,
    m=>row(m).verified='2026-12-28',
    m=>row(m).action='Synthetic replacement',
    m=>m.platform.enterprise.releasesData['10.4'].technicalChanges.reverse()
  ]){
    const result=probe(change);
    assert(result.report.held.some(r=>r.id===maintenance.id&&r.reason==='evidence-change'));
    assert.equal(result.pins.records[maintenance.id],undefined);
    assert.deepEqual(result.pins.records[revision.technical[0].id],expectedPin(revision.technical[0].id));
  }
  const bad=probe(m=>{
    const entry=m.registry.sources.find(r=>r.url===revision.requirement.source);
    assert(entry.references.includes(revision.soleReferenceChange));
    entry.references=entry.references.filter(r=>r!==revision.soleReferenceChange);
  });
  for(const id of changed.keys())assert.equal(bad.pins.records[id],undefined);
});

test('the reviewed blocker requires its whole ordered tuple and advisory context',()=>{
  const {id,priorPin,proposedPin,index,release,source}=revision.requirement;
  assert.throws(()=>probe(m=>m.reader=m.reader.replace(proposedPin,priorPin)),/requirement binding/);
  const vm=require('node:vm'),window={};
  vm.runInNewContext(src.reader,{window,TextEncoder});
  const rows=src.platform.enterprise.releasesData[release].requirements;
  const read=input=>window.VersionCompassTrace.requirements('enterprise',release,input)[index];
  const binding=read(rows);
  assert.equal(binding.id,id);
  assert.match(binding.row[1],/SVD-2026-1007.*10\.4\.0 through 10\.4\.3.*10\.4\.4.*later maintenance releases separately/);
  assert.deepEqual(binding.row.slice(2),['Blocker',source,true]);
  for(let i=0;i<5;i++){
    const altered=structuredClone(rows);
    altered[index][i]=i===4?false:'different';
    assert.equal(read(altered).row,null);
  }
});

test('the same reader rejects later metadata drift without discarding undated provenance',()=>{
  const vm=require('node:vm'),window={VersionCompassSources:structuredClone(src.registry)};
  vm.runInNewContext(render(src.reader,current.pins),{window,TextEncoder});
  const registry=window.VersionCompassSources;
  const advisory=revision.requirement.source;
  for(const entry of revision.technical){
    const {release,index,id}=entry;
    const row=src.platform.enterprise.releasesData[release].technicalChanges[index];
    const state={product:'platform',platform:'enterprise',from:'8.1',to:release};
    const read=()=>window.VersionCompassTrace.resolve(src.platform,state,'enterprise',release,row,row);
    const proof=read();
    assert.equal(proof.id,id);assert.equal(proof.status,'undated');
    assert.equal(proof.originalDate,null);assert.equal(proof.clearance,false);
    assert.equal(proof.sources.length,index===4?2:1);
    assert.equal(proof.sources[0].url,row.source);
    const source=proof.sources.find(s=>s.url===advisory);
    assert.equal(source.role,index===4?'supporting':'primary');
    const entryInRegister=registry.sources.find(r=>r.url===advisory);
    const n=entryInRegister.references.length;
    entryInRegister.references.push('synthetic citation');
    assert.equal(read().id,null);
    entryInRegister.references.length=n;
    assert.equal(read().id,id);
  }
});

test('the reviewed source assignment changes affect twelve exact records without changing claims',()=>{
  assert.equal(assignments.size,12);
  assert.equal(current.report.assignments,'64b69619c698d733ae3ad65618f7d36489c0e12a2a9778d159d0b40026ca152f');
  // The revised ITSI row must lose its pin without changing the twelve assignments.
  const heldId='technical-77b48e4e76fce14e3321b6ea2245fd358ccf25f9bf21d1d0a8cb7528cd1c2370';
  assert(src.baseline.records[heldId]&&!assignments.has(heldId)&&!changed.has(heldId));
  const row=src.products.productTracks.itsi.releasesData['5.0'].technicalChanges[1];
  assert.equal(row.component,'Related apps and add-ons');
  assert.match(row.to,/Documented compatibility.*exact patch/);
  assert.match(row.action,/Cloud Connect 1\.1\.0.*5\.0 and 5\.0\.1.*Verify 5\.0\.2 and 5\.0\.3 separately/);
  assert.equal(current.report.observed,192);
  assert.equal(current.report.retained,189);
  assert.deepEqual(current.report.held,[
    {id:heldId,reason:'evidence-change'},
    {id:'technical-c40095e5f66213c7c9ffc4eaba8e1eace65d6ab183f4b7cea9b9f088f071e523',reason:'evidence-change'},
    {id:'technical-ea57e08e1a014bcff2a7f871048d58ed0322d250a4ed2057ef1700edceb96531',reason:'evidence-change'}
  ]);
  for(const h of current.report.held)assert(!Object.hasOwn(current.pins.records,h.id));
  for(const [id,r] of assignments){
    assert(!changed.has(id));
    assert.equal(src.baseline.records[id].default,r.priorPin);
    assert.notEqual(r.priorPin,r.proposedPin);
    assert.deepEqual(current.pins.records[id],{default:r.proposedPin});
  }
  for(const mutate of [
    m=>delete m.assignments,
    m=>m.assignments.rows.pop(),
    m=>m.assignments.rows[0].priorPin=m.assignments.rows[0].proposedPin,
    m=>m.assignments.publicationAllowed=true
  ])assert.throws(()=>probe(mutate),/Independent review required/);
  const r=src.assignments.rows[0];
  const read=m=>m.platform[r.track].releasesData[r.release].technicalChanges;
  for(const mutate of [
    m=>read(m)[r.index].action='Changed after review',
    m=>read(m)[r.index].verified='2026-12-29',
    m=>read(m).push(read(m).shift()),
    m=>delete m.registry.health.entries[read(m)[r.index].source]
  ]){
    const result=probe(mutate);
    assert.equal(result.pins.records[r.id],undefined);
    assert(result.report.held.some(x=>x.id===r.id&&x.reason==='evidence-change'));
  }
});
