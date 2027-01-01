const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { target, verify, verifyLocal, reviewedInputs, hash, gates, assertReaderAssertions, exportReader, deliverySteps } = require('../scripts/export-evidence.cjs');
const { assess } = require('../scripts/check-soak.cjs');
const policy = JSON.parse(fs.readFileSync('content/soak-policy.json'));
function fixture(t) {
  // This fixture exercises local-only receipts, including under the CI test runner.
  const originalEnv=process.env;
  process.env=Object.fromEntries(Object.entries(originalEnv).filter(([k])=>!/^(?:CI$|GITHUB_|ACTIONS_|SITES_MANAGED_)/.test(k)));
  t.after(()=>{process.env=originalEnv;});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-export-evidence-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const routes = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  fs.writeFileSync(path.join(dir,'fixture.txt'),'Synthetic integrity fixture, not browser verification');
  const {proofs,editorial}=reviewedInputs();
  // Model a short diagnostic after the independent audit. The prior export cap stays expired.
  const start=Date.parse(editorial.header.checkedAt);
  t.mock.method(Date,'now',()=>start+5000);
  const scope=require('../tools/export-verification/rc2-review.json');
  const [commit,tree]=require('node:child_process').execFileSync('git',['show','-s','--format=%H %T','HEAD'],{encoding:'utf8'}).trim().split(' ');
  const cases=widths=>['default','cisco'].flatMap(t=>widths.map(w=>({id:t+'-'+w,passed:true})));
  const receipt = {schemaVersion:'local-milestone-b-diagnostic-v1',outcome:'local-passed',target:target(),commit,tree,runId:null,editorial,publicationAllowed:false,
    startedAt:editorial.header.checkedAt,completedAt:new Date(start+1000).toISOString(),
    navigation:{outcome:'passed',cases:cases([390,768,1220]).map(c=>({...c,headerDisclosure:true}))},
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
    if (route.query.startsWith('product=forwarders&') && !route.invalid && !route.exportsBlocked) {
      const params=new URLSearchParams(route.query.split('#')[0]);
      const hybrid=params.get('destination')==='hybrid';
      const theme=c.id.slice(route.id.length+1);
      const titles=[(params.get('destination')==='cloud'?'Splunk Cloud stack ':'Splunk Enterprise receiver ')+params.get('receiver')];
      if(hybrid) titles.push('Splunk Cloud stack '+params.get('cloudReceiver'));
      titles.push('Authorization');
      if(hybrid) titles.push('Two destination routing');
      titles.push('OS and architecture');
      // Synthetic positive controls only. Real rendering uses computed styles.
      const [ink,surface]=theme==='cisco'?['rgb(237, 244, 255)','rgb(17, 30, 51)']:['rgb(17, 41, 34)','rgb(255, 255, 255)'];
      const sample=()=>({ink,fill:surface,visible:true});
      const view=(width,height)=>({width,height,theme,cards:titles.map(title=>{
        const card={title,surface,heading:sample(),guidance:sample(),status:sample()};
        if(title!=='Authorization' && (title!=='OS and architecture'||params.has('os')))
          Object.assign(card,{source:sample(),context:sample(),health:title==='Two destination routing'?null:sample()});
        return card;
      })});
      c.forwarderContrast={caseId:c.id,reader:reader.reader,desktop:view(1440,1000),narrow:view(390,844)};
    }
    c.publications=deliverySteps(route).map(step=>({caseId:c.id,step,...reader,delivery:'bundled',representation:'compact'}));
    if (route.query?.endsWith('#technical-title')) {
      const sample=(kind,width,height)=>{
        const state={width,height,frames:12,top:145,bottom:178,edge:110,y:1400,tabOffset:0,
          hash:'#technical-title',visible:true,label:/^(soar-|hf-|forwarder-)/.test(route.id)?null:true,
          active:true,overflow:false,open:false,focus:'body'};
        return {publication:{caseId:c.id,step:'technical-'+kind,...reader,delivery:'bundled',representation:'compact'},
          arrival:state,activated:{...state,open:true,focus:'heading'},activation:'Enter',tabs:1};
      };
      c.technicalLink={caseId:c.id,desktop:sample('desktop',1440,1000),phone:sample('phone',390,844)};
    }
    if (['cloud-107','cloud-108-service-table','observability-october','observability-november'].includes(route.id))
      c.technicalLanding={hash:'#technical-title',activeVisible:true,frames:8,height:1000,bar:110,label:114,title:145,bottom:185};
    if (c.technicalLanding) {
      const box=top=>({top,bottom:top+20,lines:1,visible:true});
      const state=(width,height)=>({width,height,y:1400,edge:110,hash:'#technical-title',
        label:box(115),title:box(145),intro:box(185),active:true,overflow:false,open:false,tabOffset:0,focus:'body',frames:12});
      c.cloudLanding={caseId:c.id,desktop:state(1440,1000),phone:state(390,844),phonePublication:{
        caseId:c.id,step:'direct-phone',...reader,delivery:'bundled',representation:'compact'}};
    }
  }
  for(const c of receipt.cases) if(c.html)c.snapshotComparison={units:1,uses:0,entries:0};
  for (const c of receipt.cases) c.readerChecks = proofs.filter(p => c.id === p.routeId+'-default' || c.id === p.routeId+'-cisco');
  const save = ()=>fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify(receipt)); save(); return {dir,receipt,save};
}
test('Technical links bind both first loads and keyboard activations to their exact route and theme',t=>{
  const {check}=require('../scripts/lib/links-landing.cjs');
  const routes=require('../tools/export-verification/routes.json');
  const {receipt}=fixture(t), reader=exportReader();
  const routeFor=c=>routes.find(r=>c.id===r.id+'-default'||c.id===r.id+'-cisco');
  assert.equal(reader.reader,'vc-05e8a856683ddb8f');
  assert.equal(receipt.cases.filter(c=>c.technicalLink).length,22);
  for(const c of receipt.cases)check(c,routeFor(c),reader);
  const original=receipt.cases.find(c=>c.id==='enterprise-cisco'), route=routeFor(original);
  for(const mutate of [
    x=>delete x.desktop, x=>delete x.phone, x=>x.caseId='enterprise-default',
    x=>x.phone.publication.caseId='legacy-cisco', x=>x.desktop.publication.step='technical-phone',
    x=>x.desktop.publication.reader='vc-3dda4ea72eed8223', x=>x.phone.publication.representation='full',
    x=>x.phone.publication.delivery='bundled-fallback', x=>x.phone.activation='click', x=>x.desktop.tabs=0,
    x=>x.phone.arrival.width=1440, x=>x.desktop.activated.height=844, x=>x.phone.arrival.frames=7,
    x=>x.desktop.arrival.hash='', x=>x.phone.activated.hash='#results', x=>x.phone.arrival.visible=false,
    x=>x.desktop.arrival.label=null, x=>x.phone.activated.active=false, x=>x.desktop.activated.overflow=true,
    x=>x.phone.arrival.y=0, x=>x.desktop.activated.tabOffset=-1, x=>x.phone.arrival.top=40,
    x=>x.desktop.activated.bottom=1001, x=>x.phone.arrival.focus='heading', x=>x.phone.arrival.open=true,
    x=>x.desktop.activated.focus='body', x=>x.phone.activated.open=false, x=>x.desktop.activated.bottom=100
  ]) {
    const c=structuredClone(original);
    mutate(c.technicalLink);
    assert.throws(()=>check(c,route,reader),undefined,mutate.toString());
  }
  const other=structuredClone(receipt.cases.find(c=>!c.technicalLink));
  other.technicalLink=original.technicalLink;
  assert.throws(()=>check(other,routeFor(other),reader));
});
test('candidate evidence requires complete routes, page renders, offline reopening and intact artifact bytes',t=>{
  const f=fixture(t), local=verifyLocal(f.dir);
  assert.equal(local.diagnosticOnly,true);assert.equal('checks' in local,false);
  for(const mutate of [r=>r.outcome='failed',r=>r.target.fingerprint='0'.repeat(64),r=>r.cases.pop(),r=>r.cases[0].html.offlineReopened=false,
    r=>r.cases[0].pdf.pageCount=2,r=>r.cases[0].pdf.pages[0].passed=false,r=>r.artifacts[0].file='../escape.txt',r=>r.artifacts[0].sha256='0'.repeat(64)]) {
    const original=JSON.stringify(f.receipt); mutate(f.receipt); f.save(); assert.throws(()=>verifyLocal(f.dir)); Object.assign(f.receipt,JSON.parse(original)); f.save();
  }
  fs.writeFileSync(path.join(f.dir,'fixture.txt'),'Changed bytes'); assert.throws(()=>verifyLocal(f.dir),/digest mismatch/);
});
test('candidate-bound CI verification can precede deployment; current failures still block',t=>{
  const diagnostic=verifyLocal(fixture(t).dir);
  assert.equal('checks' in diagnostic,false);
  // Independent synthetic CI control for assess(). No diagnostic fields are promoted.
  const stamp=offset=>new Date(Date.parse('2026-12-27T12:00:00Z')+offset).toISOString();
  const validated={checks:Object.fromEntries(gates.map(g=>[g,{outcome:'passed',checkedAt:stamp(0),evidence:'Synthetic pre-deployment CI control'}]))};
  assert.deepEqual(Object.keys(validated.checks),gates);
  const input={baseline:{deployedAt:stamp(1000)},evaluatedAt:stamp(3000),checks:Object.fromEntries(policy.requiredGates.map(g=>[g,{outcome:'passed',checkedAt:stamp(2000),evidence:'Actual other check'}]))};
  for(const g of gates)input.checks[g]={outcome:'blocked',checkedAt:stamp(2000),evidence:'Interactive browser capability unavailable'};
  assert.equal(assess(input,policy).status,'hold');
  assert.equal(assess(input,policy,diagnostic).status,'hold');
  assert.equal(assess(input,policy,validated).status,'eligible-to-advance');
  input.checks['pdf-rendering'].outcome='failed'; assert.equal(assess(input,policy,validated).status,'hold');
});
test('an invalid SOAR route cannot borrow validation from a shorter valid route ID',t=>{
  const f=fixture(t);
  const bad=f.receipt.cases.find(c=>c.id==='soar-invalid-cisco');
  assert(bad);
  assert.doesNotThrow(()=>verifyLocal(f.dir));
  bad.exportsBlocked=false;f.save();
  assert.throws(()=>verifyLocal(f.dir),/Invalid route exports were not blocked/);
});
test('export evidence binds every selection, navigation, reload and refused report to the compact preview',t=>{
 const {receipt,dir,save}=fixture(t);
 const get=id=>receipt.cases.find(c=>c.id===id);
 const exact=get('exact-backport-cisco'),recovery=get('editions-history-environment-recovery-default'),menu=get('ai-overview-default');
 assert.deepEqual(exact.publications.map(p=>p.step),['selection','reload']);
 assert.deepEqual(recovery.publications.map(p=>p.step),['selection','recovery']);
 assert.deepEqual(menu.publications.map(p=>p.step),['home','menu','selection']);
 assert(verifyLocal(dir).receipt.target.inputs.some(row=>row.file==='scripts/preview.cjs'));
 for(const mutate of [
   ()=>delete recovery.publications,()=>exact.publications.pop(),()=>menu.publications.reverse(),
   ()=>get('soar-invalid-cisco').publications=[],
   ()=>exact.publications[0]=get('exact-backport-default').publications[0],
   ...['reader','revision','engineRevision','step','delivery','representation'].map(k=>()=>exact.publications[1][k]='wrong'),
   ()=>menu.publications[1].delivery='bundled-fallback',()=>recovery.publications[1].delivery='database',
   ()=>exact.publications[0].raw='private'
 ]) {
   const saved=structuredClone(receipt.cases);
   mutate();save();assert.throws(()=>verifyLocal(dir),/browser publication evidence/);
   receipt.cases.forEach((c,i)=>Object.assign(c,saved[i]));
 }
});
test('publisher provenance requires the successful rendered-export CI step',async()=>{
  const {REQUIRED_STEPS}=await import('../worker/publication-core.mjs'); assert(REQUIRED_STEPS.includes('node tools/export-verification/verify.mjs'));
});
test('Advisor evidence cannot omit containment, negative replay or oversized completeness checks',t=>{
 const f=fixture(t);
 for(const mutate of [c=>delete c.advisorPaginationCoverage,c=>c.pdf.pagination.pop(),c=>c.paginationRegression.passed=false,c=>c.advisorOversized.complete=false,c=>c.advisorOversized.pages.pop(),c=>c.advisorOversized.firstPageHasContent=false]) {
  const original=JSON.stringify(f.receipt),c=f.receipt.cases.find(c=>c.id==='advisor-agent-known-cisco');mutate(c);f.save();assert.throws(()=>verifyLocal(f.dir),/Advisor/);Object.assign(f.receipt,JSON.parse(original));f.save();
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
    'scripts/lib/milestone-b-review.cjs','docs/audits/milestone-b-assessment.json',
    'scripts/lib/links-technical.cjs','scripts/lib/links-landing.cjs','tools/export-verification/technical-links.mjs',
    'tools/export-verification/rc2-questions.json','content/source-health/policy.json'])assert(files.has(file));
  const current=require('../scripts/lib/qualified-review.cjs');
  const reviewed=current.load(process.cwd());
  for(const f of [current.record,current.gate,...current.inputs,...Object.keys(reviewed.scope.application)])assert(files.has(f),f);
  assert.equal(receipt.editorial.stage2Scope,require('../docs/audits/stage2-assessment.json').audit.scopeSHA256);
  assert.equal(receipt.editorial.decision,'accept-milestone-b-local-only');
  assert.equal(receipt.editorial.diagnosticOnly,true);
  assert.equal(receipt.editorial.qualifiedScope,reviewed.audit.scopeSHA256);
  assert.equal(receipt.editorial.checkedAt,require('../docs/audits/milestone-b-assessment.json').audit.checkedAt);
  assert.equal(receipt.editorial.expiresAt,reviewed.scope.expiresAt);
  assert(Date.parse(receipt.editorial.checkedAt)>Date.parse(receipt.editorial.expiresAt));
  assert.equal(receipt.editorial.holds,8);
  assert.equal(receipt.editorial.pauses,14);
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
  const discovery=revised.filter(p=>p.capabilityId==='prep11.discovery');
  assert.equal(discovery.length,2);
  assert.equal(revised.length-discovery.length,22);
  assert.equal(revised.length,24);
  assert(revised.every(x=>x.checkedAt===null && x.receipt===null && x.proofId!==x.priorProofId));
  const original=require('../scripts/lib/reader-review.cjs').inventory().proofs;
  const prior=original.find(x=>x.proofId===revised[0].priorProofId);
  const change=r=>r.cases.flatMap(c=>c.readerChecks).find(x=>x.priorProofId);
  const pause=r=>r.cases.find(c=>c.advisorPause?.reason==='source-hold').advisorPause;
  const baseline=JSON.stringify(receipt);
  for(const mutate of [
    ...['checks','approval','admission','execution','synthetic','simulated','signed','releaseApproval','hostedAllowed'].map(k=>r=>r[k]=true),
    r=>delete r.cases.find(c=>c.id==='enterprise-default').technicalLink,
    r=>delete r.cases.find(c=>c.id==='uf-default').forwarderContrast,
    r=>r.cases.find(c=>c.id==='hf-hybrid-cisco').forwarderContrast.narrow.cards[0].guidance.ink='rgb(17, 30, 51)',
    r=>r.cases.find(c=>c.id==='forwarder-cloud-107-cisco').technicalLink.phone.activated.visible=false,
    r=>delete r.cases.find(c=>c.id==='cloud-107-default').cloudLanding,
    r=>r.cases.find(c=>c.id==='cloud-108-service-table-cisco').cloudLanding.phone.intro.top=100,
    r=>r.cases.find(c=>c.id==='cloud-107-cisco').cloudLanding.desktop.intro.visible=false,
    r=>r.cases.find(c=>c.id==='observability-october-cisco').cloudLanding.phone.active=false,
    r=>r.cases.find(c=>c.id==='observability-november-default').cloudLanding.phonePublication.step='selection',
    r=>r.cases.find(c=>c.id==='cloud-107-default').cloudLanding.phonePublication.caseId='cloud-107-cisco',
    r=>r.cases.find(c=>c.id==='cloud-108-service-table-default').cloudLanding.phonePublication.representation='full',
    r=>r.cases.find(c=>c.id==='observability-october-default').cloudLanding.phone.open=true,
    r=>r.cases.find(c=>c.id==='observability-november-cisco').cloudLanding.phone.focus='button',
    r=>r.cases.find(c=>!c.cloudLanding).cloudLanding=r.cases.find(c=>c.cloudLanding).cloudLanding,
    r=>delete r.cases.find(c=>c.id==='cloud-107-default').technicalLanding,
    r=>r.cases.find(c=>c.id==='observability-october-cisco').technicalLanding.label=80,
    r=>r.cases.find(c=>c.id==='cloud-108-service-table-cisco').technicalLanding.bottom=1001,
    r=>r.cases.find(c=>c.id==='observability-november-default').technicalLanding.activeVisible=false,
    r=>r.editorial.revised.pop(),
    r=>r.cases.flatMap(c=>c.readerChecks).find(p=>p.capabilityId==='prep11.discovery').receipt=prior.receipt,r=>r.editorial.holds--,r=>r.editorial.guidanceAuditSHA256='0'.repeat(64),
    r=>delete r.navigation.cases[0].headerDisclosure,r=>r.startedAt=r.editorial.checkedAt,
    r=>r.startedAt='2026-01-01T00:00:00Z',r=>r.completedAt=r.editorial.expiresAt,
    r=>r.tree='0'.repeat(40),r=>r.commit='0'.repeat(40),r=>r.runId='123',r=>r.publicationAllowed=true,
    r=>r.editorial.diagnosticOnly=false,r=>r.editorial.qualifiedScope='0'.repeat(64),
    r=>r.editorial.expiresAt=r.completedAt,r=>r.editorial.checkedAt=reviewed.audit.checkedAt,
    r=>r.completedAt=new Date(Date.now()+1000).toISOString(),
    r=>r.startedAt=new Date(Date.parse(r.completedAt)+1000).toISOString(),
    r=>delete change(r).receipt,r=>delete change(r).checkedAt,r=>Object.assign(change(r),prior),
    r=>change(r).receipt=prior.receipt,r=>change(r).checkedAt=prior.checkedAt,
    r=>pause(r).recommendation=true,r=>pause(r).handoff=true,r=>pause(r).reason='overdue',
    r=>r.advisor.modelControls.releaseEvidence=true,r=>r.advisor.cases[0].overdueEvidenceFailClosed=false,
    r=>r.advisor.cases[0].scopedPauses.pop(),r=>delete r.cases.find(c=>c.html).snapshotComparison
  ]){
    const copy=JSON.parse(baseline);
    mutate(copy);fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify(copy));
    assert.throws(()=>verifyLocal(dir),undefined,mutate.toString());
  }
  save();
  const local=verifyLocal(dir);
  assert(local.localOnly && local.diagnosticOnly && local.publicationAllowed===false && !('checks' in local));
  assert.throws(()=>verify(dir),/execution identity/);
  Object.assign(receipt,{schemaVersion:1,outcome:'passed',runId:'123'});save();
  assert.throws(()=>verifyLocal(dir),/execution identity/);
  assert.throws(()=>verify(dir),/diagnostic only/);
  Object.assign(receipt,{schemaVersion:'local-rc2-v1',outcome:'local-passed',runId:null});save();
  assert.throws(()=>verifyLocal(dir),/execution identity/);
  assert.throws(()=>verify(dir),/execution identity/);
  Object.assign(receipt,{schemaVersion:'local-stage1-v1',commit:null,tree:null});save();
  assert.throws(()=>verifyLocal(dir),/execution identity/);
  assert.throws(()=>verify(dir),/execution identity/);
});
