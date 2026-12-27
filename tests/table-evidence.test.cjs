'use strict';
const test=require('node:test');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
test('the private table parser checks identity, shape, failure isolation and exact scope',()=>{
  execFileSync('python3',['-I','-B','tests/verify_table_evidence.py'],{timeout:10000});
});
test('parser timeouts cannot be reported as evidence of a missing section',t=>{
  const tool=require.resolve('../scripts/lib/source-observation.cjs');
  const url=Object.entries(require('../scripts/section-expectations.json')).find(([,r])=>r.type==='section')[0];
  t.mock.method(require('node:child_process'),'execFileSync',()=>{
    throw Object.assign(new Error('private bytes'),{code:'ETIMEDOUT'});
  });
  delete require.cache[tool];
  try {
    const at='2026-12-26T02:30:00Z';
    const r=require(tool).observe(url,at,{status:200,finalUrl:url,body:Buffer.from('<html>incomplete</html>'),contentType:'text/html',complete:true});
    assert.deepEqual(r,{url,at,outcome:'incomplete',reason:'section-check-timeout'});
  } finally {delete require.cache[tool]}
});
