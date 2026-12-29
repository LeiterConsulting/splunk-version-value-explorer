'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {graph,prepare}=require('../scripts/lib/source-health.cjs');
const {observe}=require('../scripts/lib/source-observation.cjs');
const {collect,locations,evaluate,bindings}=require('../scripts/cycle-observations.cjs');
const {createHash}=require('node:crypto');
const g=graph(),byURL=locations(g);
const sha=b=>createHash('sha256').update(b).digest('hex');
const at='2026-12-26T02:32:12Z',now=Date.parse('2026-12-26T04:30:00Z');
const html=body=>Buffer.from('<html><main>'+body+'</main></html>');
const probe=(u,b)=>observe(u,at,{body:b,status:200,complete:true,finalUrl:u,contentType:'text/html'});
const [move]=g.locations;
function states(list,asOf=now,deferred=[]){
  return prepare(g,list,asOf,[],deferred).assignments.flatMap(x=>x.states).filter(s=>s.url===move.original);
}
test('paired route checks have separate clocks and preserve direct failures',()=>{
 const destination={url:move.checked,at,outcome:'received',digest:sha('document')};
 const later={...destination,at:'2026-12-26T02:32:15Z'};
 const direct={url:move.original,at,outcome:'redirect',verifiedTarget:move.checked};
 const checked=states([direct,later]);
 assert.equal(checked.length,5);
 assert(checked.every(s=>s.route.confirmed && s.checkedAt===later.at && s.route.originalAt===at && !s.accepted));
 for(const bad of [[direct],[destination],[{...direct,verifiedTarget:undefined},later],
   [{...direct,verifiedTarget:move.original},later],[{...direct,outcome:'denied'},later],
   [direct,{...later,outcome:'incomplete'}]]){
   assert(states(bad).every(s=>!s.route.confirmed && !s.accepted && !s.confirmedBroken));
 }
 const clock=Date.parse(at)+86400000;
 assert(states([direct,later],clock-1).every(s=>s.route.confirmed));
 assert.equal(states([direct,later],clock).filter(s=>s.route.confirmed).length,4);
 assert.equal(states([{...direct,at:later.at},destination],clock).filter(s=>s.route.confirmed).length,4);
 assert(states([direct,later],clock+13*86400000).every(s=>!s.route.confirmed));
});
test('deferred documents have no new observation, failed records never disappear',()=>{
 const events=[...byURL.keys()].map(url=>({url,at,body:sha(''),size:0,error:'provider-deferred'}));
 const records=collect(events,g,()=>assert.fail('a deferred page has no body'));
 // Five additional physical documents are bound to the UF guide. The
 // 10.4 upgrade guide and the five specification documents were already in use.
 assert.equal(events.length,107);assert.equal(records.deferrals.length,110);assert.equal(records.observations.length,0);
 const plan=evaluate(g,records,now);
 assert.equal(plan.held.length,101);assert.equal(plan.prepared.length,0);
 for(const r of plan.held.flatMap(x=>x.evidence)){
  assert.equal(r.deferredAt,at);assert(r.checkedAt===null||r.checkedAt<at);
  assert(!r.confirmedBroken && !r.accepted);
 }
 assert.throws(()=>collect([...events.slice(1),events[1]],g,()=>{}));
 assert.throws(()=>collect([{...events[0],status:200},...events.slice(1)],g,()=>{}));
 assert.throws(()=>evaluate(g,{...records,deferrals:[...records.deferrals,records.deferrals[0]]},now));
});
test('fragment checks require one active exact heading with body material',()=>{
 const headings=require('../scripts/location-headings.json');
 assert.deepEqual(new Set([...byURL.values()].flatMap(x=>[...x]).filter(x=>x.includes('#'))),new Set(Object.keys(headings)));
 const [url,title]=Object.entries(headings)[0],id=url.split('#')[1];
 const anchor='<h2 id="'+id+'">'+title+'</h2>',section=anchor+'<p>Witness</p>';
 const valid=probe(url,html(section));
 assert.equal(valid.outcome,'received');assert.equal(valid.proof.credit,0);
 for(const bad of [anchor,section+section,section.replace(title,'Other topic'),section.replace(id,'other'),
   '<template>'+section+'</template>',anchor+'<p style="display:none">Word</p>',
   '<div aria-hidden="true">'+section+'</div>',anchor+'<h2>Other</h2><p>other section</p>']){
   assert.equal(probe(url,html(bad)).outcome,'incomplete');
 }
 for(const bad of ['', '<script>hidden</script>', '<!--left blank-->']){
   assert.equal(probe(url.split('#')[0],html(bad)).outcome,'incomplete');
 }
});
test('all itemized dependencies fail closed on bare HTML, independent of order',()=>{
 const modified=structuredClone(g);modified.claims.reverse();locations(modified);
 const claims=g.claims.flatMap(c=>c.sources.filter(s=>/issue rows\b/i.test(s.section)));
 assert.equal(claims.length,6);
 for(const s of claims)assert.equal(probe(s.url,html('<article>ISSUE-123</article>')).outcome,'incomplete');
 const wrong=structuredClone(g);
 wrong.claims.find(c=>c.sources.some(s=>s.url===claims[0].url)).sources[0].section='unknown';
 assert.throws(()=>locations(wrong));
});
test('evidence identity changes only for the dependent assignments, even at the same time',()=>{
 const url=[...byURL.keys()].find(u=>u.endsWith('welcome-to-splunk-enterprise-10.6'));
 const proof=text=>{
  const b=html(text);
  const input=[...byURL.keys()].map(u=>u===url?{url,at,body:sha(b),size:b.length,status:200,complete:true,contentType:'text/html'}:
     {url:u,at,body:sha(''),size:0,error:'timeout'});
  const found=collect(input,g,()=>b);
  return bindings(g,input,found,evaluate(g,found,now));
 };
 const a=proof('First'),b=proof('Second');
 const touched=g.claims.filter(c=>c.sources.some(s=>s.url===url)).map(x=>x.key).sort();
 assert(touched.length>0 && touched.length<101);
 assert.deepEqual(Object.keys(a).filter(k=>a[k].identity!==b[k].identity).sort(),touched);
 for(const k of touched){assert.equal(a[k].packet,b[k].packet);assert.equal(a[k].credit,0)}
});
