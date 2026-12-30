const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { target, verify, verifyLocal, reviewedInputs, hash, gates, assertReaderAssertions, exportReader, deliverySteps } = require('../scripts/export-evidence.cjs');
const { assess } = require('../scripts/check-soak.cjs');
const policy = JSON.parse(fs.readFileSync('content/soak-policy.json'));
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-export-evidence-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const routes = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  fs.writeFileSync(path.join(dir,'fixture.txt'),'Synthetic integrity fixture, not browser verification');
  const {proofs,editorial}=reviewedInputs();
  // Only the clock and artifact bytes are fixtures. Use the intact reviewed window.
  const start=Date.parse(editorial.checkedAt),end=Date.parse(editorial.expiresAt);
  assert(start<end);
  const clock=t.mock.method(Date,'now',()=>Math.min(start+5000,end-1));
  const scope=require('../tools/export-verification/rc2-review.json');
  const [commit,tree]=require('node:child_process').execFileSync('git',['show','-s','--format=%H %T','HEAD'],{encoding:'utf8'}).trim().split(' ');
  const cases=widths=>['default','cisco'].flatMap(t=>widths.map(w=>({id:t+'-'+w,passed:true})));
  const receipt = {schemaVersion:1,outcome:'passed',target:target(),commit,tree,runId:'123',editorial,publicationAllowed:false,
    startedAt:editorial.checkedAt,completedAt:new Date(Math.min(start+1000,end-1)).toISOString(),
    navigation:{outcome:'passed',cases:cases([390,768,1220])},
    rippleScroll:{outcome:'passed',cases:cases(['1220x900','1440x560','768x900','390x844'])},
    advisor:{outcome:'passed',modelControls:scope.modelControls,cases:cases([390,768,1220]).map(c=>({...c,keyboard:true,privacy:true,
      handoffBlocked:true,conflictHeld:true,evidenceChangeFailClosed:true,overdueEvidenceFailClosed:true,scopedPauses:scope.interactionPauses}))},
    artifacts:[{file:'fixture.txt',sha256:hash(fs.readFileSync(path.join(dir,'fixture.txt')))}],
    cases:routes.flatMap(r=>['default','cisco'].map(theme=>({id:r.id+'-'+theme,outcome:'passed',screen:'fixture.txt',narrow:{passed:true,file:'fixture.txt'},
      ...(r.invalid||r.exportsBlocked?{exportsBlocked:true}:{html:{file:'fixture.txt',offlineReopened:true,complete:true,networkRequestsBlocked:true},pdf:{passed:true,file:'fixture.txt',inspection:'fixture.txt',pageCount:1,pages:[{file:'fixture.txt',passed:true}]}})})))};
  for(const c of receipt.cases.filter(c=>c.id.startsWith('advisor')&&!c.exportsBlocked)) {
    const id=c.id.replace(/-(default|cisco)$/,'');
    c.advisorPause=id==='advisor-evidence-changed'?scope.interactionPauses.at(-1):scope.pauses[id].fixture;
    c.advisorPaginationCoverage={passed:true,sections:4,pairs:5};c.pdf.pagination=Array.from({length:5},()=>({passed:true}));c.paginationRegression={passed:true,oldNativePdf:'fixture.txt'};
    if(c.id.startsWith('advisor-agent-known-'))c.advisorOversized={passed:true,complete:true,firstPageHasContent:true,syntheticUnits:2,syntheticParagraphs:96,endMarkers:2,printThemeParity:{passed:true},pageCount:3,pages:Array.from({length:3},()=>({file:'fixture.txt',passed:true})),file:'fixture.txt',inspection:'fixture.txt'};
  }
  const reader=exportReader();
  for(const c of receipt.cases) {
    const route=routes.find(r=>c.id===r.id+'-default'||c.id===r.id+'-cisco');
    c.publications=deliverySteps(route).map(step=>({caseId:c.id,step,...reader,delivery:'bundled',representation:'compact'}));
  }
  for(const c of receipt.cases) if(c.html)c.snapshotComparison={units:1,uses:0,entries:0};
  for (const c of receipt.cases) c.readerChecks = proofs.filter(p => c.id === p.routeId+'-default' || c.id === p.routeId+'-cisco');
  const save = ()=>fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify(receipt)); save(); return {dir,receipt,save,clock};
}
test('both export modes enforce the intact SOAR window and reject inherited deadlines',t=>{
  const {dir,receipt,save,clock}=fixture(t);
  const {checkedAt,expiresAt}=receipt.editorial;
  const start=Date.parse(checkedAt),end=Date.parse(expiresAt);
  const inherited=require('../scripts/lib/qualified-review.cjs').load(process.cwd()).scope.expiresAt;
  assert(Date.parse(inherited)<start);
  for(const validate of [verify,verifyLocal]){
    if(validate===verifyLocal)Object.assign(receipt,{schemaVersion:'local-rc2-v1',runId:null,outcome:'local-passed'});
    clock.mock.mockImplementation(()=>start);
    receipt.completedAt=checkedAt;save();
    assert.doesNotThrow(()=>validate(dir));
    clock.mock.mockImplementation(()=>end-1);
    receipt.completedAt=new Date(end-1).toISOString();save();
    assert.doesNotThrow(()=>validate(dir));
    receipt.editorial.expiresAt=inherited;save();
    assert.throws(()=>validate(dir),/execution identity/);
    receipt.editorial.expiresAt=expiresAt;save();
    clock.mock.mockImplementation(()=>end);
    assert.throws(()=>validate(dir),/outside current window/);
  }
});
test('candidate evidence requires complete routes, page renders, offline reopening and intact artifact bytes',t=>{
  const f=fixture(t); assert.deepEqual(Object.keys(verify(f.dir).checks),gates);
  for(const mutate of [r=>r.outcome='failed',r=>r.target.fingerprint='0'.repeat(64),r=>r.cases.pop(),r=>r.cases[0].html.offlineReopened=false,
    r=>r.cases[0].pdf.pageCount=2,r=>r.cases[0].pdf.pages[0].passed=false,r=>r.artifacts[0].file='../escape.txt',r=>r.artifacts[0].sha256='0'.repeat(64)]) {
    const original=JSON.stringify(f.receipt); mutate(f.receipt); f.save(); assert.throws(()=>verify(f.dir)); Object.assign(f.receipt,JSON.parse(original)); f.save();
  }
  fs.writeFileSync(path.join(f.dir,'fixture.txt'),'Changed bytes'); assert.throws(()=>verify(f.dir),/digest mismatch/);
});
test('candidate-bound CI verification can precede deployment; current failures still block',t=>{
  const f=fixture(t), validated=verify(f.dir);
  const stamp=offset=>new Date(Date.parse(f.receipt.completedAt)+offset).toISOString();
  const input={baseline:{deployedAt:stamp(1000)},evaluatedAt:stamp(3000),checks:Object.fromEntries(policy.requiredGates.map(g=>[g,{outcome:'passed',checkedAt:stamp(2000),evidence:'Actual other check'}]))};
  for(const g of gates)input.checks[g]={outcome:'blocked',checkedAt:stamp(2000),evidence:'Interactive browser capability unavailable'};
  assert.equal(assess(input,policy).status,'hold'); assert.equal(assess(input,policy,validated).status,'eligible-to-advance');
  input.checks['pdf-rendering'].outcome='failed'; assert.equal(assess(input,policy,validated).status,'hold');
});
test('an invalid SOAR route cannot borrow validation from a shorter valid route ID',t=>{
  const f=fixture(t);
  const bad=f.receipt.cases.find(c=>c.id==='soar-invalid-cisco');
  assert(bad);
  assert.doesNotThrow(()=>verify(f.dir));
  bad.exportsBlocked=false;f.save();
  assert.throws(()=>verify(f.dir),/Invalid route exports were not blocked/);
});
test('export evidence binds every selection, navigation, reload and refused report to the compact preview',t=>{
 const {receipt,dir,save}=fixture(t);
 const get=id=>receipt.cases.find(c=>c.id===id);
 const exact=get('exact-backport-cisco'),recovery=get('editions-history-environment-recovery-default'),menu=get('ai-overview-default');
 assert.deepEqual(exact.publications.map(p=>p.step),['selection','reload']);
 assert.deepEqual(recovery.publications.map(p=>p.step),['selection','recovery']);
 assert.deepEqual(menu.publications.map(p=>p.step),['home','menu','selection']);
 assert(verify(dir).receipt.target.inputs.some(row=>row.file==='scripts/preview.cjs'));
 for(const mutate of [
   ()=>delete recovery.publications,()=>exact.publications.pop(),()=>menu.publications.reverse(),
   ()=>get('soar-invalid-cisco').publications=[],
   ()=>exact.publications[0]=get('exact-backport-default').publications[0],
   ...['reader','revision','engineRevision','step','delivery','representation'].map(k=>()=>exact.publications[1][k]='wrong'),
   ()=>menu.publications[1].delivery='bundled-fallback',()=>recovery.publications[1].delivery='database',
   ()=>exact.publications[0].raw='private'
 ]) {
   const saved=structuredClone(receipt.cases);
   mutate();save();assert.throws(()=>verify(dir),/browser publication evidence/);
   receipt.cases.forEach((c,i)=>Object.assign(c,saved[i]));
 }
});
test('publisher provenance requires the successful rendered-export CI step',async()=>{
  const {REQUIRED_STEPS}=await import('../worker/publication-core.mjs'); assert(REQUIRED_STEPS.includes('node tools/export-verification/verify.mjs'));
});
test('Advisor evidence cannot omit containment, negative replay or oversized completeness checks',t=>{
 const f=fixture(t);
 for(const mutate of [c=>delete c.advisorPaginationCoverage,c=>c.pdf.pagination.pop(),c=>c.paginationRegression.passed=false,c=>c.advisorOversized.complete=false,c=>c.advisorOversized.pages.pop(),c=>c.advisorOversized.firstPageHasContent=false]) {
  const original=JSON.stringify(f.receipt),c=f.receipt.cases.find(c=>c.id==='advisor-agent-known-cisco');mutate(c);f.save();assert.throws(()=>verify(f.dir),/Advisor/);Object.assign(f.receipt,JSON.parse(original));f.save();
 }
});

test('an export cannot drop, duplicate or replace a source-bound reader assertion', () => {
  const proof = {capabilityId:'section',proofId:'a'.repeat(64),receipt:'docs/audits/fixture.json',checkedAt:'2026-11-25T09:15:00Z'};
  assertReaderAssertions([proof],[proof]);
  for (const rows of [[],[proof,proof],[{...proof,proofId:'b'.repeat(64)}],[{...proof,receipt:'other'}]]) {
    assert.throws(() => assertReaderAssertions([proof],rows), /reader assertions differ/);
  }
});

test('RC2 separates real local results, hosted provenance and the reviewed proof identities',t=>{
  const {dir,receipt,save}=fixture(t);
  const scope=require('../tools/export-verification/rc2-review.json');
  const files=new Set(receipt.target.inputs.map(x=>x.file));
  const successor=require('../docs/audits/stage2-assessment.json').scope;
  assert.equal(Object.keys(successor.files).length,32);
  for(const file of [...Object.keys(successor.files),...Object.keys(successor.controls),...scope.receipts,'scripts/lib/rc2-review.cjs','tools/export-verification/rc2-review.json',
    'scripts/lib/c2-review.cjs','docs/audits/c2-warning-assessment.json',
    'scripts/lib/enterprise-104-review.cjs','docs/audits/enterprise-104-assessment.json',
    'scripts/lib/technical-evidence.cjs','docs/audits/enterprise-104-bindings.json',
    'tools/export-verification/enterprise-104.mjs','scripts/lib/stage1-review.cjs','docs/audits/stage1-assessment.json',
    'tools/export-verification/snapshot-check.mjs','tests/stage1-exact.test.cjs',
    'docs/audits/stage2-assessment.json','scripts/lib/stage2-review.cjs','scripts/lib/source-health.cjs',
    'tests/regional-support-bindings.test.cjs','tests/daily-corrections.test.cjs','tests/host-corrections.test.cjs',
    'tools/export-verification/rc2-questions.json','content/source-health/policy.json'])assert(files.has(file));
  const current=require('../scripts/lib/qualified-review.cjs');
  const reviewed=current.load(process.cwd());
  for(const f of [current.record,current.gate,...current.inputs,...Object.keys(reviewed.scope.application)])assert(files.has(f),f);
  assert.equal(receipt.editorial.stage2Scope,require('../docs/audits/stage2-assessment.json').audit.scopeSHA256);
  const soarGate=require('../scripts/lib/soar-review.cjs');
  for (const f of [soarGate.record,soarGate.gate,...soarGate.inputs,...Object.keys(soarGate.load(process.cwd()).scope.application)]) assert(files.has(f),f);
  assert.equal(receipt.editorial.qualifiedScope,reviewed.audit.scopeSHA256);
  assert.equal(receipt.editorial.decision,'accept-local-soar-346');
  assert.equal(receipt.editorial.transfer,false);
  assert.equal(receipt.editorial.technicalApproval,false);
  assert.equal(receipt.editorial.stage1Scope,require('../docs/audits/stage1-assessment.json').audit.scopeSHA256);
  assert.equal(receipt.editorial.priorScope,require('../docs/audits/enterprise-104-assessment.json').audit.scopeSHA256);
  assert.equal(receipt.editorial.c2Scope,require('../docs/audits/c2-warning-assessment.json').audit.scopeSHA256);
  assert.equal(receipt.editorial.rc2Scope,scope.scopeSHA256);
  assert.equal(receipt.editorial.reviewCredit,0);
  assert.equal(receipt.editorial.publicationAllowed,false);
  const checks=receipt.cases.flatMap(c=>c.readerChecks);
  assert.equal(checks.length,156);
  const revised=checks.filter(x=>x.priorProofId);
  assert.equal(revised.length,22);
  assert(revised.every(x=>x.checkedAt===null && x.receipt===null && x.proofId!==x.priorProofId));
  const original=require('../scripts/lib/reader-review.cjs').inventory().proofs;
  const prior=original.find(x=>x.proofId===revised[0].priorProofId);
  const change=r=>r.cases.flatMap(c=>c.readerChecks).find(x=>x.priorProofId);
  const pause=r=>r.cases.find(c=>c.advisorPause?.reason==='source-hold').advisorPause;
  const baseline=JSON.stringify(receipt);
  for(const mutate of [
    r=>r.editorial.revised.pop(),r=>r.editorial.holds--,r=>r.editorial.guidanceAuditSHA256='0'.repeat(64),
    r=>r.startedAt='2026-01-01T00:00:00Z',r=>r.completedAt=r.editorial.expiresAt,
    r=>r.tree='0'.repeat(40),r=>r.commit='0'.repeat(40),r=>r.runId=null,r=>r.publicationAllowed=true,
    r=>delete change(r).receipt,r=>delete change(r).checkedAt,r=>Object.assign(change(r),prior),
    r=>change(r).receipt=prior.receipt,r=>change(r).checkedAt=prior.checkedAt,
    r=>pause(r).recommendation=true,r=>pause(r).handoff=true,r=>pause(r).reason='overdue',
    r=>r.advisor.modelControls.releaseEvidence=true,r=>r.advisor.cases[0].overdueEvidenceFailClosed=false,
    r=>r.advisor.cases[0].scopedPauses.pop(),r=>delete r.cases.find(c=>c.html).snapshotComparison
  ]){
    const copy=JSON.parse(baseline);
    mutate(copy);fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify(copy));
    assert.throws(()=>verify(dir),undefined,mutate.toString());
  }
  save();assert.throws(()=>verifyLocal(dir),/execution identity/);
  Object.assign(receipt,{schemaVersion:'local-rc2-v1',outcome:'local-passed',runId:null});save();
  assert.throws(()=>verify(dir),/execution identity/);
  const local=verifyLocal(dir);
  Object.assign(receipt,{schemaVersion:'local-stage1-v1',commit:null,tree:null});save();
  assert.throws(()=>verifyLocal(dir),/execution identity/);
  assert.throws(()=>verify(dir),/execution identity/);
  assert(local.localOnly && local.publicationAllowed===false && !local.checks);
});
