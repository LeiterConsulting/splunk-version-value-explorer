'use strict';
// Exact, non-delivering successor for five qualified corrections. Original
// approvals, technical pins, evidence dates and the older export cap stand.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const rc=require('./rc2-review.cjs'),first=require('./stage1-review.cjs'),prior=require('./stage2-review.cjs');
const record='docs/audits/qualified-assessment.json',gate='scripts/lib/qualified-review.cjs';
const pin='d2958efd2eb1fde9d6a19ff5f67b6e7a791eec2d28df29c1407414e0d70d1f1c';
const guidance='accept-qualified-local-345';
const subject='af941e4084c9632db7d960335bfd4c54ec7b8f09443ccbd0da5ea4e4ebbfeac6';
const owner='848cb63d29d21d9e9bb9272be7bef0e6d9b595cccb80a9a49750d7c9f6c49b4f';
const corrections=['CX','ES','I3','O1','O2'],reassess=['I1','I2','I4','O3','O4','PS'];
const noGrant={holds:8,restrictedArchives:2,sourceDatesAdvanced:0,reviewCredit:0,sourceApproval:false,
  technicalApproval:false,transfer:false,signed:false,publicationAllowed:false};
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>sha(JSON.stringify(v));
function bytes(root,file){
  const f=path.resolve(root,file);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),file),file);
  return fs.readFileSync(f);
}
function time(value){
  const ms=Date.parse(value);
  assert.equal(new Date(ms).toISOString().replace('.000Z','Z'),value);
  return ms;
}
function validateAudit(s,a){
  const {checkedAt,findings,...rest}=a;
  assert.deepEqual(rest,{role:'Independent Codex Guidance Audit',scopeSHA256:digest(s),guidance,
    subjectSHA256:subject,ownerDecisionSHA256:owner,reader:s.reader.reader,editorialAuthority:false,...noGrant});
  assert(Array.isArray(findings)&&findings.length&&findings.every(x=>typeof x==='string'&&x.trim()));
  assert(time(s.preparedAt)<=time(checkedAt)&&time(checkedAt)<time(s.expiresAt)&&time(checkedAt)<=Date.now());
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Qualified assessment changed');
  const {scope,audit}=JSON.parse(raw);
  validateAudit(scope,audit);
  return {scope,audit};
}
// Preserve every previous file check, replacing only the exact reviewed bytes.
function inherited(root){
  const a=first.load(root).scope,b=prior.load(root).scope;
  return {...a.files,...a.controls,...b.files,...b.controls};
}
const controls=['tests/es89-prospective-review.test.cjs','tests/stage1-advisor.test.cjs',
  'tools/export-verification/advisor-scoped.mjs','scripts/lib/editorial-history.cjs','scripts/export-evidence.cjs','tools/export-verification/verify.mjs',
  'tests/editions.test.cjs','tests/technical-evidence.test.cjs','tests/webmcp.test.cjs',
  'tests/rc2-review.test.cjs','tests/export-evidence.test.cjs','tests/stage2-review.test.cjs','tests/qualified-review.test.cjs'];
const inputs=[...controls,prior.record,prior.gate,'scripts/lib/issue-bindings.cjs','scripts/section-expectations.json',
  'content/datasets/soar.json','content/automation-coverage.json'].sort();
function supplements(root){
  const get=n=>JSON.parse(bytes(root,'content/datasets/'+n+'.json'));
  const es=get('editions'),env=get('environment'),soar=get('soar');
  // The registered /conflicts and /experiences pointers omit the edited records.
  return {ES:digest([es.notes,es.capabilities,es.sources,es.release]),
    CX:digest([env.records.filter(v=>/^(ingest-|acs-|maintenance-)/.test(v.id)),env.sources]),
    PS:digest([env.realms,env.sources,soar.regions,soar.cloudCoverage]),
    O3:digest([env.realms,env.sources,env.records])};
}
function validateScope(root,differences,s){
  const history=rc.load(root),old=prior.load(root);
  assert.deepEqual([s.subjectSHA256,s.ownerDecisionSHA256,s.stage2Scope,s.reader.reader],
    [subject,owner,old.audit.scopeSHA256,'vc-9e3ecf632b98e10f']);
  assert.equal(s.base,'7ac31ccd7c251fd79ad274326710b5867e8fed87');
  assert.equal(s.applicationTree,'b175b670646abf793f243cd8e125c770ca9cd699');
  assert.deepEqual(s.approvedCorrections,corrections);
  assert.deepEqual(s.reassessOnly,reassess);
  assert.deepEqual(s.limits,noGrant);
  assert.equal(s.deferred,'SPL-313801');
  assert.deepEqual(s.heldSection,old.scope.heldSection);
  assert.deepEqual([...differences].sort(),Object.keys(history.surfaces).sort());
  assert.deepEqual(s.supplements,supplements(root));
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[history.holds,history.limitedUses]);
  assert.equal(sha(bytes(root,'tools/export-verification/rc2-questions.json')),history.questionsSHA256);
  assert.equal(Object.keys(s.application).length,18);
  assert.deepEqual(Object.keys(s.controls).sort(),inputs);
  const previous=inherited(root);
  for(const [file,h] of Object.entries(previous)){
    if(!Object.hasOwn(s.application,file)&&!controls.includes(file))assert.equal(sha(bytes(root,file)),h,file);
  }
  for(const [file,h] of Object.entries({...s.application,...s.controls}))assert.equal(sha(bytes(root,file)),h,file);
  const token="const pin='"+pin+"';",code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.gateTemplateSHA256);
  assert.equal(rc.inputDigest(root,history.receipts),s.inputsSHA256,'Qualified report inputs changed');
  assert.deepEqual(Object.keys(s.bindings).sort(),[...corrections,...reassess].sort());
  for(const [id,b] of Object.entries(s.bindings)){
    assert.equal(b.prior===b.binding,['ES','CX'].includes(id));
    assert.equal(b.verdict,id==='I3'?'withhold':'qualified');
    assert(b.uses.length>0);
    for(const u of b.uses){
      assert.match(u.body,/^[0-9a-f]{64}$/);
      assert(time(u.started)<=time(u.at)&&time(u.at)<=time(s.preparedAt));
      assert(time(u.until)<=time(u.at)+86400000);
    }
    assert.equal(time(b.until),Math.min(...b.uses.map(u=>time(u.until))));
  }
  const uses=Object.values(s.bindings).flatMap(b=>b.uses);
  assert.deepEqual([uses.length,uses.filter(u=>u.supplemental).length],[26,5]);
  assert.equal(time(s.expiresAt),Math.min(time(old.scope.expiresAt),...uses.map(u=>time(u.until)),
    ...uses.map(u=>time(u.started)+86400000)));
  assert(time(s.preparedAt)<time(s.expiresAt));
  assert.equal(s.answers.length,11);
}
function recognize(root,differences){
  const {scope:s,audit}=load(root);
  validateScope(root,differences,s);
  const old=prior.load(root).scope;
  return {decision:guidance,scopeSHA256:audit.scopeSHA256,recordSHA256:pin,ownerDecisionSHA256:owner,
    guidanceAuditSHA256:digest(audit),stage2Scope:s.stage2Scope,stage1Scope:old.stage1Scope,
    priorScope:old.previousScope,c2Scope:old.c2Scope,rc2Scope:old.rc2Scope,proposals:5,reassessed:6,
    answers:11,pauses:14,surfaces:differences.length,...noGrant,checkedAt:audit.checkedAt,expiresAt:s.expiresAt};
}
function requireCurrent(editorial,receipt){
  assert.equal(editorial.decision,guidance);
  const lower=time(editorial.checkedAt),end=time(editorial.expiresAt),now=Date.now();
  assert(lower<=now&&now<end,'Qualified evidence outside current window');
  if(receipt){
    const start=Date.parse(receipt.startedAt),finish=Date.parse(receipt.completedAt);
    assert(lower<=start&&start<=finish&&finish<=now&&finish<end,'Qualified export outside reviewed window');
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
  assert.deepEqual([proofs.length,new Set(proofs.map(p=>p.proofId)).size,proofs.filter(p=>p.priorProofId).length],[78,78,11]);
  return proofs;
}
// Require the approved 8.8 note and its three versioned references together.
// Older reviews keep their own export expectations.
function editionsCheck(text,links){
  const required=[
    'The 8.8 setup guide lists Platform 10.4+, ES 8.8+, Cloud Connect 2.0+ and Splunk AI Assistant 2.4+ for this Cloud Connected path.',
    'These prerequisites do not confirm installation, rollout, entitlement or regulated use.',
    'Check the 2.4.0 installer separately.',
    'The 2.3.6 reference is historical and cannot verify 2.4.0.'
  ];
  const sources=[
    'https://help.splunk.com/en/splunk-enterprise-security-8/administer/8.8/agentic-capabilities-in-splunk-enterprise-security/setting-up-the-triage-and-response-agents-in-splunk-enterprise-security',
    'https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-enterprise-customers-with-splunk-cloud-connect',
    'https://help.splunk.com/en/splunk-enterprise/search/splunk-ai-assistant/2.3.6/install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-enterprise-customers-with-cloud-connected'
  ];
  const compact=v=>v.normalize('NFKC').replace(/\s+/g,'');
  const body=compact(text);
  assert(body.includes(compact(required.join(' '))),'Missing or separated ES 8.8 setup qualifications');
  for(const old of ['standalone agentic SOC setup link returned 404 on November 17','publisher-indexed text'])
    assert(!body.toLowerCase().includes(compact(old).toLowerCase()),'Stale ES 8.8 setup notice');
  for(const url of sources)assert(links.includes(url),'Missing ES 8.8 setup reference '+url);
  return {required,sources};
}
module.exports={editionsCheck,record,gate,guidance,inputs,noGrant,recognize,project,load,validateScope,validateAudit,requireCurrent,supplements};
