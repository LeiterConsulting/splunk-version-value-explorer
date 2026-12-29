'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const routes=require('../tools/export-verification/routes.json');
const contract=import('../tools/export-verification/snapshot-check.mjs');
const started=Date.parse('2026-12-29T23:59:55Z'),loaded=started+500;
const origin='http://127.0.0.1:4173/';
function fixture(id,theme='default'){
  const route=routes.find(r=>r.id===id);
  const entry=new URL(origin+'?'+route.query);
  const q=entry.searchParams;
  if(theme==='cisco')q.append('theme','cisco');
  const controls={component:q.get('component')||'enterprise',from:q.get('from'),to:q.get('to'),asOf:q.get('asOf')||'2026-12-29'};
  const hook=origin+'?view=exact-releases&component='+controls.component+'&from='+controls.from+'&to='+controls.to+
    '&asOf='+controls.asOf+(theme==='cisco'?'&theme=cisco':'')+entry.hash;
  return {route,theme,started,loaded,controls,hook,location:entry.href};
}
test('All Exact Release routes retain endpoints, component, theme and UTC evidence date',async()=>{
  const {exactSnapshotTarget}=await contract;
  let n=0,differences=0;
  for(const r of routes.filter(r=>r.id.startsWith('exact-')&&!r.invalid&&!r.exportsBlocked))
    for(const theme of ['default','cisco']){
      const f=fixture(r.id,theme);
      assert.equal(exactSnapshotTarget(f),f.hook);
      if(f.hook!==f.location)differences++;
      n++;
    }
  assert.deepEqual([n,differences],[20,18]);
  assert.equal(exactSnapshotTarget(fixture('exact-conflict','cisco')),
    origin+'?view=exact-releases&component=enterprise&from=9.4.0&to=10.4.0&asOf=2026-11-02&theme=cisco#exact-results');
});
test('Reject wrong or missing selections, host, theme, fragments, private text and ambiguous dates',async()=>{
  const {exactSnapshotTarget}=await contract;
  const f=fixture('exact-uf-106-default','cisco');
  for(const [key,v]of Object.entries({component:'enterprise',from:'10.6.0.4',to:'10.6.1.0',asOf:'2026-12-28'})){
    const controls={...f.controls,[key]:v},hook=f.hook.replace(f.controls[key],v);
    for(const edit of [{controls},{hook},{controls,hook}])assert.throws(()=>exactSnapshotTarget({...f,...edit}));
  }
  for(const hook of [f.location,f.hook.replace('&theme=cisco',''),f.hook+'#private',f.hook+'&q=private',
    f.hook.replace('127.0.0.1','example.invalid'),f.hook+'&asOf=2026-12-28'])
    assert.throws(()=>exactSnapshotTarget({...f,hook}));
  assert.throws(()=>exactSnapshotTarget({...f,loaded:f.loaded+6000}),/Date changed/);
  assert.throws(()=>exactSnapshotTarget({...f,location:f.location+'&q=private'}));
  assert.throws(()=>exactSnapshotTarget({...f,route:{...f.route,query:f.route.query+'&from=10.6.1.1'}}));
});
