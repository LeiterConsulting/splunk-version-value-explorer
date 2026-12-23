'use strict';
// Two disjoint inputs. No decision, even a simulated one, can attach to a live observation.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {prepare,packets,hash}=require('./source-health.cjs');
const items=require('./plan.json');
const record=JSON.parse(fs.readFileSync(0,'utf8'));
const iso=n=>new Date(n*1000).toISOString().replace('.000Z','Z');
function probe(key,url){
  return {key,scope:key,family:key,part:key,risk:'decision',owner:'fixture-owner',reviewers:['fixture-reviewer'],
    binding:hash([key,url]),reviewBy:null,windows:{sourceCheckDays:1,claimAssessmentDays:1},
    holds:[],sources:[{id:key,section:'probe only',url}],alternatives:[]};
}
const graph={registry:'trial-probes',locations:[],claims:items.map(s=>probe('probe-'+s.i,s.url))};
const states={'unconfirmed-missing':'unverified',upstream:'unreachable',transport:'unreachable',
  tls:'invalid',challenge:'invalid',oversize:'incomplete','wrong-type':'invalid'};
assert.equal(record.rows.length,items.length);
const observed=record.rows.map((r,j)=>{
  assert.equal(r.i,items[j].i);
  return {url:items[j].url,at:iso(r.at),outcome:r.markers?.includes(false)?'changed':states[r.status]||r.status,digest:r.body};
});
const real=packets(prepare(graph,observed,Date.now(),[]));
assert.equal(real.prepared.length,0);
assert.equal(real.held.length,12);
assert(real.held.every(h=>h.evidence.every(s=>!s.accepted&&!s.confirmedBroken)));
assert.equal(real.reviewCredit,0);
assert.equal(real.publicationAllowed,false);

// No fetches. A and B share a provider. A and C share a scope. Only A has a candidate alternative.
const base=Math.floor(Date.now()/1000)-600;
const t=n=>iso(base+n);
const a=probe('a','https://help.example.org/a'), b=probe('b','https://help.example.org/b');
const c=probe('c','https://other.example.org/c');
c.scope=a.scope;
const alt={sourceId:'a',url:'https://archive.example.org/a',section:'one build only'};
a.alternatives.push(alt);
const fixture={registry:'synthetic',claims:[a,b,c],locations:[]};
function pair(claim,verdict,n=0,s=claim.sources[0]){
  const common={key:claim.key,binding:claim.binding,sourceId:s.sourceId||s.id,url:s.url,section:s.section,
    verdict,reason:'Synthetic test',http:200,assessed:true,documentDigest:hash(s.url)};
  const owner={...common,role:claim.owner,person:'fixture-a',at:t(n+1),observedAt:t(n),evidence:hash([claim.key,'a',n])};
  const audit={...common,role:claim.reviewers[0],person:'fixture-b',at:t(n+4),observedAt:t(n+3),
    evidence:hash([claim.key,'b',n]),agreesWith:hash(owner)};
  return {owner,audit};
}
const baseline=[a,b,c].map(x=>pair(x,'approve'));
const down=[a,b].map(x=>({url:x.sources[0].url,outcome:'denied',at:t(10)}));
function run(rows,extra=[],n=90){
  const result=packets(prepare(fixture,rows,(base+n)*1000,[...baseline,...extra]));
  assert.equal(result.reviewCredit,0);
  assert.equal(result.publicationAllowed,false);
  return result;
}
const ids=result=>result.prepared.map(x=>x.key);
const normal=run([]), one=run(down.slice(0,1)), outage=run(down);
assert.deepEqual(ids(normal),['a','b','c']);
assert.deepEqual(ids(one),['b','c']);
assert.deepEqual(ids(outage),['c']);
assert.equal(normal.prepared[2].id,outage.prepared[0].id);
const suggestion={url:alt.url,at:t(12),outcome:'received',digest:hash(alt.url)};
const approved=pair(a,'approve',20,alt);
assert.deepEqual(ids(run([...down,suggestion])),['c']);
const self=structuredClone(approved);
self.audit.person=self.owner.person;
assert.throws(()=>run(down,[self]),/Independent/);
assert.deepEqual(ids(run([...down,suggestion],[approved])),['a','c']);
assert.deepEqual(ids(run(down,[approved],86500)),[]);
assert.deepEqual(ids(run(down,[approved,{...pair(a,'restored',50)}])),['a','c']);
assert.equal(run(down,[approved,pair(a,'restored',50)]).prepared[0].evidence[0].state,'approved');
for(const [verdict,action] of [['conflict','hold-conflict'],['obsolete','withdraw']]){
  const r=run(down,[pair(a,verdict,15),approved]);
  assert.deepEqual(ids(r),['c']);
  assert.equal(r.held[0].action,action);
}
console.log(JSON.stringify({fixture:'pass',held:real.held.length,prepared:real.prepared.length,
  probes:real.held.map(h=>({id:h.key,state:h.evidence[0].state}))}));
