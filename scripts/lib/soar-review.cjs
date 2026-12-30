'use strict';
// Non-delivering, exact successor for two SOAR changes. Historical windows stay closed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const rc=require('./rc2-review.cjs'),first=require('./stage1-review.cjs'),second=require('./stage2-review.cjs'),prior=require('./qualified-review.cjs');
const record='docs/audits/soar-assessment.json',gate='scripts/lib/soar-review.cjs';
const pin='1c6efffb1dcb607da3b936873d48e5fadd554adc6e5d37e7e60cf145e57a0954';
const renewal=require('./soar-renewal.cjs');
const guidance='accept-local-soar-346';
const subject='6618e9d1df49077fd2ddbb216ca0159a6a4007f5c4f6dc1a7316c9097338a5bc';
const owner='b5f03e24aed72d82d56ce161129935378604016016f44cfd2b88cd3b524d04a7';
const noGrant={...prior.noGrant,localOnly:true,reassessmentApproval:false};
const inputs=[...renewal.files,prior.record,prior.gate,'scripts/lib/editorial-history.cjs','scripts/export-evidence.cjs',
  'tools/export-verification/verify.mjs','tools/export-verification/advisor-scoped.mjs',
  'tests/rc2-review.test.cjs','tests/stage2-review.test.cjs','tests/export-evidence.test.cjs',
  'tests/stage1-advisor.test.cjs','tests/soar-review.test.cjs','tests/soar.test.cjs',
  'scripts/lib/source-health.cjs','scripts/lib/rc2-review.cjs','scripts/sync-content.cjs','scripts/sync-source-register.cjs'].sort();
const changes=['content/catalog.json','content/datasets/soar.json','content/identities.json','content/publication.json',
  'dist/content-bundle.json','dist/content-catalog.json','dist/content-manifest.json','dist/content-revision.js',
  'dist/soar-data.js','dist/soar-ui.js','dist/soar.js','dist/source-register.js'].sort();
const sha=b=>createHash('sha256').update(b).digest('hex'),digest=v=>sha(JSON.stringify(v));
function bytes(root,file){
  const f=path.resolve(root,file);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),file),file);
  return fs.readFileSync(f);
}
function time(s){
  const ms=Date.parse(s);
  assert.equal(new Date(ms).toISOString().replace('.000Z','Z'),s);
  return ms;
}
function validateAudit(s,audit){
  const {findings,checkedAt,...rest}=audit;
  assert.deepEqual(rest,{role:'Independent Codex Guidance Audit',scopeSHA256:digest(s),guidance,
    subjectSHA256:subject,ownerDecisionSHA256:owner,reader:s.reader.reader,editorialAuthority:false,...noGrant});
  assert(Array.isArray(findings)&&findings.length&&findings.every(x=>typeof x==='string'&&x.trim()));
  assert(time(s.preparedAt)<=time(checkedAt)&&time(checkedAt)<time(s.localExpiresAt)&&time(checkedAt)<=Date.now());
  assert(time(checkedAt)<time(s.expiresAt));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'SOAR assessment changed');
  const {scope,audit}=JSON.parse(raw);
  validateAudit(scope,audit);
  return {scope,audit};
}
function template(root){
  const token="const pin='"+pin+"';",code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  return sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';"));
}
// New choices and the technical row are outside the old S1 and PS pointers.
function additions(root){
  const d=JSON.parse(bytes(root,'content/datasets/soar.json')),env=JSON.parse(bytes(root,'content/datasets/environment.json'));
  const a=d.sources.awsCommercialAdditions,b=d.sources.cloudFunction88;
  const rows=d.records.filter(r=>r.id==='cloud88-function');
  assert.equal(rows.length,1);
  const [row]=rows;
  assert.deepEqual(a.locations,['Stockholm','Jakarta','São Paulo']);
  const ids=a.locations.map(label=>env.regions.filter(t=>t.provider==='aws'&&t.label===label).map(t=>t.id));
  assert.deepEqual(ids,[['eu-north-1'],['ap-southeast-3'],['sa-east-1']]);
  assert.deepEqual([row.src,row.release,row.deployments,row.regions,row.verified],[['cloudFunction88'],'8.8.0',['cloud'],[],null]);
  for(const ref of [a,b])assert.deepEqual([ref.reviewed,ref.checked,ref.outcome],[null,'2026-12-30','pending-review']);
  assert(a.locations.every(label=>!d.regions.aws.includes(label)));
  return {A:digest([a,ids]),B:digest([b,row])};
}
function validateScope(root,differences,s){
  const history=rc.load(root),v1=first.load(root).scope,v2=second.load(root).scope,old=prior.load(root);
  assert.deepEqual([s.subjectSHA256,s.ownerDecisionSHA256,s.qualifiedScope,s.reader.reader],
    [subject,owner,old.audit.scopeSHA256,'vc-2e173e863f65620a']);
  assert.equal(s.base,'202b19c77fe83f639c9038b3554e56ca4565199e');
  assert.equal(s.applicationTree,'0b58c54b86318a9a44aa30afe13d81bc7cf06e50');
  assert.deepEqual(s.approvedCorrections,['A','B']);
  assert.deepEqual(s.reassessOnly,['S1','C6']);
  assert.deepEqual(s.limits,noGrant);
  assert.equal(s.deferred,'SPL-313801');
  assert.deepEqual(s.heldSection,old.scope.heldSection);
  assert.deepEqual([...differences].sort(),Object.keys(history.surfaces).sort());
  assert.deepEqual(prior.supplements(root),old.scope.supplements);
  assert.deepEqual(s.additions,additions(root));
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[history.holds,history.limitedUses]);
  assert.equal(sha(bytes(root,'tools/export-verification/rc2-questions.json')),history.questionsSHA256);
  assert.deepEqual(Object.keys(s.application).sort(),changes);
  assert.deepEqual(Object.keys(s.controls).sort(),inputs);
  const inherited={...v1.files,...v1.controls,...v2.files,...v2.controls,...old.scope.application,...old.scope.controls};
  // The pinned successor covers the exact files replaced in this review.
  for(const [file,h] of Object.entries({...inherited,...s.application,...s.controls}))
    assert.equal(sha(bytes(root,file)),h,file);
  assert.equal(s.gateTemplateSHA256,template(root));
  assert.equal(rc.inputDigest(root,history.receipts),s.inputsSHA256,'SOAR report inputs changed');
  assert.deepEqual(Object.keys(s.bindings).sort(),['A','B','C6','S1']);
  const src=JSON.parse(bytes(root,'content/datasets/soar.json')).sources;
  for(const [code,n] of Object.entries({A:1,B:1,S1:2,C6:9})){
    const b=s.bindings[code];
    assert.equal(b.uses.length,n);
    assert.equal(b.disposition,n===1?'local-integration':'recommend-retention');
    assert.equal(b.uses.filter(u=>u.contextOnly).length,code==='C6'?4:0);
    if(n===1){
      const source=src[code==='A'?'awsCommercialAdditions':'cloudFunction88'];
      assert.equal(b.uses[0].urlSHA256,sha(source.url));
      assert.equal(b.uses[0].sectionSHA256,sha(source.section));
    }
    for(const u of b.uses){
      assert.match(u.body,/^[a-f0-9]{64}$/);
      assert(time(u.at)<time(s.preparedAt)&&time(u.until)===time(u.at)+86400000);
    }
    assert.equal(time(b.until),Math.min(...b.uses.map(u=>time(u.until))));
  }
  const end=Math.min(...Object.values(s.bindings).map(x=>time(x.until)));
  assert.equal(time(s.localExpiresAt),end);
  assert(time(s.preparedAt)<end);
  renewal.validate(s,old.scope,v1,v2,{bytes:file=>bytes(root,file),sha,digest,time});
  assert.equal(s.answers.length,11);
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  validateScope(root,differences,s);
  const old=prior.load(root).scope,earlier=second.load(root).scope;
  return {decision:guidance,scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:owner,
    guidanceAuditSHA256:digest(audit),qualifiedScope:s.qualifiedScope,stage2Scope:old.stage2Scope,
    stage1Scope:earlier.stage1Scope,priorScope:earlier.previousScope,
    c2Scope:earlier.c2Scope,rc2Scope:earlier.rc2Scope,
    proposals:2,reassessed:2,answers:11,pauses:14,surfaces:differences.length,...noGrant,
    checkedAt:audit.checkedAt,localExpiresAt:s.localExpiresAt,expiresAt:s.expiresAt};
}
// Export creation and replay must both occur inside the newly reviewed interval.
function requireCurrent(editorial,receipt){
  assert.equal(editorial.decision,guidance);
  const start=Date.parse(editorial.checkedAt),end=Math.min(Date.parse(editorial.expiresAt),Date.parse(editorial.localExpiresAt)),now=Date.now();
  assert(start<=now&&now<end,'SOAR evidence outside current window');
  if(receipt){
    const a=Date.parse(receipt.startedAt),b=Date.parse(receipt.completedAt);
    assert(start<=a&&a<=b&&b<=now&&b<end,'SOAR export outside reviewed window');
  }
}
function project(root,original,reader){
  const {scope:s}=load(root);
  assert.deepEqual(reader,s.reader);
  const old=prior.project(root,original,prior.load(root).scope.reader);
  const questions=JSON.parse(bytes(root,'tools/export-verification/rc2-questions.json'));
  const proofs=old.map(p=>{
    if(!p.priorProofId)return p;
    const match=s.answers.find(a=>a.priorProofId===p.priorProofId);
    assert.deepEqual(match,{priorProofId:p.priorProofId,previous:p.proofId,routeId:p.routeId,region:p.region,
      sourceUrl:p.sourceUrl,screen:sha(p.answer),offline:sha(p.reportAnswer||p.answer)});
    assert.equal(p.receipt,null);assert.equal(p.checkedAt,null);
    const proofId=digest({reader,priorProofId:p.priorProofId,change:questions[p.priorProofId]});
    assert.notEqual(proofId,p.proofId);
    return {...p,proofId};
  });
  assert.deepEqual([proofs.length,new Set(proofs.map(x=>x.proofId)).size,proofs.filter(x=>x.priorProofId).length],[78,78,11]);
  return proofs;
}
module.exports={record,gate,inputs,noGrant,guidance,template,additions,validateScope,validateAudit,recognize,load,requireCurrent,project};
