'use strict';
// This local successor cannot supply a hosted or publishable receipt.
// The previous reader, its signed export, and its expired deadline stand alone.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const sha = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const digest = obj => sha(JSON.stringify(obj));
const parent = '93dd195a0deddcd80af0ea0153be86120b19ed2e';
const tree = 'fda6797214aefa0425b3a834a58e93ddb0724904';
const reader = 'vc-6d04da73e29cb24c';
const record = 'docs/audits/technical-link-local.json';
const gate = 'scripts/lib/technical-local.cjs';
const pin = 'e339d24e925578610bbd469bf409b31a24517fe82abc80e742544ac0a46ec6ba';

function bytes(root, file) {
  const p = path.resolve(root, file);
  assert(fs.lstatSync(p).isFile() && fs.realpathSync(p) === path.join(fs.realpathSync(root), file), file);
  return fs.readFileSync(p);
}
function git(root,...args) {
  return execFileSync('git', ['--no-replace-objects', ...args], {
    cwd: root, encoding: 'utf8', maxBuffer: 8*1024*1024,
    env: {...process.env, GIT_NO_LAZY_FETCH:'1', GIT_OPTIONAL_LOCKS:'0', GIT_ALLOW_PROTOCOL:'file'}
  }).trim();
}
function local(env) {
  for (const key of Object.keys(env)) {
    assert(!env[key] || !/^(?:CI$|GITHUB_|ACTIONS_|SITES_MANAGED_)/.test(key),'Local verification only');
  }
}
function interval(start,end,now,checkedAt,cutoff) {
  const a = Date.parse(start), b = Date.parse(end);
  assert(Date.parse(checkedAt) <= a && a <= b && b <= now && now < Date.parse(cutoff),
    'Outside local technical review window');
}
function validate(root, differences) {
  local(process.env);
  const raw = bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed technical assessment');
  const {scope:s,audit} = JSON.parse(raw);
  const token = "const pin = '"+pin+"';", src = bytes(root,gate).toString();
  assert.equal(src.split(token).length,2);
  assert.equal(sha(src.replace(token,"const pin = '"+'0'.repeat(64)+"';")),s.template);
  assert.equal(audit.scopeSHA256,digest(s));
  assert.equal(audit.role,'Independent Codex Guidance Audit');
  assert.equal(audit.decision,'qualified-technical-successor-local-only');
  assert(audit.findings.length && audit.findings.every(x=>typeof x==='string' && x.trim()));
  const {guidance:g,evidence:e}=s, a=g.scope;
  assert.equal(g.scopeSHA256,digest(a));
  assert.equal(g.decision,'qualified-technical-link-reader-local-verification-only');
  assert.equal(e.decision,'qualified-technical-link-local-evidence-only');
  assert.deepEqual([a.main,a.tree,a.reader],[parent,tree,reader]);
  assert.deepEqual([e.main,e.tree,e.reader,e.packageSHA256,e.patchSHA256,e.datasetDigest],
    [parent,tree,reader,a.packageSHA256,a.patchSHA256,a.datasetDigest]);
  assert.deepEqual([e.sourceDocuments,e.references,e.uses,e.comparisons,e.unresolved,e.retained,e.historicalOnly],
    [55,57,111,189,0,10,4]);
  assert.deepEqual([e.holds,e.pauses,e.archives,e.deferred],[8,14,2,'SPL-313801']);
  assert.equal(e.recheckBefore,'2027-01-01T15:12:53Z');
  assert(Date.parse(e.captureCompletedAt)<=Date.parse(e.checkedAt) &&
    Date.parse(e.recheckBefore)<=Date.parse(e.captureRecheckBy));
  assert(Math.max(Date.parse(g.checkedAt),Date.parse(e.checkedAt))<=Date.parse(s.preparedAt));
  interval(audit.checkedAt,audit.checkedAt,Date.now(),s.preparedAt,e.recheckBefore);
  for(const k of ['publicationAllowed','signed','releaseApproval','exportCredit','transfer'])
    assert.deepEqual([e[k],g.limits[k],audit[k]],[false,false,false]);
  assert.deepEqual([e.sourceDatesAdvanced,e.reviewCredit,g.limits.editorialAuthority,audit.hostedAllowed],[0,0,false,false]);

  assert.equal(git(root,'rev-parse',parent+'^{tree}'),tree);
  const [head,...parents]=git(root,'show','-s','--format=%H %P','HEAD').split(' ');
  assert.notEqual(head,parent);
  assert.deepEqual(parents,[parent]);
  assert.equal(git(root,'diff','--name-only','HEAD'),'');
  assert.equal(git(root,'ls-files','--others','--exclude-standard'),'');
  const names = [...Object.keys(a.changed),...Object.keys(s.controls),gate,record].sort();
  assert.deepEqual(git(root,'diff','--cached','--no-renames','--name-only',parent).split('\n'),names);
  assert.deepEqual(git(root,'ls-files','-s','--',...names).split('\n').map(x=>x.slice(0,6)),names.map(()=>'100644'));
  for(const [file,h] of Object.entries({...a.protected,...s.protected,...a.changed,...s.controls}))
    assert.equal(sha(bytes(root,file)),h,file);
  const rc = require('./rc2-review.cjs'), r=rc.load(root);
  assert.equal(rc.inputDigest(root,r.receipts),s.inputsSHA256);
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort());
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.deepEqual([r.holds.length,r.limitedUses.length,Object.keys(r.pauses).length],[8,2,14]);
  const actual = require('../export-evidence.cjs').exportReader(root);
  assert.deepEqual(actual,{reader,revision:a.revision,engineRevision:a.engineRevision});
  if(fs.existsSync(path.join(root,'dist/server/index.js')))
    assert.equal(sha(bytes(root,'dist/server/index.js')),a.workerSHA256);
  return {reader:actual,scope:g.scopeSHA256,audit:digest(g),verifier:audit.scopeSHA256,
    checkedAt:audit.checkedAt,cutoff:e.recheckBefore,observations:e.comparisonsSHA256,
    technicalRecord:pin,previous:s.previous,worker:a.workerSHA256};
}
function projectReader(root) {
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin);
  const {reader,revision,engineRevision}=JSON.parse(raw).scope.guidance.scope;
  return {reader,revision,engineRevision};
}
function requireLocal(header,receipt) {
  local(process.env);
  if(receipt)interval(receipt.startedAt,receipt.completedAt,Date.now(),header.checkedAt,header.cutoff);
}
module.exports={projectReader,validate,interval,local,record,requireLocal};
