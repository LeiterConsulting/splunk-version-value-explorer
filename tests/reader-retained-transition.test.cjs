'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {inventory} = require('../scripts/lib/reader-review.cjs');

test('retained split Prep11 proofs survive a deferral without replacing the last full assessment', () => {
  const root = path.resolve(__dirname, '..');
  const old = '2026-12-06-version-release-watch-review-142432544408292-coverage.json';
  const es = '2026-12-08-es-editions-watch-review-183493726432372-coverage.json';
  const split = '2026-12-13-version-release-watch-review-98327497415842-coverage.json';
  const next = '2026-12-14-csp-fedramp-watch-review-33236513827626-coverage.json';
  // Keep both the registry and the receipt set bounded as new days arrive.
  const readBytes = file => fs.readFileSync(path.join(root, file === 'content/automation-coverage.json'
    ? 'content/automation-registries/1.5.4.json' : file));
  for (const [date, disposition, names] of [
    ['2026-12-13', 'deferred', [old, es, split]],
    ['2026-12-14', 'missing', [old, es, split, next]],
  ]) {
    const result = inventory(root, {list: () => names, readBytes});
    assert.equal(result.date, date);
    const section = result.sections.find(s => s.id === 'prep11.context-ai');
    assert.equal(section.disposition, disposition);
    assert.equal(section.reviewedOnDate, false);
    assert.equal(section.lastAssessmentReceipt, 'docs/audits/' + old);
    const prep = result.proofs.filter(p => p.capabilityId === section.id);
    assert.deepEqual(prep.map(p => p.sourceId).sort(), ['prep11aiPod10', 'prep11aiTier100']);
    assert.ok(prep.every(p => p.receipt === 'docs/audits/' + split));
    const licensing = result.proofs.find(p => p.capabilityId === 'es-editions.licensing' && p.sourceId === 'licensing88');
    assert.equal(licensing.receipt, 'docs/audits/' + es);
    assert.equal(licensing.checkedAt, '2026-12-08T09:08:15.835Z');
  }
  // An absent version is not evidence of a transition. Unknown current sources also fail.
  for (const registryVersion of [undefined, '1.5.4']) {
    const readAltered = file => {
      const data = readBytes(file);
      if (file !== 'docs/audits/' + old) return data;
      return JSON.stringify({...JSON.parse(data), registryVersion});
    };
    assert.throws(() => inventory(root, {list: () => [old, es, split], readBytes: readAltered}),
      /Missing registered reader source for prep11\.context-ai/);
  }
});
