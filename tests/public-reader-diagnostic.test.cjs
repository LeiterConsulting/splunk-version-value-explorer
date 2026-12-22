const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../tools/export-verification/diagnose-public-readers.mjs');
const manifest={revision:'expected',engineRevision:'engine-1'};
const about={delivery:'bundled',...manifest};
const deferral={receipt:'original',followUpReviewBy:'2026-12-10'};
const code=[{route:{id:'regular'}},{route:{id:'held'},plan:{deferral}}];
function control(){
  const check={screen:'passed',pdf:'passed',offlineHtml:'passed',htmlSha256:'a'.repeat(64),pdfSha256:'b'.repeat(64),readerPublication:{...about}};
  return {issues:[],about:{...about},stable:true,checks:[{...check,routeId:'regular',status:'passed'},
    {...check,routeId:'held',status:'deferred',scopeOutcome:'overdue-deferral',sourceReviewCredit:false,deferral:{...deferral}}]};
}
test('a properly displayed deferral never promotes to an affirmative answer',async()=>{
 const {classify}=await load();
 assert.deepEqual(classify(code,control(),manifest),{state:'displayed-with-deferrals',affirmative:1,paused:1});
});
test('a missing proof, copied status, revision drift or edited deferral fails closed',async()=>{
 const {classify}=await load();
 for(const change of [
   h=>h.checks.pop(),h=>h.checks.push(h.checks[0]),h=>h.issues.push('timeout'),h=>h.stable=false,
   h=>h.checks[0].readerPublication.engineRevision='older',h=>h.about.delivery='bundled-fallback',
   h=>h.checks[1].sourceReviewCredit=true,h=>h.checks[1].deferral.followUpReviewBy='2026-12-29',
   h=>h.checks[1].routeId='regular',h=>h.checks[1].status='passed',h=>h.checks[1].pdf='failed',
   h=>h.checks[0].offlineHtml='failed',h=>h.checks[0].htmlSha256='',
   h=>h.checks[0].sourceReviewCredit=false,h=>h.checks[0].scopeOutcome='overdue-deferral'
 ]){
  const h=control();change(h);
  assert.deepEqual(classify(code,h,manifest),{state:'unverified',affirmative:0,paused:0});
 }
});

test('Poppler joined or split page headers are ignored only at the correct page boundary',async()=>{
 const {pausedPdfText}=await import('../tools/export-verification/public-overdue-reader.mjs');
 const h='Version Compass · Independent public-source report';
 const joined='1 '+h+'\nEvidence review needed\f2 '+h+'\nScope';
 assert.equal(pausedPdfText(joined),'evidence review needed scope');
 assert.equal(pausedPdfText(joined.replace('2 '+h,'2\n'+h)),pausedPdfText(joined));
 for (const bad of ['9 '+h,'2\nInaccurate heading','2 '+h+'\n123',h+'\n'+h]) {
   assert.notEqual(pausedPdfText(joined.replace('2 '+h,bad)),pausedPdfText(joined));
 }
});

test('only an isolated browser navigation timeout gets one fresh diagnostic observation',async()=>{
 const {observeNavigation}=await load();
 const host={reobservations:[]};
 const d={stage:'browser-navigation',code:'BROWSER_TIMEOUT',scope:'route'};
 const delay=async()=>{};
 let attempts=0,bindings=0;
 const bind=async()=>{bindings++;};
 const timeout=async()=>{attempts++;throw Object.assign(new Error('delayed'),{diagnostic:d});};
 for(const e of [{},{diagnostic:{...d,stage:'document-response'}},{diagnostic:{...d,scope:'origin'}},
   {diagnostic:{...d,code:'ERR_FAILED'}},{diagnostic:d,cleanupFailures:['offline-context']}]){
   await assert.rejects(observeNavigation(host,'a',bind,async()=>{throw Object.assign(new Error(),e)},delay));
 }
 assert.equal(bindings,0);
 assert.equal(await observeNavigation(host,'a',bind,async()=>attempts===0?timeout():'ok',delay),'ok');
 assert.equal(host.reobservations[0].recovered,true);
 await assert.rejects(observeNavigation(host,'a',bind,timeout,delay));
 await assert.rejects(observeNavigation(host,'b',bind,timeout,delay));
 assert.equal(host.reobservations[1].recovered,false);
 await assert.rejects(observeNavigation(host,'c',bind,timeout,delay));
 assert.equal(attempts,5);
 assert.equal(bindings,2);
 const changed={reobservations:[]};
 await assert.rejects(observeNavigation(changed,'a',async()=>{throw Error('drift')},timeout,delay),/drift/);
 assert.equal(changed.reobservations[0].recovered,false);
 assert.equal(attempts,6);
});
