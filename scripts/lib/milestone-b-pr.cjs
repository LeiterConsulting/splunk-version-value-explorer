'use strict';
// A PR consistency check, never proof of GitHub provenance. A human must compare
// the original run, event, exact commits, logs and artifact on GitHub separately.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const sha=x=>createHash('sha256').update(x).digest('hex'), digest=x=>sha(JSON.stringify(x));
const pin='6b2a7b7327aa2f04ee88de6fb19bcd80cc81fe48a6314f8c715fe9056f555781';
const gate='scripts/lib/milestone-b-pr.cjs',record='docs/audits/milestone-b-pr.json';
const tests='tests/milestone-b-pr.test.cjs',candidate='docs/audits/milestone-b-candidate.json';
const original='scripts/lib/milestone-b-review.cjs';
const amended=['scripts/check-soak.cjs','scripts/export-evidence.cjs','tools/export-verification/verify.mjs'];
const additions=[gate,record,tests],delta=[original,...amended,...additions].sort();
const schema='milestone-b-draft-pr-v1';
const base='202b19c77fe83f639c9038b3554e56ca4565199e';
const repo='LeiterConsulting/splunk-version-value-explorer',branch='codex/milestone-b-f29cc34b2a9e';
const limits={publicationAllowed:false,releaseApproval:false,transfer:false,signed:false,
  sourceDatesAdvanced:0,reviewCredit:0,exportCredit:false,editorialAuthority:false,hostedRunAuthorized:false};
function bytes(root,file){
  const p=path.resolve(root,file);
  assert(fs.lstatSync(p).isFile()&&fs.realpathSync(p)===path.join(fs.realpathSync(root),file),file);
  return fs.readFileSync(p);
}
function time(s){
  const t=Date.parse(s),iso=new Date(t).toISOString();
  assert(s===iso||s===iso.replace('.000Z','Z'),'canonical UTC required');
  return t;
}
function audit(s,a){
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-draft-pr-verifier-only',
    scopeSHA256:digest(s),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(Array.isArray(a.findings)&&a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert(time(s.preparedAt)<=time(a.checkedAt)&&time(a.checkedAt)<time(s.expiresAt));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unexpected PR assessment');
  const {scope:s,audit:a}=JSON.parse(raw);
  audit(s,a);
  const token="const pin='"+pin+"';",code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.deepEqual([s.base,s.branch,s.schema,s.limits],[base,branch,schema,limits]);
  assert.deepEqual(Object.keys(s.files).sort(),[original,...amended,tests].sort());
  for(const [file,h] of Object.entries(s.files))assert.equal(sha(bytes(root,file)),h,file);
  const old=bytes(root,candidate);
  assert.equal(sha(old),'34cb49bb9f3e732cc5b67f35a827598566386237eb0583da46072ef7c3091e66');
  const {scope:c,audit:prior}=JSON.parse(old);
  assert.deepEqual([s.localScope,s.reader,s.expiresAt,c.base],[prior.scopeSHA256,c.reader,c.expiresAt,base]);
  assert.equal(prior.scopeSHA256,digest(c));
  assert.equal(time(s.expiresAt),time(c.firstStarted)+86400000);
  assert(time(prior.checkedAt)<=time(s.acceptedAt)&&time(s.acceptedAt)<=time(s.preparedAt));
  return {s,a,c};
}
// The frozen assessment still controls the entire application and all other
// checks. Amend only three separately hashed integration files and its gate.
function controls(root,historical,inputDigest){
  const {s,c}=load(root);
  assert.equal(digest(historical),c.originalScope);
  assert.equal(historical.inputsSHA256,s.previousInputsSHA256);
  assert.equal(inputDigest,s.inputsSHA256,'Milestone B report inputs changed');
  return {...historical.controls,...Object.fromEntries(amended.map(f=>[f,s.files[f]]))};
}
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',
    env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'}});
}
function cacheSource(line){
  assert.match(line,/^\?\? (scripts|tests|tools\/export-verification)\/__pycache__\/[a-z0-9_]+\.cpython-3\d{2}\.pyc$/,'Dirty checkout');
  const source=line.slice(3).replace('__pycache__/','').replace(/\.cpython-\d+\.pyc$/,'.py');
  const modules=['attestation_zip','prepare_export_attestation','verify_export_attestation'];
  const allowed=[...modules,'qualify_admission_exports'].map(m=>'scripts/'+m+'.py')
    .concat([...modules,'admission_export_attestation'].map(m=>'tests/test_'+m+'.py'),'tools/export-verification/pagination.py');
  assert(allowed.includes(source),'Unexpected Python cache');
  return source;
}
function inventory(root,s){
  // Only interpreter caches of the exact unittest and PDF modules may remain.
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  const lines=git(root,'ls-tree','-rz','HEAD').split('\0'),found=[];
  const kept=lines.filter(x=>{
    const name=x.slice(x.indexOf('\t')+1);
    if(!delta.includes(name))return true;
    assert.match(x,/^100644 blob [0-9a-f]{40}\t/);
    found.push(name);
    return false;
  });
  assert.deepEqual(found.sort(),delta);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256,'Unreviewed tree change');
}
function context(env,event,frame,review,now){
  const {s,a}=review,pr=event.pull_request,n=event.number,id=env.GITHUB_RUN_ID;
  assert(time(a.checkedAt)<=now && now<time(s.expiresAt),'Outside draft verification window');
  assert(Number.isSafeInteger(n)&&n>451&&event.action==='opened'&&pr.number===n&&pr.draft===true&&pr.state==='open');
  assert.deepEqual([event.repository.full_name,pr.base.repo.full_name,pr.head.repo.full_name],[repo,repo,repo]);
  assert.deepEqual([pr.base.ref,pr.base.sha,pr.head.ref],['main',base,branch]);
  const ref='refs/pull/'+n+'/merge';
  assert.deepEqual([env.GITHUB_ACTIONS,env.GITHUB_EVENT_NAME,env.GITHUB_REPOSITORY,env.GITHUB_RUN_ATTEMPT,
    env.GITHUB_JOB,env.GITHUB_REF,env.GITHUB_BASE_REF,env.GITHUB_HEAD_REF,env.GITHUB_WORKFLOW_REF],
    ['true','pull_request',repo,'1','validate',ref,'main',branch,repo+'/.github/workflows/validate.yml@'+ref]);
  assert(typeof id==='string'&&/^[1-9]\d*$/.test(id));
  const {merge,head,tree}=frame;
  for(const oid of [head,merge,tree])assert.match(oid,/^[a-f0-9]{40}$/);
  assert.equal(new Set([head,merge,base]).size,3);
  assert.deepEqual([env.GITHUB_SHA,pr.head.sha,frame.parents,frame.headParents,frame.headTree],
    [merge,head,[base,head],[base],tree]);
  // The opened event can precede mergeability calculation. Verify the actual
  // merge via its parents and identical tree even if this field is null.
  if(pr.merge_commit_sha!=null)assert.equal(pr.merge_commit_sha,merge);
  return {schema,repository:repo,number:n,runId:id,attempt:1,base,head,merge,tree,
    scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
// The tree contains the review itself. Derive the single exact unsigned draft
// commit from that tree and the review time, avoiding a circular commit pin.
function commitBody(tree,checkedAt){
  assert.match(tree,/^[a-f0-9]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(checkedAt)/1000)+' +0000';
  return ['tree '+tree,'parent '+base,'author '+who,'committer '+who,'',
    'Milestone B reader and draft verification only. Publication held.',''].join('\n');
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&env.GITHUB_EVENT_NAME==='pull_request','Only a draft pull request');
  const review=load(root);
  inventory(root,review.s);
  assert.equal(sha(bytes(root,'dist/server/index.js')),review.c.worker,'Unexpected built Worker');
  const event=JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH));
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  const [merge,tree,...parents]=show('HEAD');
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(headTree,review.a.checkedAt),'Unexpected draft commit');
  return context(env,event,{merge,tree,parents,head,headTree,headParents},review,Date.now());
}
function receiptMatches(r,binding,now){
  assert.equal(r.schemaVersion,schema);
  assert.deepEqual([r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.draft],
    ['passed',false,binding.runId,binding.merge,binding.tree,binding]);
  assert(!Object.hasOwn(r,'checks')&&!r.error);
  assert(time(binding.checkedAt)<=time(r.startedAt)&&time(r.startedAt)<=time(r.completedAt)&&
    time(r.completedAt)<=now&&now<time(binding.expiresAt),'Draft receipt outside review window');
}
function keyboard(cases){
  const valid=cases.filter(c=>c.exportsBlocked!==true);
  assert.equal(cases.length,260);
  assert.equal(valid.length,208);
  assert(valid.every(c=>c.keyboard?.passed===true&&c.keyboard.downloadActivation==='Enter'&&
    ['printTabs','saveTabs'].every(k=>Number.isSafeInteger(c.keyboard[k])&&c.keyboard[k]>0)),
    'Missing actual keyboard evidence');
}
// Never surface a general-purpose checks object or eligibility. The old soak
// fixture exempts keyboard for a factual batch. Require fresh interaction proof.
function evaluate(input,receipt,assess,policy,baseline,now){
  const {evaluatedAt,...actual}=input;
  const {evaluatedAt:ignored,...expected}=baseline;
  assert.deepEqual(actual,expected);
  assert(time(receipt.completedAt)<=time(evaluatedAt)&&time(evaluatedAt)<=now&&now<time(receipt.draft.expiresAt));
  keyboard(receipt.cases);
  const gates=['keyboard','html-reopen','pdf-rendering','themes-and-narrow-screens'];
  const checks=Object.fromEntries(gates.map(g=>[g,{outcome:'passed',checkedAt:receipt.completedAt,
    evidence:{type:schema,commit:receipt.commit,runId:receipt.runId}}]));
  const result=assess(input,policy,{checks,diagnosticOnly:true});
  assert(result.status==='hold'&&result.elapsedHours!==null&&result.elapsedHours>=result.minimumHours);
  assert.deepEqual([result.missing,result.failed,result.scopedOut,result.unresolved],[[],[],[],[]]);
  return {status:'hold',draftValidation:'passed',reason:'Draft verification only. Main and publication remain blocked.',
    draft:receipt.draft,...limits};
}
module.exports={schema,additions,candidate,delta,audit,load,controls,inventory,cacheSource,context,commitBody,current,receiptMatches,keyboard,evaluate};
