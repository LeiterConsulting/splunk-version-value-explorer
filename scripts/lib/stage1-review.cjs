'use strict';
// An exact reader assessment. Review history remains replayable. A new export
// must also fit inside the evidence window. Neither grants delivery authority.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const rc=require('./rc2-review.cjs'),enterprise=require('./enterprise-104-review.cjs');
const record='docs/audits/stage1-assessment.json',gate='scripts/lib/stage1-review.cjs';
const pin='edee3882f4c28a7a7e74e7640bc7958d3a00465c2bb9833d7492ec34fc97d77f';
const guidance='accept-qualified-stage1';
const inputs=['scripts/lib/editorial-history.cjs','scripts/export-evidence.cjs',
  'tests/rc2-review.test.cjs','tests/export-evidence.test.cjs','tests/stage1-advisor.test.cjs',
  'tests/stage1-exact.test.cjs','tools/export-verification/verify.mjs',
  'tools/export-verification/advisor-scoped.mjs','tools/export-verification/snapshot-check.mjs'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>sha(JSON.stringify(v));
function bytes(root,file){
  const f=path.resolve(root,file);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),file),file);
  return fs.readFileSync(f);
}
function time(v){
  const t=Date.parse(v);
  assert.equal(new Date(t).toISOString().replace('.000Z','Z'),v);
  return t;
}
function validateAudit(scope,audit){
  const {checkedAt,findings,...fields}=audit;
  assert.deepEqual(fields,{role:'Independent Codex Guidance Audit',scopeSHA256:digest(scope),guidance,
    subjectSHA256:scope.subjectSHA256,ownerDecisionSHA256:scope.ownerDecisionSHA256,reader:scope.reader.reader,
    holds:8,restrictedArchives:2,sourceApproval:false,sourceDatesAdvanced:0,reviewCredit:0,
    editorialAuthority:false,signed:false,publicationAllowed:false});
  assert(Array.isArray(findings)&&findings.length&&findings.every(f=>typeof f==='string'&&f.trim()));
  assert(time(checkedAt)>=time(scope.preparedAt)&&time(checkedAt)<time(scope.expiresAt)&&time(checkedAt)<=Date.now());
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Stage 1 assessment changed');
  const result=JSON.parse(raw);
  validateAudit(result.scope,result.audit);
  return result;
}
function requireCurrent(editorial,receipt){
  assert.equal(editorial.decision,guidance);
  const lower=time(editorial.checkedAt),end=time(editorial.expiresAt),now=Date.now();
  assert(lower<=now&&now<end,'Stage 1 evidence outside current window');
  if(receipt){
    const start=Date.parse(receipt.startedAt),finish=Date.parse(receipt.completedAt);
    assert(lower<=start&&start<=finish&&finish<=now&&finish<end,'Stage 1 export outside reviewed window');
  }
}
function observations(s,old){
  const rows=s.evidence;
  assert.equal(rows.length,28);
  assert.equal(new Set(rows.map(r=>r.key)).size,28);
  assert.equal(new Set(rows.map(r=>r.urlSHA256)).size,27);
  for(const [group,count] of Object.entries({'c2-warning':6,'enterprise-104':8,forwarder:14})){
    const records=rows.filter(r=>r.group===group);
    assert.equal(records.length,count);
    for(const row of records){
      assert.match(row.sha256,/^[a-f0-9]{64}$/);
      assert.equal(row.status,200);assert.equal(row.sameSignal,true);assert.equal(row.complete,true);
      assert(time(row.started)<=time(row.at)&&time(row.at)<=time(s.preparedAt));
      if(group==='forwarder')continue;
      const prior=old[group].find(r=>(r.name??r.role)===row.key);
      assert.deepEqual([row.urlSHA256,row.priorSHA256,row.priorAt],[sha(prior.url),prior.sha256,prior.at]);
    }
  }
  const shared=key=>{const r=rows.find(x=>x.key===key);return [r.urlSHA256,r.started,r.at,r.sha256]};
  assert.deepEqual(shared('ack'),shared('exactUF'));
  assert.equal(time(s.observationsExpireAt),Math.min(...rows.map(r=>time(r.started)))+86400000);
  assert.equal(time(s.expiresAt),Math.min(time(s.packetExpiresAt),time(s.observationsExpireAt)));
  assert.equal(s.packetExpiresAt,'2026-12-30T14:18:51Z');
  assert.deepEqual(s.heldSection,{key:'uf106Ack',automatedStatus:403,retried:false,alternativeAccepted:false});
}
function validateScope(root,differences,s){
  const read=f=>bytes(root,f);
  const history=rc.load(root);
  const previous=JSON.parse(read(enterprise.record));
  assert.equal(sha(read(enterprise.record)),'f880f1c284ea346813006969ef13c574a91d709a6de06a6f415e38ed8dbf1da9');
  const c2=read('docs/audits/c2-warning-assessment.json');
  assert.equal(sha(c2),'fc7e842cf5baeb457722dc8ea49ec3eb6a52eef6963ce6ea938036c1005edb89');
  assert.equal(s.previousScope,previous.audit.scopeSHA256);
  assert.equal(s.c2Scope,JSON.parse(c2).audit.scopeSHA256);
  assert.equal(s.rc2Scope,history.scopeSHA256);
  assert.equal(s.base,'c98622302b2947289e9e679acbd7a341498b07bc');
  assert.equal(s.subjectSHA256,'876c5ce94a28c46a06c65996f99d0fca1ff7fbe0d02990641ec5236ed1e4eed2');
  assert.equal(s.batchSHA256,'98a87b59c0267f65957725f23e16c8df346681c677adc739f72e2598d9e8b132');
  assert.equal(s.ownerDecisionSHA256,'9db6c0a523844fc2d8b90e797dd39e0e426b4070f7e1618b1de6bb378d6afdd5');
  assert.equal(s.reader.reader,'vc-3fc8a3acc594d716');
  assert.deepEqual([...differences].sort(),Object.keys(history.surfaces).sort());
  observations(s,{'c2-warning':JSON.parse(c2).scope.evidence,'enterprise-104':previous.scope.evidence});
  const policy=JSON.parse(read('content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[history.holds,history.limitedUses]);
  assert.equal(sha(read('tools/export-verification/rc2-questions.json')),history.questionsSHA256);
  assert.equal(Object.keys(s.files).length,48);
  assert.deepEqual(Object.keys(s.controls).sort(),[...new Set([...inputs,enterprise.gate,...enterprise.inputs])].sort());
  for(const [file,h]of [...Object.entries(s.files),...Object.entries(s.controls)])assert.equal(sha(read(file)),h,file);
  const token="const pin='"+pin+"';",code=read(gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.gateTemplateSHA256);
  assert.equal(rc.inputDigest(root,history.receipts),s.inputsSHA256,'Stage 1 report inputs changed');
  // Reconstruct the only permitted change to the ten historical surfaces.
  const bindings=JSON.parse(read('docs/audits/source-assignment-bindings.json'));
  assert.equal(bindings.batch,s.batchSHA256);assert.equal(bindings.rows.length,12);
  for(const [file,h] of Object.entries(previous.scope.surfaces)){
    if(file!=='dist/comparison.js'){assert.equal(sha(read(file)),h,file);continue;}
    let text=execFileSync('git',['--no-replace-objects','show',s.base+':'+file],{
      cwd:root,encoding:'utf8',maxBuffer:8388608,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'file'}});
    assert.equal(sha(text),h);
    for(const entry of bindings.rows){
      const prefix='"'+entry.id+'":{"default":"';
      assert.equal(text.split(prefix+entry.priorPin+'"').length,2);
      text=text.replace(prefix+entry.priorPin+'"',prefix+entry.proposedPin+'"');
    }
    assert.equal(sha(text),sha(read(file)),file);
  }
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  validateScope(root,differences,s);
  return {scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:s.ownerDecisionSHA256,
    guidanceAuditSHA256:digest(audit),decision:guidance,priorScope:s.previousScope,c2Scope:s.c2Scope,
    rc2Scope:s.rc2Scope,answers:11,pauses:14,surfaces:differences.length,holds:8,restrictedArchives:2,
    sourceDatesAdvanced:0,reviewCredit:0,sourceApproval:false,publicationAllowed:false,signed:false,
    checkedAt:audit.checkedAt,expiresAt:s.expiresAt};
}
function project(root,original,reader){
  const {scope:a}=load(root);assert.deepEqual(reader,a.reader);
  const previous=JSON.parse(bytes(root,enterprise.record));
  const prior=enterprise.project(root,original,previous.scope.reader);
  const questions=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  assert.equal(a.answers.length,11);
  const proofs=prior.map(p=>{
    if(!p.priorProofId)return p;
    const answer=a.answers.find(x=>x.priorProofId===p.priorProofId);
    assert.equal(answer?.decision,'retain-qualified-local-only');
    assert.deepEqual([answer.historicalReaderProof,answer.routeId,answer.region,answer.sourceUrl,answer.screenSHA256,answer.offlineSHA256],
      [p.proofId,p.routeId,p.region,p.sourceUrl,sha(p.answer),sha(p.reportAnswer||p.answer)]);
    assert.equal(p.receipt,null);assert.equal(p.checkedAt,null);
    const proofId=digest({reader,priorProofId:p.priorProofId,change:questions[p.priorProofId]});
    assert.notEqual(proofId,p.proofId);
    return {...p,proofId};
  });
  const revised=proofs.filter(p=>p.priorProofId).map(({proofId,priorProofId,routeId})=>({proofId,priorProofId,routeId}));
  assert.deepEqual([proofs.length,new Set(proofs.map(p=>p.proofId)).size,revised.length],[78,78,11]);
  return proofs;
}
module.exports={record,gate,guidance,inputs,recognize,project,load,validateScope,validateAudit,requireCurrent};
