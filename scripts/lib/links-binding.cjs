'use strict';
// This local review authorizes no execution, publication or editorial credit.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sha = x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const digest = x=>sha(JSON.stringify(x));
const original = require('./cloud-technical-draft.cjs');
const record='docs/audits/links-technical.json';
const gate='scripts/lib/links-binding.cjs';
const pin='8046d4f34b5f25cf3b1f52ed54e6749d7cf0170992df71647fc8a5e405247618';
const limits=Object.freeze({...original.limits});
const additions=[record,gate,'scripts/lib/links-technical.cjs','scripts/lib/links-landing.cjs',
  'scripts/lib/forwarder-contrast.cjs','tools/export-verification/forwarder-contrast.mjs',
  'tests/forwarder-contrast.test.cjs','tests/timing.test.cjs','tests/settle.test.cjs','tests/intro-visibility.test.cjs','tests/helpers/links-history.cjs','tests/links-technical.test.cjs','tools/export-verification/technical-links.mjs'];
function bytes(root,name) {
  const f=path.resolve(root,name);
  assert(fs.lstatSync(f).isFile() && fs.realpathSync(f)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(f);
}
function load(root) {
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed Technical links scope');
  const {scope:s,audit:a}=JSON.parse(raw);
  const token="const pin='"+pin+"';", code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.equal(s.schema,'technical-intro-455-verification-v2');
  // The prior local acceptance is lineage only. It cannot stand in for an execution.
  assert.deepEqual(s.update.accepted,{
    commit:'faa70cbbc2682c7ecf2b2cd735aab77cf0a4f9cd',tree:'0c1196d7f742571b434d19a9aa0608feb53fd4d9',
    record:'6761236e6baeb174fcca822c89ed779a97e6bacd4ab61ff50c6254ff11cdce2d',
    scope:'50c89fb1b451c650915056ff027ca2e1257580c7d3a065bbe68c0693419d8613',
    receipt:'ebdf49691c9ccd247d540735cad05265be130717920147ca6e299c92db003dc3'
  });
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-technical-intro-455-update-only',
    scopeSHA256:digest(s),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(Array.isArray(a.findings)&&a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert.deepEqual(s.limits,limits);
  // Preserve the observed source record under its original reader. Scope
  // this assessment to the card CSS, arrival timing and their generated bindings.
  const r=s.refresh;
  assert.equal(s.continuitySHA256,'a6949a064d8c51cbcec0494e5dc5d6949ae73ed9ceda878cc7e9146b73badbd6');
  assert.equal(s.refreshDigest,'3c9fcff195669b89678bad26a71a87d7c54d8cff2c8b31f3643610a45a1b7a6e');
  assert.deepEqual([s.contrast.from,s.contrast.to,s.contrast.checked,s.contrast.priorFailures],
    [r.reader,'vc-bed0b619714ddeda',64,32]);
  assert.deepEqual(s.contrast.original,{css:'80447f122616360a932225ed23437fc58ea52361ce831a3a4a64af52de7c00dc',
    descriptor:'82dbc3bc4a13f6e78d64723aada49522af5c87259e2201e574582fa882b7a99c',worker:r.workerSHA256});
  // The previous contrast and timing probes remain bound to the reader tested.
  // Reverse only the reviewed screen alignment and ID for the historical checks.
  assert.deepEqual(s.introduction,{
    from:'vc-bed0b619714ddeda',to:s.reader.reader,
    priorRecord:'18f7e53821f718d73de11afed4611a07c71a0d4eb7b3d31820621656701da9ff',
    auditSHA256:'056f932e221c09ae7548b78e4b0126cc70319fdb4e00d64e0ee9ea3ac5b92bf0',
    comparisonSHA256:'de2e9a3fd7aafa56e1abe6b6d7232f8ddbc1cd3210dfd87532be4773e8ca7914',
    packageSHA256:'d0d0771adbbeffca26d39f5f6dbadae3fa545b0b986af41cbb05e11176671485',
    testSHA256:sha(bytes(root,'tests/intro-visibility.test.cjs')),
    checkSHA256:sha(bytes(root,'tools/export-verification/technical-links.mjs'))
  });
  assert.equal(s.reader.reader,'vc-05e8a856683ddb8f');
  const activeCSS=bytes(root,'dist/site-chrome.css').toString();
  assert.equal(sha(activeCSS),'aaac930d71c59d8a87bd4a53c01b8e829e2562e3d3a39be7313283a6aba37079');
  const css=activeCSS.replace("  /* A long Technical introduction can otherwise start above the title\n     and land behind the sticky bar on a shared link or a tab jump. */\n  html main .technical-heading:has(#technical-intro) {\n    ",
    "  /* Keep the first line of the Cloud introduction level with the label.\n     Both must clear the sticky bar without moving the active title down. */\n  html:has(input[name=\"platform\"][value=\"cloud\"]:checked):has(input[name=\"product\"][value=\"platform\"]:checked) main .technical-heading {\n    ");
  assert.equal(sha(css),'bef7ca9fbabfb5e89b378ec7cdd37d16e01216e7f8c304b0a47a5344c4fab144');
  const card='html.vc21 .forwarders-view .forwarder-fact {background:';
  assert.equal(css.split(card).length,2);
  assert.equal(sha(css.replace(card+'var(--white);',card+'white;')),s.contrast.original.css);
  const descriptor=bytes(root,'dist/content-revision.js').toString();
  // Reconstruct the unchanged source reader from the five timing-related
  // descriptor fields. All other script, catalog and health fields must match.
  assert.equal(sha(descriptor),'3972c65b3ef7ddf6d471a8306d3f85cd0b08e31149d36d983b5934bbca64f57e');
  assert.equal(sha(descriptor.replace(s.reader.reader,s.introduction.from)),'0cd8f68679b05337aad8de01c879004e244cf7c1eca958223b75169c487a476e');
  const revision=JSON.parse(descriptor.slice('window.VersionCompassRevision = '.length,-2));
  assert.deepEqual([revision.id,revision.pin.revision,revision.pin.engineRevision],
    [s.reader.reader,s.reader.revision,s.reader.engineRevision]);
  const router=bytes(root,'dist/site-router.js');
  assert.equal(sha(router),'dddbc67d7f61b80969dffd537579fcd59f52188f60d1bdb439dd71a8d27c477e');
  assert.equal(revision.scripts['site-router.js'],'sha256-'+Buffer.from(sha(router),'hex').toString('base64'));
  const proof=s.settlement;
  assert.match(proof.probeSHA256,/^[a-f0-9]{64}$/);
  assert.deepEqual(proof,{
    testSHA256:sha(bytes(root,'tests/settle.test.cjs')),probeSHA256:proof.probeSHA256,
    previous:'18cc4a30242dcc3e83862b0d163bb0687087cb00',deadlineMs:5000,stableMs:170,stableFrames:8
  });
  const timing=s.timing;
  assert.match(timing.evidenceSHA256,/^[0-9a-f]{64}$/);
  assert.deepEqual(timing,{
    testSHA256:sha(bytes(root,'tests/timing.test.cjs')),routerSHA256:sha(router),
    badReader:'vc-11ff72557f94fe5e',delayMs:2650,checks:16,blocked:4,evidenceSHA256:timing.evidenceSHA256
  });
  assert.equal(timing.testSHA256,'c8bd6d0809297081c511b8d3f05b5f0a19748836c55089f88626a566d3729d23');
  revision.id=timing.badReader;
  revision.readerDigest='78b4de5e79d4d792a7372661a8ae542b253146d78b71f60ae20e3c9625377f96';
  revision.pin.revision='content-bd527de18800e4dffc21ca93';
  revision.pin.engineRevision='engine-27daa328cc21c34d1203';
  revision.scripts['site-router.js']='sha256-Zje7N1wgqMVuDTg4qSks3rGJdkvt+kxbCQ9FmFrh2ok=';
  const archive=()=>sha('window.VersionCompassRevision = '+JSON.stringify(revision)+';\n');
  assert.equal(archive(),'f11c8041c8b142196e9adede4c16f2ff7c3822ae322ca45306580e56c467ddf4');
  revision.id=r.reader;
  assert.equal(archive(),s.contrast.original.descriptor);
  assert.notEqual(r.reader,s.reader.reader);
  assert.notEqual(r.workerSHA256,s.worker);
  assert.equal(digest(r),s.refreshDigest);
  assert.deepEqual([r.main,r.mainTree,r.reader,r.workerSHA256,r.scopeSHA256,r.repairAuditSHA256],
    [s.base,s.baseTree,'vc-bdd2c1668d948865',
     'facf36dbcd8c1dae36ef376fc1370cebed4a1c7cd51959c2316030dc86a18759','f80bc376bae8aec31f0bd3eb0c130848921e7535f4cfcb8ec1b1da3269e58bd8',
     '696b89a7e967c914755f01971a5275aea2fbe7122469afebe232c40d5323f99c']);
  assert.deepEqual([r.sourceDocuments,r.references,r.uses,r.comparisons,r.rawFlags,r.flaggedDocuments,r.unresolved,r.retained,r.historicalOnly],
    [55,57,111,189,17,[20,21,22,69],0,10,4]);
  assert.deepEqual([r.holds,r.pauses,r.archives,r.deferred,r.sourceDatesAdvanced,r.reviewCredit,r.claimCredit],
    [8,14,2,'SPL-313801',0,0,0]);
  for(const k of ['sourceApproval','transfer','editorialAuthority','releaseApproval','publicationAllowed','hostedAllowed','trialChanged'])
    assert.equal(r[k],false,k);
  assert.deepEqual([r.comparisonsSHA256,r.recheckBefore,r.captureRecheckBy],[s.observations,s.expiresAt,s.expiresAt]);
  assert.equal(r.comparisonsSHA256,'7b6aed2177def4d585b0b228594fc1b8e49c917eb935c711b6a764676a853dbc');
  assert.equal(r.differenceLedgerSHA256,'f9d057c75057bdb20bc166d54e9d0e406b1c9663cbe6e074693e5ce45a463ba7');
  const dates=[r.firstObserved,r.captureCompletedAt,s.preparedAt,a.checkedAt,s.expiresAt,r.oldestRetainedExpiry].map(Date.parse);
  assert(dates.every((x,i)=>Number.isFinite(x)&&(!i||x>=dates[i-1])));
  assert(dates[1]<Date.parse(r.historicalRecheckBefore) && dates[4]-dates[0]===86400000);
  require('./technical-local.cjs').interval(a.checkedAt,a.checkedAt,Date.now(),s.preparedAt,s.expiresAt);

  // The prior reader remains a historical fixture with its own expiry.
  // Keep every protected input, substituting only the explicitly reviewed paths.
  const prior=name=>JSON.parse(bytes(root,'docs/audits/cloud-technical-'+name+'.json')).scope;
  const first=prior('draft'), combined=prior('combined'), last=prior('successor');
  assert.deepEqual([last.observations,last.expiresAt,last.reader.reader],
    [r.priorComparisonsSHA256,r.historicalRecheckBefore,'vc-3dda4ea72eed8223']);
  const inherited={...first.guard,...first.changed,...combined.updated,...last.updated};
  assert.equal(Object.keys(inherited).length,414);
  for (const [f,v] of Object.entries(inherited)) assert.equal(s.previous[f]||s.guard[f],v,f);
  assert.deepEqual(Object.keys(s.changed).sort(),s.patch.filter(f=>f!==gate&&f!==record));
  assert.deepEqual(additions.filter(f=>!s.patch.includes(f)),[]);
  for (const [f,v] of Object.entries({...s.guard,...s.changed})) assert.equal(sha(bytes(root,f)),v,f);
  return {s,a};
}
module.exports={record,limits,additions,load};
