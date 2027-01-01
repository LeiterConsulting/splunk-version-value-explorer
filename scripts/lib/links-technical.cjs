'use strict';
// A validation event proves internal consistency only. Actual GitHub identity,
// owner authorization and the link between two separate runs are external checks.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const binding = require('./links-binding.cjs');
const {record,additions} = binding;
const limits = Object.freeze({...binding.limits});
const repo = 'LeiterConsulting/splunk-version-value-explorer';
const branch = 'codex/forwarder-stability-bed0b619714d';
const base = '1fac39ed85a22aa0d8dce62afa883bae2b32388a';
const baseTree = '363fe0184f9fbeb2b34112a70ee4e28ef3e07934';
const previousHead = '3b15784f9024c43a813c9634ab208546b5be9899';
const previousTree = '7efffcec7dca50a9df9ec42ef2200a061ece418c';
const previousMerge = 'c843da6fe83bcad5c4d70536000ac08ea8a15dea';
const schema = 'technical-intro-455-draft-v2', mainSchema = 'technical-intro-455-main-v2';
const schemas = Object.freeze({draft:schema,main:mainSchema});
const reader = Object.freeze({reader:'vc-05e8a856683ddb8f', revision:'content-b8a5f5761939ca62b2fec681',
  engineRevision:'engine-b17a8e2f0ae13e40e243'});
const worker = '6316a242dd164998304f9026c868f57b28bcbc51c89960cd437c90638c9d779a';
const workerPath = 'dist/server/index.js';
const prior = Object.freeze({reader:'vc-3dda4ea72eed8223', revision:'content-f8719d6a8ee63828166a1d6f',
  engineRevision:'engine-a41b4d9246085c2081db'});
const predecessors = new Set([
  previousHead, previousTree, previousMerge,
  'faa70cbbc2682c7ecf2b2cd735aab77cf0a4f9cd', '0c1196d7f742571b434d19a9aa0608feb53fd4d9',
  '18cc4a30242dcc3e83862b0d163bb0687087cb00', 'dd44fcfe3cdc1d4913f6f98b5f1da7ee668e10a2',
  '76cc5773b942d32edc8f42baebe003bdf8d55ee0', '5e7a97541e55c9b94e6e47641b456e6586cc4a25',
  'f9d58a116e36860eca5f296ba2f356f34631f0e2', 'acfce8d2690d48666d9181267e4753a2b058c862',
  base, baseTree, 'b44d91034e9137c7a55d024922f7f794bde7a098', 'a43ac5cc89445c2b4de10a290fea62358aafbf01',
  '93dd195a0deddcd80af0ea0153be86120b19ed2e','fda6797214aefa0425b3a834a58e93ddb0724904',
  '56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19','69896747da7d2e2e4e56241e735e2809c4563aed',
  '33493dbea9e4b0e03b7b8eee862837ae9af872a7','b6538b40499afefdb58af5eb997b2858088a2729',
  'dbe16f375adfc35a9a2443122e1fcefa43d9adff','5cb5ee793f5b5a5ea7d754d91f474cb20170ac98',
  '673b459c2d6cb903ba5d2d93421466a5a384f12b','b9f5247019b4c23e19de25ffbbf82f754f8b372a',
  '93c1443ba797f7f9d8823c64b21096c30f5d9ccd','823255c8edfca60fa256f4cb49a5258a33ba9b6a',
  '8da5696a55d9f87b67301309d9779c846056353b','79d99493e654207db5ee30000017f8d3760eb751',
  '8299c1a154d8dc66f72964e9f5a57c226265427e'
]);
const priorRuns = new Set(['53013462466','53023393443','53031567027','53063466261','53070720797',
  '53083859148','53097552392','53141730575','53147757809','53156886676','53185885552']);
const sha = data => createHash('sha256').update(data).digest('hex');
function git(root,...args) {
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0'}});
}
function bytes(root,name) {
  const file = path.resolve(root,name);
  assert(fs.lstatSync(file).isFile() && fs.realpathSync(file)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(file);
}
function time(value) {
  const ms = Date.parse(value), iso = new Date(ms).toISOString();
  assert(value===iso || value===iso.replace('.000Z','Z'),'Expected canonical UTC');
  return ms;
}
function load(root) {
  const review = binding.load(root), {s,a} = review;
  assert.deepEqual([s.base,s.baseTree,s.branch,s.reader,s.worker],[base,baseTree,branch,reader,worker]);
  assert.deepEqual(s.limits,limits);
  assert.deepEqual([s.update.pr,s.update.before,s.update.priorTree,s.update.priorMerge],
    [455,previousHead,previousTree,previousMerge]);
  for (const [k,v] of Object.entries(require('./cloud-technical-draft.cjs').limits)) assert.equal(limits[k],v,k);
  assert.equal(sha(JSON.stringify(s)),a.scopeSHA256);
  assert.match(s.observations,/^[0-9a-f]{64}$/);
  assert(time(a.checkedAt)<=Date.now() && Date.now()<time(s.expiresAt),'Outside Technical links review window');
  return review;
}
function projectReader(root) {
  return load(root).s.reader;
}
function inventory(root,s) {
  const legacy = require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  assert.equal(git(root,'rev-parse',base+'^{tree}').trim(),baseTree);
  const changed = git(root,'diff','--no-renames','--name-only','-z',base,'HEAD').split('\0').filter(Boolean);
  assert.deepEqual(changed,s.patch);
  const found = [];
  const kept = git(root,'ls-tree','-rz','HEAD').split('\0').filter(line=>{
    const [entry,name]=line.split('\t');
    if(!s.patch.includes(name))return true;
    const data=bytes(root,name);
    const id=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
    assert.equal(entry,'100644 blob '+id,name);
    found.push(name);
    return false;
  });
  assert.deepEqual(found.sort(),s.patch);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
}
function commitBody(tree,at) {
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+previousHead,'author '+who,'committer '+who,'',
    'Verify the Technical introduction on draft #455 and main. Hold publication.',''].join('\n');
}
function checkout(root,review,execution) {
  inventory(root,review.s);
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  assert.deepEqual(show(previousHead),[previousHead,previousTree,base]);
  assert.equal(sha(git(root,'show',previousHead+':'+record)),review.s.introduction.priorRecord);
  const [merge,tree,...parents]=show('HEAD');
  if(!execution && parents.length===1){
    assert.deepEqual(parents,[previousHead]);
    assert.equal(git(root,'cat-file','commit','HEAD'),commitBody(tree,review.a.checkedAt));
    return;
  }
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[previousHead]]);
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(tree,review.a.checkedAt));
  return {merge,tree,parents,head,headTree,headParents,subject:git(root,'show','-s','--format=%s','HEAD').trim()};
}
function validate(root,differences) {
  const review=load(root), {s,a}=review;
  checkout(root,review,false);
  const rc=require('./rc2-review.cjs'), r=rc.load(root);
  assert.equal(rc.inputDigest(root,r.receipts),s.inputsSHA256);
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort());
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.deepEqual([r.holds.length,r.limitedUses.length,Object.keys(r.pauses).length],[8,2,14]);
  assert.deepEqual(require('../export-evidence.cjs').exportReader(root),reader);
  // Repository tests run before the Worker is built. The renderer and
  // execution check require it, and a present but different build always fails.
  if(fs.lstatSync(path.join(root,workerPath),{throwIfNoEntry:false}))assert.equal(sha(bytes(root,workerPath)),worker);
  const pin=sha(bytes(root,record));
  return {reader:s.reader,scope:a.scopeSHA256,
    audit:sha(JSON.stringify(a)),
    verifier:a.scopeSHA256,checkedAt:a.checkedAt,cutoff:s.expiresAt,observations:s.observations,
    technicalRecord:'e339d24e925578610bbd469bf409b31a24517fe82abc80e742544ac0a46ec6ba',
    cloudLocal:'b6a7705717c2ff92e9b52ee093e8884833e89cf64c94dfb8b3db54f8502fd2c2',
    cloudDraft:pin,linksTechnical:pin,previous:{reader:prior},worker};
}
function freshExecution({merge,head,tree,runId}) {
  for (const v of [merge,head,tree]) {
    assert.match(v,/^[0-9a-f]{40}$/);
    assert(v!=='0'.repeat(40) && !predecessors.has(v),'Historical execution identity');
  }
  assert.equal(new Set([merge,head,tree]).size,3);
  assert(typeof runId==='string' && /^[1-9]\d{0,19}$/.test(runId) && !priorRuns.has(runId));
}
function title(n) {
  assert(n===455,'Invalid pull request number');
  return 'Merge pull request #'+n+' from LeiterConsulting/'+branch;
}
function verification(phase,n,frame,review) {
  const {s,a}=review;
  assert(phase==='draft'||phase==='main');
  assert(n===455);
  freshExecution(frame);
  const {head,merge,tree,runId}=frame;
  const draft=phase==='draft', ref=draft?'refs/pull/'+n+'/merge':'refs/heads/main';
  return {schema:schemas[phase],phase,repository:repo,pr:n,ref,base,before:draft?previousHead:base,
    head,merge,tree,runId,attempt:1,scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
function context(env,event,frame,review,now) {
  const {s,a}=review;
  assert(Number.isSafeInteger(now) && time(a.checkedAt)<=now && now<time(s.expiresAt));
  const {merge,tree,head,parents,headTree,headParents}=frame;
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[previousHead]]);
  const repository=r=>assert.deepEqual([r.id,r.full_name,r.owner.id],[1366223729,repo,152733483]);
  repository(event.repository);
  const draft=env.GITHUB_EVENT_NAME==='pull_request';
  let n;
  if(draft){
    const pr=event.pull_request;
    repository(pr.base.repo);
    repository(pr.head.repo);
    n=event.number;
    assert.deepEqual([env.GITHUB_HEAD_REF,env.GITHUB_BASE_REF],[branch,'main']);
    assert.deepEqual([event.action,pr.number,pr.state,pr.draft,pr.merged,pr.auto_merge,pr.base.ref,pr.base.sha,pr.head.ref,pr.head.sha],
      ['synchronize',455,'open',true,false,null,'main',base,branch,head]);
    assert.deepEqual([n,event.before,event.after],[455,previousHead,head]);
    // A synchronize payload can still advertise the prior test merge. The
    // checkout, two parents and both workflow SHAs determine the tested merge.
    const hint=pr.merge_commit_sha;
    assert(hint==null || hint===merge || hint===previousMerge,'Unrecognized #455 merge hint');
  }else{
    assert(!env.GITHUB_HEAD_REF && !env.GITHUB_BASE_REF);
    for(const k of ['pull_request','number','action'])assert(!Object.hasOwn(event,k));
    assert.deepEqual([event.ref,event.before,event.after,event.head_commit.id,event.created,event.deleted,event.forced],
      ['refs/heads/main',base,merge,merge,false,false,false]);
    n=455;
    assert.equal(frame.subject,title(n));
    assert.equal(event.head_commit.message.split('\n')[0],title(n));
  }
  const bound=verification(draft?'draft':'main',n,{merge,tree,head,runId:env.GITHUB_RUN_ID},review);
  assert.deepEqual([env.GITHUB_ACTIONS,env.CI,env.GITHUB_EVENT_NAME,env.GITHUB_RUN_ATTEMPT,env.GITHUB_JOB,
    env.GITHUB_REPOSITORY,env.GITHUB_REPOSITORY_ID,env.GITHUB_REPOSITORY_OWNER_ID,env.GITHUB_REF,env.GITHUB_SHA,
    env.GITHUB_WORKFLOW_REF,env.GITHUB_WORKFLOW_SHA],
    ['true','true',draft?'pull_request':'push','1','validate',repo,'1366223729','152733483',bound.ref,merge,
      repo+'/.github/workflows/validate.yml@'+bound.ref,merge]);
  const expected=load(path.resolve(__dirname,'../..'));
  assert.deepEqual([s,a],[expected.s,expected.a]);
  return bound;
}
function current(root) {
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true' && ['pull_request','push'].includes(env.GITHUB_EVENT_NAME),'Only Technical links validation');
  const review=load(root), frame=checkout(root,review,true);
  assert.equal(sha(bytes(root,workerPath)),worker);
  return context(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH)),frame,review,Date.now());
}
function receiptMatches(r,bound,now) {
  const expected=load(path.resolve(__dirname,'../..'));
  assert.deepEqual(bound,verification(bound.phase,bound.pr,bound,expected));
  assert.deepEqual(Object.keys(r).sort(),
    'advisor artifacts cases commit completedAt editorial navigation outcome publicationAllowed rippleScroll runId schemaVersion startedAt target tree verification'.split(' ').sort());
  assert.deepEqual([r.schemaVersion,r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.verification],
    [bound.schema,'passed',false,bound.runId,bound.merge,bound.tree,bound]);
  assert.equal(r.navigation?.cases?.length,6);
  assert(r.navigation.cases.every(c=>c.passed===true && c.headerDisclosure===true),'Missing date disclosure');
  assert(Number.isSafeInteger(now) && time(bound.checkedAt)<=time(r.startedAt) && time(r.startedAt)<time(r.completedAt) &&
    time(r.completedAt)<=now && now<time(bound.expiresAt),'Outside Technical links receipt window');
}
function evaluate(input,receipt,bound,assess,policy,baseline,now) {
  receiptMatches(receipt,bound,now);
  const {evaluatedAt,...actual}=input,{evaluatedAt:ignored,...expected}=baseline;
  assert.deepEqual(actual,expected);
  assert(time(receipt.completedAt)<=time(evaluatedAt) && time(evaluatedAt)<=now);
  require('./milestone-b-pr.cjs').keyboard(receipt.cases);
  const gates=['keyboard','html-reopen','pdf-rendering','themes-and-narrow-screens'];
  const checks=Object.fromEntries(gates.map(g=>[g,{outcome:'passed',checkedAt:receipt.completedAt,
    evidence:{type:bound.schema,commit:receipt.commit,runId:receipt.runId}}]));
  const result=assess(input,policy,{checks,diagnosticOnly:true});
  assert(result.status==='hold' && result.elapsedHours!==null && result.elapsedHours>=result.minimumHours);
  assert.deepEqual([result.missing,result.failed,result.scopedOut,result.unresolved],[[],[],[],[]]);
  return {status:'hold',verification:bound,validation:'passed',reason:'Verification only. Publication remains held.',...limits};
}
module.exports={schemas,mainSchema,title,base,previousHead,projectReader,repo,branch,schema,limits,record,additions,
  load,inventory,commitBody,validate,freshExecution,context,current,receiptMatches,evaluate};
