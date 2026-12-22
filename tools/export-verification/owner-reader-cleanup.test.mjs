import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const cli = new URL('./owner-reader.mjs',import.meta.url);
const fixture = new URL('./fixtures/owner-reader-navigation.mjs',import.meta.url);
const {apex,www,isAffirmativeReaderPass} = require('../../scripts/lib/public-host-evidence.cjs');
const registry = require('../../content/automation-coverage.json');
const manifest = require('../../content/publication.json');
const [proof] = require('./owner-questions.json');
const source = registry.capabilities.find(cap => cap.id === proof.capabilityId).sources.find(item => item.id === proof.sourceId);

function invoke(t,scenario,{both=false,status=1}={}) {
  const temp = mkdtempSync(path.join(tmpdir(),'vc-cleanup-fixture-'));
  t.after(() => rmSync(temp,{recursive:true,force:true}));
  const questions = path.join(temp,'questions.json');
  writeFileSync(questions,JSON.stringify([{...proof,registryVersion:registry.registryVersion}]));
  for (const [name,body] of [
    ['pdftotext','if [ "$VC_FIXTURE_NAVIGATION" = cleanup-pdf ]; then printf "wrong answer\\n"; else printf "%s\\n" "$VC_FIXTURE_PRINT_TEXT"; fi'],
    ['pdfinfo','printf "1 link %s\\n" "$VC_FIXTURE_PRINT_URL"'],
  ]) {
    writeFileSync(path.join(temp,name),'#!/bin/sh\n'+body+'\n',{mode:0o700});
  }
  const args = both ? ['--live','version-release-watch'] : [apex,questions];
  const child = spawnSync(process.execPath,['--import',fixture.href,fileURLToPath(cli),...args],{
    env:{...process.env,PATH:temp+':'+process.env.PATH,VC_FIXTURE_NAVIGATION:scenario,VC_OWNER_FAILURE_DIR:'',
      VC_FIXTURE_PRINT_TEXT:'Dataset '+manifest.revision+' · Rules '+manifest.engineRevision+' · Delivery bundled. '+(proof.reportAnswer || proof.answer),VC_FIXTURE_PRINT_URL:source.url},encoding:'utf8',timeout:10000,
  });
  assert.ifError(child.error);
  assert.equal(child.status,status);
  assert.doesNotMatch(child.stdout+child.stderr,/synthetic-secret-url-and-scheduler-value/);
  return {report:JSON.parse(child.stdout),trace:JSON.parse(child.stderr)};
}

test('a synthetic successful check still requires all three surfaces before emitting the legacy proof',t => {
  const {report,trace} = invoke(t,'cleanup-success',{status:0});
  assert.deepEqual(trace.cleanupEvents,['screen','reopened-html','html','pdf','reader-context','offline-context','browser']);
  assert.equal(report.decision.routes[0].stage,'complete');
  assert(isAffirmativeReaderPass(report.checks[0]));
  assert.match(report.checks[0].htmlSha256,/^[0-9a-f]{64}$/);
  assert.match(report.checks[0].pdfSha256,/^[0-9a-f]{64}$/);
  assert(!('cleanupFailures' in report.decision));
});

test('a route cleanup failure after all three surfaces cannot emit a passing proof',t => {
  const {report,trace} = invoke(t,'cleanup-route');
  assert.deepEqual(trace.cleanupEvents,['screen','reopened-html','html','pdf','reader-context','offline-context','browser']);
  const [check] = report.checks;
  assert.equal(check.status,'failed');
  assert(!check.htmlSha256 && !check.pdfSha256 && !check.readerPublication);
  assert.equal(report.decision.routes[0].stage,'reader-cleanup');
  assert.deepEqual(report.decision.routes[0].cleanupFailures,['reader-context']);
});

test('screen, offline HTML and PDF failures retain their stages when cleanup also fails',t => {
  for (const [scenario,stage] of [['cleanup-screen','screen'],['cleanup-html','offline-html'],['cleanup-pdf','native-pdf']]) {
    const {report,trace} = invoke(t,scenario);
    assert.equal(report.decision.routes[0].stage,stage);
    assert.deepEqual(report.decision.routes[0].cleanupFailures,['reader-context']);
    assert.equal(report.checks[0].status,'failed');
    assert(!report.checks[0].htmlSha256 && !report.checks[0].pdfSha256);
    assert.deepEqual(trace.cleanupEvents.slice(-3),['reader-context','offline-context','browser']);
  }
});

test('a failed offline context setup still closes the already-open reader context',t => {
  const {report,trace} = invoke(t,'cleanup-setup');
  assert.equal(report.decision.routes[0].stage,'browser-context');
  assert.equal(report.checks[0].status,'failed');
  assert.deepEqual(trace.cleanupEvents,['reader-context','browser']);
});

test('host cleanup preserves diagnostics but emits no admissible route proofs',t => {
  const {report,trace} = invoke(t,'cleanup-host');
  assert(trace.cleanupEvents.includes('pdf'));
  assert.equal(report.status,'failed');
  assert.deepEqual(report.checks,[]);
  assert.equal(report.decision.failureStage,'reader-cleanup');
  assert.deepEqual(report.decision.cleanupFailures,['browser']);
  assert.equal(report.decision.routes[0].stage,'complete');
  assert(!report.digest && !report.redirectEvidence);
  const earlier = invoke(t,'cleanup-manifest').report;
  assert.equal(earlier.decision.failureStage,'manifest-after');
  assert.equal(earlier.decision.manifest.stable,false);
  assert.deepEqual(earlier.decision.cleanupFailures,['browser']);
  assert.deepEqual(earlier.checks,[]);
  const both = invoke(t,'cleanup-both-host-resources');
  assert.deepEqual(both.report.decision.cleanupFailures,['browser','temporary-reports']);
  assert.deepEqual(both.trace.cleanupEvents.slice(-2),['browser','temporary-reports']);
  assert.deepEqual(both.report.checks,[]);
});

test('origin navigation and cleanup failures cannot suppress the other origin',t => {
  for (const scenario of ['cleanup-proxy','cleanup-next-origin']) {
    const {report,trace} = invoke(t,scenario,{both:true});
    assert.deepEqual(report.hosts.map(host => host.origin),[apex,www]);
    assert.equal(trace[apex],1);
    assert.equal(trace[www],25);
    const [blocked,other] = report.hosts;
    assert.equal(blocked.decision.routes[0].code,'ERR_TUNNEL_CONNECTION_FAILED');
    assert.equal(blocked.decision.routes[0].stage,'document-fetch');
    assert.equal(other.decision.routes[0].stage,'reader-publication');
    assert(other.checks.every(check => check.status === 'failed' && !isAffirmativeReaderPass(check)));
  }
});
