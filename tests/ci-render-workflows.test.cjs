'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const workflow = name => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', name), 'utf8');
const validate = workflow('validate.yml');
const owner = workflow('owner-review.yml');
const [verify, attestation] = validate.split(/^  attest-export:\s*$/m);

test('one full render lane before merge, plus a non-cancelling distinct first-main run', () => {
  assert.match(validate, /^name: Validate release metadata and reports\non:\n  push:\n    branches: \[main\]\n  pull_request:\npermissions:\n  contents: read$/m);
  assert.match(verify, /^  group: .*github\.event_name == 'push' && github\.run_id \|\| github\.ref.*$/m);
  assert.match(verify, /^  cancel-in-progress: .*github\.event_name == 'pull_request'.*$/m);
  assert.match(verify, /^  validate:\n/m);
  assert.match(verify, /^    runs-on: ubuntu-24\.04\b/m);
  assert.equal([...verify.matchAll(/node tools\/export-verification\/verify\.mjs/g)].length, 1);
  assert.match(verify, /name: export-evidence-\$\{\{ github\.sha \}\}/);
});

test('fork PR and branch activity cannot produce trusted original-main attestation', () => {
  assert.ok(attestation);
  assert.match(attestation, /needs: validate\s+if: >-\s+github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' &&\s+github\.repository == 'LeiterConsulting\/splunk-version-value-explorer' &&\s+github\.run_attempt == 1 && needs\.validate\.result == 'success'/);
  assert.match(attestation, /ref: \$\{\{ github\.sha \}\}\s+persist-credentials: false/);
  assert.match(attestation, /python3 scripts\/prepare_export_attestation\.py/);
  assert.match(attestation, /name: export-attestation-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/);
  assert.doesNotMatch(verify, /id-token:\s*write|attestations:\s*write/);
});

test('PR owner proof is mandatory on exact localhost preview; live drift is manual observation only', () => {
  const [before, stages] = owner.split('      - name: Verify scoped exports on the exact PR preview');
  const [preview, observe] = stages.split('      - name: Observe both public hosts and exports');
  assert.match(before, /ref: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}\s+fetch-depth: 0\s+persist-credentials: false/);
  assert.match(before, /^permissions:\n  contents: read$/m);
  assert.doesNotMatch(owner, /pull_request_target:/);
  assert.match(preview, /github\.event_name == 'pull_request'/);
  assert.match(preview, /test "\$\(git rev-parse HEAD\)" = "\$CANDIDATE_SHA"/);
  assert.match(preview, /owner-reader\.mjs http:\/\/127\.0\.0\.1:4173 .* > owner-review\/candidate-readers\.json/);
  assert.doesNotMatch(preview, /--live|continue-on-error/);
  assert.match(preview, /if \[\[ "\$question_count" == 0 \]\]/);
  assert.match(preview, /!Array\.isArray\(rows\).*throw Error/);
  assert.match(preview, /status:"not-applicable",reason:"no-eligible-scoped-assertions"/);
  assert.match(observe, /github\.event_name == 'workflow_dispatch'.*\n        continue-on-error: true/);
  assert.match(observe, /owner-reader\.mjs --live/);
  assert.match(observe, /path: owner-review\//);
});

test('unresolved source failures block the PR render but preserve source diagnostics', () => {
  const source = "steps.sources.outcome == 'success'";
  const stage = (name, last) => {
    const rest = owner.split('      - name: ' + name + '\n')[1];
    assert.ok(rest, name);
    return rest.split(last)[0];
  };
  const preflight = stage('Retrieve registered public sources', '      - name: Install reader tools');
  assert.match(preflight, /id: sources/);
  assert.doesNotMatch(preflight, /continue-on-error/);
  assert.match(preflight, / > owner-review\/sources\.json/);
  const preview = stage('Verify scoped exports on the exact PR preview', '      - name: Observe both public hosts and exports');
  const condition = preview.split('\n').find(line => line.includes('if:'));
  assert.ok(condition.includes(" && " + source + " && "), 'source success must be a prerequisite to candidate render');
  assert.match(preview, /owner-reader\.mjs http:\/\/127\.0\.0\.1:4173/);
  const issueRead = stage('Read Enterprise and SOAR issue rows', '      - name: Retain per-article source evidence');
  assert.ok(!issueRead.includes(source), 'separate issue-source collection should survive other source failures');
  const live = stage('Observe both public hosts and exports', '      - uses: actions/upload-artifact');
  assert.ok(!live.includes(source), 'manual live diagnostics remain available after a source failure');
  assert.match(owner, /name: owner-review-\S+.*\n\s+path: owner-review\//);
});
