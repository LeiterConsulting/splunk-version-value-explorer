'use strict';
// Frozen interface assessment. Neither the former export window nor owner
// decisions can be extended by the time of this independent review.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const rc=require('./rc2-review.cjs'),first=require('./stage1-review.cjs');
const second=require('./stage2-review.cjs'),prior=require('./qualified-review.cjs');
const record='docs/audits/milestone-b-assessment.json',gate='scripts/lib/milestone-b-review.cjs';
const pin='18c84409f375b884286d0fed86f9b51fc22934fd925ff2e88b0f60b887fcbcff';
const guidance='accept-milestone-b-local-only',schema='local-milestone-b-diagnostic-v1';
const base='202b19c77fe83f639c9038b3554e56ca4565199e';
const reader={reader:'vc-3cfc5c0f81503fa5',revision:'content-4aab0094bbc1d21611a9dc97',engineRevision:'engine-9d373bab781ebc16f58b'};
// One unchanged discovery statement moved on screen. Keep its old receipt
// in the inventory, with no carry-over to this new position.
const discovery=Object.freeze({
  capabilityId:'prep11.discovery',routeId:'prep11',
  previous:'e31072db9d582946cbe9070389f4e6874798ef0eb1a31533133981783bde27b1',
  previousRegion:'.prep11-status',region:'#prep11-content > .prep11-boundary > p:first-of-type'
});
const limits=Object.freeze({...prior.noGrant,diagnosticOnly:true,editorialAuthority:false,
  hostedAllowed:false,exportCredit:false,evidenceRenewed:false,releaseApproval:false});
const inputs=[prior.gate,prior.record,'scripts/check-soak.cjs','tests/milestone-b-review.test.cjs','tests/rc2-review.test.cjs',
  'tests/stage1-advisor.test.cjs','tests/stage2-review.test.cjs','tests/export-evidence.test.cjs',
  'scripts/lib/editorial-history.cjs','scripts/export-evidence.cjs','tools/export-verification/verify.mjs',
  'tools/export-verification/advisor-scoped.mjs','tools/export-verification/navigation.mjs'].sort();
const sha=b=>createHash('sha256').update(b).digest('hex'),digest=v=>sha(JSON.stringify(v));
function bytes(root,name){
  const f=path.resolve(root,name);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(f);
}
function time(value){
  const ms=Date.parse(value);
  assert.equal(new Date(ms).toISOString().replace('.000Z','Z'),value);
  return ms;
}
function validateAudit(s,a){
  const {checkedAt,findings,...rest}=a;
  assert.deepEqual(rest,{role:'Independent Codex Guidance Audit',guidance,reader:reader.reader,
    scopeSHA256:digest(s),...limits});
  assert(Array.isArray(findings)&&findings.length&&findings.every(f=>typeof f==='string'&&f.trim()));
  assert(time(s.preparedAt)<=time(checkedAt)&&time(checkedAt)<=Date.now());
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Milestone B assessment changed');
  const {scope,audit}=JSON.parse(raw);
  validateAudit(scope,audit);
  return {scope,audit};
}
function validateScope(root,differences,s){
  const q=prior.load(root),p=q.scope,r=rc.load(root),a=first.load(root).scope,b=second.load(root).scope;
  assert.deepEqual([s.base,s.reader,s.qualifiedScope,s.historicalOwnerDecisionSHA256,s.limits],
    [base,reader,q.audit.scopeSHA256,p.ownerDecisionSHA256,limits]);
  assert.deepEqual([s.expiresAt,s.deferred,s.heldSection],[p.expiresAt,'SPL-313801',p.heldSection]);
  assert(time(s.expiresAt)<time(s.preparedAt),'Historical window must remain expired');
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort());
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.deepEqual([s.holds,s.limitedUses,s.pauses],[r.holds,r.limitedUses,r.pauses]);
  assert.deepEqual([s.holds.length,s.limitedUses.length,Object.keys(s.pauses).length,s.answers.length],[8,2,14,11]);
  assert.equal(sha(bytes(root,'tools/export-verification/rc2-questions.json')),r.questionsSHA256);
  assert.deepEqual(prior.supplements(root),p.supplements);
  assert.deepEqual(s.discovery,discovery);
  assert.equal(Object.keys(s.application).length,22);
  assert.equal(Object.keys(s.protected).length,18);
  assert.deepEqual(Object.keys(s.controls).sort(),inputs);
  const inherited={...a.files,...a.controls,...b.files,...b.controls,...p.application,...p.controls};
  for(const [file,h] of Object.entries(inherited)){
    if(!Object.hasOwn(s.application,file)&&!inputs.includes(file))assert.equal(sha(bytes(root,file)),h,file);
  }
  const {application,controls,header}=require('./milestone-b-pr.cjs').controls(root,s,rc.inputDigest(root,r.receipts));
  for(const group of [application,s.protected,controls]){
    for(const [file,h] of Object.entries(group))assert.equal(sha(bytes(root,file)),h,file);
  }
  return header;
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  const header=fs.existsSync(path.join(root,'docs/audits/links-technical.json'))
    ? require('./links-technical.cjs').validate(root,differences)
    : fs.existsSync(path.join(root,'docs/audits/cloud-technical-draft.json'))
    ? require('./cloud-technical-draft.cjs').validate(root,differences)
    : fs.existsSync(path.join(root,'docs/audits/cloud-technical-local.json'))
    ? require('./cloud-technical-local.cjs').validate(root,differences)
    : fs.existsSync(path.join(root,'docs/audits/technical-draft.json'))
    ? require('./technical-draft.cjs').validate(root,differences)
    : fs.existsSync(path.join(root,'docs/audits/technical-link-local.json'))
    ? require('./technical-local.cjs').validate(root,differences)
    : validateScope(root,differences,s);
  const b=second.load(root).scope;
  return {decision:guidance,header,scopeSHA256:audit.scopeSHA256,recordSHA256:pin,
    guidanceAuditSHA256:digest(audit),historicalOwnerDecisionSHA256:s.historicalOwnerDecisionSHA256,
    qualifiedScope:s.qualifiedScope,stage2Scope:second.load(root).audit.scopeSHA256,
    stage1Scope:b.stage1Scope,priorScope:b.previousScope,c2Scope:b.c2Scope,rc2Scope:b.rc2Scope,
    deferred:s.deferred,answers:11,moved:1,pauses:14,surfaces:differences.length,...limits,
    checkedAt:audit.checkedAt,expiresAt:s.expiresAt};
}
function requireDiagnostic(editorial,local,receipt){
  assert.equal(editorial.decision,guidance);
  assert(local===true&&editorial.diagnosticOnly===true&&editorial.exportCredit===false&&
    editorial.publicationAllowed===false&&editorial.hostedAllowed===false,'Milestone B is diagnostic only');
  const checked=time(editorial.checkedAt);
  assert(time(editorial.expiresAt)<checked&&checked<=Date.now());
  if(receipt){
    const start=Date.parse(receipt.startedAt),end=Date.parse(receipt.completedAt);
    assert(checked<=start&&start<=end&&end<=Date.now(),'Invalid diagnostic interval');
  }
}
// Keep historical projection available to verify the older record. The active
// export path below requires the exact independently assessed replacement.
function project(root,original,actual){
  assert.deepEqual(actual,reader);
  return projectFor(root,original,reader);
}
function projectHeader(root,original,actual){
  if(fs.existsSync(path.join(root,'docs/audits/technical-link-local.json'))){
    const technical=fs.existsSync(path.join(root,'docs/audits/links-technical.json'))
      ? require('./links-technical.cjs').projectReader(root)
      : fs.existsSync(path.join(root,'docs/audits/cloud-technical-draft.json'))
      ? require('./cloud-technical-draft.cjs').projectReader(root)
      : fs.existsSync(path.join(root,'docs/audits/cloud-technical-local.json'))
      ? require('./cloud-technical-local.cjs').projectReader(root)
      : require('./technical-local.cjs').projectReader(root);
    assert.deepEqual(actual,technical);
    return projectFor(root,original,technical);
  }
  const {active:s}=require('./milestone-b-pr.cjs').load(root);
  assert.deepEqual(actual,s.reader);
  return projectFor(root,original,s.reader);
}
function projectFor(root,original,reader){
  const {scope:s}=load(root);
  const previous=prior.project(root,original,prior.load(root).scope.reader);
  const questions=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  const result=previous.map(p=>{
    if(p.capabilityId===discovery.capabilityId){
      assert.deepEqual([p.routeId,p.region,p.proofId],[discovery.routeId,discovery.previousRegion,discovery.previous]);
      assert(!p.priorProofId&&p.checkedAt&&p.receipt);
      return {...p,region:discovery.region,priorProofId:p.proofId,proofId:digest({reader,discovery}),
        status:'local-diagnostic-only',receipt:null,checkedAt:null};
    }
    if(!p.priorProofId)return p;
    const {priorProofId,routeId,region,sourceUrl}=p;
    assert.deepEqual(s.answers.find(x=>x.priorProofId===priorProofId),{priorProofId,previous:p.proofId,
      routeId,region,sourceUrl,screen:sha(p.answer),offline:sha(p.reportAnswer||p.answer)});
    assert.equal(p.receipt,null);assert.equal(p.checkedAt,null);
    const proofId=digest({reader,priorProofId,change:questions[priorProofId]});
    assert.notEqual(proofId,p.proofId);
    return {...p,proofId};
  });
  assert.deepEqual([result.length,new Set(result.map(p=>p.proofId)).size,result.filter(p=>p.priorProofId).length],[78,78,12]);
  return result;
}
module.exports={discovery,record,gate,inputs,guidance,schema,limits,load,validateScope,validateAudit,recognize,project,projectHeader,requireDiagnostic};
