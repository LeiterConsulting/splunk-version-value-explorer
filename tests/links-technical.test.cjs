'use strict';
// Synthetic in-memory events exercise verification only. No runner dispatch.
const test=require('node:test'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const gate=require('../scripts/lib/links-technical.cjs');
const api=require('../scripts/export-evidence.cjs');
const root=process.cwd(), repo='LeiterConsulting/splunk-version-value-explorer';
const branch='codex/forwarder-stability-bed0b619714d', base='1fac39ed85a22aa0d8dce62afa883bae2b32388a';
const oldHead='b44d91034e9137c7a55d024922f7f794bde7a098', oldTree='363fe0184f9fbeb2b34112a70ee4e28ef3e07934';
const oldRun='53147757809', prior='vc-3dda4ea72eed8223', reader='vc-05e8a856683ddb8f';
const restrictions={holds:8,restrictedArchives:2,diagnosticOnly:true,publicationAllowed:false,
  releaseApproval:false,exportCredit:false,reviewCredit:0,sourceDatesAdvanced:0,transfer:false,
  signed:false,editorialAuthority:false,hostedRunAuthorized:false,mainAllowed:false,attestationAllowed:false,
  sourceApproval:false,technicalApproval:false,hostedAllowed:false,evidenceRenewed:false};
function checkLimits(x) {
  for(const [name,value] of Object.entries(restrictions))assert.equal(x[name],value,name);
}
const previousHead='3b15784f9024c43a813c9634ab208546b5be9899';
const previousMerge='c843da6fe83bcad5c4d70536000ac08ea8a15dea';
const diagnosticHead='faa70cbbc2682c7ecf2b2cd735aab77cf0a4f9cd', diagnosticTree='0c1196d7f742571b434d19a9aa0608feb53fd4d9';
function eventFor(phase,n=455) {
  const draft=phase==='draft', ref=draft?'refs/pull/'+n+'/merge':'refs/heads/main';
  const head='a'.repeat(40), tree='c'.repeat(40), merge=(draft?'b':'d').repeat(40);
  const subject='Merge pull request #'+n+' from LeiterConsulting/'+branch;
  const repository=()=>({id:1366223729,full_name:repo,owner:{id:152733483}});
  const env={CI:'true',GITHUB_ACTIONS:'true',GITHUB_JOB:'validate',GITHUB_RUN_ATTEMPT:'1',
    GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',GITHUB_REPOSITORY_OWNER_ID:'152733483',
    GITHUB_REF:ref,GITHUB_SHA:merge,GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,
    GITHUB_WORKFLOW_SHA:merge,GITHUB_RUN_ID:draft?'81000001':'81000002',
    GITHUB_EVENT_NAME:draft?'pull_request':'push'};
  if(draft)Object.assign(env,{GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main'});
  const event=draft?{action:'synchronize',number:n,before:previousHead,after:head,repository:repository(),pull_request:{
    number:n,draft:true,state:'open',merged:false,auto_merge:null,merge_commit_sha:null,
    base:{sha:base,ref:'main',repo:repository()},head:{sha:head,ref:branch,repo:repository()}}}:
    {repository:repository(),ref,before:base,after:merge,created:false,deleted:false,forced:false,
      head_commit:{id:merge,message:subject+'\n\nValidation only'}};
  const frame={merge,head,tree,parents:[base,head],headTree:tree,headParents:[previousHead],
    subject:draft?'sandbox merge':subject};
  return {env,event,frame};
}
function context({env,event,frame},review,now){
  return gate.context(env,event,frame,review,now);
}
function changed(initial,mutate) {
  const copy=structuredClone(initial);
  mutate(copy);
  assert.notDeepEqual(copy,initial,'Ineffective test mutation '+mutate);
  return copy;
}
function receipt(b,now){
  return {schemaVersion:b.schema,runId:b.runId,commit:b.merge,tree:b.tree,verification:b,outcome:'passed',
    publicationAllowed:false,startedAt:b.checkedAt,completedAt:new Date(now-1).toISOString(),
    navigation:{outcome:'passed',cases:['default','cisco'].flatMap(theme=>[390,768,1220].map(width=>
      ({id:theme+'-'+width,passed:true,headerDisclosure:true})))},
    target:{},editorial:{},rippleScroll:{},advisor:{},artifacts:[],cases:[]};
}
function localEnvironment(env,fn){
  // Isolate the fixture from the actual runner; never load an event or issue a delivery.
  const old=process.env;
  try{process.env={...env};return fn();}
  finally{process.env=old;}
}
test('Only the immediately prior #455 test merge may be a stale hint, never a tested identity',()=>{
  const review=gate.load(root), now=Date.parse(review.a.checkedAt)+2000;
  const x=eventFor('draft'), pr=x.event.pull_request, baseline=context(x,review,now);
  delete pr.merge_commit_sha;
  assert.deepEqual(context(x,review,now),baseline);
  pr.merge_commit_sha=x.frame.merge;
  assert.deepEqual(context(x,review,now),baseline);
  pr.merge_commit_sha=previousMerge;
  assert.deepEqual(context(x,review,now),baseline);
  assert.notEqual(baseline.merge,previousMerge);
  for(const hint of [previousHead,diagnosticHead,diagnosticTree,previousMerge.slice(0,12),base,oldHead,oldTree,x.frame.head,x.frame.tree,'1'.repeat(40),
    x.frame.merge.slice(0,12),x.frame.merge.toUpperCase(),'',false,0,{},[x.frame.merge]]){
    pr.merge_commit_sha=hint;
    assert.throws(()=>context(x,review,now),/Unrecognized #455 merge hint/);
  }
  for(const mutate of [
    x=>x.event.action='opened', x=>x.event.before=oldHead, x=>x.event.after=x.frame.merge,
    x=>delete x.event.before, x=>delete x.event.after, x=>x.event.before=base,
    x=>x.event.before=x.frame.head, x=>x.event.after=previousHead, x=>x.event.action='reopened',
    x=>{x.event.action='opened';delete x.event.before;delete x.event.after;},
    x=>x.event.before=diagnosticHead, x=>x.event.before=previousMerge,
    x=>x.event.number++, x=>x.event.pull_request.number++, x=>x.event.pull_request.draft=false,
    x=>x.event.pull_request.auto_merge={}, x=>x.event.pull_request.merged=true,
    x=>x.event.pull_request.state='closed', x=>x.event.pull_request.base.sha=oldHead,
    x=>x.event.pull_request.head.sha=base, x=>x.event.pull_request.head.repo.id++,
    x=>x.event.pull_request.base.repo.owner.id++, x=>x.env.GITHUB_HEAD_REF='wrong',
    x=>x.event.pull_request.head.ref='new-branch', x=>x.event.pull_request.base.ref='other'
  ])assert.throws(()=>context(changed(eventFor('draft'),mutate),review,now),String(mutate));
});
test('Only an ordinary push of the exact reviewed merge can validate main',()=>{
  const review=gate.load(root),now=Date.parse(review.a.checkedAt)+2000;
  const x=eventFor('main');
  for(const mutate of [
    y=>y.event.ref='refs/heads/other', y=>y.event.before=oldHead, y=>y.event.after=y.frame.head,
    y=>y.event.head_commit.id=y.frame.head, y=>y.event.head_commit.message=x.frame.subject.replace('#455','#456'),
    y=>y.frame.subject=x.frame.subject.replace('#455','#456'), y=>y.event.created=true, y=>y.event.deleted=true,
    y=>y.event.forced=true, y=>y.event.pull_request=null,y=>y.event.action='opened',
    y=>y.event.number=455,y=>y.env.GITHUB_HEAD_REF=branch
  ])assert.throws(()=>context(changed(x,mutate),review,now),String(mutate));
  for(const title of [x.frame.subject+'-other',x.frame.subject.replace('LeiterConsulting','fork'),
    'Merged',x.frame.subject.replace('#455','#0455')]){
    const wrong=structuredClone(x);
    wrong.frame.subject=wrong.event.head_commit.message=title;
    assert.throws(()=>context(wrong,review,now));
  }
});

for(const phase of ['draft','main']){
  test(phase+' binds first-attempt provenance, exact parentage and independent scope',()=>{
    const review=gate.load(root),x=eventFor(phase),now=Date.parse(review.a.checkedAt)+2000;
    const b=context(x,review,now),draft=phase==='draft';
    assert.deepEqual([b.schema,b.phase,b.ref,b.pr,b.base,b.before,b.attempt,b.head,b.tree,b.merge,b.runId],
      ['technical-intro-455-'+phase+'-v2',phase,x.env.GITHUB_REF,455,base,draft?previousHead:base,1,
        x.frame.head,x.frame.tree,x.frame.merge,x.env.GITHUB_RUN_ID]);
    checkLimits(b);
    assert.equal(gate.previousHead,previousHead);
    assert.throws(()=>context(eventFor(phase,9010),review,now));
    // Only a pull_request event carries a typed number. The push carries
    // the merge subject, where 455 and String(455) produce identical bytes.
    assert.throws(()=>gate.title('455'));
    if(draft) assert.throws(()=>context(eventFor(phase,'455'),review,now));
    else assert.deepEqual(eventFor(phase,'455'),x);
    for(const n of [454,456,0,'00455',Number.MAX_SAFE_INTEGER+1])
      assert.throws(()=>context(eventFor(phase,n),review,now),String(n));
    for(const mutate of [
      y=>y.env.GITHUB_RUN_ATTEMPT='2',y=>y.env.GITHUB_RUN_ID=oldRun,y=>y.env.GITHUB_RUN_ID='53185885552',
      y=>y.frame.tree=y.frame.headTree='7efffcec7dca50a9df9ec42ef2200a061ece418c',
      y=>{y.frame.head=y.frame.parents[1]='3b15784f9024c43a813c9634ab208546b5be9899';if(draft)y.event.pull_request.head.sha=y.frame.head;},
      y=>{y.frame.merge=y.env.GITHUB_SHA=y.env.GITHUB_WORKFLOW_SHA='c843da6fe83bcad5c4d70536000ac08ea8a15dea';
        if(!draft)y.event.after=y.event.head_commit.id=y.frame.merge;},
      y=>y.env.GITHUB_RUN_ID='0',
      y=>y.env.GITHUB_REPOSITORY_ID='1',y=>y.event.repository.full_name='unreviewed/project',
      y=>y.env.GITHUB_SHA=oldHead,y=>y.env.GITHUB_WORKFLOW_SHA=y.frame.head,
      y=>y.env.GITHUB_REF='refs/heads/feature',y=>y.env.GITHUB_WORKFLOW_REF+='-copy',
      y=>y.env.GITHUB_EVENT_NAME='workflow_dispatch',y=>delete y.env.CI,y=>delete y.env.GITHUB_ACTIONS,
      y=>y.env.GITHUB_JOB='publish',y=>y.frame.parents.reverse(),y=>y.frame.headParents.push(oldHead),
      y=>y.frame.headParents[0]=base,y=>y.frame.headParents[0]=diagnosticHead,y=>y.frame.headParents[0]=oldHead,y=>y.frame.headTree=oldTree,
      y=>y.frame.tree=y.frame.headTree=oldTree,
      y=>{y.frame.merge=y.env.GITHUB_SHA=y.env.GITHUB_WORKFLOW_SHA=base;
        if(!draft)y.event.after=y.event.head_commit.id=base;},
      y=>{y.frame.head=y.frame.parents[1]=oldHead;if(draft)y.event.pull_request.head.sha=oldHead;}
    ])assert.throws(()=>context(changed(x,mutate),review,now),String(mutate));
    assert.throws(()=>context(x,review,Date.parse(b.checkedAt)-1));
    assert.throws(()=>context(x,review,Date.parse(b.expiresAt)));
    assert.throws(()=>context(x,changed(review,r=>r.s.reader.reader=prior),now));
    assert.throws(()=>context(x,changed(review,r=>r.a.scopeSHA256='0'.repeat(64)),now));
    assert.deepEqual(context(x,review,now),b);
  });
  test(phase+' rejects mixed modes, fabricated authority, stale and replayed receipts',()=>{
    const review=gate.load(root),x=eventFor(phase),now=Date.parse(review.a.checkedAt)+2000;
    const b=context(x,review,now),r=receipt(b,now);
    const match=(change,time=now)=>gate.receiptMatches({...r,...change},b,time);
    match({});
    const opposite=context(eventFor(phase==='draft'?'main':'draft'),review,now);
    assert.throws(()=>match(receipt(opposite,now)));
    assert.throws(()=>match({},Date.parse(b.expiresAt)));
    assert.throws(()=>match({},now-2));
    for(const change of [
      {schemaVersion:'technical-intro-'+phase+'-v1'},
      {schemaVersion:'forwarder-stability-'+phase+'-v1'},
      {schemaVersion:'forwarder-arrival-'+phase+'-v1'},{schemaVersion:'forwarder-contrast-'+phase+'-v1'},{schemaVersion:'local-milestone-b-diagnostic-v1'},{schemaVersion:'cloud-technical-454-'+phase+'-v4'},
      {commit:b.head},{tree:oldTree},{runId:null},{outcome:'local-passed'},{publicationAllowed:true},
      {verification:opposite},{verification:{...b,pr:b.pr+1}},{checks:{}},{admission:{}},{draft:{}},
      {simulated:true},{synthetic:true},{approval:false},{releaseApproval:true},
      {startedAt:r.completedAt},{startedAt:new Date(Date.parse(b.checkedAt)-1).toISOString()},
      {completedAt:'invalid'},{navigation:{cases:[]}}
    ])assert.throws(()=>match(change),Object.keys(change).join());
    const missing={...r};
    delete missing.artifacts;
    assert.throws(()=>gate.receiptMatches(missing,b,now));
    // A receipt and a forged binding that agree with each other still have to
    // match the reviewed scope and preserve every authority restriction.
    const falsified=[{before:null},{before:phase==='draft'?base:previousHead},{pr:456},
      {head:diagnosticHead},{tree:diagnosticTree},{merge:previousMerge},{runId:'53185885552'},
      {attempt:2},{phase:'publication'},{runId:oldRun},{tree:oldTree},
      {head:'76cc5773b942d32edc8f42baebe003bdf8d55ee0'},{tree:'5e7a97541e55c9b94e6e47641b456e6586cc4a25'},
      {tree:'dd44fcfe3cdc1d4913f6f98b5f1da7ee668e10a2'},{head:'18cc4a30242dcc3e83862b0d163bb0687087cb00'},{merge:b.head},{pr:454},{head:oldHead},{base:oldHead},{scopeSHA256:'0'.repeat(64)}];
    for(const [key,value] of Object.entries(restrictions))
      falsified.push({[key]:typeof value==='boolean'?!value:value+1});
    for(const fields of falsified){
      const forged={...b,...fields};
      assert.throws(()=>gate.receiptMatches(receipt(forged,now),forged,now),Object.keys(fields).join());
    }
    const pin=api.hash(fs.readFileSync(gate.record));
    const header={reader:review.s.reader,checkedAt:b.checkedAt,cutoff:b.expiresAt,verifier:review.a.scopeSHA256,
      linksTechnical:pin,cloudDraft:pin,cloudLocal:api.hash(fs.readFileSync(require('../scripts/lib/cloud-technical-local.cjs').record))};
    localEnvironment(x.env,()=>{
      api.assertCloudExecution(header,b);
      for(const fields of [{pr:456},{base:oldHead},{before:null},{schema:opposite.schema},{merge:oldHead},{runId:oldRun},{attempt:2},{publicationAllowed:true}])
        assert.throws(()=>api.assertCloudExecution(header,{...b,...fields}));
      assert.throws(()=>api.assertCloudExecution({...header,linksTechnical:'not-the-record'},b));
      assert.throws(()=>api.assertCloudExecution({...header,reader:{reader:prior}},b));
      assert.throws(()=>require('../scripts/lib/technical-local.cjs').requireLocal(header,r),/Local verification only/);
    });
  });
  test(phase+' requires disclosure and keyboard evidence and always holds publication',()=>{
    const {assess}=require('../scripts/check-soak.cjs');
    const baseline=require('../docs/audits/2026-10-10-version-release-watch-soak.json');
    const policy=require('../content/soak-policy.json');
    const review=gate.load(root),now=Date.parse(review.a.checkedAt)+2000;
    const b=context(eventFor(phase),review,now),r=receipt(b,now);
    r.cases=Array.from({length:260},(_,i)=>i<52?{exportsBlocked:true}:
      {keyboard:{passed:true,printTabs:6,saveTabs:1,downloadActivation:'Enter'}});
    const input={...baseline,evaluatedAt:r.completedAt};
    const check=(data,i=input)=>gate.evaluate(i,data,b,assess,policy,baseline,now);
    const result=check(r);
    assert.deepEqual([result.status,result.validation,result.verification],['hold','passed',b]);
    assert(!Object.hasOwn(result,'checks'));
    checkLimits(result);
    for(const mutate of [
      z=>z.cases.pop(),z=>delete z.cases[52].keyboard,z=>z.cases[52].exportsBlocked=true,
      z=>z.cases[53].keyboard.downloadActivation='click',z=>z.cases[54].keyboard.printTabs=0,
      z=>z.cases[55].keyboard.saveTabs=0,z=>z.cases[56].keyboard.passed=false,
      z=>z.navigation.cases.pop(),z=>z.navigation.cases[0].headerDisclosure=false,z=>z.navigation.cases[1].passed=false
    ])assert.throws(()=>check(changed(r,mutate)),String(mutate));
    assert.throws(()=>check(r,{...input,findings:[{observed:'New unresolved issue'}]}));
    assert.throws(()=>check(r,{...input,evaluatedAt:r.startedAt}));
  });
}

test('The successor holds the same decisions, dates and retired evidence on the exact reader',()=>{
  const {s,a}=gate.load(root);
  const {editorial:e,expected,proofs}=api.reviewedInputs();
  checkLimits(s.limits);
  assert.deepEqual([s.update.pr,s.update.before,s.update.priorMerge,s.update.accepted.commit,s.update.accepted.tree],
    [455,previousHead,previousMerge,diagnosticHead,diagnosticTree]);
  assert.equal(s.introduction.from,'vc-bed0b619714ddeda');
  assert.equal(s.introduction.to,reader);
  assert.equal(s.introduction.testSHA256,api.hash(fs.readFileSync('tests/intro-visibility.test.cjs')));
  assert.equal(s.introduction.checkSHA256,api.hash(fs.readFileSync('tools/export-verification/technical-links.mjs')));
  assert.equal(s.introduction.priorRecord,'18f7e53821f718d73de11afed4611a07c71a0d4eb7b3d31820621656701da9ff');
  assert.equal(s.settlement.testSHA256,api.hash(fs.readFileSync('tests/settle.test.cjs')));
  assert.equal(s.timing.badReader,'vc-11ff72557f94fe5e');
  assert.equal(s.timing.routerSHA256,api.hash(fs.readFileSync('dist/site-router.js')));
  assert.equal(s.timing.testSHA256,api.hash(fs.readFileSync('tests/timing.test.cjs')));
  assert.equal(e.header.linksTechnical,api.hash(fs.readFileSync(gate.record)));
  assert.equal(e.header.linksTechnical,e.header.cloudDraft);
  assert.equal(e.header.cloudLocal,api.hash(fs.readFileSync(require('../scripts/lib/cloud-technical-local.cjs').record)));
  assert.deepEqual([e.header.reader.reader,e.header.previous.reader.reader,e.header.verifier],[reader,prior,a.scopeSHA256]);
  assert.deepEqual(e.header.reader,api.exportReader());
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.expiresAt,e.header.cutoff,e.header.observations],['2026-12-30T14:18:51Z',s.expiresAt,s.observations]);
  assert.deepEqual([e.releaseApproval,e.exportCredit,e.hostedAllowed,e.publicationAllowed,e.signed,e.transfer,
    e.reviewCredit,e.sourceDatesAdvanced,e.editorialAuthority],[false,false,false,false,false,false,0,0,false]);
  const updated=proofs.filter(p=>p.priorProofId);
  assert.equal(proofs.length,78);
  assert.equal(updated.length,12);
  assert(updated.every(p=>p.checkedAt===null&&p.receipt===null));
  for(const file of new Set([...gate.additions,...s.patch]))
    assert.deepEqual(expected.inputs.filter(i=>i.file===file),[{file,sha256:api.hash(fs.readFileSync(file))}],file);
  assert.throws(()=>require('../scripts/lib/cloud-technical-draft.cjs').load(root));
  assert.throws(()=>require('../scripts/lib/milestone-b-review.cjs').requireDiagnostic(e,false));
  localEnvironment({},()=>assert.throws(()=>gate.current(root),/Only Technical links validation/));
});
test('The new review is invalid before its assessment or at its exclusive deadline',t=>{
  const {s,a}=gate.load(root);
  const mock=t.mock.method(Date,'now',()=>Date.parse(a.checkedAt)-1);
  try{
    assert.throws(()=>gate.load(root));
    mock.mock.mockImplementation(()=>Date.parse(s.expiresAt));
    assert.throws(()=>gate.load(root));
  }finally{mock.mock.restore();}
  assert.equal(gate.load(root).a.scopeSHA256,a.scopeSHA256);
});
test('A present but different Worker fails on prebuild and built checkouts alike',t=>{
  // Supply only a virtual invalid Worker. Leave the real tree, including an
  // absent prebuild Worker, exactly as it was before this assertion.
  const worker=path.join(root,'dist/server/index.js');
  const changes=require('../scripts/lib/editorial-history.cjs').outstanding(root);
  const stat=fs.lstatSync,real=fs.realpathSync,read=fs.readFileSync;
  const canonical=path.join(real(root),'dist/server/index.js');
  const original=stat(__filename);
  const bad=Buffer.from('wrong local Worker');
  const required=gate.load(root).s.worker;
  let observed=false;
  t.mock.method(fs,'lstatSync',(p,...args)=>p===worker?original:stat(p,...args));
  t.mock.method(fs,'realpathSync',(p,...args)=>p===worker?canonical:real(p,...args));
  t.mock.method(fs,'readFileSync',(p,...args)=>{
    if(p!==worker)return read(p,...args);
    observed=true;
    return bad;
  });
  assert.throws(()=>gate.validate(root,changes),e=>
    e.code==='ERR_ASSERTION'&&e.actual===api.hash(bad)&&e.expected===required);
  assert(observed);
});
