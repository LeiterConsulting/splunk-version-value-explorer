'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {inputs,analyze,render}=require('../scripts/lib/technical-evidence.cjs');
const root=path.resolve(__dirname,'..');
const src=inputs(root);
const current=analyze(src);
function probe(change){
  const m=structuredClone(src);
  change(m);
  const next=analyze(m);
  assert.equal(next.report.reviewCredit,0);
  assert.equal(next.report.publicationAllowed,false);
  for(const h of next.report.held)assert(!Object.hasOwn(next.pins.records,h.id));
  for(const [id,r]of Object.entries(next.pins.records))assert.deepEqual(r,src.baseline.records[id]);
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
