const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync, spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {resolve} = require('node:path');
const test = require('node:test');
const coverage = require('../scripts/lib/automation-coverage.cjs');
const {ownerReaderRegistry, registeredReaderScope} = require('../scripts/lib/owner-reader-scope.cjs');
const current = require('../content/automation-coverage.json');
const prospective = require('../content/automation-registries/1.5.5.json');
const ledger = require('../content/automation-amendments.json');
const routes = require('../tools/export-verification/routes.json');
const capId = 'es-editions.history';
const claimId = 'es-editions.history.8.9-essentials-phishing';
const routeId = 'editions-history-es89';
const cap = prospective.capabilities.find(cap => cap.id === capId);
const sources = cap.sources.filter(source => source.exactReview);
const watchId = 'version-guidance-audit';
const amendment = ledger.amendments.find(row => row.registryVersion === prospective.registryVersion);
const checkedAt = '2026-12-21T02:33:27.400Z';
const assessedAt = '2026-12-21T02:43:00.100Z';
const proof = {question:'Which deployment supports ES 8.9 Essentials phishing analysis?', routeId,
  region:'#edition-timeline', answer:'Essentials deployments can analyze up to 300 samples per day',
  sourceId:'rn89', sourceSection:sources[0].section, claimIds:[claimId], checkedAt:'2026-12-21T02:43:01Z'};
const engineeringBase = '4d917e2b04ab3f97b10ec5949047baa6d32286bc';
const editions = 'content/datasets/editions.json';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// The synthetic success case belongs to the exact v344 dataset. Replay only
// that file from Git, including its original serialization. The production
// recorder and the current-dataset rejection below see the real worktree.
function historicalEditions(t, check) {
  const bytes = execFileSync('git',['show',engineeringBase+':'+editions]);
  assert.equal(sha(bytes),'332f372bfa397a4e5ccaa385c87dc96b34be7dc1eb107f3f666c08df311bd5c9');
  withEditions(t,bytes,check);
}
function withEditions(t,bytes,check) {
  const read = fs.readFileSync;
  const mock = t.mock.method(fs,'readFileSync',(path,options)=>{
    if(path !== resolve(editions))return read(path,options);
    assert(options === undefined || options === 'utf8');
    return options ? bytes.toString('utf8') : Buffer.from(bytes);
  });
  try { check(); } finally { mock.mock.restore(); }
}

// Structural test fixture only. Never use as a review or write it as a repository receipt.
function fixture() {
  const execution = {taskId:amendment.savedTasks.find(row => row.id === watchId).taskId,
    workStartedAt:'2026-12-21T02:33:00Z'};
  const run = {schemaVersion:1,registryVersion:'1.5.5',runId:'test-only-es89',watchId,execution,
    kind:'implementation-review', recordedAt:'2026-12-21T02:43:05Z',claimedComplete:false,publication:{claimedDelivered:false},
    coverage:prospective.capabilities.filter(cap => cap.participatingWatches.includes(watchId)).map(cap => ({
      capabilityId:cap.id,disposition:'deferred',qualification:'Synthetic structural test only.',
      discoveredAt:null,retrievedAt:null,assessedAt:null,publishedAt:null,liveVerifiedAt:null,retrievals:[],assessments:[],
      followUp:{owner:cap.primaryOwner,action:'Retain deferred outcome.',reviewBy:'2026-12-22'},
    }))};
  const row = run.coverage.find(row => row.capabilityId === capId);
  row.assessedAt = assessedAt;
  row.retrievals = sources.map(source=>({sourceId:source.id,outcome:'retrieved',retrievedAt:checkedAt,evidence:'Synthetic fixture'}));
  row.assessments = [{claimId,assessedAt,outcome:'changed',sourceIds:sources.map(source=>source.id),
    qualification:'Only the synthetic ES 8.9 history case.',evidence:'Synthetic fixture'}];
  row.readerReview = structuredClone(proof);
  row.additionalReaderReviews = [{...structuredClone(proof),sourceId:'matrix89',sourceSection:sources[1].section}];
  const audit = {execution:structuredClone(execution),editorialAssessment:{disposition:'approved', assessedAt, engineeringBase},
    sourceChecks:{[capId]:sources.map(source=>({id:source.id,url:source.url,section:source.section,outcome:'retrieved',
      attempts:[{httpStatus:200,finalUrl:source.url,redirects:0,completedAt:checkedAt,bytes:42,sha256:'a'.repeat(64)}]}))}};
  return {run,row,audit,checks:audit.sourceChecks[capId]};
}

function structuralCheck(run) {
  run.reviewDigest = coverage.reviewDigest(run);
  coverage.validateTaskOwner(run);
  return coverage.validateRun(run,current,process.cwd(),Date.parse('2026-12-21T02:44:00Z'));
}

test('explicit prospective registry maps both canonical URLs only for the 8.9 claim and route',()=>{
  coverage.validateRegistry(prospective);
  const baseline=structuredClone(prospective);
  baseline.registryVersion=current.registryVersion;
  const history=baseline.capabilities.find(cap=>cap.id===capId);
  history.claimFamilies=history.claimFamilies.filter(family=>family.id!==claimId);
  history.sources=history.sources.filter(source=>!source.exactReview);
  assert.deepEqual(baseline,current);
  const settled=ownerReaderRegistry(current,'2026-12-22T17:00:00Z');
  assert.equal(settled.registryVersion,'1.5.4');
  assert.equal(amendment.activation.status,'pending');
  for(const source of sources) {
    const request={...proof,sourceId:source.id,capabilityId:capId,registryVersion:'1.5.5'};
    assert.equal(registeredReaderScope(current,routes,request).source.url,source.url);
    for(const changed of [{registryVersion:'1.5.4'},{routeId:'editions'},{sourceId:'rn88'},
      {claimIds:[capId]},{claimIds:[claimId,capId]},{capabilityId:'es-editions.workflows'}]) {
      assert.throws(()=>registeredReaderScope(current,routes,{...request,...changed}), /registered source|Unknown registered section/);
    }
  }
  const invalid=structuredClone(prospective);
  invalid.capabilities.find(cap=>cap.id===capId).sources.find(source=>source.id==='rn89').url=cap.sources.find(source=>source.id==='rn88').url;
  assert.throws(()=>coverage.validateRegistry(invalid),/Missing\/stale canonical public source/);
});

test('direct transport accepts the exact pair and never follows their broader redirects',async()=>{
  const {collectOwnerSources}=await import('../tools/export-verification/owner-sources.mjs');
  const accepted=await collectOwnerSources(prospective,'es-editions-watch',null,null,async()=>new Response('<title>Test-only document</title>'));
  assert.equal(accepted.blocked,false);
  assert(sources.every(source=>accepted.sources.some(row=>row.url===source.url&&row.status==='received')));
  const broad='https://help.splunk.com/en/splunk-enterprise-security-8/enterprise-security-editions';
  const requested=[];
  const blocked=await collectOwnerSources(prospective,'es-editions-watch',null,null,async(url)=>{
    requested.push(url.href);
    return sources.some(source=>source.url===url.href) ? new Response(null,{status:302,headers:{location:broad+'?exact-review-test=1'}})
      : new Response('<title>Test-only document</title>');
  });
  assert.equal(blocked.blocked,true);
  assert(!requested.includes(broad+'?exact-review-test=1'));
  for(const source of sources) assert.equal(blocked.sources.find(row=>row.url===source.url).reason,'Exact review source redirected');
});

test('an independent, scoped, bound fixture remains deferred and cannot earn native or delivery credit',t=>{
  const {run,audit}=fixture();
  assert.equal(coverage.editorialReplay(run,audit),true);
  const result=structuralCheck(run);
  historicalEditions(t,()=>coverage.validateProspectiveEditorialReview(run,prospective,[audit]));
  assert.equal(result.coverageComplete,false);
  assert.equal(result.deliveryComplete,false);
  assert(result.gaps.some(gap=>gap.capabilityId===capId));
});

test('a v344 ES 8.9 fixture cannot approve v345 or the qualified deployment correction',t=>{
  const previous=execFileSync('git',['--no-replace-objects','show','7ac31ccd7c251fd79ad274326710b5867e8fed87:'+editions]);
  assert.equal(sha(previous),'2a8cf28348d90382f4ca24ad42aefd4337994507da702602d9ed9159264e30c7');
  const reject=()=>{
    const {run,audit}=fixture();
    assert.throws(()=>coverage.validateProspectiveEditorialReview(run,prospective,[audit]),
      /Editorial approval must bind the exact engineering dataset/);
  };
  withEditions(t,previous,reject);
  assert.equal(sha(fs.readFileSync(editions)),'259e2bb5ce8a6cdc2d84227e9a0d6899d8db69613f3e8416dbcf08b7f6fbf8af');
  reject();
});

test('unreviewed, unaffiliated, stale, redirected and expanded review inputs fail closed',t=>{
  const cases=[
    ({audit})=>delete audit.editorialAssessment,
    ({audit})=>audit.editorialAssessment.disposition='pending',
    ({audit})=>audit.editorialAssessment.engineeringBase='6877298b83ee8cbac47aa3293c266c7637e52068',
    ({run,audit})=>run.execution.workStartedAt=audit.execution.workStartedAt='2026-12-21T02:43:01Z',
    ({run,audit})=>run.execution.startedAt=audit.execution.startedAt=checkedAt,
    ({run})=>run.watchId='es-editions-watch',
    ({row})=>row.disposition='changed',
    ({checks})=>checks[0].attempts[0].redirects=1,
    ({checks})=>checks[0].attempts[0].finalUrl=cap.sources.find(source=>source.id==='rn88').url,
    ({checks})=>checks[0].attempts[0].completedAt='2026-12-21T02:43:00.101Z',
    ({checks})=>delete checks[0].attempts[0].sha256,
    ({checks})=>checks.pop(),
    ({checks,row})=>{checks[0].attempts[0].completedAt=row.retrievals[0].retrievedAt='2026-12-19T02:33:27.400Z';},
    ({run,row})=>run.coverage.find(other=>other!==row).disposition='changed',
    ({row})=>row.readerReview.claimIds=[capId],
    ({row})=>delete row.additionalReaderReviews,
  ];
  historicalEditions(t,()=>{
    for (const change of cases) {
      const specimen=fixture();
      change(specimen);
      assert.throws(()=>coverage.validateProspectiveEditorialReview(specimen.run,prospective,[specimen.audit]));
    }
  });
  const {run,row}=fixture();
  row.assessments[0].sourceIds=['rn88','matrix89'];
  assert.throws(()=>structuralCheck(run),/exact mapped claim sources/);
  const unapproved=fixture();
  const path=coverage.receiptPaths(unapproved.run).coverage;
  assert(!fs.existsSync(path));
  const writer=spawnSync(process.execPath,['scripts/record-automation-coverage.cjs','--run',path],{
    input:JSON.stringify(unapproved.run),encoding:'utf8',
  });
  assert.equal(writer.status,1);
  assert.match(writer.stderr,/requires one registered independent editorial review/);
  assert(!fs.existsSync(path));
});
