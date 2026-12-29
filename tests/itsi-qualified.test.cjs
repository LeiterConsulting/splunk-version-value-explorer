'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

// Exercise the production data adapters with the source-health register in place.
function reader() {
  const window = { SPLUNK_DATA: {} };
  const context = vm.createContext({ window, URL, URLSearchParams, TextEncoder });
  for (const name of ['content-revision', 'content-hash', 'environment-data', 'guidance-data',
    'ai-availability', 'advisor-admission', 'advisor-goals', 'source-register', 'answer-core',
    'advisor', 'advisor-report']) {
    vm.runInContext(fs.readFileSync('dist/' + name + '.js', 'utf8'), context);
  }
  return window;
}

const goal = 'itsi-versions';
const scope = 'advisor.' + goal;
const minimums = { goal, itsiVersion: '5.0.0', saiaVersion: '2.2.0', mcpVersion: '1.2.1' };
const excluded = { ...minimums, saiaVersion: '2.3.6', mcpVersion: '2.1.0' };

test('ITSI keeps the three historical sources separate from five health references', () => {
  const w = reader();
  const { sources, aiAvailability } = w.SPLUNK_DATA.guidance;
  const registry = require('../content/automation-coverage.json');
  const family = registry.capabilities.find(c => c.id === scope).claimFamilies.find(f => f.id === 'ai-itsi-subagent');
  const extra = require('../content/source-health/policy.json').supplements[scope];
  assert.deepEqual([...family.sourceIds].sort(), ['aiSaiaAbout', 'aiSaiaInstall']);
  assert.deepEqual(Object.keys(extra).sort(), ['aiSaiaMcp236', 'doc11', 'itsiRelatedApps']);
  assert.equal(extra.doc11, sources.aiSaiaAbout240.url);
  assert.equal(extra.aiSaiaMcp236, sources.aiSaiaMcp236.url);
  const urls = [...family.sourceIds.map(id => sources[id].url), ...Object.values(extra)];
  assert.equal(new Set(urls).size, 5);
  assert.deepEqual([...w.VersionCompassAnswers.healthScope(scope)].sort(), urls.sort());
  const { trail } = w.VersionCompassAdvisor.evaluate(minimums, { now: '2026-12-29T15:00:00Z' });
  assert.equal(trail.minimums.assessed, '2026-12-20');
  assert.deepEqual(Array.from(trail.minimums.checks, c => [c.id, c.day]).sort(),
    ['aiSaiaAbout', 'aiSaiaAbout240', 'aiSaiaInstall'].map(id => [id, '2026-12-20']));
  const byURL = url => trail.docs.find(doc => doc.url === url);
  const alias = byURL(extra.doc11);
  assert.equal(alias.history[0].id, 'aiSaiaAbout240');
  assert.equal(alias.health[0].relation, 'url-only');
  assert.equal(alias.health[0].sourceId, null);
  for (const url of [extra.aiSaiaMcp236, extra.itsiRelatedApps]) {
    const doc = byURL(url);
    assert.equal(doc.history.length, 0);
    assert.equal(doc.health[0].relation, 'health-only');
  }
  const capability = aiAvailability.capabilities.find(row => row.id === family.id);
  assert.match(capability.requirements[0], /ITSI 5\.0\.0\+, SAIA 2\.2\.0\+, Splunk MCP Server 1\.2\.1\+/);
  assert.match(capability.qualification, /does not establish subagent-specific rollout/);
  assert.match(aiAvailability.saiaRegionDisagreements['eu-west-1'].detail, /Dublin.*unconfirmed/);
  assert.match(sources.aiSaiaMcp236.section, /SAIA-10157/);
  assert.match(sources.aiSaiaMcp236.scope, /SAIA 2\.3\.6 and MCP 2\.1\.0 as incompatible/);
});

test('neither minimums nor the excluded ITSI pairing can restore a recommendation or extend the deadline', () => {
  const a = reader().VersionCompassAdvisor;
  for (const input of [minimums, excluded]) {
    for (const [now, status] of [['2026-12-29T15:00:00Z', 'source-hold'],
      ['2027-01-03T23:59:59Z', 'source-hold'], ['2027-01-04T00:00:00Z', 'overdue']]) {
      const r = a.evaluate({ ...input, region: 'eu-west-1' }, { now });
      assert.equal(r.review.due, '2027-01-03');
      assert.equal(r.review.status, status);
      assert.equal(r.status, 'needs_review');
      assert.equal(r.authorization, 'not_established');
      assert(!r.record && !r.handoff && !r.checks.length && !r.established.length && !r.sources.length);
      for (const html of [a.resultHTML(r), a.report(r)]) {
        assert.match(html, /Check ITSI assistant dependencies is paused/);
        assert.match(html, /2027-01-03/);
        assert.match(html, /does not establish a supported complete pairing or subagent-specific regional rollout/);
        assert.doesNotMatch(html, /No version uplift|Reported versions against documented minimums|class="advisor-citation"/);
      }
    }
  }
});
