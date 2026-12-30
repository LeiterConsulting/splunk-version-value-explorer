'use strict';
// A single comparison for the unchanged SOAR reader. No rolling TTL.
const assert=require('node:assert/strict');
const archive='docs/audits/soar-integration-346.json';
const files=[archive,'scripts/lib/soar-renewal.cjs','tests/soar-renewal.test.cjs'];
const reviewedTests=['tests/export-evidence.test.cjs','tests/stage2-review.test.cjs','tests/soar-review.test.cjs','tests/rc2-review.test.cjs'];
function validate(s,prior,v1,v2,{bytes,sha,digest,time}){
  const raw=bytes(archive);
  assert.equal(sha(raw),'1a0520a843b6d81df72de90e5b1aefb564e37d4a54ba8b5ad6f70ba5ade239a7');
  const {scope:original,audit}=JSON.parse(raw);
  assert.equal(digest(original),audit.scopeSHA256);
  const {renewal:r,controls,gateTemplateSHA256,preparedAt,expiresAt,...rest}=s;
  // Preserve historical bindings, reader, answers, application and report inputs.
  assert.deepEqual({...original,controls,gateTemplateSHA256,preparedAt,expiresAt},
    {...rest,controls,gateTemplateSHA256,preparedAt,expiresAt});
  for(const [f,h] of Object.entries(original.controls))if(!reviewedTests.includes(f))assert.equal(controls[f],h,f);
  assert.deepEqual([r.inheritedExpiresAt,original.expiresAt,prior.expiresAt,v2.expiresAt,v1.expiresAt],
    Array(5).fill('2026-12-30T14:18:51Z'));
  assert(time(original.expiresAt)<time(audit.checkedAt)&&time(audit.checkedAt)<time(r.ownerAt));
  assert(time(r.ownerAt)<=time(r.formalAt)&&time(r.formalAt)<=time(preparedAt));
  assert.deepEqual([r.qualified,r.contextOnly,r.reviewCredit,r.transfer],[{S1:2,C6:5},4,0,false]);
  assert.equal(r.packet,'7b92d2f506a9ad153e1565dcd43b9cf4e8eb4210f866d6cf7311e3347fa16aa7');
  assert.equal(r.owner,'889db64a8cd70b3d4a03cdce9f0272f878d3543fdc8db29e12b4d4533c3a7483');
  assert.equal(r.formal,'4f27b02fbdd736467b3c873f38298784b65b40bd18bb96011cde6266fccb835c');
  assert.equal(r.pairs,'79ecb876a17a623a220d75810d1a403ae5245ffcc4d719b2d3250c17891169ee');
  assert.equal(r.comparisons,'07c01c3aca2db083876201857ff496ecfc1e70a055c9b74800ff3a0bf5d1957f');
  assert.equal(r.evidenceAudit,'7fa0556222c084c69c4b52c9a5ded56442c936b7f2c0795199d52462a3cef526');
  const docs=r.documents,uses=docs.flatMap(d=>d.uses);
  assert.equal(docs.length,55);
  for(const key of ['transport','receipt','intent'])assert.equal(new Set(docs.map(d=>d[key])).size,55);
  assert.equal(uses.length,111);
  assert.equal(new Set(uses.map(u=>u.stage+'/'+u.role)).size,111);
  assert.equal(new Set(uses.map(u=>u.urlSHA256)).size,57);
  const identity=(stage,role,url,previous)=>JSON.stringify([stage,role,url,previous]);
  const historical=[
    ...v1.evidence.map(e=>identity('stage1',e.key,e.urlSHA256,e.sha256)),
    ...v2.evidence.flatMap(e=>e.roles.map(role=>identity('stage2',role,e.urlSHA256,e.sha256))),
    ...Object.entries(prior.bindings).flatMap(([code,b])=>b.uses.map(u=>identity('qualified',code+'/'+u.id,u.urlSHA256,u.body)))];
  assert.deepEqual(uses.map(u=>identity(u.stage,u.role,u.urlSHA256,u.previous)).sort(),historical.sort());
  for(const d of docs){
    assert(d.uses.length&&time(v1.observationsExpireAt)<time(d.started)&&time(d.started)<=time(d.at));
    assert(time(d.at)<=time(r.evidenceAt)&&time(r.evidenceAt)<=time(preparedAt));
    for(const field of [d.body,d.receipt,d.intent,d.transport])assert.match(field,/^[0-9a-f]{64}$/);
  }
  // Bind each transport to the reviewed body, section, fragment, comparison method and both receipts.
  assert.equal(digest(docs),'67b6defca7036788d309073fcc513e690b1c358e3d046b6b1b5ab4d3715824a9');
  const preceding=Object.values(prior.bindings).flatMap(b=>b.uses);
  const day=86400000;
  const end=Math.min(time(v2.packetExpiresAt),time(v2.observationsExpireAt),time(s.localExpiresAt),
    ...preceding.map(u=>Math.min(time(u.until),time(u.started)+day)),...docs.map(d=>time(d.started)+day));
  assert.equal(time(expiresAt),end);
  assert(time(preparedAt)<end);
}
module.exports={files,validate};
