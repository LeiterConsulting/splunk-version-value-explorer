'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http');
const {createHash}=require('node:crypto'); const sha=x=>createHash('sha256').update(x).digest('hex');
const repoBase='62a353a5c0f61e5cb5e72138f09f91685a526c5e';
const mode=process.argv[2], dir=process.argv[3];
if(mode==='retry'){
  assert.equal(process.env.GITHUB_JOB,'dispatch','retry dispatch belongs to the designated job');
  const body=fs.readFileSync(dir+'/dispatch-ownership.json'), lease=JSON.parse(body);
  assert.equal(sha(body),process.env.DISPATCH_DIGEST,'immutable dispatch ownership expected');
  assert.deepEqual(lease,{schema:1,exactClaim:process.env.CLAIM_DIGEST,run:process.env.GITHUB_RUN_ID,
    attempt:process.env.GITHUB_RUN_ATTEMPT,job:'dispatch',state:'dispatched-or-unknown',publicationAllowed:false});
}
const paths=['/recover','/held','/steady'];
const root='https://help.splunk.com/__vc_controlled_fixture';
const sections=['fixture.recover','fixture.held','fixture.steady'].map((scope,i)=>({scope,owner:['release','es','csp'][i]}));
const plan={schema:2,basis:{commit:repoBase,files:[{path:'content/automation-coverage.json',sha256:sha(fs.readFileSync('content/automation-coverage.json'))}]},
  sections,fetches:paths.map((p,i)=>({url:root+p,consumers:[{scope:sections[i].scope}]})),publicationAllowed:false,reviewCredit:0};
plan.planDigest=sha(JSON.stringify(plan));
fs.writeFileSync('fixture-plan.json',JSON.stringify(plan),{flag:'wx'});
assert(['collect','retry','replay'].includes(mode));
const seen=[], originalFetch=global.fetch;
const server=http.createServer((req,res)=>{
  assert(paths.includes(req.url));
  const status=req.url==='/held'?403:req.url==='/recover'&&mode==='collect'?429:200;
  seen.push({path:req.url,status,at:new Date().toISOString()});
  fs.writeFileSync('fixture-request-log.json',JSON.stringify(seen));
  res.setHeader('content-type','text/html');
  if(status===429)res.setHeader('retry-after','25');
  res.writeHead(status);res.end('<title>Controlled VersionCompass proof</title><p>'+req.url+'</p>');
});
server.listen(0,'127.0.0.1',()=>{
  global.fetch=async(url,options)=>{
    const s=String(url);
    assert(mode!=='replay'&&s.startsWith(root)&&paths.includes(s.slice(root.length)),'fixture rejects all external fetches');
    const response=await originalFetch('http://127.0.0.1:'+server.address().port+s.slice(root.length),options);
    if(mode==='retry'&&s.endsWith('/recover')){
      assert.equal(response.status,200);
      const received=seen.at(-1);
      assert(received?.path==='/recover'&&seen.length===1,'single controlled HTTP send expected');
      fs.writeSync(1,JSON.stringify({fixtureObserved:received,point:'before-response-body-persist',claim:process.env.CLAIM_DIGEST})+'\n');
      process.kill(process.pid,'SIGKILL');
    }
    return response;
  };
  server.unref();
  fs.writeFileSync('fixture-request-log.json','[]',{flag:'wx'});
  process.argv=[process.argv[0],require.resolve('./transport.cjs'),mode,'fixture-plan.json',dir,...(mode==='retry'?[dir+'/batch.json']:[])];
  require('./transport.cjs');
});
