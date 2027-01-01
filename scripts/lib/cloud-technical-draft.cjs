'use strict';
// Consistency check for a draft update and its matching main validation. GitHub provenance and permission are separate.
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
const openingHead='56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19';
const openingTree='69896747da7d2e2e4e56241e735e2809c4563aed';
const openingMerge='33493dbea9e4b0e03b7b8eee862837ae9af872a7';
const earlier=Object.freeze({
  head:'b6538b40499afefdb58af5eb997b2858088a2729',
  tree:'dbe16f375adfc35a9a2443122e1fcefa43d9adff',
  merge:'5cb5ee793f5b5a5ea7d754d91f474cb20170ac98',
  run:'53097552392'
});
const failed=Object.freeze({
  head:'673b459c2d6cb903ba5d2d93421466a5a384f12b',
  tree:'b9f5247019b4c23e19de25ffbbf82f754f8b372a',
  merge:'93c1443ba797f7f9d8823c64b21096c30f5d9ccd',
  run:'53141730575'
});
const previousHead=failed.head;
const priorRuns=['53013462466','53023393443','53031567027','53063466261','53070720797','53083859148',earlier.run,failed.run];
const schema='cloud-technical-454-draft-v4',mainSchema='cloud-technical-454-main-v4';
const schemas=Object.freeze({draft:schema,main:mainSchema});
const title='Merge pull request #454 from LeiterConsulting/'+branch;
const hintRecord='docs/audits/cloud-technical-hint.json';
const hintPin='6363f07cc8044645341e2eab7990bec91ea5d3d7f28ad0079e3def4394fcfc5b';
const predecessor='docs/audits/cloud-technical-draft.json';
const predecessorPin='e26ac0eee6683273ffaa1ddfd2e405239cbc160e7b33b1263ffb5cfbb95d6a83';
const combined='docs/audits/cloud-technical-combined.json';
const combinedPin='ee268bbaad950afe8f33db62524ec2e97c8bd35f8b2dd785fec68b3fb7d6ad1a';
const record='docs/audits/cloud-technical-successor.json',gate='scripts/lib/cloud-technical-draft.cjs';
const test='tests/cloud-technical-draft.test.cjs';
const controls=[test,'tests/cloud-technical-local.test.cjs'];
const priorControls=['scripts/export-evidence.cjs',...controls,
  'tests/helpers/cloud-history.cjs','tools/export-verification/verify.mjs'];
const additions=[predecessor,hintRecord,combined,record,gate,...priorControls];
const local=require('./cloud-technical-local.cjs');
const limits={...local.limits,hostedRunAuthorized:false};
const pin='4c76f525bd186e040d80981a263ea59c0261ba93eb1cdf621b12e294b78e71d3';
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0',GIT_ALLOW_PROTOCOL:''}});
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
function audit(s,a){
  assert.deepEqual([s.schema,s.base,s.baseTree,s.before,s.branch,s.pr,s.limits,s.expiresAt],
    [schema,base,baseTree,previousHead,branch,454,limits,'2027-01-02T06:26:21Z']);
  assert.equal(s.mainSchema,mainSchema);
  assert.equal(s.hint,hintPin);
  // This window covers only retrieval and comparison of the approved sources.
  // It confers no claim credit or change to prior evidence deadlines.
  const r=s.refresh;
  assert.deepEqual([r.priorCutoff,r.priorComparisonsSHA256,r.firstObserved,r.recheckBy,r.comparisonsSHA256],
    ['2027-01-01T15:12:53Z','32c4245227266fa0152e507eac100589300410a2453680e6c1f640e4afc3801d',
     '2027-01-01T06:26:21Z',s.expiresAt,s.observations]);
  assert.deepEqual([r.sourceDocuments,r.references,r.uses,r.priorPaths,r.comparisons,r.flagged,r.resolved,r.unresolved,
    r.retained,r.historicalOnly,r.holds,r.pauses,r.archives,r.deferred,r.reviewCredit,r.sourceDatesAdvanced,
    r.sourceApproval,r.publicationAllowed],[55,57,111,209,189,15,15,0,10,4,8,14,2,'SPL-313801',0,0,false,false]);
  for(const k of ['planSHA256','captureSHA256','comparisonsSHA256','resolutionSHA256','continuitySHA256'])
    assert.match(r[k],/^[0-9a-f]{64}$/);
  assert.notEqual(s.observations,r.priorComparisonsSHA256);
  assert(time(r.firstObserved)<time(r.captureCompletedAt)&&time(r.captureCompletedAt)<=time(s.preparedAt));
  assert(time(r.captureCompletedAt)<time(r.priorCutoff)&&time(r.recheckBy)-time(r.firstObserved)===86400000);
  assert(time(r.oldestRetainedExpiry)>time(r.recheckBy));
  assert.deepEqual(s.failed,failed);
  assert.deepEqual(s.priorRuns,priorRuns);
  assert.deepEqual(s.patch,[record,gate,...controls].sort());
  assert.equal(s.combined,combinedPin);
  assert.equal(s.predecessor,predecessorPin);
  assert.deepEqual([s.accepted.commit,s.accepted.tree,s.accepted.package,s.accepted.receipt,s.accepted.record],
    ['79d99493e654207db5ee30000017f8d3760eb751','8299c1a154d8dc66f72964e9f5a57c226265427e',
     '5f1a971e6dcfa5024d6ffe56d95d246465a0f065ee7d3e2c4100503a2b66bc18',
     '927b5dc2cdeaee675554bd2083f89da15ebd5d198dd09635e9e6ab1c692659fc',
     'b6a7705717c2ff92e9b52ee093e8884833e89cf64c94dfb8b3db54f8502fd2c2']);
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-cloud-successor-verification-only',
    scopeSHA256:digest(s),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  const dates=[s.accepted.reviewedAt,s.accepted.acceptedAt,s.preparedAt,a.checkedAt,s.expiresAt].map(time);
  assert(dates.every((d,i)=>!i||dates[i-1]<=d));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed Cloud draft');
  const {scope:s,audit:a}=JSON.parse(raw);
  const token="const pin='"+pin+"';", code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  audit(s,a);
  previous.interval(a.checkedAt,a.checkedAt,Date.now(),s.preparedAt,s.expiresAt);
  const history=bytes(root,combined);
  assert.equal(sha(history),combinedPin);
  const {scope:v3,audit:last}=JSON.parse(history);
  assert.deepEqual([v3.schema,v3.mainSchema,v3.before,v3.failed,last.decision,last.scopeSHA256],
    ['cloud-technical-454-draft-v3','cloud-technical-454-main-v3',earlier.head,earlier,
      'qualified-cloud-combined-verification-only',digest(v3)]);
  assert(time(last.checkedAt)<=time(s.preparedAt));
  assert.deepEqual([...v3.priorRuns,failed.run],s.priorRuns);
  assert.deepEqual(v3.patch,[hintRecord,combined,gate,...priorControls].sort());
  // The predecessor already changed the export consumers. This update changes only verification.
  for(const key of ['base','baseTree','pr','branch','accepted','reader','worker','limits','previousProofs',
    'inputsSHA256','refresh','observations','expiresAt','hint','hintTest','hintTemplate','predecessor'])
    assert.deepEqual(s[key],v3[key],key);
  const hint=bytes(root,hintRecord);
  assert.equal(sha(hint),hintPin);
  const {scope:h,audit:ha}=JSON.parse(hint);
  assert.deepEqual([h.schema,h.before,ha.scopeSHA256,ha.decision],
    ['cloud-technical-draft-update-v2',earlier.head,digest(h),'qualified-cloud-hint-verification-only']);
  assert(time(ha.checkedAt)<=time(s.refresh.firstObserved));
  assert.deepEqual([h.expiresAt,h.observations,h.test,h.template],
    [s.refresh.priorCutoff,s.refresh.priorComparisonsSHA256,s.hintTest,s.hintTemplate]);
  for(const key of ['base','baseTree','pr','branch','accepted','reader','worker','limits','priorRuns','failed','previousProofs'])
    assert.deepEqual(v3[key],h[key],key);
  const original=bytes(root,predecessor);
  assert.equal(sha(original),predecessorPin);
  const {scope:first,audit:firstAudit}=JSON.parse(original);
  assert.deepEqual([first.schema,first.before,firstAudit.scopeSHA256,firstAudit.decision],
    ['cloud-technical-draft-update-v1',openingHead,digest(first),'qualified-cloud-draft-verification-only']);
  assert(time(firstAudit.checkedAt)<=time(s.preparedAt));
  assert.deepEqual([...first.priorRuns,earlier.run],v3.priorRuns);
  for(const key of ['base','baseTree','pr','branch','accepted','reader','worker','limits',
    'previousProofs','observations','expiresAt','inputsSHA256'])assert.deepEqual(h[key],first[key],key);
  const accepted=bytes(root,local.record);
  assert.equal(sha(accepted),s.accepted.record);
  const {scope:b,audit:acceptedAudit}=JSON.parse(accepted);
  assert.deepEqual([digest(b),acceptedAudit.scopeSHA256,acceptedAudit.limits,acceptedAudit.decision],
    [s.accepted.scope,s.accepted.scope,local.limits,'qualified-cloud-local-diagnostic-only']);
  assert.deepEqual([s.reader,s.worker,h.observations,h.expiresAt,s.accepted.inputsSHA256,s.previousProofs],
    [b.reader,b.worker,b.observations,b.expiresAt,b.inputsSHA256,b.previousProofs]);
  assert.deepEqual([b.ui.package,b.base,b.baseTree,b.worker,b.reader.reader],
    [s.accepted.package,openingHead,openingTree,'7e33077347ccc5f34db6106e6b99f76c8a61fda2af920b579f99524123802201','vc-3dda4ea72eed8223']);
  const old=bytes(root,'docs/audits/technical-draft.json');
  assert.equal(sha(old),'f9d2d03e79fa88f197d7d2d59d0e05f1ad0bed8cebb821ef2dbaceac0dd9654a');
  const {scope:d,audit:q}=JSON.parse(old);
  assert.equal(digest(d),q.scopeSHA256);
  assert.deepEqual([d.accepted.controls,d.reader.reader,d.expiresAt,d.worker],
    [b.prior,'vc-6d04da73e29cb24c',h.expiresAt,'258ea881750256209eb25533ac266d945e854863e1fdb3c30c3a1dc2a37bdc99']);
  assert.equal(s.worker,'7e33077347ccc5f34db6106e6b99f76c8a61fda2af920b579f99524123802201');
  const data=bytes(root,previous.record);
  assert.equal(sha(data),b.prior);
  const {scope:p,audit:prior}=JSON.parse(data);
  assert.equal(digest(p),prior.scopeSHA256);
  assert.equal(prior.scopeSHA256,d.accepted.scope);
  const g=p.guidance,e=p.evidence;
  assert.deepEqual([g.scopeSHA256,prior.hostedAllowed,e.comparisonsSHA256,e.recheckBefore],
    [digest(g.scope),false,h.observations,h.expiresAt]);
  assert.deepEqual([e.sourceDocuments,e.references,e.uses,e.comparisons,e.unresolved,e.retained,e.historicalOnly],
    [55,57,111,189,0,10,4]);
  assert.deepEqual([e.holds,e.pauses,e.archives,e.deferred,e.sourceDatesAdvanced,e.reviewCredit],[8,14,2,'SPL-313801',0,0]);
  assert.equal(e.comparisonsSHA256,d.observations);
  assert.notEqual(h.inputsSHA256,b.inputsSHA256);
  assert.notEqual(s.inputsSHA256,h.inputsSHA256);
  const inherited={...b.guard,...b.changed};
  for(const [f,v] of Object.entries(inherited))assert.equal(first.replaced[f]||first.guard[f],v,f);
  assert.deepEqual(Object.keys(first.changed).sort(),[...Object.keys(first.replaced),test].sort());
  assert.deepEqual(first.delta,[...new Set([...b.delta,...Object.keys(first.changed),predecessor,gate])].sort());
  assert.deepEqual(h.delta,[...first.delta,hintRecord].sort());
  assert.deepEqual(v3.delta,[...new Set([...first.delta,...v3.patch])].sort());
  assert.deepEqual(s.delta,[...v3.delta,record].sort());
  assert.equal(v3.previousTest,first.changed[test]);
  assert.equal(s.previousTest,v3.test);
  const approved={...first.guard,...first.changed};
  assert.deepEqual(Object.keys(v3.updated).sort(),priorControls);
  assert.deepEqual(Object.keys(v3.replaced).sort(),priorControls);
  for(const f of priorControls){
    assert.equal(v3.replaced[f],approved[f],f);
    assert.notEqual(v3.updated[f],v3.replaced[f],f);
  }
  assert.deepEqual(Object.keys(s.updated).sort(),controls);
  assert.deepEqual(Object.keys(s.replaced).sort(),controls);
  for(const f of controls){
    assert.equal(s.replaced[f],v3.updated[f],f);
    assert.notEqual(s.updated[f],s.replaced[f]);
  }
  assert.equal(s.test,s.updated[test]);
  for(const [f,v] of Object.entries({...approved,...v3.updated,...s.updated}))
    assert.equal(sha(bytes(root,f)),v,f);
  return {s,a,b};
}
function projectReader(root){return load(root).s.reader;}
function inventory(root,s){
  const legacy=require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  assert.equal(git(root,'rev-parse',base+'^{tree}').trim(),baseTree);
  assert.equal(git(root,'show','-s','--format=%T %P',openingHead).trim(),openingTree+' '+base);
  assert.equal(git(root,'show','-s','--format=%T %P',earlier.head).trim(),earlier.tree+' '+openingHead);
  assert.equal(git(root,'show','-s','--format=%T %P',previousHead).trim(),failed.tree+' '+earlier.head);
  const prior=JSON.parse(bytes(root,combined)).scope;
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',earlier.head,previousHead).trim().split('\n'),prior.patch);
  for(const f of priorControls)assert.equal(sha(git(root,'show',earlier.head+':'+f)),prior.replaced[f],f);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',previousHead,'HEAD').trim().split('\n'),s.patch);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',openingHead,'HEAD').trim().split('\n'),s.delta);
  for(const f of controls)assert.equal(sha(git(root,'show',previousHead+':'+f)),s.replaced[f],f);
  const found=[];
  const kept=git(root,'ls-tree','-rz','HEAD').split('\0').filter(line=>{
    const [entry,name]=line.split('\t');
    if(!s.patch.includes(name))return true;
    const b=bytes(root,name);
    const id=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
    assert.equal(entry,'100644 blob '+id,name);
    found.push(name);
    return false;
  });
  assert.deepEqual(found.sort(),s.patch);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
}
function commitBody(tree,at){
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+previousHead,'author '+who,'committer '+who,'',
    'Isolate the Cloud verifier test from runner settings on draft 454 and main. Hold publication.',''].join('\n');
}
function validate(root,differences){
  const {s,a,b}=load(root);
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
  if(fs.existsSync(path.join(root,'dist/server/index.js')))
    assert.equal(sha(bytes(root,'dist/server/index.js')),s.worker);
  return {reader:s.reader,scope:b.ui.scope,audit:b.ui.audit,verifier:a.scopeSHA256,
    checkedAt:a.checkedAt,cutoff:s.expiresAt,observations:s.observations,technicalRecord:b.prior,
    cloudLocal:s.accepted.record,cloudDraft:pin,previous:{reader:previous.projectReader(root)},worker:s.worker};
}
// A hint can never supply an execution identity, including in the receipt.
function freshExecution({merge,head,tree,runId}){
  for(const value of [merge,head,tree])assert.match(value,/^[a-f0-9]{40}$/);
  const history=[base,baseTree,openingHead,openingTree,openingMerge,earlier.head,earlier.tree,earlier.merge,failed.head,failed.tree,failed.merge,
    '823255c8edfca60fa256f4cb49a5258a33ba9b6a','8da5696a55d9f87b67301309d9779c846056353b',
    '79d99493e654207db5ee30000017f8d3760eb751','8299c1a154d8dc66f72964e9f5a57c226265427e'];
  assert.equal(new Set([...history,merge,head,tree]).size,history.length+3);
  assert(typeof runId==='string'&&/^[1-9]\d{0,19}$/.test(runId)&&!priorRuns.includes(runId));
}
function context(env,event,frame,review,now){
  const {s,a}=review;
  audit(s,a);
  assert(time(a.checkedAt)<=now&&now<time(s.expiresAt));
  const {merge,tree,head,parents,headTree,headParents}=frame;
  freshExecution({merge,head,tree,runId:env.GITHUB_RUN_ID});
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[previousHead]]);
  const id=env.GITHUB_RUN_ID;
  const repository=r=>assert.deepEqual([r.id,r.full_name,r.owner.id],[1366223729,repo,152733483]);
  repository(event.repository);
  const draft=env.GITHUB_EVENT_NAME==='pull_request';
  const phase=draft?'draft':'main',ref=draft?'refs/pull/454/merge':'refs/heads/main';
  assert.deepEqual([env.GITHUB_ACTIONS,env.CI,env.GITHUB_EVENT_NAME,env.GITHUB_RUN_ATTEMPT,env.GITHUB_JOB,
    env.GITHUB_REPOSITORY,env.GITHUB_REPOSITORY_ID,env.GITHUB_REPOSITORY_OWNER_ID,env.GITHUB_REF,env.GITHUB_SHA,
    env.GITHUB_WORKFLOW_REF,env.GITHUB_WORKFLOW_SHA],
    ['true','true',draft?'pull_request':'push','1','validate',repo,'1366223729','152733483',ref,merge,
      repo+'/.github/workflows/validate.yml@'+ref,merge]);
  if(draft){
    const pr=event.pull_request;
    repository(pr.base.repo);
    repository(pr.head.repo);
    assert.deepEqual([event.number,event.before,event.after,env.GITHUB_HEAD_REF,env.GITHUB_BASE_REF],
      [454,previousHead,head,branch,'main']);
    assert.deepEqual([event.action,pr.number,pr.state,pr.draft,pr.merged,pr.auto_merge,pr.base.ref,pr.base.sha,pr.head.ref,pr.head.sha],
      ['synchronize',454,'open',true,false,null,'main',base,branch,head]);
    // On synchronize the event may still name the immediately preceding test merge.
    // As in #453, trust only the checkout already matched to both workflow SHAs.
    const hint=pr.merge_commit_sha;
    assert(hint==null||hint===merge||hint===failed.merge,'Unrecognized #454 merge hint');
  }else{
    assert(!env.GITHUB_HEAD_REF&&!env.GITHUB_BASE_REF);
    for(const k of ['pull_request','number','action'])assert(!Object.hasOwn(event,k));
    assert.deepEqual([event.ref,event.before,event.after,event.head_commit.id,event.created,event.deleted,event.forced],
      [ref,base,merge,merge,false,false,false]);
    assert.equal(frame.subject,title);
    assert.equal(event.head_commit.message.split('\n')[0],title);
  }
  return {schema:schemas[phase],phase,repository:repo,pr:454,ref,base,before:event.before,head,merge,tree,runId:id,attempt:1,
    scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&['pull_request','push'].includes(env.GITHUB_EVENT_NAME),'Only #454 validation');
  const review=load(root);
  inventory(root,review.s);
  assert.equal(sha(bytes(root,'dist/server/index.js')),review.s.worker);
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  const [merge,tree,...parents]=show('HEAD');
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(headTree,review.a.checkedAt));
  const subject=git(root,'show','-s','--format=%s','HEAD').trim();
  return context(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH)),
    {merge,tree,parents,head,headTree,headParents,subject},review,Date.now());
}
function receiptMatches(r,binding,now){
  assert(['draft','main'].includes(binding.phase)&&binding.schema===schemas[binding.phase]);
  const draft=binding.phase==='draft';
  freshExecution(binding);
  assert.deepEqual([binding.attempt,binding.pr,binding.base,binding.before,binding.ref,binding.repository],
    [1,454,base,draft?previousHead:base,draft?'refs/pull/454/merge':'refs/heads/main',repo]);
  assert.deepEqual(Object.keys(r).sort(),
    'advisor artifacts cases commit completedAt editorial navigation outcome publicationAllowed rippleScroll runId schemaVersion startedAt target tree verification'.split(' ').sort());
  for(const [key,value] of Object.entries(limits))assert.equal(binding[key],value,key);
  assert.deepEqual([r.schemaVersion,r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.verification],
    [binding.schema,'passed',false,binding.runId,binding.merge,binding.tree,binding]);
  for(const k of ['draft','checks','error','admission','simulated','synthetic',
    ...Object.keys(limits).filter(k=>k!=='publicationAllowed')])
    assert(!Object.hasOwn(r,k),'Mixed validation receipt');
  assert.equal(r.navigation?.cases?.length,6);
  assert(r.navigation.cases.every(c=>c.passed===true&&c.headerDisclosure===true),'Missing date disclosure');
  assert(time(binding.checkedAt)<=time(r.startedAt)&&time(r.startedAt)<time(r.completedAt)&&
    time(r.completedAt)<=now&&now<time(binding.expiresAt),'Outside #454 receipt window');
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
module.exports={schemas,mainSchema,title,base,previousHead,projectReader,repo,branch,schema,limits,record,additions,load,inventory,commitBody,validate,context,current,receiptMatches,evaluate};
