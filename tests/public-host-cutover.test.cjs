const test = require('node:test');
const assert = require('node:assert/strict');
const {wwwRedirect,sameHostPolicyWindow} = require('../worker/public-host-routing.cjs');
const {apex,www,fullHosts,probePaths,redirectStatusAt,collectRedirect,releaseBinding} = require('../scripts/lib/public-host-evidence.cjs');
const {roles} = require('../scripts/lib/operational-roles.cjs');

test('routing preserves literal URLs and methods through temporary, permanent and rollback transitions', () => {
  const history = [307,308,null].map((status,i) => ({at:new Date(1000*(i+1)).toISOString(),status}));
  assert.deepEqual([999,1000,1999,2000,3000].map(t=>redirectStatusAt(t,history)),[null,307,307,308,null]);
  assert.throws(()=>redirectStatusAt(3000,[...history].reverse()),/transition/);
  for (const path of [...probePaths,'/ripple/updates/?q=a%2Fb&q=c+d&empty=','/?','//other.example/path']) {
    const request = new Request(www+path,{method:'POST'});
    assert.equal(wwwRedirect(request,null),null);
    for (const status of [307,308]) {
      const first = wwwRedirect(request,status);
      assert.equal(first.status,status);
      assert.equal(first.headers.get('Location'),apex+path);
      assert.equal(first.headers.get('Cache-Control'),'no-store');
      assert.equal(wwwRedirect(new Request(first.headers.get('Location')),status),null);
      assert.equal(wwwRedirect(new Request('https://preview.example'+path),status),null);
    }
  }
});

test('withdrawn December 15 transition is not inherited by subsequent packages', () => {
  const at = Date.parse('2026-12-15T14:35:00.000Z');
  assert.equal(redirectStatusAt(at - 1),null);
  assert.equal(redirectStatusAt(at),null);
  assert.equal(redirectStatusAt(at + 1),null);
  assert.deepEqual(fullHosts(redirectStatusAt(at)),[apex,www]);
});

test('reader policies reject transitions in either direction, even if the final status matches', () => {
  const history=[307,null,307,308].map((status,i)=>({at:new Date(1000*(i+1)).toISOString(),status}));
  assert.equal(sameHostPolicyWindow(1000,1999,history),true);
  assert.equal(sameHostPolicyWindow(0,1000,history),false);
  assert.equal(sameHostPolicyWindow(0,2000,history),false);
  assert.equal(sameHostPolicyWindow(1500,3001,history),false);
  assert.equal(sameHostPolicyWindow(2900,3001,history),false);
  assert.equal(sameHostPolicyWindow(3001,4000,history),false);
  assert.equal(sameHostPolicyWindow(2000,1999,history),false);
  assert.equal(sameHostPolicyWindow(2000,NaN,history),false);
});
test('both gates accept their own first-hop collector and reject missing, stale, mixed or misbound evidence', async t => {
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-11-29T17:00:00Z')});
  const {summarizeSiteDelivery,summarizeReaderDelivery} = await import('../scripts/pipeline-status.mjs');
  const sha='a'.repeat(40), publishedAt=new Date(Date.now()-60000).toISOString();
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',dateStyle:'short'}).format(Date.now());
  const publication={revision:'content-test',engineRevision:'engine-test',digest:'9'.repeat(64),recordCount:4};
  const run={id:42,head_sha:sha,run_attempt:1,path:'.github/workflows/validate.yml',event:'push',head_branch:'main',status:'completed',conclusion:'success'};
  const steward={taskId:roles[0].taskId,sourceCommit:sha,validationRunId:42,versionId:'v',deploymentId:'d',publishedAt};
  const deployment={project_id:'p',id:'d',version_id:'v',type:'publish',status:'succeeded',updated_at:publishedAt};
  const keys=['database-health','live-manifest','bundle-integrity','bounded-record-query','read-only-api','bundled-fallback-assets'];
  const checks=Object.fromEntries(keys.map(k=>[k,{outcome:'passed',evidence:{...publication,storage:'bundled'}}]));
  const siteReport={target:apex,expectedRevision:publication.revision,evaluatedAt:publishedAt,status:'delivery-checks-passed',checks};
  const entry={id:'proof',routeId:'itsi',checkedAt:publishedAt};
  const section={capabilityId:'release-guide.itsi',history:[{reviewedToday:true,readerChecks:[entry],receipt:'owner.json',freshSources:true,readerCheckedDuringAttempt:true,matchesNativeAttempt:true}]};
  const daily={date:day,registered:1,sections:[section]};
  const readerHost={host:apex,issues:[],checks:[{routeId:'itsi',status:'passed',screen:'passed',offlineHtml:'passed',pdf:'passed',
    htmlSha256:'1'.repeat(64),pdfSha256:'2'.repeat(64),sections:[{capabilityId:section.capabilityId,receipt:'owner.json',proofId:'proof',checkedAt:publishedAt}]}]};
  for (const status of [307,308]) {
    const history=[{at:publishedAt,status}];
    const binding=releaseBinding(steward,'p',publication);
    const requests=[];
    const firstHop=async (url,options)=>{
      requests.push(url);
      assert.equal(options.redirect,'manual'); assert.equal(options.cache,'no-store');
      const result=wwwRedirect(new Request(url),status);
      return {url,redirected:false,status:result.status,headers:result.headers};
    };
    const delivery=await collectRedirect('delivery',binding,firstHop);
    const reader=await collectRedirect('reader',binding,firstHop);
    const now=Date.now(), checkedAt=new Date(now).toISOString();
    assert.deepEqual(requests,[...probePaths,...probePaths].map(p=>www+p));
    assert.deepEqual(fullHosts(status),[apex]);
    const site={steward,deployment,publicChecks:[siteReport],redirectEvidence:delivery};
    const options={projectId:'p',publication,now,hostHistory:history};
    const siteGate=e=>summarizeSiteDelivery(e,[run],options);
    const verified=siteGate(site);
    assert.equal(verified.status,'readback-matched');
    const report={sha,date:day,receiptDate:day,checkedAt,completedAt:checkedAt,registered:1,hosts:[readerHost],redirectEvidence:reader};
    const readerGate=r=>summarizeReaderDelivery(r,verified,daily,now,history);
    assert.equal(readerGate(report).scheduledVerifiedSections,1);
    const earlier = new Date(now-15000).toISOString();
    const inWindow = {...report, checkedAt:earlier, completedAt:checkedAt};
    assert.equal(readerGate(inWindow).scheduledVerifiedSections,1);
    assert.equal(readerGate({...inWindow,completedAt:earlier}).status,'unverified');
    assert.equal(readerGate({...inWindow,completedAt:undefined}).status,'unverified');
    const restoreSameStatus = [{at:publishedAt,status},{at:new Date(now-10000).toISOString(),status:null},{at:new Date(now-5000).toISOString(),status}];
    assert.equal(summarizeReaderDelivery(inWindow,verified,daily,now,restoreSameStatus).status,'unverified');

    assert.equal(readerGate({...inWindow,completedAt:new Date(now+1000).toISOString()}).status,'unverified');
    const transitionInWindow = [{at:checkedAt,status}];
    assert.equal(summarizeReaderDelivery(inWindow,verified,daily,now,transitionInWindow).status,'unverified');
    const faults=[
      r=>delete r.redirectEvidence, r=>r.redirectEvidence.probes.pop(), r=>r.redirectEvidence.probes[1]=r.redirectEvidence.probes[0],
      (r,p)=>p.status=200, (r,p)=>p.status=status===307?308:307, (r,p)=>p.location=apex+'/',
      (r,p)=>p.location=p.location.replace(apex,www), (r,p)=>p.location=p.location.replace('host=10.2','host=10.6'),
      (r,p)=>p.location=null, (r,p)=>p.responseUrl=p.location, (r,p)=>p.redirected=true, (r,p)=>p.redirectMode='follow',
      (r,p)=>p.checkedAt=new Date(now+5000).toISOString(), r=>r.redirectEvidence.startedAt='missing',
      r=>r.redirectEvidence.startedAt=new Date(now-3600000).toISOString(), r=>r.redirectEvidence.binding.deploymentId='other',
      r=>r.redirectEvidence.binding.sourceCommit='b'.repeat(40), r=>r.redirectEvidence.binding.validationRunAttempt=2,
      r=>r.redirectEvidence.purpose='owner', r=>r.redirectEvidence.schemaVersion=2,
    ];
    for (const [input,gate] of [[site,siteGate],[report,readerGate]]) for (const corrupt of faults) {
      const copy=structuredClone(input); corrupt(copy,copy.redirectEvidence.probes[0]);
      assert.equal(gate(copy).status,'unverified',String(corrupt));
    }
    assert.equal(siteGate({...site,publicChecks:[siteReport,{...siteReport,target:www}]}).status,'unverified');
    assert.equal(readerGate({...report,hosts:[readerHost,{...readerHost,host:www}]}).status,'unverified');
    assert.equal(summarizeSiteDelivery(site,[{...run,run_attempt:2}],options).status,'unverified');
    assert.equal(readerGate({...report,sha:'b'.repeat(40)}).status,'unverified');
    const weak=structuredClone(report);delete weak.hosts[0].checks[0].pdfSha256;
    assert.equal(readerGate(weak).scheduledVerifiedSections,0);
    const oldOptions={...options,hostHistory:[{at:new Date(now+3600000).toISOString(),status}]};
    const oldSite={steward,deployment,publicChecks:[siteReport,{...siteReport,target:www}]};
    const old=summarizeSiteDelivery(oldSite,[run],oldOptions);
    assert.equal(old.status,'readback-matched');
    const {redirectEvidence,...legacy}=report;legacy.hosts=[readerHost,{...readerHost,host:www}];
    assert.equal(summarizeReaderDelivery(legacy,old,daily,now,oldOptions.hostHistory).scheduledVerifiedSections,1);
    assert.equal(siteGate(oldSite).status,'unverified'); assert.equal(readerGate(legacy).status,'unverified');
  }
});
