const {test} = require('node:test');
const assert = require('node:assert/strict');
const {requestedAssessment, assessmentView} = require('../tools/ripple/lib/exposure.ts');
const rows = [
  {id:'alpha', product:'Appliance A', family:'family-a', verdict:'affected'},
  {id:'beta', product:'Gateway B', family:'family-b', verdict:'not_affected'},
  {id:'gamma', product:'Gateway C', family:'family-b', verdict:'affected', reviewRequired:true}
];
const all={family:'all',filter:'all',query:''};
const select=(url, filter=all, watch=null, records=rows) =>
  assessmentView(records,filter,requestedAssessment(new URLSearchParams(url)),watch);

test('Ripple defaults only when a link has no requested identity',()=>{
  assert.equal(select('').record.id,'alpha');
  assert.equal(select('?assessment=beta').record.id,'beta');
  for (const link of ['?assessment=absent','?assessment=','?assessment=%20','?assessment=alpha&assessment=beta','?assessment=beta&assessment=beta']) {
    const view=select(link);
    assert.equal(view.record,undefined);
    assert.ok(['missing','ambiguous'].includes(view.state));
  }
  const repeated=select('?assessment=alpha',all,null,[...rows, {...rows[0], product:'unrelated'}]);
  assert.equal(repeated.record,undefined);
  assert.equal(repeated.state,'ambiguous');
});

test('Ripple baseline fallback and filtered views never substitute an unrelated assessment',()=>{
  const link='?assessment=beta';
  assert.equal(select(link,all,null,rows.slice(0,1)).state,'missing');
  for(const filter of [{family:'family-a'},{query:'appliance'},{filter:'affected'}]){
    const filtered=select(link,{...all,...filter});
    assert.ok(filtered.rows.length);
    assert.equal(filtered.record,undefined);
    assert.equal(filtered.state,'filtered');
  }
  assert.equal(select(link,all,['alpha']).state,'filtered');
  assert.equal(select(link,all,['beta']).record.id,'beta');
  assert.equal(select(link).record.id,'beta');
});

test('Ripple public results ignore membership while the visible ledger follows it',()=>{
  const scope={...all,query:'Gateway'};
  for (const watch of [[],['alpha'],['beta'],['gamma'],['beta','gamma']]) {
    const view=select('',scope,watch);
    assert.deepEqual(view.publicRows,rows.slice(1));
    assert.deepEqual(view.rows,rows.filter(r=>r.family==='family-b' && watch.includes(r.id)));
    assert.equal(view.record,undefined);
  }
  assert.deepEqual(select('',{...all,filter:'review'},['alpha']).publicRows,[rows[2]]);
});
