'use strict';
// A consistency gate for the one reviewed follow-up to draft #453.
// Only an independent GitHub readback can prove event provenance, the preceding
// successful draft run, owner authority and the signature on a future main ZIP.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const sha=x=>createHash('sha256').update(x).digest('hex');
const pin='5d7df74a4bbe2e706102c02bf57dea9382cd2b9027b74372233a42f666ddf1c5';
const gate='scripts/lib/milestone-b-main.cjs',record='docs/audits/milestone-b-main.json';
const additions=[gate,record,'tests/milestone-b-main.test.cjs'];
const changes=['scripts/check-soak.cjs','scripts/export-evidence.cjs',
  'scripts/lib/milestone-b-pr.cjs','tools/export-verification/verify.mjs'];
const delta=[...changes,...additions].sort();
const repo='LeiterConsulting/splunk-version-value-explorer',branch='codex/milestone-b-header-2fc370f8e285';
const base='202b19c77fe83f639c9038b3554e56ca4565199e',prior='8f07d5b3c1e4348629f2430a7753c4972faddcce';
const previousTree='ba412f6c1c1467f7614095a78ab313f69886f732';
// Keep the opening head as the inventory anchor. This correction must be a
// direct child of the failed synchronization, whose checkout was verified.
const failed=Object.freeze({
  head:'652ffb5a784a13cbc474587987383fbe988f4be2',
  tree:'39cd6f63bde0584bda489aac45e4837616285486',
  merge:'a69215f69592cc747e3bc909dcc1cb3c6f19c01d',
  run:'53023393443',job:'164181861916',attempt:1,outcome:'failed-before-render',
  record:'731f373b7a20907022b17af8b9124a35d4dddbb50e49e36b3259a9f3d738e6e0',
  log:'71e1aae6d610c2909fed8aaca53aeb97c754af34c73236dc6385bf74e8b86b88'
});
const workflow=repo+'/.github/workflows/validate.yml@';
const schemas={draft:'milestone-b-453-draft-v1',main:'milestone-b-453-main-v1'};
const limits={publicationAllowed:false,releaseApproval:false,exportCredit:false,reviewCredit:0,
  sourceDatesAdvanced:0,transfer:false,signed:false,editorialAuthority:false,hostedRunAuthorized:false};
const title='Merge pull request #453 from LeiterConsulting/'+branch;
function time(s){
  const ms=Date.parse(s),iso=new Date(ms).toISOString();
  assert(s===iso||s===iso.replace('.000Z','Z'),'Expected canonical UTC');
  return ms;
}
function bytes(root,name){
  const f=path.resolve(root,name);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(f);
}
function audit(s,a){
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-453-sync-fix-only',
    scopeSHA256:sha(JSON.stringify(s)),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(Array.isArray(a.findings)&&a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert.deepEqual([s.pr,s.branch,s.base,s.prior,s.previousTree,s.schemas,s.limits],[453,branch,base,prior,previousTree,schemas,limits]);
  assert.deepEqual(s.failed,failed);
  assert.equal(s.previousMerge,'ebc174a9d3d7061aea30a94c9a54df745d48a8b7');
  assert.deepEqual([s.previousRun,s.previousReceipt,s.expiresAt],['53013462466',
    '62369f1451bae3d73d6dbb90d12ac46ff81d1d00e0cf7f9543e11f0a1903cc5b','2027-01-01T15:12:53Z']);
  assert(time(s.recheckedAt)<=time(s.preparedAt)&&time(s.preparedAt)<=time(a.checkedAt)&&time(a.checkedAt)<time(s.expiresAt));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed #453 assessment');
  const {scope:s,audit:a}=JSON.parse(raw);
  audit(s,a);
  const token="const pin='"+pin+"';",code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.deepEqual(Object.keys(s.files).sort(),delta.filter(x=>x!==record&&x!==gate));
  assert.deepEqual(Object.keys(s.before).sort(),changes);
  for(const [f,h]of Object.entries(s.files))assert.equal(sha(bytes(root,f)),h,f);
  return {s,a};
}
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',
    env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'}});
}
function commitBody(tree,at){
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+failed.head,'author '+who,'committer '+who,'',
    'Verify the checked-out merge on draft #453 synchronization. Hold publication.',''].join('\n');
}
function inventory(root,s){
  const legacy=require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  assert.equal(git(root,'show','-s','--format=%T %P',prior).trim(),previousTree+' '+base);
  assert.equal(git(root,'show','-s','--format=%T %P',failed.head).trim(),failed.tree+' '+prior);
  assert.equal(sha(git(root,'show',failed.head+':'+record)),failed.record);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',failed.head,'HEAD').trim().split('\n'),[...additions].sort());
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',prior,'HEAD').trim().split('\n'),delta);
  const tree=git(root,'ls-tree','-rz','HEAD').split('\0'),found=[];
  const kept=tree.filter(line=>{
    const name=line.slice(line.indexOf('\t')+1);
    if(!delta.includes(name))return true;
    assert.match(line,/^100644 blob [0-9a-f]{40}\t/);
    assert.equal(line.split('\t')[0].split(' ')[2],git(root,'hash-object','--no-filters','--',name).trim());
    found.push(name);return false;
  });
  assert.deepEqual(found.sort(),delta);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
  for(const f of changes)assert.equal(sha(git(root,'show',prior+':'+f)),s.before[f]);
  const old=git(root,'show',prior+':'+changes[2]);
  const token="const pin='"+s.previousRecord+"';";
  assert.equal(old.split(token).length,2);
  assert.equal(sha(old.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.previousTemplate);
  assert.equal(sha(bytes(root,'dist/server/index.js')),s.worker);
}
function context(env,event,frame,review,now){
  const {s,a}=review;
  assert(time(a.checkedAt)<=now&&now<time(s.expiresAt),'Outside #453 verification window');
  const {merge,tree,head,parents,headTree,headParents}=frame;
  for(const value of [merge,head,tree])assert.match(value,/^[a-f0-9]{40}$/);
  assert.equal(new Set([prior,base,s.previousMerge,failed.head,failed.merge,merge,head]).size,7);
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[failed.head]]);
  const id=env.GITHUB_RUN_ID;
  assert(typeof id==='string'&&/^[1-9]\d{0,19}$/.test(id)&&id!==s.previousRun&&id!==failed.run);
  const repository=r=>assert.deepEqual([r.id,r.full_name,r.owner.id],[1366223729,repo,152733483]);
  repository(event.repository);
  const isDraft=env.GITHUB_EVENT_NAME==='pull_request';
  const phase=isDraft?'draft':'main',ref=isDraft?'refs/pull/453/merge':'refs/heads/main';
  assert.deepEqual([env.GITHUB_ACTIONS,env.GITHUB_EVENT_NAME,env.GITHUB_RUN_ATTEMPT,env.GITHUB_JOB,
    env.GITHUB_REPOSITORY,env.GITHUB_REPOSITORY_ID,env.GITHUB_REF,env.GITHUB_SHA,
    env.GITHUB_WORKFLOW_REF,env.GITHUB_WORKFLOW_SHA],
    ['true',isDraft?'pull_request':'push','1','validate',repo,'1366223729',ref,merge,workflow+ref,merge]);
  if(isDraft){
    const pr=event.pull_request;
    repository(pr.base.repo);repository(pr.head.repo);
    assert.deepEqual([event.action,event.number,event.before,event.after,pr.number,pr.state,pr.draft,pr.merged,
      pr.base.ref,pr.base.sha,pr.head.ref,pr.head.sha,env.GITHUB_HEAD_REF,env.GITHUB_BASE_REF],
      ['synchronize',453,failed.head,head,453,'open',true,false,'main',base,branch,head,branch,'main']);
    // GitHub can snapshot the preceding test merge before recomputing it.
    // This hint never supplies the checkout, tree, parents or receipt identity.
    const hint=pr.merge_commit_sha;
    assert(hint==null||hint===merge||hint===failed.merge,'Unrecognized #453 merge hint');
  }else{
    assert(!env.GITHUB_HEAD_REF&&!env.GITHUB_BASE_REF&&!event.pull_request);
    assert.deepEqual([event.ref,event.before,event.after,event.head_commit.id,event.created,event.deleted,event.forced],
      [ref,base,merge,merge,false,false,false]);
    assert.equal(frame.subject,title);
    assert.equal(event.head_commit.message.split('\n')[0],title);
  }
  return {schema:schemas[phase],phase,repository:repo,pr:453,ref,base,prior:failed.head,head,merge,tree,runId:id,attempt:1,
    scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&['pull_request','push'].includes(env.GITHUB_EVENT_NAME),'Only #453 validation');
  const review=load(root);
  inventory(root,review.s);
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  const [merge,tree,...parents]=show('HEAD');
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(headTree,review.a.checkedAt),'Unexpected #453 head commit');
  const subject=git(root,'show','-s','--format=%s','HEAD').trim();
  return context(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH)),
    {merge,tree,parents,head,headTree,headParents,subject},review,Date.now());
}
function receiptMatches(r,binding,now){
  assert(['main','draft'].includes(binding.phase)&&binding.schema===schemas[binding.phase]);
  assert.deepEqual([r.schemaVersion,r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.verification],
    [binding.schema,'passed',false,binding.runId,binding.merge,binding.tree,binding]);
  for(const k of ['draft','checks','signed','releaseApproval','error','admission','exportCredit','simulated','synthetic'])
    assert(!Object.hasOwn(r,k),'Mixed validation receipt');
  assert.equal(r.navigation?.cases?.length,6);
  assert(r.navigation.cases.every(c=>c.passed===true&&c.headerDisclosure===true),'Missing date disclosure');
  assert(time(binding.checkedAt)<=time(r.startedAt)&&time(r.startedAt)<time(r.completedAt)&&
    time(r.completedAt)<=now&&now<time(binding.expiresAt),'Outside #453 receipt window');
}
function evaluate(input,receipt,binding,assess,policy,baseline,now){
  receiptMatches(receipt,binding,now);
  const {evaluatedAt,...actual}=input,{evaluatedAt:ignored,...expected}=baseline;
  assert.deepEqual(actual,expected);
  assert(time(receipt.completedAt)<=time(evaluatedAt)&&time(evaluatedAt)<=now);
  require('./milestone-b-pr.cjs').keyboard(receipt.cases);
  const gates=['keyboard','html-reopen','pdf-rendering','themes-and-narrow-screens'];
  const checks=Object.fromEntries(gates.map(g=>[g,{outcome:'passed',checkedAt:receipt.completedAt,
    evidence:{type:binding.schema,commit:receipt.commit,runId:receipt.runId}}]));
  const result=assess(input,policy,{checks,diagnosticOnly:true});
  assert(result.status==='hold'&&result.elapsedHours!==null&&result.elapsedHours>=result.minimumHours);
  assert.deepEqual([result.missing,result.failed,result.scopedOut,result.unresolved],[[],[],[],[]]);
  return {status:'hold',verification:binding,validation:'passed',reason:'Verification only. Publication remains held.',...limits};
}
module.exports={additions,changes,delta,schemas,limits,load,audit,inventory,commitBody,context,current,receiptMatches,evaluate};
