'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {graph,hash,prepare,packets,trusted}=require('../scripts/lib/source-health.cjs');
const g=graph(), c=g.claims.find(x=>x.scope==='release-guide.universal-forwarder');
const catalog=g.claims.find(x=>x.family==='exact-release-catalog'),order=g.claims.find(x=>x.family==='exact-ordering-and-backport');
test('supplementary sections stay scoped to the intended release family',()=>{
  const server=['exactEnterprise10605Server','exactEnterprise10611Server','exactEnterprise10625Server'];
  const common=['exact94','exact104','exactUF'];
  assert.deepEqual(catalog.sources.map(s=>s.id),[...common,...server,'ufOutputs10605','ufOutputs10611']);
  assert.deepEqual(order.sources.map(s=>s.id),[...common,'exactSecurity',...server]);
  assert.equal(catalog.detail.items.length,5);assert.equal(order.detail.items.length,2);
  assert.deepEqual(c.sources.map(s=>s.id),['upgrade106','receiver','os106','cloud107','ack','upgrade100','upgrade102','upgrade104','os','cloud','renewal']);
  assert.deepEqual([g.claims.filter(x=>x.detail).length,g.claims.flatMap(x=>x.holds).length,g.claims.flatMap(x=>x.alternatives).length],[3,8,2]);
  assert.deepEqual(trusted(),[]);
});
test('eleven synthetic positive pairs cannot close the omitted welcome section',()=>{
  const at=n=>'2026-12-22T16:00:0'+n+'Z';
  const pairs=c.sources.map(s=>{
    const doc={key:c.key,binding:c.binding,sourceId:s.id,url:s.url,section:s.section,verdict:'approve',
      reason:'Synthetic test for this captured section only',documentDigest:hash(s.url),assessed:true,http:200};
    const owner={...doc,role:c.owner,person:'test-owner',observedAt:at(0),at:at(1),evidence:hash([s.url,1])};
    return {owner,audit:{...doc,role:c.reviewers[0],person:'test-auditor',observedAt:at(2),at:at(3),agreesWith:hash(owner),evidence:hash([s.url,2])}};
  });
  const p=prepare(g,[],Date.parse(at(5)),pairs),a=p.assignments.find(x=>x.key===c.key);
  assert.equal(a.states.filter(x=>x.accepted).length,11);
  assert(!a.ready && !p.prepared.includes(c.key));
  const h=packets(p).held.find(x=>x.key===c.key);
  assert.deepEqual(h.unresolved.map(x=>x.id),['uf106Ack']);
  assert.equal(c.alternatives.length,0);assert.equal(h.action,'withhold-recommendation');
});
test('public source listings and catalog do not advertise the historical UF package comparison',()=>{
  const raw=JSON.parse(fs.readFileSync('content/datasets/guidance.json'));
  assert.match(require('../docs/audits/uf-defaults-history.json').sources.ufOutputs10605.title,/86587d4e3b27/);
  assert.deepEqual(raw,JSON.parse(fs.readFileSync('dist/content-bundle.json')).globals.SPLUNK_DATA.guidance);
  for(const file of ['content-bundle.json','content-catalog.json','guidance-data.js','source-register.js']){
    const text=fs.readFileSync('dist/'+file,'utf8');
    assert(!text.includes('checksum-verified Universal Forwarder') && !text.includes('checksum-verified packaged specification'),file);
    assert(!/Universal Forwarder 10\.6\.(?:0\.5|1\.1) outputs\.conf default \(Linux AMD64 build/i.test(text),file);
    if(file!=='content-catalog.json')for(const v of ['10.6.0.5','10.6.1.1'])assert(text.includes('Splunk '+v+' outputs.conf specification'),file);
  }
});
