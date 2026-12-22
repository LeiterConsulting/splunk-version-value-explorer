import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const cli = new URL('./owner-reader.mjs',import.meta.url);
const fixture = new URL('./fixtures/owner-reader-navigation.mjs',import.meta.url);

function invoke(scenario,args) {
  const child = spawnSync(process.execPath,['--import',fixture.href,fileURLToPath(cli),...args],{
    env:{...process.env,VC_FIXTURE_NAVIGATION:scenario,VC_OWNER_FAILURE_DIR:''},encoding:'utf8',timeout:10000,
  });
  assert.ifError(child.error);
  assert.equal(child.status,1,child.stderr);
  return {report:JSON.parse(child.stdout),attempts:JSON.parse(child.stderr)};
}

function run(scenario,{samePublication = true,failedOrigin = false} = {}) {
  const {report,attempts} = invoke(scenario,['--live','version-release-watch']);
  assert.equal(report.samePublication,samePublication);
  assert.equal(report.hosts.length,2);
  for (const {checks,status} of report.hosts) {
    const expectedCount = failedOrigin && status === 'failed' ? 0 : 25;
    assert.equal(checks.length,expectedCount);
    assert.equal(new Set(checks.map(check => check.routeId)).size,expectedCount);
    assert(checks.every(check => check.status === 'failed' && !check.readerPublication && !check.htmlSha256 && !check.pdfSha256));
  }
  return {hosts:report.hosts,attempts};
}

test('a confirmed pre-HTTP tunnel failure attempts each host once and holds all its route proofs',() => {
  const {hosts,attempts} = run('proxy');
  for (const {origin,checks} of hosts) {
    assert.equal(attempts[origin],1);
    const [first,...remaining] = checks;
    const diagnostic = {stage:'document-fetch',code:'ERR_TUNNEL_CONNECTION_FAILED',scope:'origin'};
    assert.deepEqual(first.navigationFailure,{...diagnostic,attempted:true});
    for (const check of remaining) {
      assert.deepEqual(check.navigationFailure,{...diagnostic,firstFailedRouteId:first.routeId,attempted:false});
    }
  }
});

test('a redirect, unknown fetch error or generic Chromium abort does not stop independent routes',() => {
  const {hosts:[apex,www],attempts} = run('mixed');
  assert.equal(attempts[apex.origin],25);
  assert.equal(attempts[www.origin],25);
  const [redirect,fetch,abort,...remaining] = apex.checks;
  assert.deepEqual(redirect.navigationFailure,{stage:'document-response',code:'HTTP_STATUS',httpStatus:302,scope:'route',attempted:true});
  assert.deepEqual(fetch.navigationFailure,{stage:'document-fetch',code:'FETCH_ERROR',scope:'route',attempted:true});
  assert.deepEqual(abort.navigationFailure,{stage:'browser-navigation',code:'ERR_FAILED',scope:'route',attempted:true});
  assert([...remaining,...www.checks].every(check => /reader-publication/.test(check.error) && !check.navigationFailure));
});

test('matching manifests and generic Chromium aborts on all 50 navigations cannot identify a common cause',() => {
  const {hosts,attempts} = run('generic-abort');
  for (const {origin,checks} of hosts) {
    assert.equal(attempts[origin],25);
    for (const {navigationFailure} of checks) {
      assert.deepEqual(navigationFailure,{stage:'browser-navigation',code:'ERR_FAILED',scope:'route',attempted:true});
    }
  }
});

test('one disconnected browser holds its own origin and a fresh runner reaches the publication gate on all routes',() => {
  const {hosts:[apex,www],attempts} = run('disconnect');
  assert.equal(attempts[apex.origin],1);
  assert.equal(attempts[www.origin],25);
  const [first,...remaining] = apex.checks;
  assert(remaining.every(check => check.navigationFailure.code === 'BROWSER_DISCONNECTED' &&
    check.navigationFailure.firstFailedRouteId === first.routeId && !check.navigationFailure.attempted));
  const fresh = run('healthy');
  for (const {origin,checks} of fresh.hosts) {
    assert.equal(fresh.attempts[origin],25);
    assert(checks.every(check => /reader-publication/.test(check.error) && !check.navigationFailure));
  }
});

test('the decision records failed and changed manifests by origin without awarding route evidence',() => {
  const http = run('manifest-http',{samePublication:false,failedOrigin:true});
  const [blocked,other] = http.hosts;
  assert.equal(blocked.decision.failureStage,'manifest-before');
  assert.deepEqual(blocked.decision.manifest.before,{outcome:'http-rejected',httpStatus:403});
  assert.equal(http.attempts[blocked.origin],undefined);
  assert.equal(http.attempts[other.origin],25);
  const [drift,stable] = run('manifest-drift',{samePublication:false,failedOrigin:true}).hosts;
  assert.equal(drift.decision.failureStage,'manifest-after');
  assert.equal(drift.decision.manifest.stable,false);
  assert.equal(drift.decision.manifest.after.matchesCheckout,false);
  assert.equal(drift.decision.manifest.after.publication.revision,'content-beef');
  assert.equal(stable.decision.manifest.stable,true);
  assert(!JSON.stringify(drift.decision).includes('privateProbe'));
});

test('the decision binds reader options and reports asset and bundle status without URL or runtime text',() => {
  const {hosts} = run('privacy');
  assert.notEqual(hosts[0].decision.origin,hosts[1].decision.origin);
  for (const {decision,checks} of hosts) {
    assert.equal(decision.manifest.before.matchesCheckout,true);
    assert.deepEqual(decision.manifest.before.publication,decision.checkoutPublication);
    assert.deepEqual(decision.invocation,{mode:'live',questionOverride:false,attemptProvided:false});
    assert.deepEqual(decision.options,{
      chromium:{headless:true},manifest:{redirect:'error',timeoutMs:15000},documentFetch:{maxRedirects:0},
      navigation:{waitUntil:'domcontentloaded'},publication:{requireSnapshot:true,timeout:15000},
      readerContext:{acceptDownloads:true},reopenContext:{offline:true,javaScriptEnabled:false},
    });
    assert(!Object.hasOwn(decision,'chromiumVersion'));
    assert.deepEqual(decision.routes[0],{routeId:checks[0].routeId,stage:'reader-publication',outcome:'timeout',
      sameOriginFailures:{'script:ERR_NAME_NOT_RESOLVED':1,'fetch:UNKNOWN':1},bundleHttpStatus:503});
    assert.doesNotMatch(JSON.stringify(decision),/synthetic.secret|\?|example\.invalid|reader\.js/i);
    assert(checks.every(check => !/synthetic.secret/i.test(check.error)));
  }
  const [screen] = run('screen').hosts;
  assert.equal(screen.decision.chromiumVersion,'156.0.8078.79');
  assert.equal(screen.decision.routes[0].stage,'screen');
  assert.equal(screen.decision.routes[0].outcome,'failed');
});

test('the single-origin reader preserves the checkout gate and omits the native attempt payload',t => {
  const sentinel = 'synthetic-native-value';
  const directory = mkdtempSync(path.join(tmpdir(),sentinel));
  t.after(() => rmSync(directory,{recursive:true,force:true}));
  const questions = path.join(directory,'questions.json');
  const nativeAttempt = path.join(directory,'attempt.json');
  const [proof] = JSON.parse(readFileSync(new URL('./owner-questions.json',import.meta.url),'utf8'));
  const {registryVersion} = JSON.parse(readFileSync(new URL('../../content/automation-coverage.json',import.meta.url),'utf8'));
  writeFileSync(questions,JSON.stringify([{...proof,registryVersion}]));
  writeFileSync(nativeAttempt,JSON.stringify({startedAt:'2026-12-21T13:57:00Z',schedulerRunId:sentinel}));
  const args = ['https://versioncompass.com',questions,'--attempt',nativeAttempt];
  const {report,attempts} = invoke('manifest-offset',args);
  assert.equal(report.status,'failed');
  assert.equal(report.decision.failureStage,'manifest-before');
  assert.equal(report.decision.manifest.before.matchesCheckout,false);
  assert.deepEqual(attempts,{});
  assert.deepEqual(report.decision.invocation,{mode:'origin',questionOverride:true,attemptProvided:true});
  assert(!JSON.stringify(report.decision).includes(sentinel));
  const matched = invoke('screen',args).report;
  assert.equal(matched.decision.manifest.before.matchesCheckout,true);
  assert.equal(matched.decision.routes[0].stage,'screen');
  assert(!JSON.stringify(matched.decision).includes(sentinel));
});

test('browser timeouts retain their failure stage and do not suppress other routes',async () => {
  const {gotoReaderPage}=await import('./reader-report.mjs');
  const page={route:async()=>{},goto:async()=>{throw Object.assign(new Error('timeout'),{name:'TimeoutError'});}};
  await assert.rejects(gotoReaderPage(page,'https://versioncompass.com/'), e=>{
    assert.deepEqual(e.diagnostic,{stage:'browser-navigation',code:'BROWSER_TIMEOUT',scope:'route'});
    return true;
  });
});
