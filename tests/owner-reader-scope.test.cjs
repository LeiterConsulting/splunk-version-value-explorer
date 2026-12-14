const test = require('node:test');
const assert = require('node:assert/strict');
const current = require('../content/automation-coverage.json');
const routes = require('../tools/export-verification/routes.json');
const {ownerReaderRegistry, registeredReaderScope} = require('../scripts/lib/owner-reader-scope.cjs');

test('owner reader admits the dated Prep11 source before the prospective contract starts', () => {
  const registry = ownerReaderRegistry(current, '2026-12-09T11:49:39Z');
  assert.equal(registry.registryVersion, '1.5.3');
  const proof = {capabilityId:'prep11.context-ai', routeId:'prep11', sourceId:'prep11ainews'};
  const {source} = registeredReaderScope(registry, routes, proof);
  assert.equal(source.url, 'https://newsroom.cisco.com/c/r/newsroom/en/us/a/y2026/m09/cisco-delivers-trusted-ai-at-scale-through-new-splunk-advancements.html');
  assert.throws(() => registeredReaderScope(current, routes, proof), /Choose a registered source/);
});

test('owner reader switches contracts on the Eastern date and keeps unregistered sources blocked', () => {
  const previous = ownerReaderRegistry(current, '2026-12-10T04:59:59Z');
  const effective = ownerReaderRegistry(current, '2026-12-10T05:00:00Z');
  assert.equal(previous.registryVersion, '1.5.3');
  assert.equal(effective.registryVersion, '1.5.4');
  const proof = {capabilityId:'prep11.context-ai', routeId:'prep11', sourceId:'prep11aiPod10'};
  assert.throws(() => registeredReaderScope(previous, routes, proof), /Choose a registered source/);
  assert.equal(registeredReaderScope(effective, routes, proof).source.section, 'Version compatibility');
  assert.throws(() => registeredReaderScope(effective, routes, {...proof, sourceId:'prep11ainews'}), /Choose a registered source/);
  assert.throws(() => registeredReaderScope(effective, routes, {...proof, routeId:'editions'}), /Choose a registered source/);
});

test('mixed candidate and original-receipt questions retain their own registry source mappings', () => {
  const dated = ownerReaderRegistry(current, '2026-12-09T11:49:39Z');
  const historical = {capabilityId:'prep11.context-ai', routeId:'prep11', sourceId:'prep11ainews', registryVersion:'1.5.3'};
  const candidate = {...historical, sourceId:'prep11aiPod10', registryVersion:'1.5.4'};
  assert.equal(registeredReaderScope(current, routes, historical).source.id, 'prep11ainews');
  assert.equal(registeredReaderScope(dated, routes, candidate).registryVersion, '1.5.4');
  assert.throws(() => registeredReaderScope(current, routes, {...candidate,sourceId:'prep11ainews'}), /Choose a registered source/);
  assert.throws(() => registeredReaderScope(current, routes, {...historical,sourceId:'prep11aiPod10'}), /Choose a registered source/);
  assert.throws(() => registeredReaderScope(current, routes, {...historical,registryVersion:'../1.5.3'}), /Invalid retained registry/);
});
