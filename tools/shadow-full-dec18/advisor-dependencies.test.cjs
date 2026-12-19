const {test}=require('node:test'), assert=require('node:assert/strict'), {createHash}=require('node:crypto');
const {plan}=require('./plan.cjs'),{inspect}=require('./checkpoint.cjs');
const reg=require('../../content/automation-coverage.json'), qs=require('../../tools/export-verification/owner-questions.json'), rs=require('../../tools/export-verification/routes.json');
const pins=require('../../content/advisor-admission.json').goals, sources=require('../../content/datasets/guidance.json').sources;
const ref='62a353a5c0f61e5cb5e72138f09f91685a526c5e', hash=x=>createHash('sha256').update(x).digest('hex');
const out=()=>plan(reg,qs,rs,{pins,sources});
test('real admission inputs add 12 omitted bindings but no claim evidence',()=>{
 const a=out(), orig=plan(reg,qs,rs);
 assert.equal(a.sections.length,42); assert.deepEqual(a.sections,orig.sections);
 assert.equal(a.admissionDependencies.length,12);
 assert.equal(a.admissionDependencies.filter(x=>x.scope==='advisor.itsi-versions').length,1);
 const url=sources.aiSaiaAbout240.url;
 const f=a.fetches.find(x=>x.url===url);
 assert(f);assert(f.admissionConsumers.some(x=>x.scope==='advisor.itsi-versions'));
 assert(!f.consumers.some(x=>x.scope==='advisor.itsi-versions'));
 assert.equal(new Set(a.fetches.map(f=>f.url)).size,a.fetches.length);
 assert.equal(a.reviewCredit,0); assert.equal(a.publicationAllowed,false);
});
test('refuses missing, mismatched, or off-registry pin URLs',()=>{
 const clean=structuredClone(sources);
 delete clean.aiSaiaAbout240;assert.throws(()=>plan(reg,qs,rs,{pins,sources:clean}),/Missing approved source/);
 assert.throws(()=>plan(reg,qs,rs,{pins,sources:{...sources,aiSaiaAbout:{...sources.aiSaiaAbout,url:sources.aiSaiaAbout.url+'/other'}}}),/URL mismatch/);
 assert.throws(()=>plan(reg,qs,rs,{pins,sources:{...sources,aiSaiaAbout240:{...sources.aiSaiaAbout240,url:'https://example.test/no'}}}),/Unsupported source/);
});
test('missing official 2.4.0 page blocks only its dependent scope; no certification even if captured',()=>{
 const x=out(), body=Buffer.from('synthetic valid nonempty body only'), digest=hash(body);
 const seal={basis:{commit:ref},...x}, planDigest=hash(JSON.stringify(seal)), plan={...seal,planDigest};
 const startedAt='2026-12-19T15:00:00Z', observedAt='2026-12-19T15:00:20Z', cutoff='2026-12-19T15:00:10Z';
 const attempt={base:ref,runId:'fixture',runAttempt:'1',commit:ref,startedAt};
 const target=sources.aiSaiaAbout240.url;
 const replay=unavailable=>{
   const checkpoint={schema:1,attempt,planDigest,rows:plan.fetches.map(r=>r.url===target&&unavailable?
    {url:r.url,status:'unavailable',reason:'403',observedAt:startedAt}:{url:r.url,status:'received',digest,observedAt:startedAt})};
   return inspect({plan,attempt,checkpoint,checkpointDigest:hash(JSON.stringify(checkpoint)),observedAt,cutoff,readBody:()=>body});
 };
 const failed=replay(true), healthy=replay(false);
 const expected=plan.fetches.find(r=>r.url===target);
 assert.deepEqual(failed.dispositions.filter(x=>x.state==='deferred').map(x=>x.scope).sort(),[...new Set([...expected.consumers,...expected.supplementalConsumers,...expected.admissionConsumers].map(x=>x.scope))].sort());
 const itsi=failed.dispositions.find(x=>x.scope==='advisor.itsi-versions');
 assert(itsi.gaps[0].admissionPins.includes('source-aiSaiaAbout240')); assert.equal(itsi.gaps[0].primary,false);
 assert(healthy.dispositions.every(x=>x.state==='collected')); assert.equal(healthy.reviewCredit,0); assert.equal(healthy.publicationAllowed,false);
});
