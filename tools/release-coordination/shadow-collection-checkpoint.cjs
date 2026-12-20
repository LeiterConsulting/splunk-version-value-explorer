'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const sha = (x) => createHash('sha256').update(x).digest('hex');
const hex = /^[a-f0-9]{64}$/;
function stamp(s) {
  assert(typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z$/.test(s), 'non-UTC timestamp');
  const [whole, fraction=''] = s.slice(0,-1).split('.');
  const parsed = Date.parse(whole+'Z');
  assert(Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0,19) === whole,'invalid timestamp');
  return BigInt(parsed) * 1000n + BigInt(fraction.padEnd(6,'0'));
}
function inspect({plan,attempt,checkpoint,checkpointDigest,observedAt,cutoff,readBody}) {
  const {planDigest,...seal} = plan;
  assert(hex.test(planDigest) && sha(JSON.stringify(seal)) === planDigest && [1,2].includes(plan.schema) && plan.publicationAllowed === false &&
    plan.reviewCredit === 0, 'plan digest/policy');
  assert(plan.basis.commit === attempt.base && checkpoint.planDigest === planDigest, 'registry base or plan drift');
  assert(hex.test(checkpointDigest) && sha(JSON.stringify(checkpoint))===checkpointDigest,'checkpoint digest');
  const keys=['base','runId','runAttempt','commit','startedAt'];
  assert(checkpoint.schema===1 && keys.every(k=>typeof attempt[k]==='string' && attempt[k] &&
    checkpoint.attempt?.[k]===attempt[k]),'checkpoint attempt');
  const start=stamp(attempt.startedAt), now=stamp(observedAt), end=stamp(cutoff);
  assert(start<=now && start<=end,'attempt clock');
  const expected=new Set(plan.fetches.map(x=>x.url)), seen=new Map();
  for(const row of checkpoint.rows) {
    assert(expected.has(row.url)&&!seen.has(row.url),'unexpected/duplicate fetch');
    const at=stamp(row.observedAt);
    assert(at>=start && at<=now,'future or pre-attempt fetch');
    assert(['received','unavailable','invalid'].includes(row.status),'unrecognized fetch');
    if(row.status==='received') {
      assert(hex.test(row.digest),'invalid body digest');
      const body=readBody(row.digest);
      assert(Buffer.isBuffer(body)&&body.length>0&&sha(body)===row.digest,'missing/altered body');
    } else assert(typeof row.reason==='string'&&row.reason.trim()&&!row.digest,'missing failure reason');
    seen.set(row.url,{...row,late:at>end});
  }
  const dispositions=plan.sections.map(s=>{
    const requirements=plan.fetches.filter(f=>[...f.consumers,...(f.supplementalConsumers ?? []),...(f.admissionConsumers ?? [])].some(c=>c.scope===s.scope));
    assert(requirements.length,'scope without fetches');
    const gaps=requirements.flatMap(f=>{
      const row=seen.get(f.url);
      const reason=!row?'not-yet-retrieved':row.late?'after-cutoff':row.status!=='received'?row.status+': '+row.reason:null;
      return reason?[{url:f.url,reason,primary:f.consumers.some(c=>c.scope===s.scope),
        ...(plan.admissionDependencies ? {admissionPins:(f.admissionConsumers ?? []).filter(c=>c.scope===s.scope).map(c=>c.pin)} : {}),
        supplementalChecks:(f.supplementalConsumers ?? []).filter(c=>c.scope===s.scope).flatMap(c=>c.checkIds)}]:[];
    });
    return {scope:s.scope,owner:s.owner,state:gaps.length?(now>=end?'deferred':'pending'):'collected',
      gaps,nextCheck:gaps.length?(now>=end?'next-cycle':'before-cutoff'):'independent-claim-and-reader-review'};
  });
  return {schema:1,attempt,planDigest,observedAt,cutoff,dispositions,reviewCredit:0,publicationAllowed:false};
}
module.exports={inspect};
