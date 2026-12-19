const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {inspect}=require('./checkpoint.cjs');
const plan=require('./roster.json');
const sha=x=>createHash('sha256').update(x).digest('hex');
const body=Buffer.from('synthetic transport fixture only');
const digest=sha(body);
const attempt={base:plan.basis.commit,runId:'fixture-001',runAttempt:'1',commit:'b'.repeat(40),startedAt:'2026-12-18T10:00:00.123456Z'};
const seenAt='2026-12-18T10:01:00Z';
const cutoff='2026-12-18T10:10:00.000000Z';
const checkpoint=(rows)=>({schema:1,attempt:{...attempt},planDigest:plan.planDigest,rows});
const check=(rows=[],options={})=>inspect({plan,attempt,checkpoint:checkpoint(rows),checkpointDigest:sha(JSON.stringify(checkpoint(rows))),observedAt:'2026-12-18T10:05:00Z',cutoff,readBody:()=>body,...options});
const rows=plan.fetches.map(({url})=>({url,status:'received',digest,observedAt:seenAt}));
test('missing capture never silently disappears: 42 explicitly pending or deferred',()=>{
  for (const [observedAt,state] of [['2026-12-18T10:09:00Z','pending'],[cutoff,'deferred']]){
    const out=check([],{observedAt}); assert.equal(out.dispositions.length,42);
    assert(out.dispositions.every(r=>r.state===state&&r.gaps.length));
  }
});
test('full retrieval is collection only, not assessment or approval',()=>{
  const out=check(rows);
  assert(out.dispositions.every(x=>x.state==='collected'&&x.nextCheck==='independent-claim-and-reader-review'));
  assert.equal(out.reviewCredit,0);
  assert.equal(out.publicationAllowed,false);
});
test('one unavailable URL holds exactly its dependent sections, not the full batch',()=>{
  const [f]=plan.fetches.filter(x=>new Set(x.consumers.map(c=>c.scope)).size>1);
  const result=check(rows.map(r=>r.url===f.url?{url:r.url,status:'unavailable',reason:'HTTP 403',observedAt:seenAt}:r),{observedAt:cutoff});
  assert.deepEqual(result.dispositions.filter(r=>r.state==='deferred').map(r=>r.scope).sort(),
    [...new Set([...f.consumers,...f.supplementalConsumers].map(c=>c.scope))].sort());
});
test('late receipt cannot qualify old cutoff, even one microsecond later',()=>{
  const r=rows.map((x,i)=>i?x:{...x,observedAt:'2026-12-18T10:10:00.000001Z'});
  assert(check(r,{observedAt:'2026-12-18T10:11:00Z'}).dispositions.some(x=>x.gaps.some(g=>g.reason==='after-cutoff')));
  assert(check(rows,{observedAt:'2026-12-18T10:11:00Z'}).dispositions.every(x=>x.state==='collected'));
});
test('reused ID with changed precise start, altered plan, or changed base rejected',()=>{
  assert.throws(()=>check(rows,{attempt:{...attempt,startedAt:'2026-12-18T10:00:00.123457Z'}}),/checkpoint attempt/);
  assert.throws(()=>check(rows,{plan:{...plan,sections:plan.sections.slice(1)}}),/plan digest/);
  assert.throws(()=>check(rows,{attempt:{...attempt,base:'a'.repeat(40)}}),/base or plan drift/);
});
test('detects missing or altered body and duplicate/unplanned fetches',()=>{
  assert.throws(()=>check(rows,{readBody:()=>Buffer.from('tampered')}),/missing\/altered/);
  assert.throws(()=>check(rows,{readBody:()=>null}),/missing\/altered/);
  assert.throws(()=>check([...rows,rows[0]]),/unexpected\/duplicate/);
  assert.throws(()=>check([{...rows[0],url:'https://example.com/not-registered'}]),/unexpected\/duplicate/);
});
test('rejects stale/future observations and preserves invalid-evidence reason',()=>{
  assert.throws(()=>check([{...rows[0],observedAt:'2026-12-18T10:00:00.123455Z'}]),/pre-attempt/);
  assert.throws(()=>check([{...rows[0],observedAt:'2026-12-18T10:05:00.000001Z'}]),/future/);
  const found=check([{url:rows[0].url,status:'invalid',reason:'interstitial body',observedAt:seenAt}]);
  assert(found.dispositions.some(x=>x.gaps.some(g=>g.reason==='invalid: interstitial body')));
});

test('rewriting a valid observation and body cannot inherit the saved receipt digest',()=>{
  const original=checkpoint(rows);
  const amended=structuredClone(original);
  amended.rows[0].observedAt='2026-12-18T10:04:00Z';
  assert.throws(()=>check(rows,{checkpoint:amended}),/checkpoint digest/);
});

const exact='https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/release-notes/whats-new-in-splunk-ai-assistant';
const paired=['ai.regional-platform','cloud-environment.fedramp'];
test('the missing exact-version citation is collected once and linked to two actual reader scopes',()=>{
  const [f,...other]=plan.fetches.filter(x=>x.url===exact);
  assert(f); assert.equal(other.length,0); assert.equal(f.consumers.length,0);
  assert.deepEqual(f.supplementalConsumers.map(x=>x.scope).sort(),paired);
  for(const c of f.supplementalConsumers){
    const s=plan.sections.find(x=>x.scope===c.scope);
    assert.equal(s.owner,c.owner);
    assert.deepEqual(c.checkIds,s.checks.filter(q=>q.supplemental.includes(exact)).map(q=>q.id).sort());
  }
});
test('missing exact-version citation holds only dependent sections, and arrives without false credit',()=>{
  const admission=['advisor.agent-mode'];
  const expected=[...paired,...admission].sort();
  const missing=rows.filter(x=>x.url!==exact);
  const before=check(missing), after=check(missing,{observedAt:cutoff});
  for(const [out,state] of [[before,'pending'],[after,'deferred']]){
    assert.deepEqual(out.dispositions.filter(x=>x.state===state).map(x=>x.scope).sort(),expected);
    assert(out.dispositions.filter(x=>x.state===state).every(x=>
      x.gaps[0].primary===false&&(admission.includes(x.scope)
        ? x.gaps[0].admissionPins.includes('source-aiSaiaRelease240') && x.gaps[0].supplementalChecks.length===0
        : x.gaps[0].supplementalChecks.length===1 && x.gaps[0].admissionPins.length===0)));
  }
  const late=rows.map(r=>r.url===exact?{...r,observedAt:'2026-12-18T10:10:00.000001Z'}:r);
  assert.deepEqual(check(late,{observedAt:'2026-12-18T10:15:00Z'}).dispositions
    .filter(r=>r.gaps.some(g=>g.reason==='after-cutoff')).map(r=>r.scope).sort(),expected);
  assert.equal(check(rows).reviewCredit,0);
});
