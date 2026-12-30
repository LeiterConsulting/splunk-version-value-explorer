const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const history = require('../scripts/lib/editorial-history.cjs');

const root = process.cwd();
const scope = '8810a0dd9da44d080888fc472b5b9bd4a0ba1ce7143f9a30890eae47233c4b0e';

test('The qualified reader requires its own assessment and preserves prior scopes', () => {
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
  const stage=require('../scripts/lib/stage1-review.cjs');
  const {scope:priorStage,audit:priorAudit}=stage.load(root);
  assert.throws(()=>stage.recognize(root,before));
  const successor=require('../scripts/lib/stage2-review.cjs');
  const {scope:subject,audit}=successor.load(root);
  assert.equal(assessment.stage1Scope,priorAudit.scopeSHA256);
  const current=require('../scripts/lib/qualified-review.cjs');
  const historical=current.load(root);
  assert.throws(()=>current.recognize(root,before),/content\/identities\.json/);
  const next=require('../scripts/lib/soar-review.cjs').load(root);
  assert.equal(assessment.qualifiedScope,historical.audit.scopeSHA256);
  assert.equal(historical.scope.approvedCorrections.length,5);
  assert.equal(historical.scope.reassessOnly.length,6);
  assert.throws(()=>successor.recognize(root,before));
  assert.equal(assessment.stage2Scope,audit.scopeSHA256);
  assert.equal(subject.approvedCorrections.length,7);
  assert.equal(subject.reassessOnly.length,4);
  assert.equal(assessment.proposals,2);
  assert.equal(assessment.reassessed,2);
  assert.equal(subject.evidence.length,44);
  assert.equal(new Set(subject.evidence.map(x=>x.urlSHA256)).size,44);
  assert.equal(subject.ownerDecisionSHA256,'e1cdf69e8119c49a666213a643a5163b2bb5188bc4f2ca7fc01b6dd90ee6819d');
  assert.throws(()=>require('../scripts/lib/enterprise-104-review.cjs').recognize(root,before),/Enterprise reader or evidence changed/);
  assert.equal(assessment.scopeSHA256,next.audit.scopeSHA256);
  assert.equal(assessment.priorScope,record.audit.scopeSHA256);
  assert.equal(assessment.ownerDecisionSHA256,next.scope.ownerDecisionSHA256);
  assert.equal(priorStage.evidence.length,28);
  assert.equal(new Set(priorStage.evidence.map(r=>r.urlSHA256)).size,27);
  assert.equal(assessment.checkedAt,next.audit.checkedAt);
  // The earlier cut retains the historical cap. Only the new comparison
  // covers the interval after it, bounded by the original Stage 2 packet.
  const integration=JSON.parse(fs.readFileSync('docs/audits/soar-integration-346.json'));
  assert.equal(integration.scope.expiresAt,subject.expiresAt);
  assert.equal(next.scope.renewal.inheritedExpiresAt,subject.expiresAt);
  assert.equal(historical.scope.expiresAt,subject.expiresAt);
  assert(Date.parse(subject.expiresAt)<Date.parse(assessment.checkedAt));
  assert(Date.parse(assessment.checkedAt)<Date.parse(assessment.expiresAt));
  assert.equal(assessment.expiresAt,next.scope.expiresAt);
  assert.equal(assessment.expiresAt,subject.packetExpiresAt);
  assert(Date.parse(assessment.expiresAt)<=Date.parse(next.scope.localExpiresAt));
  assert.notEqual(assessment.scopeSHA256, scope);
  assert.equal(assessment.c2Scope, previous.audit.scopeSHA256);
  assert.equal(assessment.rc2Scope, scope);
  assert.equal(audit.guidance,'accept-qualified-stage2');
  assert.equal(assessment.decision, 'accept-local-soar-346');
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
    ['docs/audits/soar-assessment.json',json(r=>{r.audit.publicationAllowed=true;})],
    ['docs/audits/soar-assessment.json',json(r=>{r.scope.bindings.S1.uses.pop();})],
    ...['scripts/lib/soar-review.cjs','tests/soar-review.test.cjs','content/identities.json',
      'dist/soar.js','dist/soar-ui.js','dist/soar-data.js'].map(f=>[f,s=>s+' ']),
    ['docs/audits/qualified-assessment.json',json(r=>{r.scope.bindings.I3.verdict='qualified';})],
    ['docs/audits/qualified-assessment.json',json(r=>{r.audit.transfer=true;})],
    ...['scripts/lib/qualified-review.cjs','tests/qualified-review.test.cjs','tests/editions.test.cjs',
      'tests/technical-evidence.test.cjs','tests/webmcp.test.cjs','content/datasets/soar.json'].map(f=>[f,s=>s+' ']),
    ['docs/audits/stage2-assessment.json',json(r=>{r.scope.evidence.pop();})],
    ['docs/audits/stage2-assessment.json',json(r=>{r.audit.publicationAllowed=true;})],
    ...['scripts/lib/stage2-review.cjs','scripts/lib/source-health.cjs','tests/regional-support-bindings.test.cjs',
      'content/datasets/environment.json','content/datasets/editions.json','tests/es89-prospective-review.test.cjs',
      'dist/forwarders-data.js','dist/environment.js'].map(f=>[f,s=>s+' ']),
    ['docs/audits/stage1-assessment.json',json(r=>{r.audit.signed=true;})],
    ['docs/audits/stage1-assessment.json',json(r=>{r.scope.evidence.pop();})],
    ['docs/audits/stage1-assessment.json',json(r=>{r.scope.answers.pop();})],
    ['docs/audits/stage1-assessment.json',json(r=>{r.scope.ownerDecisionSHA256='0'.repeat(64);})],
    ...['scripts/lib/stage1-review.cjs','scripts/lib/editorial-history.cjs','scripts/export-evidence.cjs',
       'tools/export-verification/snapshot-check.mjs','tools/export-verification/verify.mjs',
       'docs/audits/source-assignment-bindings.json','dist/report-tools.js','dist/comparison.js',
       'dist/exact-releases.js','dist/forwarders.js','dist/source-register.js','dist/editions.js',
       'dist/ripple/app.js','tools/ripple/Ripple.tsx','tests/stage1-exact.test.cjs'].map(f=>[f,s=>s+' ']),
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

test('Stage 1 replay preserves the assessment, but cannot renew a window or accept a backdated receipt',t=>{
  const stage=require('../scripts/lib/stage1-review.cjs');
  const {scope,audit}=stage.load(root);
  const editorial={decision:stage.guidance,checkedAt:audit.checkedAt,expiresAt:scope.expiresAt};
  const end=Date.parse(editorial.expiresAt);
  const time=t.mock.method(Date,'now',()=>end-1);
  assert.doesNotThrow(()=>stage.requireCurrent(editorial));
  assert.throws(()=>stage.requireCurrent(editorial,{startedAt:scope.preparedAt,completedAt:editorial.expiresAt}));
  for(const change of [{holds:7},{sourceDatesAdvanced:1},{signed:true},{editorialAuthority:true},
    {publicationAllowed:true},{checkedAt:scope.expiresAt},{reviewCredit:1},{sourceApproval:true}]){
    assert.throws(()=>stage.validateAudit(scope,{...audit,...change}));
  }
  time.mock.mockImplementation(()=>end);
  assert.throws(()=>stage.requireCurrent(editorial),/outside current window/);
  assert.deepEqual(stage.load(root).audit,audit);
});
