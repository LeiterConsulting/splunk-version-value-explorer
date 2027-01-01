'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const fixtures = require('../tools/export-verification/advisor-fixtures.json').cases;
const routes = require('../tools/export-verification/routes.json');
const asOf = require('../tools/export-verification/advisor-fixture-date.cjs');
const verifier = import('../tools/export-verification/advisor-scoped.mjs');

// Exercise the actual held decision and reader checks offline. Rendering,
// transport, saved HTML and PDF checks remain in the browser export suite.
function fixturePage() {
  const {globals: window, manifest} = JSON.parse(fs.readFileSync('dist/content-bundle.json', 'utf8'));
  const {revision, engineRevision} = manifest;
  const dataset = {contentDelivery: 'bundled', contentRevision: revision};
  const content = window.VersionCompassContent = {loaded: true, status: 'bundled', revision, engineRevision};
  const ctx = vm.createContext({window, URL, URLSearchParams, TextEncoder});
  for (const name of ['content-revision', 'content-hash', 'ai-availability', 'advisor-admission',
    'advisor-goals', 'source-register', 'answer-core', 'advisor', 'advisor-report']) {
    vm.runInContext(fs.readFileSync('dist/' + name + '.js', 'utf8'), ctx);
  }
  const page = {evaluate(fn, args) {
    if (args.html) return ''; // DOM inspection is outside this unit test.
    const fields = Object.entries(args.input).map(([key, value]) => ({id: 'advisor-' + key, value}));
    ctx.document = {documentElement: {dataset}, querySelectorAll: () => fields,
      querySelector: () => null, getElementById: id => fields.find(f => f.id === id)};
    ctx.location = {href: 'https://example.invalid/?goal=' + args.goal};
    ctx.sessionStorage = {getItem: () => null};
    const result = vm.runInContext('(' + fn.toString() + ')', ctx)(args);
    return JSON.parse(JSON.stringify(result));
  }};
  return {window, dataset, content, page, setClock(now) {
    ctx.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return Date.parse(now); }
    };
  }};
}

test('all 14 source holds stay pinned across three goals, plus overdue and changed evidence', async () => {
  const {page, window, setClock} = fixturePage();
  const {checkAdvisorScreen} = await verifier;
  assert.equal(asOf, '2026-11-24T18:00:00.000Z');
  setClock(asOf);
  const counts = {};
  for (const [id, fixture] of Object.entries(fixtures)) {
    if (fixture.evidenceChanged) continue;
    const goal = new URLSearchParams(routes.find(r => r.id === id).query).get('goal');
    const {receipt} = await checkAdvisorScreen(page, goal, 'source-hold', fixture.input);
    assert.equal(receipt.created, asOf);
    assert.equal(receipt.reason, 'source-hold');
    assert.equal(receipt.due, goal === 'itsi-versions' ? '2026-12-05' : '2026-12-04');
    assert.equal(receipt.syntheticMutation, false);
    assert.equal(receipt.recommendation, false);
    assert.equal(receipt.handoff, false);
    counts[goal] = (counts[goal] || 0) + 1;
  }
  assert.deepEqual(counts, {'agent-mode': 10, 'soc-workflow': 2, 'itsi-versions': 2});
  setClock('2026-12-06T12:00:00.000Z');
  await checkAdvisorScreen(page, 'itsi-versions', 'overdue');
  setClock(asOf);
  const capabilities = window.SPLUNK_DATA.guidance.aiAvailability.capabilities;
  capabilities.find(row => row.id === 'ai-itsi-subagent').requirements[0] = 'UNASSESSED_CI_CHANGE_DO_NOT_PUBLISH';
  await checkAdvisorScreen(page, 'itsi-versions', 'changed', fixtures['advisor-evidence-changed'].input);
  await assert.rejects(checkAdvisorScreen(page, 'itsi-versions', 'source-hold'), /changed/);
});

test('matching an ID alone cannot admit an altered, stale, or fallback Advisor reader', async () => {
  const {page, window, content, dataset, setClock} = fixturePage();
  const {checkAdvisorScreen} = await verifier;
  const reader = window.VersionCompassRevision;
  setClock(asOf);
  assert.equal(reader.id, 'vc-3dda4ea72eed8223');
  assert.equal(reader.publication, '2026-12-27');
  assert.equal(reader.readerDigest, 'b62af27ae6e06b395401c96c0057aebfa1b6aa18532b8d0ef99e25e2954166ab');
  assert.equal(reader.pin.revision, 'content-f8719d6a8ee63828166a1d6f');
  assert.equal(reader.pin.engineRevision, 'engine-a41b4d9246085c2081db');
  assert.equal(reader.pin.recordCount, 1084);
  for (const [target, key, value] of [
    [reader,'id','vc-6d04da73e29cb24c'], [reader,'id','vc-3dda4ea72eed8224'],
    [reader,'readerDigest','97cffcf10de64d872ecb4daa546a684ca1fa7955a22866d4e4dbee46112516e9'],
    [reader.pin,'revision','content-39b4cc8c04f206cd50d64ad5'], [reader.pin,'engineRevision','engine-73a8e6ad2ecd18142e21'],
    [reader, 'id', 'vc-b6fbbac9b26d521f'], [reader, 'id', 'vc-3fc8a3acc594d717'],
    [reader, 'id', 'vc-3fc8a3acc594d716'], [reader, 'id', 'vc-6f84011e7abaa140'],
    [reader,'id','vc-6f84011e7abaa141'], [reader,'id','vc-9e3ecf632b98e10e'],
    [reader, 'id', 'vc-9e3ecf632b98e10f'], [reader, 'id', 'vc-3cfc5c0f81503fa4'],
    [reader, 'id', 'vc-3cfc5c0f81503fa5'], [reader, 'id', 'vc-2fc370f8e285d21f'],
    [reader, 'id', 'vc-2fc370f8e285d21e'], [reader, 'id', 'vc-41bb5422d30a2b5e'],
    [reader, 'id', 'vc-41bb5422d30a2b5d'], [reader, 'id', 'vc-6d04da73e29cb24d'],
    [reader, 'readerDigest', 'bb216d74dd85a25144bb51a7dab7c77842ecb6a48822ca3a7d44493c29e5cfbd'],
    [reader.pin, 'revision', 'content-4aab0094bbc1d21611a9dc97'], [reader.pin, 'engineRevision', 'engine-9d373bab781ebc16f58b'],
    [reader, 'publication', '2026-12-28'],
    [reader.pin, 'revision', 'content-1724772981e531e118d6e5ff'],
    [reader.pin, 'engineRevision', 'engine-a7661f9c3ce79f345bd9'],
    [reader.scripts, 'advisor-ui.js', 'sha256-' + 'A'.repeat(43) + '='],
    [reader.healthScopes, 'advisor.agent-mode', '0'.repeat(64)],
    [reader.pin, 'recordCount', 1081], [reader.pin, 'revision', 'content-81759dca039b9a1ebc9aeada'],
    [reader, 'readerDigest', '0'.repeat(64)], [reader.pin, 'digest', '0'.repeat(64)],
    [content, 'loaded', false], [content, 'status', 'bundled-fallback'], [content, 'status', 'database'],
    [content, 'revision', 'stale'], [content, 'engineRevision', 'stale'],
    [dataset, 'contentDelivery', 'bundled-fallback'], [dataset, 'contentRevision', 'stale']
  ]) {
    const original = target[key];
    target[key] = value;
    await assert.rejects(checkAdvisorScreen(page, 'itsi-versions'), /Unexpected Advisor reader/, key);
    target[key] = original;
  }
  await checkAdvisorScreen(page, 'itsi-versions');
});
