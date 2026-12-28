const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const history = require('../scripts/lib/editorial-history.cjs');

const root = process.cwd();
const scope = '8810a0dd9da44d080888fc472b5b9bd4a0ba1ce7143f9a30890eae47233c4b0e';

test('Enterprise requires a successor assessment and preserves the C2 and RC2 scopes', () => {
  const before = history.outstanding(root);
  assert.equal(before.length, 10);
  const prior = require('../scripts/lib/rc2-review.cjs');
  assert.equal(prior.load(root).scopeSHA256, scope);
  assert.throws(() => prior.recognize(root, before), /reviewed inputs changed/);
  const c2 = require('../scripts/lib/c2-review.cjs');
  assert.throws(() => c2.recognize(root,before), /C2 reader or evidence changed/);
  const {pending, assessment} = history.reviewStatus(root);
  assert.deepEqual(pending, []);
  const record = require('../docs/audits/enterprise-104-assessment.json');
  const previous = require('../docs/audits/c2-warning-assessment.json');
  assert.equal(assessment.scopeSHA256, record.audit.scopeSHA256);
  assert.notEqual(assessment.scopeSHA256, scope);
  assert.equal(assessment.priorScope, previous.audit.scopeSHA256);
  assert.equal(assessment.rc2Scope, scope);
  assert.equal(assessment.decision, 'accept-qualified-enterprise-104');
  assert.equal(record.scope.decision, 'approve-private-preparation-only');
  assert.equal(record.scope.expiresAt, previous.scope.expiresAt);
  assert.deepEqual([assessment.holds, assessment.pauses, assessment.restrictedArchives], [8, 14, 2]);
  assert.deepEqual([assessment.sourceDatesAdvanced, assessment.reviewCredit], [0, 0]);
  assert.deepEqual([assessment.sourceApproval, assessment.signed, assessment.publicationAllowed], [false, false, false]);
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
    ['docs/audits/enterprise-104-assessment.json', json(r => { r.audit.publicationAllowed = true; })],
    ['docs/audits/enterprise-104-bindings.json', json(r => { r.technical.pop(); })],
    ['scripts/lib/enterprise-104-review.cjs', text => text + '\n'],
    ['scripts/lib/technical-evidence.cjs', text => text + '\n'],
    ['tools/export-verification/enterprise-104.mjs', text => text + '\n'],
    ['docs/audits/c2-warning-assessment.json', json(r => { r.audit.sourceApproval = true; })],
    ['docs/audits/c2-warning-assessment.json', json(r => { r.scope.evidence.pop(); })],
    ['scripts/lib/c2-review.cjs', text => text + '\n'],
    ['content/datasets/platform.json', text => text + ' '],
    ['dist/route-brief.js', text => text.replace('requireClientCert', 'unverified')],
    ['tools/export-verification/rc2-review.json', text => text.replace(scope, '0'.repeat(64))],
    ['tools/export-verification/rc2-questions.json', json(q => { Object.values(q)[0].answer += ' Supported.'; })],
    ['content/source-health/policy.json', json(policy => { policy.holds.pop(); })],
    ['content/datasets/products.json', text => text + ' '],
    ['tools/export-verification/advisor-scoped.mjs', text => text.replace('2026-12-04', '2027-12-04')],
    ['dist/content-revision.js', text => {
      const {id} = JSON.parse(text.match(/^window\.VersionCompassRevision = (\{.*\});\s*$/)[1]);
      assert.match(id, /^vc-[a-f0-9]{16}$/);
      return text.replace(id, id.slice(0, -1) + (id.endsWith('0') ? '1' : '0'));
    }],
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
