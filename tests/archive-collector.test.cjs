'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {observe}=require('../scripts/lib/source-observation.cjs');
const {graph,prepare,packets,hash}=require('../scripts/lib/source-health.cjs');
const g=graph(), [one,two]=g.claims.filter(c=>c.alternatives.length);
const url=one.alternatives[0].url,src=one.sources[0].url;
const t=n=>new Date(Date.parse('2026-12-22T15:00:00Z')+n*1000).toISOString().replace('.000Z','Z');
const labels=(v,b)=>['windows/-windows-x64.msi','linux/-linux-amd64.tgz','linux/-linux-amd64.deb',
 'linux/.x86_64.rpm','osx/-darwin-arm64.dmg','osx/-darwin-arm64.tgz'].map(slot=>{
  const [os,end]=slot.split('/'),name='splunk-'+v+'-'+b+end;
  return '<a data-filename="'+name+'" data-link="https://download.splunk.com/products/splunk/releases/'+v+'/'+os+'/'+name+'"></a>';
});
const first=labels('10.6.2.5','b07ce3b48d58'),second=labels('10.6.1.1','b2ae2962645c');
const page=(rows=first)=>'<html><head><title>Splunk Enterprise Previous Releases | Splunk</title></head><body>'+[...rows,...second].join('')+'</body></html>';
const read=(text,options={})=>observe(url,t(2),{body:Buffer.from(text),finalUrl:url,contentType:'text/html',complete:true,status:200,...options});
function review(c,receipt){
 const s=c.alternatives[0],a={key:c.key,binding:c.binding,sourceId:s.sourceId,url,section:s.section,verdict:'approve',reason:'Test only',documentDigest:receipt.digest,assessed:true,http:200};
 const owner={...a,role:c.owner,person:'Test owner',observedAt:t(2),at:t(3),evidence:hash([1,c.key])};
 return {owner,audit:{...a,role:c.reviewers[0],person:'Test audit',observedAt:t(4),at:t(5),evidence:hash([2,c.key]),agreesWith:hash(owner)}};
}
test('no generic fallback, embedded script, unrelated template, redirect, login or truncated archive',()=>{
 for(const text of [page().replace('Enterprise','Other').replace('<body>','<body><main></main>'),page().slice(0,-8),page().replace('<body>','<body><script>').replace('</body>','</script></body>')])
  assert.equal(read(text).outcome,'incomplete');
 for(const [options,outcome] of [[{complete:false},'incomplete'],[{status:403},'denied'],[{status:429},'rate-limited'],[{finalUrl:src},'redirect'],[{status:404},'unverified'],[{contentType:'application/json'},'invalid']])
  assert.equal(read(page(),options).outcome,outcome);
 assert.equal(observe(src,t(2),{body:Buffer.from(page()),contentType:'text/html',complete:true,status:200,finalUrl:src}).outcome,'incomplete');
});
test('missing, duplicate, conflicting, wrong-host or unpaired label affects only its own version',()=>{
 for (const rows of [first.slice(1),first.concat(first[0]),first.concat(first[0].replaceAll('b07ce3b48d58','aaaaaaaaaaaa')),
   first.concat(first[0].replace('download.splunk.com','example.org')),first.concat(first[0].replace('<a ','<a data-link="" '))]){
   const r=read(page(rows)); assert.deepEqual(r.packages.map(x=>x.eligibleForReview),[false,true]);
   const v=prepare(g,[r],Date.parse(t(10)),[review(one,r),review(two,r)]);
   assert.deepEqual(v.prepared,[two.key]);
 }
});
test('no credit without exact proof and independent decisions, retains an incomplete primary, expiry and evidence drift fail closed',()=>{
 const r=read(page()),primary={url:src,at:t(1),outcome:'incomplete'}, now=Date.parse(t(10));
 const p=packets(prepare(g,[primary,r],now,[]));assert.equal(p.prepared.length,0);assert.equal(p.reviewCredit,0);
 assert.equal(p.held.find(x=>x.key===one.key).evidence[0].candidates[0].eligibleForReview,true);
 const pair=review(one,r),plan=(rs,at=now)=>prepare(g,rs,at,[pair]);
 const out=plan([primary,r]);assert.deepEqual(out.prepared,[one.key]);assert.equal(out.publicationAllowed,false);
 const e=out.assignments.find(x=>x.key===one.key).states[0];assert.equal(e.check,'incomplete');assert.equal(e.state,'alternative');assert(!e.confirmedBroken);
 for(const rows of [[],[{...r,packages:[]}],[{...primary,at:t(6)},r],[{...r,digest:hash('different')}],[{...r,outcome:'changed'}],[{...primary,outcome:'changed'},r]])assert.deepEqual(plan(rows).prepared,[]);
 assert.deepEqual(plan([primary,r],Date.parse(t(86410))).prepared,[]);
});
