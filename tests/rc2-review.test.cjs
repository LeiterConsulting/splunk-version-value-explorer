const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const history = require('../scripts/lib/editorial-history.cjs');

const root = process.cwd();
const scope = '8810a0dd9da44d080888fc472b5b9bd4a0ba1ce7143f9a30890eae47233c4b0e';

test('RC2 recognizes the exact independent assessment without erasing historical differences', () => {
  const before = history.outstanding(root);
  assert.equal(before.length, 10);
  const {pending, assessment} = history.reviewStatus(root);
  assert.deepEqual(pending, []);
  assert.equal(assessment.scopeSHA256, scope);
  assert.doesNotThrow(() => history.requireIndependentReview(root));
  assert.deepEqual(history.outstanding(root), before);
});

test('RC2 approval cannot follow changed evidence, holds, answer checks or reader bytes', t => {
  const read = fs.readFileSync;
  const json = edit => text => {
    const value = JSON.parse(text);
    edit(value);
    return JSON.stringify(value, null, 2) + '\n';
  };
  const changes = [
    ['tools/export-verification/rc2-review.json', text => text.replace(scope, '0'.repeat(64))],
    ['tools/export-verification/rc2-questions.json', json(q => { Object.values(q)[0].answer += ' Supported.'; })],
    ['content/source-health/policy.json', json(policy => { policy.holds.pop(); })],
    ['content/datasets/products.json', text => text + ' '],
    ['tools/export-verification/advisor-scoped.mjs', text => text.replace('2026-12-04', '2027-12-04')],
    ['dist/content-revision.js', text => text.replace('vc-7d3d0265ef742fe0', 'vc-0000000000000000')],
    ['dist/app.js', text => text + '\n']
  ];
  // Each read substitutes one input only. No fixture writes or worktree edits.
  for (const [name, change] of changes) {
    const file = path.resolve(root, name);
    const original = read(file, 'utf8');
    const altered = change(original);
    assert.notEqual(altered, original, name);
    let observed = false;
    const mock = t.mock.method(fs, 'readFileSync', (target, options) => {
      if (target !== file) return read(target, options);
      observed = true;
      const encoding = typeof options === 'string' ? options : options?.encoding;
      return encoding ? Buffer.from(altered).toString(encoding) : Buffer.from(altered);
    });
    try {
      assert.throws(() => history.requireIndependentReview(root), name);
      assert.ok(observed, name);
    } finally {
      mock.mock.restore();
    }
  }
  assert.doesNotThrow(() => history.requireIndependentReview(root));
});
