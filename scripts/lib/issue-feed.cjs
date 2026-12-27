/* Repository-published issue observations; no network, workflow state or site writes. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const VERSION = '1.0.0';
const ledgerReadLimit = 16 * 1024 * 1024;
const outcomes = ['still-present', 'partially-addressed', 'addressed-in-reviewed-scope', 'unable-to-verify', 'not-reassessed'];
const concernTypes = ['contradiction', 'suspected-error', 'uncertain-claim', 'coverage-gap'];
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const encode = value => JSON.stringify(value, null, 2) + '\n';
const assert = (condition, message) => { if (!condition) throw Error(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const list = value => Array.isArray(value) && value.every(text);
const date = value => typeof value === 'string' && /^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value.slice(0, 10);
const id = value => typeof value === 'string' && /^[a-z][a-z0-9-]{2,99}$/.test(value);
const key = record => `${record.kind}:${record.kind === 'finding' ? record.findingId : record.assessmentId}@${record.revision}`;
function scope(value) {
  assert(value && ['products', 'versions', 'editions', 'deployments', 'regions', 'audiences'].every(k => value[k] === null || list(value[k])) && list(value.exclusions), 'Invalid structured scope');
}
function evidence(rows) {
  assert(Array.isArray(rows) && rows.length > 0 && rows.length <= 100, 'Missing or excessive evidence');
  assert(new Set(rows.map(r => r.evidenceId)).size === rows.length, 'Duplicate evidence identity');
  for (const row of rows) {
    assert(id(row.evidenceId) && text(row.section) && text(row.statement) && ['observed', 'challenging', 'context'].includes(row.role), 'Invalid evidence locator');
    const url = new URL(row.url);
    assert(url.protocol === 'https:' && !url.username && !url.password, 'Evidence must use public HTTPS locators');
    assert(row.excerpt === null || text(row.excerpt) && row.excerpt.length <= 300, 'Excerpt must be bounded or unknown');
    assert(row.sourceCheckedAt === null || date(row.sourceCheckedAt), 'Invalid source check time');
    assert(['retrieved', 'unavailable', 'not-recorded'].includes(row.availability), 'Invalid availability');
    const revision = row.documentRevision;
    assert(revision && text(revision.qualification) && (revision.type === 'unavailable' && revision.value === null || revision.type === 'sha256' && /^[a-f0-9]{64}$/.test(revision.value)), 'Document revision must be exact or explicitly unavailable');
  }
}
function validateRecord(record, synthetic) {
  assert(record.schemaVersion === VERSION && record.synthetic === synthetic && Number.isInteger(record.revision) && record.revision > 0, 'Invalid record envelope');
  assert(['finding', 'assessment'].includes(record.kind) && id(record.findingId), 'Invalid record identity');
  assert(date(record.recordedAt), 'Invalid record creation time');
  scope(record.kind === 'finding' ? record.scope : record.reviewedScope);
  evidence(record.evidence);
  assert(Array.isArray(record.provenance) && record.provenance.length > 0, 'Missing assessment provenance');
  for (const p of record.provenance) {
    assert(['published-audit-normalization', 'direct-public-review', 'synthetic-example'].includes(p.basis) && text(p.originalLabel) && text(p.pointer), 'Invalid provenance');
    if (synthetic) assert(p.basis === 'synthetic-example', 'Synthetic evidence must stay labeled');
    else assert(p.basis !== 'synthetic-example' && /^https:\/\/github\.com\/LeiterConsulting\/splunk-version-value-explorer\/blob\/[a-f0-9]{40}\/docs\//.test(p.url), 'Real provenance must pin a public repository revision');
  }
  if (record.kind === 'finding') {
    assert(concernTypes.includes(record.concernType) && text(record.title) && text(record.problem), 'Invalid finding description');
    assert(record.impact && text(record.impact.customerScenario) && text(record.impact.consequence) && ['unknown', 'low', 'moderate', 'high'].includes(record.impact.level), 'Missing reader impact');
    assert(record.confidence && ['not-rated', 'low', 'moderate', 'high'].includes(record.confidence.level) && text(record.confidence.rationale), 'Missing confidence qualification');
    assert(list(record.claimIds), 'Claim identities must be explicit');
    assert(record.lifecycle && ['active', 'withdrawn', 'superseded', 'merged'].includes(record.lifecycle.disposition) && text(record.lifecycle.reason), 'Invalid editorial disposition');
    assert(record.relationships && ['related', 'mergedInto', 'supersedes', 'supersededBy'].every(k => list(record.relationships[k])), 'Invalid identity relationships');
    assert(!['merged', 'superseded'].includes(record.lifecycle.disposition) || (record.lifecycle.disposition === 'merged' ? record.relationships.mergedInto.length : record.relationships.supersededBy.length), 'Disposition needs a target identity');
    if (record.concernType === 'contradiction') {
      assert(record.evidence.filter(e => ['observed', 'challenging'].includes(e.role)).length >= 2 && record.evidence.some(e => e.role === 'observed') && record.evidence.some(e => e.role === 'challenging') && text(record.scopeComparison), 'A contradiction needs both statements and a scope comparison');
    }
    if (record.concernType === 'suspected-error') assert(record.evidence.some(e => e.role === 'observed') && record.evidence.some(e => e.role === 'challenging'), 'Suspected error needs observed and challenging evidence');
    if (record.concernType === 'coverage-gap') assert(record.coverageSearch && text(record.coverageSearch.question) && text(record.coverageSearch.expectedAnswer) && list(record.coverageSearch.corpusEvidenceIds) && record.coverageSearch.corpusEvidenceIds.length > 0 && record.coverageSearch.corpusEvidenceIds.every(e => record.evidence.some(r => r.evidenceId === e && r.availability === 'retrieved')) && date(record.coverageSearch.searchedAt) && text(record.coverageSearch.limits), 'A coverage gap needs a finite retrieved corpus and customer question');
  } else {
    assert(id(record.assessmentId) && outcomes.includes(record.outcome) && (record.assessedAt === null && record.outcome === 'not-reassessed' || date(record.assessedAt)), 'Invalid assessment identity, outcome or time');
    assert(text(record.rationale) && list(record.remainingConcerns) && list(record.comparedAssessmentIds), 'Missing assessment rationale/history');
    assert(record.outcome === 'addressed-in-reviewed-scope' || record.remainingConcerns.length > 0, 'Unresolved outcomes must retain concerns');
  }
}
function validateLedger(ledger, previous = null) {
  assert(ledger.schemaVersion === VERSION && typeof ledger.synthetic === 'boolean', 'Unsupported ledger version');
  assert(Array.isArray(ledger.records) && ledger.records.length > 0 && ledger.records.length <= 2000, 'Invalid record collection');
  ledger.records.forEach(r => validateRecord(r, ledger.synthetic));
  const records = new Map(ledger.records.map(r => [key(r), r]));
  assert(records.size === ledger.records.length, 'Duplicate record revision');
  const identities = new Map();
  for (const r of ledger.records) {
    const identity = `${r.kind}:${r.kind === 'finding' ? r.findingId : r.assessmentId}`;
    const revisions = identities.get(identity) || [];
    revisions.push(r.revision); identities.set(identity, revisions);
  }
  for (const revisions of identities.values()) assert(revisions.sort((a, b) => a - b).every((n, i) => n === i + 1), 'Revision history must start at one and remain consecutive');
  // Index all revisions, including revisions appearing later in file order.
  // A comparison may rely on an earlier date than the latest revision.
  const assessments = new Map();
  for (const r of ledger.records) if (r.kind === 'assessment') {
    const revisions = assessments.get(r.assessmentId) || [];
    assert(!revisions.length || revisions[0].findingId === r.findingId, 'An assessment identity cannot move between findings');
    revisions.push(r);
    assessments.set(r.assessmentId, revisions);
  }
  for (const r of ledger.records) {
    if (r.kind === 'assessment') {
      assert(identities.has(`finding:${r.findingId}`), 'Assessment refers to an unknown finding');
      for (const compared of r.comparedAssessmentIds) assert(compared !== r.assessmentId && assessments.get(compared)?.some(a => a.findingId === r.findingId && a.assessedAt && (!r.assessedAt || a.assessedAt <= r.assessedAt)), 'Compared assessment must belong to the same finding and precede this review');
    } else for (const targets of Object.values(r.relationships)) for (const target of targets) assert(target !== r.findingId && identities.has(`finding:${target}`), 'Unknown or self-related finding identity');
  }
  assert(Array.isArray(ledger.publications) && ledger.publications.length > 0 && ledger.publications.length <= 1000, 'Invalid publication history');
  const published = new Set();
  let lastPublishedAt = '';
  for (const [i, publication] of ledger.publications.entries()) {
    assert(publication.sequence === i + 1 && date(publication.publishedAt) && publication.publishedAt >= lastPublishedAt, 'Publication sequence/time must be monotonic');
    lastPublishedAt = publication.publishedAt;
    assert(Array.isArray(publication.recordKeys) && publication.recordKeys.length <= 2000, 'Invalid snapshot record references');
    const keys = new Set(publication.recordKeys);
    assert(keys.size === publication.recordKeys.length && publication.recordKeys.every(k => records.has(k)), 'Invalid snapshot record references');
    assert([...published].every(k => keys.has(k)), 'Snapshots must retain all previously published records');
    // Never borrow a finding from another snapshot or a retained fork.
    const includedFindings = new Set();
    for (const k of keys) {
      const r = records.get(k);
      if (r.kind === 'finding') includedFindings.add(r.findingId);
      published.add(k);
    }
    for (const k of publication.recordKeys) {
      const r = records.get(k);
      assert(r.recordedAt <= publication.publishedAt, 'A record cannot be published before it was recorded');
      if (r.kind === 'assessment') assert(includedFindings.has(r.findingId), 'Snapshot omits assessed finding');
    }
    assert(publication.coverage && publication.coverage.mode === 'bounded-pilot' && list(publication.coverage.watchFamilies) && text(publication.coverage.completeness) && list(publication.coverage.exclusions) && date(publication.coverage.evidenceThrough), 'Coverage must be bounded and explicit');
  }
  assert(published.size === records.size, 'Unpublished ledger records are not allowed');
  if (previous) {
    for (const old of previous.records) assert(records.has(key(old)) && encode(records.get(key(old))) === encode(old), 'Published record history is immutable; append a revision');
    assert(ledger.publications.length >= previous.publications.length && previous.publications.every((p, i) => encode(p) === encode(ledger.publications[i])), 'Published snapshots are immutable; append a publication');
  }
  return ledger;
}
function build(ledger, policy = null) {
  return render(ledger, policy);
}
function render(ledger, policy, series) {
  validateLedger(ledger);
  const files = new Map(), descriptors = new Map();
  for (const record of ledger.records) {
    const bytes = series ? series.records.get(key(record)) : encode(record);
    const digest = sha256(bytes), file = `records/${digest}.json`;
    files.set(file, bytes);
    descriptors.set(key(record), { kind: record.kind, id: record.kind === 'finding' ? record.findingId : record.assessmentId, revision: record.revision, path: file, sha256: digest, byteLength: Buffer.byteLength(bytes) });
  }
  const publications = [];
  for (const publication of ledger.publications) {
    const header = { schemaVersion: VERSION, kind: 'snapshot', synthetic: ledger.synthetic, sequence: publication.sequence, publishedAt: publication.publishedAt, previousPublicationId: publications.at(-1)?.publicationId || null, coverage: publication.coverage };
    // Every record key in this series was checked against one exact canonical
    // encoding. All other snapshot inputs, including predecessor and order,
    // must match before sharing a serialized snapshot across fork histories.
    const signature = series && JSON.stringify([header, publication.recordKeys]);
    let saved = series?.snapshots.get(signature);
    if (!saved) {
      const bytes = encode({ ...header, records: publication.recordKeys.map(k => descriptors.get(k)) });
      saved = { bytes, digest: sha256(bytes) };
      if (series && series.snapshots.size < 1000) {
        const cost = Buffer.byteLength(signature) + Buffer.byteLength(bytes) + saved.digest.length;
        if (cost <= series.remaining) {
          series.snapshots.set(signature, saved);
          series.remaining -= cost;
        }
      }
    }
    const { bytes, digest } = saved, file = `snapshots/${digest}.json`;
    files.set(file, bytes);
    publications.push({ publicationId: `vci-${digest}`, sequence: header.sequence, publishedAt: header.publishedAt, path: file, sha256: digest, byteLength: Buffer.byteLength(bytes) });
  }
  const index = { schemaVersion: VERSION, publicationVersion: VERSION, kind: 'index', feedId: ledger.synthetic ? 'versioncompass-issues-examples' : 'versioncompass-issues', synthetic: ledger.synthetic, latest: publications.at(-1), publications, cadence: { mode: 'existing-watch-publications', fixedFeedInterval: null, qualification: 'Issue-level review follows the existing watches. No fresh assessment, SLA or exhaustive coverage is implied by an index update.' }, repositoryPublication: { transport: 'commit-pinned-static-json', qualification: 'Resolve one full Git commit and read all paths at that commit. publishedAt is the producer timestamp; Git commit availability is repository publication evidence.' }, liveSiteDelivery: { status: 'not-designated', endpoint: null, qualification: 'This feed is published in the repository. Website deployment or D1 health does not establish feed delivery.' } };
  if (policy) {
    const bytes = encode(policy);
    index.producer = { mode: policy.mode, enabled: policy.enabled, activatedAt: policy.activatedAt, contractVersion: VERSION, policy: { path: 'producer-policy.json', sha256: sha256(bytes), byteLength: Buffer.byteLength(bytes) }, qualification: 'Native editorial publication is required for the existing watches. Coverage stays explicitly bounded; no downstream action or new claim review is implied by this metadata.' };
    files.set('producer-policy.json', bytes);
  }
  files.set('index.json', encode(index));
  for (const bytes of files.values()) assert(Buffer.byteLength(bytes) <= 2 * 1024 * 1024, 'Feed object exceeds 2 MiB');
  return { files, index };
}
// A concurrent owner stream keeps its original snapshot lineage and bytes.
// Admission pins the complete public ledger and its shared canonical prefix.
function reconcileFork(ledger, fork, baseline) {
  return reconcileForks(ledger, [{fork, baseline}])[0].built;
}
function reconcileForks(ledger, entries) {
  // Discard the index at the end of this one synchronous reconciliation.
  // Nothing from a previous repository, candidate or baseline is trusted.
  const series = { records: null, snapshots: new Map(), remaining: 96 * 1024 * 1024 };
  return Array.from(entries, ({row, fork, baseline}) => {
    validateLedger(fork, baseline);
    validateLedger(ledger, baseline);
    if (!series.records) series.records = new Map(ledger.records.map(record => [key(record), encode(record)]));
    else assert(ledger.records.length === series.records.size && ledger.records.every(record => series.records.get(key(record)) === encode(record)),
      'Canonical record history changed during fork reconciliation');
    for (const record of fork.records) assert(series.records.get(key(record)) === encode(record), 'Fork record history differs from canonical ledger');
    return {row, built: render(fork, null, series)};
  });
}
function retainedForks(root, ledger) {
  const file = path.join(root, 'content/issue-feed-forks.json');
  if (!fs.existsSync(file)) return [];
  const registry = JSON.parse(fs.readFileSync(file));
  assert(registry.schemaVersion === 1 && text(registry.reason) && Array.isArray(registry.forks), 'Invalid retained fork registry');
  const commits = new Set();
  function readEntry(row) {
    assert(/^[a-f0-9]{40}$/.test(row.commit) && /^[a-f0-9]{40}$/.test(row.baseCommit) &&
      /^[a-f0-9]{64}$/.test(row.sha256) && /^[a-f0-9]{64}$/.test(row.baseSha256) &&
      row.source === 'content/issue-feed.json' && !commits.has(row.commit), 'Invalid or duplicate retained fork');
    commits.add(row.commit);
    const read = commit => execFileSync('git', ['show', commit + ':' + row.source], {cwd:root, maxBuffer:ledgerReadLimit});
    const original = read(row.commit), base = read(row.baseCommit);
    assert(sha256(original) === row.sha256 && sha256(base) === row.baseSha256, 'Retained fork byte digest differs');
    return {row, fork:JSON.parse(original), baseline:JSON.parse(base)};
  }
  // Read one pair at a time rather than retaining all parsed ledgers.
  function* entries() { for (const row of registry.forks) yield readEntry(row); }
  return reconcileForks(ledger, entries());
}
// Only the mutable production index changes encoding. Immutable records,
// snapshots and the synthetic example keep their original byte representation.
function encodeProductionIndex(index) {
  const bytes = JSON.stringify(index) + '\n';
  assert(Buffer.byteLength(bytes) <= 2 * 1024 * 1024, 'Final issue feed index exceeds 2 MiB');
  return bytes;
}
// The damaged commit can contain publications newer than the recovery baseline.
// Compare every path in that commit with the candidate, including those additions.
function verifyRetainedObjects(tree, generated, readBatch) {
  const rows = tree.toString('latin1').split('\0');
  assert(rows.pop() === '' && rows.length > 0, 'Missing or truncated immutable feed tree');
  const seen = new Set();
  let batch = [], size = 0;
  function flush() {
    if (!batch.length) return;
    const result = readBatch(Buffer.from(batch.map(entry => entry.oid + '\n').join('')));
    let offset = 0;
    for (const { oid, file, bytes } of batch) {
      // Compare Git's entire binary frame, never split the UTF-8 JSON on newlines.
      const header = Buffer.from(oid + ' blob ' + bytes.length + '\n');
      assert(result.subarray(offset, offset + header.length).equals(header), 'Missing or malformed immutable feed object: ' + file);
      offset += header.length;
      assert(result.subarray(offset, offset + bytes.length).equals(bytes), 'Repair must retain every immutable published feed object: ' + file);
      offset += bytes.length;
      assert(result[offset++] === 10, 'Invalid immutable feed object delimiter: ' + file);
    }
    assert(offset === result.length, 'Unexpected data after immutable feed objects');
    batch = []; size = 0;
  }
  for (const row of rows) {
    const match = /^100(?:644|755) blob ([a-f0-9]{40})\tfeeds\/issues\/v1\/((?:records|snapshots)\/[a-f0-9]{64}\.json)$/.exec(row);
    assert(match && !seen.has(match[2]), 'Invalid or duplicate immutable feed tree entry');
    const [, oid, file] = match;
    seen.add(file);
    assert(generated.has(file), 'Repair must retain every immutable published feed object: ' + file);
    const bytes = Buffer.from(generated.get(file));
    // build() limits each object to 2 MiB. Keep total output below the Git buffer cap.
    if (size + bytes.length + 80 > ledgerReadLimit / 2) flush();
    batch.push({ oid, file, bytes });
    size += bytes.length + 80;
  }
  flush();
}
function sync(root = process.cwd(), check = false) {
  const source = 'content/issue-feed.json';
  const ledger = JSON.parse(fs.readFileSync(path.join(root, source)));
  // HEAD covers uncommitted edits; available parents cover a committed candidate
  // that manually rewrote old bytes. CI fetches two generations for this check.
  const gitOptions = { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: ledgerReadLimit };
  let revisions = [];
  try { revisions = execFileSync('git', ['rev-list', '--parents', '-n', '1', 'HEAD'], gitOptions).toString().trim().split(/\s+/); } catch {}
  validateLedger(ledger);
  const forks = retainedForks(root, ledger);
  for (const revision of revisions) {
    const entry = execFileSync('git', ['ls-tree', revision, '--', source], gitOptions);
    if (entry.length === 0) continue;
    const old = execFileSync('git', ['show', `${revision}:${source}`], gitOptions);
    let baseline;
    try { baseline = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(old)); }
    catch {
      // Never skip malformed history. Only an explicit, byte-pinned incident can
      // substitute its immediate last-valid parent, retaining every public object.
      const git = args => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }).trim();
      const commit = git(['rev-parse', revision]);
      const repairsFile = path.join(root, 'content/issue-feed-repairs.json');
      const repairs = fs.existsSync(repairsFile) ? JSON.parse(fs.readFileSync(repairsFile)) : null;
      const repair = repairs?.schemaVersion === 1 && repairs.repairs?.find(r => r.corruptedCommit === commit && r.source === source && r.corruptedSha256 === sha256(old));
      assert(repair && /^[a-f0-9]{40}$/.test(repair.baselineCommit || '') && /^[a-f0-9]{64}$/.test(repair.baselineSha256 || '') && typeof repair.reason === 'string' && repair.reason.trim() && /^docs\/audits\/[a-z0-9-]+\.json$/.test(repair.auditFile || '') && fs.existsSync(path.join(root, repair.auditFile)), 'Malformed immutable ledger at ' + commit + '; an audited byte-pinned repair and full Git history are required');
      assert(git(['rev-parse', commit + '^']) === repair.baselineCommit, 'Repair baseline must be the immediate last-valid parent');
      const validBytes = execFileSync('git', ['show', repair.baselineCommit + ':' + source], { ...gitOptions, encoding: 'utf8' });
      assert(sha256(validBytes) === repair.baselineSha256, 'Repair baseline byte digest mismatch');
      baseline = JSON.parse(validBytes); validateLedger(baseline);
      const generated = build(ledger).files;
      const tree = execFileSync('git', ['ls-tree', '-r', '-z', commit, '--', 'feeds/issues/v1/records', 'feeds/issues/v1/snapshots'], gitOptions);
      verifyRetainedObjects(tree, generated, input =>
        execFileSync('git', ['cat-file', '--batch', '--buffer'], { ...gitOptions, stdio: ['pipe', 'pipe', 'ignore'], input }));
    }
    const admitted = forks.some(fork => fork.row.commit === revision && fork.row.sha256 === sha256(old));
    if (!admitted) validateLedger(ledger, baseline);
  }
  const outputs = [[ledger, 'feeds/issues/v1'], [JSON.parse(fs.readFileSync(path.join(root, 'content/issue-feed-examples.json'))), 'feeds/issues/v1/examples']];
  let count = 0;
  for (const [input, destination] of outputs) {
    const policy = destination === 'feeds/issues/v1' && fs.existsSync(path.join(root, 'content/issue-feed-policy.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'content/issue-feed-policy.json'))) : null;
    const { files, index } = build(input, policy);
    if (destination === 'feeds/issues/v1' && forks.length) {
      for (const fork of forks) for (const [file, bytes] of fork.built.files) {
        if (file === 'index.json') continue;
        assert(!files.has(file) || files.get(file) === bytes, 'Retained fork collides with immutable object');
        files.set(file, bytes);
      }
      index.retainedForks = forks.map(({row, built}) => ({
        commit:row.commit, source:row.source, sourceSha256:row.sha256,
        canonicalBase:row.baseCommit, publications:built.index.publications,
        qualification:'Original concurrent owner stream. Canonical continuation remains index.publications; original checkpoints and record bytes are retained.'
      }));
    }
    if (destination === 'feeds/issues/v1') files.set('index.json', encodeProductionIndex(index));
    for (const directory of ['records', 'snapshots']) {
      const full = path.join(root, destination, directory);
      for (const name of fs.existsSync(full) ? fs.readdirSync(full) : []) assert(files.has(`${directory}/${name}`), 'Unexpected generated file: ' + path.join(destination, directory, name));
    }
    for (const [file, bytes] of files) {
      const full = path.join(root, destination, file);
      if (check) assert(fs.existsSync(full) && fs.readFileSync(full, 'utf8') === bytes, 'Stale issue feed: ' + path.join(destination, file));
      else {
        if (file !== 'index.json' && fs.existsSync(full)) assert(fs.readFileSync(full, 'utf8') === bytes, 'Refusing immutable file replacement');
        fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, bytes);
      }
      count++;
    }
  }
  return { files: count, publications: ledger.publications.length, findings: ledger.records.filter(r => r.kind === 'finding').length, assessments: ledger.records.filter(r => r.kind === 'assessment').length };
}
module.exports = { VERSION, outcomes, concernTypes, sha256, encode, key, validateRecord, validateLedger, build, reconcileFork, reconcileForks, retainedForks, encodeProductionIndex, verifyRetainedObjects, sync };
