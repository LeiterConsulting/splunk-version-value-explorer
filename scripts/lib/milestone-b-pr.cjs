'use strict';
// A PR consistency check, never proof of GitHub provenance. A human must compare
// the original run, event, exact commits, logs and artifact on GitHub separately.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const sha=x=>createHash('sha256').update(x).digest('hex'), digest=x=>sha(JSON.stringify(x));
const pin='314bc7d1a79fdc9ce192e3a207d40f0101a6280926c3d89777ece5ef2f76d5ec';
const gate='scripts/lib/milestone-b-pr.cjs',record='docs/audits/milestone-b-header-pr.json';
const tests='tests/milestone-b-pr.test.cjs',candidate='docs/audits/milestone-b-candidate.json';
const original='scripts/lib/milestone-b-review.cjs';
const previous='docs/audits/milestone-b-pr.json';
const application=['dist/site-chrome.css','dist/content-revision.js'];
const amended=['scripts/export-evidence.cjs','tests/export-evidence.test.cjs','tests/stage1-advisor.test.cjs',
  'tools/export-verification/navigation.mjs','tools/export-verification/advisor-scoped.mjs'];
const additions=[gate,record,tests,previous],delta=[original,gate,record,tests,...application,...amended].sort();
const schema='milestone-b-header-draft-pr-v1';
const base='202b19c77fe83f639c9038b3554e56ca4565199e';
const repo='LeiterConsulting/splunk-version-value-explorer',branch='codex/milestone-b-header-2fc370f8e285';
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
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-header-draft-verifier-only',
    scopeSHA256:digest(s),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(Array.isArray(a.findings)&&a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert(time(s.preparedAt)<=time(a.checkedAt)&&time(a.checkedAt)<time(s.expiresAt));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unexpected PR assessment');
  const {scope:s,audit:a}=JSON.parse(raw);
  audit(s,a);
  // The opening assessment is immutable. The follow-up pins this adapter,
  // the prior template, and every changed input. CI also reads the original blobs.
  const {s:next,active}=require('./milestone-b-cloud.cjs').historical(root);
  assert.deepEqual([next.previousRecord,next.previousTemplate,next.previousInputs,next.reader,next.worker,next.expiresAt],
    [pin,s.template,s.inputsSHA256,s.reader,s.worker,s.expiresAt]);
  assert.deepEqual([s.base,s.branch,s.schema,s.limits],[base,branch,schema,limits]);
  assert.deepEqual(Object.keys(s.files).sort(),[original,...amended,...application,tests].sort());
  for(const [file,h] of Object.entries(s.files)){
    if(file==='scripts/export-evidence.cjs')assert.equal(next.before[file],h);
    else if(Object.hasOwn(active.before,file))assert.equal(active.before[file],h,file);
    else assert.equal(sha(bytes(root,file)),h,file);
  }
  const old=bytes(root,candidate);
  assert.equal(sha(old),'34cb49bb9f3e732cc5b67f35a827598566386237eb0583da46072ef7c3091e66');
  const {scope:c,audit:prior}=JSON.parse(old);
  // Check the superseded record as history only. Never inherit its event or receipt.
  const saved=bytes(root,previous);
  assert.equal(sha(saved),'6b2a7b7327aa2f04ee88de6fb19bcd80cc81fe48a6314f8c715fe9056f555781');
  const {scope:p,audit:oldAudit}=JSON.parse(saved);
  assert.equal(digest(p),oldAudit.scopeSHA256);
  assert.deepEqual([s.localScope,s.localCommit,s.expiresAt,c.base,s.previousInputsSHA256],
    [prior.scopeSHA256,p.localCommit,c.expiresAt,base,p.inputsSHA256]);
  for(const f of ['scripts/check-soak.cjs','tools/export-verification/verify.mjs'])
    assert.equal(next.before[f],p.files[f],f);
  assert.deepEqual(s.reader,{...c.reader,reader:'vc-2fc370f8e285d21e'});
  assert.equal(s.worker,'134efbae122d42aa75af7be93b5f87333ca2756d4d16525d375cacb3a62008d8');
  assert.equal(s.files[application[0]],'5795cf88d50b22d1fa8a2151c624612ab1b463a481903d009e3abcc4509dde5d');
  assert.equal(s.files[application[1]],'21a82203ee78d5927b4b49403ac0e29bafc465dd14b52a075f3d0234c4eba901');
  assert.equal(s.acceptanceSHA256,'43300c189e6fbd7db3ae3fbee6eca6462f3e71ceed8266319bd4f3c0e1c244fc');
  assert.equal(s.headerScope,'4a2758c0bcbf2c088ab2cc801a85cef555c650229edc18cb1f64f1a1ff69d523');
  assert.equal(s.headerAudit,'4e02557e254399f896da70f4eeb681ef1e715f8e71cb578719abef9bc499e331');
  assert.equal(s.headerReceipt,'021b1429add5fba692de521446491b684e741b6c8826c7230e052be2bb4125e5');
  assert(time(s.headerCheckedAt)<=time(s.localRenderStarted)&&time(s.localRenderStarted)<time(s.localRenderCompleted)
    && time(s.localRenderCompleted)<=time(s.acceptedAt)&&time(s.acceptedAt)<=time(s.sourceRecheckedAt)
    && time(s.sourceRecheckedAt)<=time(s.preparedAt));
  assert.equal(prior.scopeSHA256,digest(c));
  assert.equal(time(s.expiresAt),time(c.firstStarted)+86400000);
  assert(time(prior.checkedAt)<=time(s.acceptedAt)&&time(s.acceptedAt)<=time(s.preparedAt));
  return {s,a,c,p,next,active};
}
// Only these two reviewed interface files can supersede the original reader.
// The original scope and its expired assessment remain unchanged.
function controls(root,historical,inputDigest){
  const {s,c,p,next,active:current}=load(root);
  assert.equal(digest(historical),c.originalScope);
  assert.equal(historical.inputsSHA256,p.previousInputsSHA256);
  assert.equal(inputDigest,current.inputsSHA256,'Milestone B report inputs changed');
  const active={...historical.application};
  for(const file of application)active[file]=current.files[file];
  const controls={...historical.controls};
  for(const f of ['scripts/check-soak.cjs','tools/export-verification/verify.mjs'])controls[f]=p.files[f];
  for(const f of amended)controls[f]=s.files[f];
  for(const f of ['scripts/check-soak.cjs','tools/export-verification/verify.mjs','scripts/export-evidence.cjs'])
    controls[f]=next.files[f];
  const {a}=require('./milestone-b-cloud.cjs').load(root);
  for(const f of Object.keys(controls))if(Object.hasOwn(current.files,f))controls[f]=current.files[f];
  return {application:active,controls,header:{reader:current.reader,scope:current.localScope,audit:current.localAudit,
    acceptance:current.acceptance,verifier:a.scopeSHA256,checkedAt:a.checkedAt}};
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
  assert(Number.isSafeInteger(n)&&n>452&&event.action==='opened'&&pr.number===n&&pr.draft===true&&pr.state==='open');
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
    'Repair Milestone B header fit and ES Editions contrast. Draft verification only.',''].join('\n');
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&env.GITHUB_EVENT_NAME==='pull_request','Only a draft pull request');
  const review=load(root);
  inventory(root,review.s);
  assert.equal(sha(bytes(root,'dist/server/index.js')),review.s.worker,'Unexpected built Worker');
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
  assert.equal(binding.schema,schema);
  assert.equal(r.navigation?.cases?.length,6,'Missing date disclosures');
  assert(r.navigation.cases.every(c=>c.headerDisclosure===true),'Missing date disclosure');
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
