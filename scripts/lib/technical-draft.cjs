'use strict';
// A new opening has no preassigned number or test merge. Bind both at validation.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const previous=require('./technical-local.cjs');
const sha=v=>createHash('sha256').update(v).digest('hex');
const digest=v=>sha(JSON.stringify(v));
const base='93dd195a0deddcd80af0ea0153be86120b19ed2e';
const baseTree='fda6797214aefa0425b3a834a58e93ddb0724904';
const repo='LeiterConsulting/splunk-version-value-explorer';
const branch='codex/technical-link-6d04da73e29c';
const schema='technical-link-opened-draft-v1';
const limits={...require('./milestone-b-cloud.cjs').limits,mainAllowed:false,attestationAllowed:false};
const record='docs/audits/technical-draft.json', gate='scripts/lib/technical-draft.cjs';
const additions=[record,gate,'tests/technical-draft.test.cjs'];
const pin='f9d2d03e79fa88f197d7d2d59d0e05f1ad0bed8cebb821ef2dbaceac0dd9654a';
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0',GIT_ALLOW_PROTOCOL:''}});
}
function audit(s,a){
  assert.deepEqual([s.base,s.baseTree,s.branch,s.schema,s.limits,s.expiresAt],
    [base,baseTree,branch,schema,limits,'2027-01-01T15:12:53Z']);
  assert.deepEqual([s.accepted.commit,s.accepted.tree,s.accepted.package,s.reader.reader],
    ['2b79d080d05502da743aa698cbcdbb348506469b','f6adf865384ab5c4cb01a2af4071a4d7f80e5ca4',
      '0d6ef2b7a79bcfdf6a574af371906f2642a5bb650651e19eac33cc4dbb1a346e','vc-6d04da73e29cb24c']);
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-technical-draft-verification-only',
    checkedAt:a.checkedAt,scopeSHA256:digest(s),findings:a.findings,limits});
  assert(a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  const dates=[s.accepted.reviewedAt,s.accepted.acceptedAt,s.preparedAt,a.checkedAt,s.expiresAt].map(time);
  assert(dates.every((d,i)=>!i||dates[i-1]<=d));
}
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
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed technical draft record');
  const {scope:s,audit:a}=JSON.parse(raw);
  const token="const pin='"+pin+"';", code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  audit(s,a);
  assert(time(a.checkedAt)<=Date.now()&&Date.now()<time(s.expiresAt),'Outside technical draft window');
  const data=bytes(root,previous.record);
  assert.equal(sha(data),s.accepted.controls);
  const {scope:p,audit:prior}=JSON.parse(data);
  assert.equal(digest(p),prior.scopeSHA256);
  assert.equal(prior.scopeSHA256,s.accepted.scope);
  const g=p.guidance,e=p.evidence;
  assert.deepEqual([g.scopeSHA256,prior.hostedAllowed,e.comparisonsSHA256,e.recheckBefore],
    [digest(g.scope),false,s.observations,s.expiresAt]);
  assert.deepEqual([e.sourceDocuments,e.references,e.uses,e.comparisons,e.unresolved,e.retained,e.historicalOnly],
    [55,57,111,189,0,10,4]);
  assert.deepEqual([e.holds,e.pauses,e.archives,e.deferred,e.sourceDatesAdvanced,e.reviewCredit],[8,14,2,'SPL-313801',0,0]);
  const inherited={...g.scope.protected,...p.protected,...g.scope.changed,...p.controls};
  for(const [f,h] of Object.entries(s.before))assert.equal(inherited[f],h,f);
  assert.deepEqual(Object.keys(s.changes).sort(),[...Object.keys(s.before),additions[2]].sort());
  for(const [f,h] of Object.entries({...inherited,...s.guard,...s.changes}))assert.equal(sha(bytes(root,f)),h,f);
  assert.deepEqual(previous.projectReader(root),s.reader);
  assert.equal(g.scope.workerSHA256,s.worker);
  return {s,a,g,p};
}
function inventory(root,s){
  const legacy=require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  assert.equal(git(root,'rev-parse',base+'^{tree}').trim(),baseTree);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',base,'HEAD').trim().split('\n'),s.delta);
  const found=[];
  const kept=git(root,'ls-tree','-rz','HEAD').split('\0').filter(line=>{
    const [entry,name]=line.split('\t');
    if(!s.delta.includes(name))return true;
    const b=bytes(root,name);
    const id=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
    assert.equal(entry,'100644 blob '+id,name);
    found.push(name);
    return false;
  });
  assert.deepEqual(found.sort(),s.delta);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
}
function commitBody(tree,at){
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+base,'author '+who,'committer '+who,'',
    'Keep Technical links visible below navigation and validate draft exports. Hold publication.',''].join('\n');
}
function validate(root,differences){
  const {s,a,g,p}=load(root);
  inventory(root,s);
  const [tree,...parents]=git(root,'show','-s','--format=%T %P','HEAD').trim().split(' ');
  if(parents.length===1){
    assert.equal(git(root,'cat-file','commit','HEAD'),commitBody(tree,a.checkedAt));
  }else{
    assert.equal(parents.length,2);
    assert.equal(parents[0],base);
    assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(tree,a.checkedAt));
  }
  const rc=require('./rc2-review.cjs'), r=rc.load(root);
  assert.equal(rc.inputDigest(root,r.receipts),s.inputsSHA256);
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort());
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.deepEqual([r.holds.length,r.limitedUses.length,Object.keys(r.pauses).length],[8,2,14]);
  assert.deepEqual(require('../export-evidence.cjs').exportReader(root),s.reader);
  return {reader:s.reader,scope:g.scopeSHA256,audit:digest(g),verifier:a.scopeSHA256,
    checkedAt:a.checkedAt,cutoff:s.expiresAt,observations:s.observations,technicalRecord:s.accepted.controls,
    technicalDraft:pin,previous:p.previous,worker:s.worker};
}
function context(env,event,frame,review,now){
  const {s,a}=review;
  audit(s,a);
  assert(time(a.checkedAt)<=now&&now<time(s.expiresAt));
  const {merge,tree,head,parents,headTree,headParents}=frame;
  for(const value of [merge,head,tree])assert.match(value,/^[a-f0-9]{40}$/);
  assert.equal(new Set([base,baseTree,s.accepted.commit,s.accepted.tree,merge,head,tree]).size,7);
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[base]]);
  const id=env.GITHUB_RUN_ID,n=event.number,pr=event.pull_request;
  assert(Number.isSafeInteger(n)&&n>453);
  assert(typeof id==='string'&&/^[1-9]\d{0,19}$/.test(id)&&!s.priorRuns.includes(id));
  const ref='refs/pull/'+n+'/merge';
  for(const r of [event.repository,pr.base.repo,pr.head.repo])
    assert.deepEqual([r.id,r.full_name,r.owner.id],[1366223729,repo,152733483]);
  assert.deepEqual([env.GITHUB_ACTIONS,env.CI,env.GITHUB_EVENT_NAME,env.GITHUB_RUN_ATTEMPT,env.GITHUB_JOB,
    env.GITHUB_REPOSITORY,env.GITHUB_REPOSITORY_ID,env.GITHUB_REPOSITORY_OWNER_ID,env.GITHUB_REF,env.GITHUB_SHA,
    env.GITHUB_WORKFLOW_REF,env.GITHUB_WORKFLOW_SHA,env.GITHUB_HEAD_REF,env.GITHUB_BASE_REF],
    ['true','true','pull_request','1','validate',repo,'1366223729','152733483',ref,merge,
      repo+'/.github/workflows/validate.yml@'+ref,merge,branch,'main']);
  assert.deepEqual([event.action,pr.number,pr.state,pr.draft,pr.merged,pr.auto_merge,pr.base.ref,pr.base.sha,pr.head.ref,pr.head.sha],
    ['opened',n,'open',true,false,null,'main',base,branch,head]);
  assert(pr.merge_commit_sha==null||pr.merge_commit_sha===merge);
  return {schema,phase:'draft',repository:repo,pr:n,ref,base,head,merge,tree,runId:id,attempt:1,
    scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&env.GITHUB_EVENT_NAME==='pull_request','Only technical draft validation');
  const review=load(root);
  inventory(root,review.s);
  assert.equal(sha(bytes(root,'dist/server/index.js')),review.s.worker);
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  const [merge,tree,...parents]=show('HEAD');
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(headTree,review.a.checkedAt));
  return context(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH)),
    {merge,tree,parents,head,headTree,headParents},review,Date.now());
}
function receiptMatches(r,binding,now){
  assert(binding.phase==='draft'&&binding.schema===schema);
  assert.equal(binding.attempt,1);
  for(const [key,value] of Object.entries(limits))assert.equal(binding[key],value,key);
  assert.deepEqual([r.schemaVersion,r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.verification],
    [binding.schema,'passed',false,binding.runId,binding.merge,binding.tree,binding]);
  for(const k of ['draft','checks','error','admission','simulated','synthetic',
    ...Object.keys(limits).filter(k=>k!=='publicationAllowed')])
    assert(!Object.hasOwn(r,k),'Mixed validation receipt');
  assert.equal(r.navigation?.cases?.length,6);
  assert(r.navigation.cases.every(c=>c.passed===true&&c.headerDisclosure===true),'Missing date disclosure');
  assert(time(binding.checkedAt)<=time(r.startedAt)&&time(r.startedAt)<time(r.completedAt)&&
    time(r.completedAt)<=now&&now<time(binding.expiresAt),'Outside technical draft receipt window');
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
module.exports={base,repo,branch,schema,limits,record,additions,load,inventory,commitBody,validate,context,current,receiptMatches,evaluate};
