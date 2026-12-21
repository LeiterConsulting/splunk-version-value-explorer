const assert = require('node:assert/strict');
const {registryForDay, resolveRegistry} = require('./automation-coverage.cjs');
const {dayOf, coversRoute, coversExactReview} = require('./reader-review.cjs');

function ownerReaderRegistry(current, at = new Date().toISOString(), root = process.cwd()) {
  return registryForDay(current, dayOf(at), root);
}

function registeredReaderScope(registry, routes, proof, root = process.cwd()) {
  const contract = proof.registryVersion ? resolveRegistry(proof.registryVersion, registry, root) : registry;
  assert(!proof.registryVersion || contract.registryVersion === proof.registryVersion, 'Reader registry version differs');
  const cap = contract.capabilities.find(row => row.id === proof.capabilityId);
  assert(cap, 'Unknown registered section: ' + proof.capabilityId);
  const route = routes.find(row => row.id === proof.routeId);
  const source = cap.sources.find(row => row.id === proof.sourceId);
  assert(source && route && coversRoute(cap, route) && coversExactReview(cap, route, proof),
    'Choose a registered source, claim and route for ' + cap.id);
  return {cap, route, source, registryVersion:contract.registryVersion};
}

module.exports = {ownerReaderRegistry, registeredReaderScope};
