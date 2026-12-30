'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {graph,prepare,packets,hash}=require('../scripts/lib/source-health.cjs');
const hf='release-guide.heavy-forwarder',region='cloud-environment.regions',services='cloud-environment.product-services';
const current=graph(),clock=Date.parse('2026-12-22T15:30:00Z');
const read=fs.readFileSync;
const input=dataset=>'content/datasets/'+dataset+'.json';
const find=(g,scope)=>g.claims.find(c=>c.scope===scope);
const azure=d=>d.records.find(r=>r.id==='federation-azure');

// Substitute one dataset only in this test process. Exercise the production
// graph and preparation code without writing a dataset or a decision.
function change(scope,edit){
  const file=input(find(current,scope).dataset),data=JSON.parse(read(file));
  edit(data);
  fs.readFileSync=function(path,...rest){return path===file?JSON.stringify(data):read.call(this,path,...rest)};
  try{return graph()}finally{fs.readFileSync=read}
}
function delta(g,expected){
  const fields=c=>{const {payload,binding,...rest}=c;return rest};
  assert.deepEqual(g.claims.map(fields),current.claims.map(fields));
  const changed=g.claims.filter((c,i)=>c.binding!==current.claims[i].binding);
  assert.deepEqual(changed.map(c=>c.scope),expected);
  const ids=x=>packets(prepare(x,[],clock,[])).held,prior=ids(current);
  assert.deepEqual(ids(g).filter((p,i)=>p.id!==prior[i].id).map(p=>p.key),changed.map(c=>c.key));
}

test('HF sender support and its 10.7 citation are bound separately from Universal Forwarder decisions',()=>{
  for(const line of ['9.4','10.0','10.2','10.4','10.6']){
    delta(change(hf,d=>d.claimSources['lifecycle.hf-cloud'].fullSupportUntil[line]='2027-01-01'),[hf]);
  }
  for(const edit of [d=>d.hfComponents.reverse(),d=>d.releases.reverse(),d=>d.cloud107ForwarderLines.pop(),
    d=>d.sources.cloud107.section+=' changed',d=>d.sources.cloud107.reviewed='2026-11-17'])delta(change(hf,edit),[hf]);
  assert.throws(()=>change(hf,d=>d.sources.cloud107.url+='#wrong'));
  assert.throws(()=>change(hf,d=>d.claimSources['lifecycle.hf-cloud'].src='cloud'));
  assert.throws(()=>change(hf,d=>delete d.claimSources['lifecycle.hf-cloud'].fullSupportUntil['9.4']));
  assert.throws(()=>change(hf,d=>d.claimSources['lifecycle.hf-cloud'].fullSupportUntil['9.4']='2026-02-30'));
});

test('regional availability binds its applicability rows, historical check and exact supplemental citations',()=>{
  for(const edit of [d=>azure(d).detail+=' changed',d=>azure(d).checked='2026-11-01',
    d=>azure(d).claims[0].text+=' changed',d=>azure(d).claims[1].text+=' changed',
    d=>azure(d).claims[2].text+=' changed',d=>azure(d).regions.pop(),d=>azure(d).authorization='documented',
    d=>d.records.find(r=>r.id==='victoria-aws-israel').scope+=' changed'])delta(change(region,edit),[region,services]);
  for(const id of ['service','federationService108','federationNotes108','service107Israel','changes107Israel','awsIsrael']){
    for(const field of ['url','scope','checked'])delta(change(region,d=>d.sources[id][field]+=' changed'),[region]);
  }
  delta(change(region,d=>d.regions.reverse()),[region]);
  delta(change(region,d=>d.records.find(r=>r.id==='s3-azure').detail+=' changed'),[services]);
  delta(change(region,d=>d.records.reverse()),[services]);
  assert.throws(()=>change(region,d=>d.records.push(azure(d))),/Expected one regional record/);
  assert.throws(()=>change(region,d=>delete d.sources.federationNotes108),/Missing regional evidence/);
  assert.throws(()=>change(region,d=>azure(d).claims[0].source='federationNotes108'));
});

test('old pointer-only approvals are quarantined even with fresh matching observations',()=>{
  for(const scope of [hf,region]){
    const old=structuredClone(current),c=find(old,scope);
    const {binding,alternatives,holds,...base}=c;
    base.payload=hash(JSON.parse(read(input(c.dataset)))[c.pointer.slice(1)]);
    c.payload=base.payload;c.binding=hash({base,alternatives,holds});
    assert.notEqual(c.binding,binding);
    const pairs=c.sources.map(s=>{
      const header={key:c.key,binding:c.binding,sourceId:s.id,url:s.url,section:s.section,verdict:'approve',
        observedAt:'2026-12-22T15:00:00Z',http:200,documentDigest:hash(s.url),assessed:true,reason:'Synthetic fixture only'};
      const owner={...header,role:c.owner,person:'test-owner',at:'2026-12-22T15:01:00Z',evidence:hash(['owner',s.id])};
      return {owner,audit:{...header,role:c.reviewers[0],person:'test-audit',at:'2026-12-22T15:02:00Z',
        evidence:hash(['audit',s.id]),agreesWith:hash(owner)}};
    });
    const rows=c.sources.map(s=>({url:s.url,outcome:'matched',digest:hash(s.url),at:'2026-12-22T15:03:00Z'}));
    assert.deepEqual(prepare(old,rows,clock,pairs).prepared,[c.key]);
    const plan=prepare(current,rows,clock,pairs);
    assert.deepEqual(plan.prepared,[]);
    assert.deepEqual(plan.quarantined,pairs.map(p=>({proof:hash(p),reason:'superseded-binding'})));
    assert.equal(plan.publicationAllowed,false);
    assert.equal(plan.reviewCredit,0);
  }
});
