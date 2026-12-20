import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {checkReaderReport} from './reader-report.mjs';

const require = createRequire(import.meta.url);
const routes = require('./routes.json');
const {ownerReaderRegistry, registeredReaderScope} = require('../../scripts/lib/owner-reader-scope.cjs');
const currentRegistry = require('../../content/automation-coverage.json');
const registry = ownerReaderRegistry(currentRegistry);
const manifest = require('../../content/publication.json');
const {coversRoute} = require('../../scripts/lib/reader-review.cjs');
const {apex,www,fullHosts,redirectStatusAt,ownerBinding,collectRedirect,matchesRedirect} = require('../../scripts/lib/public-host-evidence.cjs');
const args = process.argv.slice(2);
const attemptIndex = args.indexOf('--attempt');
const attempt = attemptIndex < 0 ? null : JSON.parse(fs.readFileSync(args.splice(attemptIndex,2)[1],'utf8'));
const [mode,argument,overrideFile,...extra] = args;
assert(!extra.length,'Unexpected owner-reader arguments');
const questions = require('./owner-questions.json');
const hosts = [apex,www];
const collectionStart = Date.now();
const status = redirectStatusAt(collectionStart);
if (attempt) assert.equal(redirectStatusAt(Date.parse(attempt.startedAt)),status,'Owner attempt crossed a host policy transition');
const section = id => {
  const cap = registry.capabilities.find(c => c.id === id);
  assert(cap,'Unknown registered section: ' + id);
  return cap;
};
function ownerQuestions(watchId, file) {
  const caps = registry.capabilities.filter(cap => cap.mandatory && cap.primaryOwner === watchId);
  assert(caps.length, 'Unknown primary daily owner: ' + watchId);
  const inputs = file ? JSON.parse(fs.readFileSync(file,'utf8')) : questions
    .filter(q => caps.some(c => c.id === q.capabilityId))
    .map(q => ({...q,registryVersion:currentRegistry.registryVersion}));
  assert(Array.isArray(inputs) && inputs.length, 'Supply the owner questions');
  for (const q of inputs) {
    const {cap} = registeredReaderScope(registry, routes, q);
    assert(cap.primaryOwner === watchId, 'Question belongs to another owner: ' + cap.id);
    assert(q.question?.trim().length >= 12 && q.claimIds?.length &&
      q.claimIds.every(id => cap.claimFamilies.some(f => f.id === id && f.sourceIds.includes(q.sourceId))),
      'Question needs its mapped claim and source: ' + cap.id);
  }
  assert(caps.every(cap => inputs.some(q => q.capabilityId === cap.id)), 'Missing primary section questions');
  return {caps, inputs};
}
if (mode === '--list') {
  const cap = section(argument);
  console.log(JSON.stringify({section:cap.id, sources:cap.sources, routes:routes.filter(r => coversRoute(cap,r)).map(({id,query}) => ({id,query}))},null,2));
} else if (mode === '--owner' || mode === '--live') {
  const {caps,inputs} = ownerQuestions(argument, overrideFile);
  if (mode === '--owner') {
    console.log(JSON.stringify({watchId:argument, sections:caps.map(({id,sources,claimFamilies}) => ({id,sources,claimFamilies})), questions:inputs}, null, 2));
  } else {
    const reports = [];
    for (const host of fullHosts(status)) {
      try { reports.push(await checkOrigin(host,inputs,null)); }
      catch (error) { reports.push({origin:host,status:'failed',error:error.message,checks:[]}); process.exitCode=1; }
    }
    const samePublication = status === null ? reports[0].digest && reports[0].digest === reports[1]?.digest :
      reports[0].redirectEvidence && matchesRedirect(reports[0].redirectEvidence,'owner',ownerBinding(reports[0],attempt),status,collectionStart,Date.now());
    if (!samePublication) process.exitCode = 1;
    console.log(JSON.stringify({watchId:argument, registered:caps.length, expectedRevision:manifest.revision, samePublication:!!samePublication, hosts:reports},null,2));
  }
} else {
  assert(mode && argument,'Supply --owner WATCH, --live WATCH [QUESTIONS.json], --list SECTION or ORIGIN CHECKS.json');
  assert(!(mode === www && status !== null),'Use the apex origin for the full owner report and its www redirect receipt');
  console.log(JSON.stringify(await checkOrigin(mode,JSON.parse(fs.readFileSync(argument,'utf8'))),null,2));
}

async function checkOrigin(target, inputs, expected = manifest) {
  const url = new URL(target);
  assert(target === url.origin && (hosts.includes(target) ||
    url.protocol === 'http:' && ['127.0.0.1','localhost'].includes(url.hostname)), 'Use a public site or local preview origin');
  const checkManifest = async () => {
    const response = await fetch(target+'/api/content/manifest',{redirect:'error',signal:AbortSignal.timeout(15000)});
    assert(response.ok,'Cannot read content manifest');
    const current = await response.json();
    assert(/^content-[0-9a-f]+$/.test(current.revision) && /^[0-9a-f]{64}$/.test(current.digest), 'Invalid public manifest');
    return current;
  };
  assert(Array.isArray(inputs) && inputs.length,'Supply at least one scoped check');
  const groups = new Map();
  for (const proof of inputs) {
    const {cap, route, source, registryVersion} = registeredReaderScope(registry, routes, proof);
    assert(/^[#.][a-zA-Z][a-zA-Z0-9_-]*$/.test(proof.region),'Supply a scoped reader-visible region');
    assert(typeof proof.answer === 'string' && proof.answer.trim().length >= 12,'Supply the expected reader answer');
    if (proof.reportAnswer !== undefined) assert(typeof proof.reportAnswer === 'string' && proof.reportAnswer.trim().length >= 12,'Supply the expected report answer');
    if (!groups.has(route)) groups.set(route,[]);
    groups.get(route).push({...proof,registryVersion,sourceUrl:source.url});
  }
  const before = await checkManifest();
  if (expected) assert.deepEqual(before, expected, 'Origin must serve the selected checkout');
  const browser = await chromium.launch(), directory = fs.mkdtempSync(path.join(os.tmpdir(),'versioncompass-owner-'));
  const checks = [];
  try {
    for (const [route,proofs] of groups) {
      const result = {routeId:route.id, sections:proofs.map(p => p.capabilityId), expectations:proofs};
      checks.push(result);
      try {
        Object.assign(result,await checkReaderReport(browser,target,route,proofs,directory,before));
        result.status = result.scopeOutcome === 'overdue-deferral' ? 'deferred' : 'passed';
      } catch (error) {
        result.status = 'failed';
        result.error = error.message;
        const failureDirectory = process.env.VC_OWNER_FAILURE_DIR;
        if (failureDirectory && hosts.includes(target)) {
          const prefix = path.join(url.hostname,route.id);
          for (const extension of ['html','pdf']) {
            const filename = path.join(directory,route.id + '.' + extension);
            if (!fs.existsSync(filename)) continue;
            const relative = prefix + '.' + extension;
            const retained = path.join(failureDirectory,relative);
            fs.mkdirSync(path.dirname(retained),{recursive:true});
            fs.copyFileSync(filename,retained);
            (result.failedReports ||= []).push(relative);
          }
        }
        process.exitCode = 1;
      }
    }
    assert.deepEqual(await checkManifest(), before, 'Publication changed during verification');
    const report = {origin:target,revision:before.revision,digest:before.digest,checks};
    if (target === apex && status !== null) {
      const binding = ownerBinding(before,attempt);
      report.redirectEvidence = await collectRedirect('owner',binding);
      if (!matchesRedirect(report.redirectEvidence,'owner',binding,status,collectionStart,Date.now())) process.exitCode=1;
    }
    if (hosts.includes(target)) assert.equal(redirectStatusAt(Date.now()),status,'Host policy changed during verification');
    return {...report,checkedAt:new Date().toISOString()};
  } finally {
    await browser.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
}
