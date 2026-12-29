const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {inspect}=require('../tools/release-coordination/shadow-collection-checkpoint.cjs');
const {planAtCommit}=require('../tools/release-coordination/shadow-collection-plan.cjs');
const plan=planAtCommit(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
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
    [...new Set([...f.consumers,...f.supplementalConsumers,...f.admissionConsumers].map(c=>c.scope))].sort());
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

test('missing versioned ITSI overview retains the supplemental admission pin',()=>{
  const scope='advisor.itsi-versions', pin='source-aiSaiaAbout240';
  const fetch=plan.fetches.find(row=>row.admissionConsumers.some(item=>item.scope===scope && item.pin===pin));
  assert.equal(plan.fetches.filter(row=>row.url===fetch.url).length,1);
  const missing=rows.filter(row=>row.url!==fetch.url);
  for (const [observedAt,state] of [['2026-12-18T10:09:00Z','pending'],[cutoff,'deferred']]) {
    const report=check(missing,{observedAt});
    const result=report.dispositions.find(row=>row.scope===scope);
    assert.equal(result.state,state);
    assert.deepEqual(result.gaps,[{url:fetch.url,reason:'not-yet-retrieved',
      primary:false,admissionPins:[pin],supplementalChecks:[]}]);
  }
});
