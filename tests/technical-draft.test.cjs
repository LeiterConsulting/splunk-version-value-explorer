'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const gate=require('../scripts/lib/technical-draft.cjs');
const {base,repo,branch,schema}=gate;
function fixture(){
  const head='a'.repeat(40),tree='c'.repeat(40);
  const number = 454, merge = 'b'.repeat(40), run = '9100454', ref = 'refs/pull/'+number+'/merge';
  const repository = () => ({id:1366223729, full_name:repo, owner:{id:152733483}});
  const env = {GITHUB_ACTIONS:'true',CI:'true',GITHUB_EVENT_NAME:'pull_request',GITHUB_RUN_ID:run,
    GITHUB_RUN_ATTEMPT:'1',GITHUB_HEAD_REF:branch,GITHUB_BASE_REF:'main',GITHUB_JOB:'validate',
    GITHUB_REPOSITORY:repo,GITHUB_REPOSITORY_ID:'1366223729',GITHUB_REPOSITORY_OWNER_ID:'152733483',
    GITHUB_SHA:merge,GITHUB_REF:ref,GITHUB_WORKFLOW_SHA:merge,
    GITHUB_WORKFLOW_REF:repo+'/.github/workflows/validate.yml@'+ref,GITHUB_EVENT_PATH:'offline-event-in-memory'};
  const pr = {number,state:'open',draft:true,merged:false,auto_merge:null,merge_commit_sha:null,
    base:{repo:repository(),ref:'main',sha:base},head:{repo:repository(),ref:branch,sha:head}};
  const event = {action:'opened',number,repository:repository(),pull_request:pr};
  const frame = {merge,tree,parents:[base,head],head,headParents:[base],headTree:tree};
  const review=gate.load(process.cwd());
  const context=(at=Date.now())=>gate.context(env,event,frame,review,at);
  return {env,event,pr,frame,review,context,head,merge,tree};
}
test('Only a first, same-repository, newly opened technical draft can validate',()=>{
  const {env,event,pr,frame,review,context,head,merge}=fixture();
  const bound=context();
  assert.deepEqual([bound.phase,bound.schema,bound.publicationAllowed,bound.attestationAllowed,bound.mainAllowed],
    ['draft',schema,false,false,false]);
  pr.merge_commit_sha=merge;
  assert.deepEqual(context(),bound);
  pr.merge_commit_sha=null;
  for (const [label,obj,key,value] of [
    ['push',env,'GITHUB_EVENT_NAME','push'],['target event',env,'GITHUB_EVENT_NAME','pull_request_target'],
    ['rerun',env,'GITHUB_RUN_ATTEMPT','2'],['attestation job',env,'GITHUB_JOB','attest-export'],
    ['workflow sha',env,'GITHUB_WORKFLOW_SHA',head],['workflow ref',env,'GITHUB_WORKFLOW_REF',repo+'/.github/workflows/validate.yml@refs/heads/main'],
    ['checkout sha',env,'GITHUB_SHA',head],['previous ref',env,'GITHUB_REF','refs/pull/453/merge'],
    ['run id',env,'GITHUB_RUN_ID','0'],['synchronize',event,'action','synchronize'],
    ['wrong number',event,'number',453],['not draft',pr,'draft',false],['merged',pr,'merged',true],
    ['closed',pr,'state','closed'],['auto merge',pr,'auto_merge',{}],['wrong hint',pr,'merge_commit_sha',head],
    ['wrong base',pr.base,'sha',head],['wrong head',pr.head,'sha',review.s.accepted.commit],['branch',pr.head,'ref','main'],
    ['fork',pr.head.repo,'id',17],['owner',pr.base.repo.owner,'id',18],['repository',event.repository,'id',19],
    ['parent order',frame,'parents',[head,base]],['head ancestry',frame,'headParents',[review.s.accepted.commit]],
    ['different tree',frame,'headTree',review.s.accepted.tree]
  ]) {
    const before = obj[key];
    try { obj[key]=value; assert.throws(()=>context(),{code:'ERR_ASSERTION'},label); } finally { obj[key]=before; }
  }
  for(const id of review.s.priorRuns){
    env.GITHUB_RUN_ID=id;
    assert.throws(()=>context());
  }
  env.GITHUB_RUN_ID=bound.runId;
  assert.throws(()=>context(Date.parse(bound.expiresAt)));
  assert.throws(()=>context(Date.parse(bound.checkedAt)-1));
  assert.deepEqual(context(),bound);
  review.s.reader.reader+='-modified';
  assert.throws(()=>context());
});
test('No draft receipt can grant main, publication or historical evidence credit',()=>{
  const {context,merge,tree}=fixture(), bound=context();
  const now=Date.parse(bound.checkedAt)+2000;
  const r={outcome:'passed',schemaVersion:schema,runId:bound.runId,commit:merge,tree,verification:bound,
    publicationAllowed:false,startedAt:bound.checkedAt,completedAt:new Date(now-1).toISOString(),
    navigation:{cases:Array(6).fill({passed:true,headerDisclosure:true})}};
  const match=(fields,at=now)=>gate.receiptMatches({...r,...fields},bound,at);
  match({});
  for(const fields of [{signed:true},{checks:{}},{publicationAllowed:true},{runId:'1'},{commit:bound.head},
    {startedAt:r.completedAt},{verification:{...bound,phase:'main'}},{verification:{...bound,attempt:2}},
    {schemaVersion:require('../scripts/lib/milestone-b-cloud.cjs').schemas.draft},{navigation:{cases:[]}}])
    assert.throws(()=>match(fields));
  assert.throws(()=>match({},Date.parse(bound.expiresAt)));
  assert.throws(()=>match({},now-2));
  for(const phase of ['main','publication'])assert.throws(()=>gate.receiptMatches(r,{...bound,phase},now));
});
test('Technical draft adds only diagnostic verification inputs and retains inherited refusals',()=>{
  const {editorial,expected}=require('../scripts/export-evidence.cjs').reviewedInputs();
  const {a,s}=gate.load(process.cwd());
  assert.equal(editorial.header.verifier,a.scopeSHA256);
  assert.equal(editorial.header.technicalRecord,s.accepted.controls);
  assert.deepEqual([editorial.hostedAllowed,editorial.exportCredit,editorial.publicationAllowed],[false,false,false]);
  for(const f of [...gate.additions,...Object.keys(s.before)])assert(expected.inputs.some(x=>x.file===f),f);
  assert.throws(()=>require('../scripts/lib/technical-local.cjs').local({CI:'true'}));
});
