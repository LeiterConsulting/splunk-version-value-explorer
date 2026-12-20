'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {createServer}=require('node:http');
const {once}=require('node:events');
const {parseRetryAfter,captureError,decideRetry}=require('../tools/release-coordination/shadow-collection-retry.cjs');
const base=Date.parse('Sat, 19 Dec 2026 02:45:00 GMT');
const state={nowMs:base,cutoffMs:base+75000,reserveMs:14000,minimumBackoffMs:900};
const body=(http,retryAfter)=>({http,retryAfter,receivedMs:base});
test('seconds start at receipt, not request start',()=>{
  assert.deepEqual(decideRetry(body(429,'3'),state),
    {action:'wait',notBeforeMs:base+3000,lastDispatchMs:base+61000,headerKind:'seconds'});
});
test('date forms use UTC and cannot bypass the minimum delay',()=>{
  for(const text of ['Sat, 19 Dec 2026 02:45:02 GMT','Saturday, 19-Dec-26 02:45:02 GMT','Sat Dec 19 02:45:02 2026']){
    assert.equal(decideRetry(body(503,text),state).notBeforeMs,base+2000);
  }
  assert.equal(decideRetry(body(503,'Sat, 19 Dec 2026 02:44:59 GMT'),state).notBeforeMs,base+900);
});
test('quota, hard denial and terminal states are not interchangeable',()=>{
  assert.equal(decideRetry(body(403,'1'),state).reason,'not-retryable');
  assert.equal(decideRetry(body(404,null),state).reason,'not-retryable');
  assert.equal(decideRetry(body(503,'4'),{...state,retryClaim:{}}).reason,'dispatch-already-claimed');
  assert.equal(decideRetry(body(503,'4'),{...state,nowMs:base+61000}).reason,'insufficient-time');
});
test('reject malformed, conflicting or unrepresentable Retry-After; absent is not malformed',()=>{
  for(const raw of ['1.5','-1','', '2, 6','99999999999999999999999','other',
      'Sat, 31 Feb 2026 02:45:00 GMT'])
    assert.equal(parseRetryAfter(raw,base).kind,'invalid',raw);
  assert.equal(decideRetry(body(429,null),state).notBeforeMs,base+900);
  assert.equal(decideRetry(body(503,'61'),state).reason,'insufficient-time');
});
test('missing status permits only identified transport faults',()=>{
  const error={receivedMs:base,reason:'request-timeout'};
  assert.equal(decideRetry(error,state).action,'wait');
  assert.equal(decideRetry({...error,reason:'invalid-body'},state).reason,'not-retryable');
  assert.equal(decideRetry(error,{...state,nowMs:base-1}).reason,'invalid-timing');
});
test('real HTTP response headers survive capture and permit no early claim', async()=>{
  const seen=[];
  const server=createServer((req,res)=>{
    seen.push(req.url);
    if(req.url==='/rate')res.writeHead(429,{'Retry-After':'1'});
    else if(req.url==='/date')res.writeHead(503,{'Retry-After':new Date(Math.ceil(Date.now()/1000)*1000+1000).toUTCString()});
    else res.writeHead(403,{'Retry-After':'1'});
    res.end('controlled fixture only');
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    for(const path of ['/rate','/date','/pricing']){
      const response=await fetch('http://127.0.0.1:'+server.address().port+path);
      const err=captureError(response);
      await response.arrayBuffer();
      const st={...state,nowMs:Date.now(),cutoffMs:Date.now()+100000};
      const d=decideRetry(err,st);
      if(path==='/pricing')assert.equal(d.reason,'not-retryable');
      else {
        assert.equal(d.action,'wait');
        assert(d.notBeforeMs>st.nowMs);
        assert.equal(decideRetry(err,{...st,nowMs:d.notBeforeMs}).action,'request-claim');
      }
    }
    assert.deepEqual(seen,['/rate','/date','/pricing']);
  } finally {server.closeAllConnections(); await new Promise(r=>server.close(r));}
});
