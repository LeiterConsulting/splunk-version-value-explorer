const assert = require('node:assert/strict');
const test = require('node:test');

const registry = require('../content/automation-coverage.json');
const guidance = require('../content/datasets/guidance.json');
const admission = require('../content/advisor-admission.json');
const watch = 'version-release-watch';
const agentUrl = guidance.sources.aiSaiaAgentMode.url;
const sharedUrl = guidance.sources.aiSaiaAbout.url;
const currentItsiUrl = guidance.sources.aiSaiaAbout240.url;
const controlled = (denied, redirects = new Map()) => async url => {
  const location = redirects.get(url.href);
  if (location) return new Response(null,{status:302,headers:{location}});
  if (denied.includes(url.href)) return new Response('Controlled access denial',{status:403});
  return new Response('<title>Controlled transport response, no source assessment</title>',{status:200});
};

test('the accepted claim dependency inventory includes all three sources and rejects uncertain mapping', async () => {
  const {itsiSourceRequirements} = await import('../tools/export-verification/owner-itsi-scope.mjs');
  const required = itsiSourceRequirements(registry,guidance,admission);
  assert.deepEqual(required.map(source => source.sourceId).sort(),['aiSaiaAbout','aiSaiaAbout240','aiSaiaInstall']);
  const conflicting = structuredClone(registry);
  const agent = conflicting.capabilities.find(cap => cap.id === 'advisor.agent-mode');
  agent.sources.find(source => source.id === 'aiSaiaAbout').url = agentUrl;
  assert.throws(()=>itsiSourceRequirements(conflicting,guidance,admission),/Uncertain ITSI source identity/);
});

test('scope keeps unrelated failure visible without credit and holds both a shared and a specific ITSI denial', async () => {
  const {itsiSourceRequirements} = await import('../tools/export-verification/owner-itsi-scope.mjs');
  const {collectOwnerSources} = await import('../tools/export-verification/owner-sources.mjs');
  // Exercise transport policy only. This selector is not an approval or coverage receipt.
  const scope = {capabilityId:'advisor.itsi-versions',sources:itsiSourceRequirements(registry,guidance,admission)};
  const unrelated = await collectOwnerSources(registry,watch,null,scope,controlled([agentUrl]));
  assert.equal(unrelated.blocked,false);
  const agent = unrelated.sources.find(source => source.url === agentUrl);
  assert.equal(agent.status,'blocked');
  assert.equal(agent.http,403);
  assert.equal(agent.resolution.method,'unresolved');
  assert.equal(agent.requiredForCandidate,false);
  assert.equal(agent.sourceReviewCredit,0);
  for (const url of [sharedUrl,currentItsiUrl]) {
    const denied = await collectOwnerSources(registry,watch,null,scope,controlled([url]));
    assert.equal(denied.blocked,true);
    assert.equal(denied.sources.find(source => source.url === url).requiredForCandidate,true);
  }
  const alias = await collectOwnerSources(registry,watch,null,scope,controlled([sharedUrl],new Map([[agentUrl,sharedUrl]])));
  assert.equal(alias.blocked,true);
  assert.equal(alias.sources.find(source => source.url === agentUrl).requiredForCandidate,true);
  const unknown = await collectOwnerSources(registry,watch,null,scope,controlled(
    ['https://help.splunk.com/unknown'],new Map([[agentUrl,'https://help.splunk.com/unknown']])));
  assert.equal(unknown.blocked,true);
  assert.equal(unknown.sources.find(source => source.url === agentUrl).ambiguous,true);
  const full = await collectOwnerSources(registry,watch,null,null,controlled([agentUrl]));
  assert.equal(full.blocked,true);
});

test('an exact source observation is required, even when the requested URL is present', async () => {
  const {hasSourceProvenance,itsiSourceRequirements} = await import('../tools/export-verification/owner-itsi-scope.mjs');
  const source = itsiSourceRequirements(registry,guidance,admission).find(source => source.url === currentItsiUrl);
  const pin = {id:source.sourceId,url:source.url,checkedAt:'2026-12-20T19:58:16.276Z'};
  assert.equal(hasSourceProvenance({},pin,source),false);
  assert.equal(hasSourceProvenance({sourceChecks:{[source.capabilityId]:[{
    id:source.sourceId,url:source.url,section:source.section,outcome:'retrieved',attempts:[],
  }]}},pin,source),false);
});
