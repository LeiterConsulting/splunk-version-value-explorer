'use strict';
// Local Cloud diagnostics only. No hosted, approval, or publication path.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const previous=require('./technical-local.cjs');
const sha=v=>createHash('sha256').update(v).digest('hex');
const digest=v=>sha(JSON.stringify(v));
const base='56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19';
const baseTree='69896747da7d2e2e4e56241e735e2809c4563aed';
const reader={reader:'vc-3dda4ea72eed8223',revision:'content-f8719d6a8ee63828166a1d6f',engineRevision:'engine-a41b4d9246085c2081db'};
const schema='cloud-technical-local-only-v1';
const limits={...require('./milestone-b-review.cjs').limits,mainAllowed:false,attestationAllowed:false};
const record='docs/audits/cloud-technical-local.json',gate='scripts/lib/cloud-technical-local.cjs';
const additions=[record,gate,'tests/cloud-technical-local.test.cjs','tests/helpers/cloud-history.cjs','tools/export-verification/cloud-technical.mjs'];
const pin='b6a7705717c2ff92e9b52ee093e8884833e89cf64c94dfb8b3db54f8502fd2c2';
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0',GIT_ALLOW_PROTOCOL:''}});
}
function time(s){
  const ms=Date.parse(s),iso=new Date(ms).toISOString();
  assert(s===iso||s===iso.replace('.000Z','Z'),'Expected canonical UTC');
  return ms;
}
function bytes(root,name){
  const f=path.resolve(root,name);
  assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===path.join(fs.realpathSync(root),name),name);
  return fs.readFileSync(f);
}
function load(root){
  previous.local(process.env);
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed Cloud record');
  const {scope:s,audit:a}=JSON.parse(raw);
  const token="const pin='"+pin+"';", code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.deepEqual([s.schema,s.base,s.baseTree,s.reader,s.limits,s.expiresAt],
    [schema,base,baseTree,reader,limits,'2027-01-01T15:12:53Z']);
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-cloud-local-diagnostic-only',
    scopeSHA256:digest(s),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert.deepEqual([s.ui.scope,s.ui.audit,s.ui.tree,s.ui.package],
    ['14cddff3eacb666b8e4bacbe2593a9e5d6353fed037675d8c6fc1bdddb8f4748',
     'ac18fed5fa90d0fe01237514cc5d371e4915657060ebf6fcdcb4dfd707f4b334',
     'e86542fdf31d1b2f5fbc91820ce4aa6353c88769','5f1a971e6dcfa5024d6ffe56d95d246465a0f065ee7d3e2c4100503a2b66bc18']);
  const dates=[s.ui.checkedAt,s.preparedAt,a.checkedAt,s.expiresAt].map(time);
  assert(dates.every((d,i)=>!i||dates[i-1]<=d));
  previous.interval(a.checkedAt,a.checkedAt,Date.now(),s.preparedAt,s.expiresAt);
  const old=bytes(root,'docs/audits/technical-draft.json');
  assert.equal(sha(old),'f9d2d03e79fa88f197d7d2d59d0e05f1ad0bed8cebb821ef2dbaceac0dd9654a');
  const {scope:d,audit:q}=JSON.parse(old);
  assert.equal(digest(d),q.scopeSHA256);
  assert.deepEqual([d.accepted.controls,d.reader.reader,d.expiresAt,d.worker],
    [s.prior,'vc-6d04da73e29cb24c',s.expiresAt,'258ea881750256209eb25533ac266d945e854863e1fdb3c30c3a1dc2a37bdc99']);
  assert.equal(s.worker,'7e33077347ccc5f34db6106e6b99f76c8a61fda2af920b579f99524123802201');
  const data=bytes(root,previous.record);
  assert.equal(sha(data),s.prior);
  const {scope:p,audit:prior}=JSON.parse(data);
  assert.equal(digest(p),prior.scopeSHA256);
  assert.equal(prior.scopeSHA256,d.accepted.scope);
  const g=p.guidance,e=p.evidence;
  assert.deepEqual([g.scopeSHA256,prior.hostedAllowed,e.comparisonsSHA256,e.recheckBefore],
    [digest(g.scope),false,s.observations,s.expiresAt]);
  assert.deepEqual([e.sourceDocuments,e.references,e.uses,e.comparisons,e.unresolved,e.retained,e.historicalOnly],
    [55,57,111,189,0,10,4]);
  assert.deepEqual([e.holds,e.pauses,e.archives,e.deferred,e.sourceDatesAdvanced,e.reviewCredit],[8,14,2,'SPL-313801',0,0]);
  assert.equal(e.comparisonsSHA256,d.observations);
  const inherited={...g.scope.protected,...p.protected,...g.scope.changed,...p.controls,...d.guard,...d.changes};
  for(const [f,v] of Object.entries(inherited))assert.equal(s.before[f]||s.guard[f],v,f);
  for(const [f,v] of Object.entries({...s.guard,...s.changed}))assert.equal(sha(bytes(root,f)),v,f);
  assert.deepEqual(Object.keys(s.changed).concat(record,gate).sort(),s.delta);
  return {s,a,p};
}
function projectReader(root){return load(root).s.reader;}
function inventory(root,s){
  const legacy=require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  assert.equal(git(root,'rev-parse',base+'^{tree}').trim(),baseTree);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',base,'HEAD').trim().split('\n'),s.delta);
  const found=[];
  const kept=git(root,'ls-tree','-rz','HEAD').split('\0').filter(line=>{
    const [entry,name]=line.split('\t');
    if(!s.delta.includes(name))return true;
    const b=bytes(root,name);
    const id=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
    assert.equal(entry,'100644 blob '+id,name);
    found.push(name);
    return false;
  });
  assert.deepEqual(found.sort(),s.delta);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
}
function commitBody(tree,at){
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+base,'author '+who,'committer '+who,'',
    'Verify Cloud Technical landings locally. Hold publication.',''].join('\n');
}
function validate(root,differences){
  const {s,a,p}=load(root);
  inventory(root,s);
  const [tree,...parents]=git(root,'show','-s','--format=%T %P','HEAD').trim().split(' ');
  assert.deepEqual(parents,[base]);
  assert.equal(git(root,'cat-file','commit','HEAD'),commitBody(tree,a.checkedAt));
  const rc=require('./rc2-review.cjs'), r=rc.load(root);
  assert.equal(rc.inputDigest(root,r.receipts),s.inputsSHA256);
  assert.deepEqual([...differences].sort(),Object.keys(r.surfaces).sort());
  const policy=JSON.parse(bytes(root,'content/source-health/policy.json'));
  assert.deepEqual([policy.holds,policy.fallbacks],[r.holds,r.limitedUses]);
  assert.deepEqual([r.holds.length,r.limitedUses.length,Object.keys(r.pauses).length],[8,2,14]);
  assert.deepEqual(require('../export-evidence.cjs').exportReader(root),s.reader);
  if(fs.existsSync(path.join(root,'dist/server/index.js')))
    assert.equal(sha(bytes(root,'dist/server/index.js')),s.worker);
  return {reader:s.reader,scope:s.ui.scope,audit:s.ui.audit,verifier:a.scopeSHA256,
    checkedAt:a.checkedAt,cutoff:s.expiresAt,observations:s.observations,technicalRecord:s.prior,
    cloudLocal:pin,previous:{reader:previous.projectReader(root)},worker:s.worker};
}
function requireLocal(header,receipt){
  previous.requireLocal(header,receipt);
  assert.equal(header.cloudLocal,pin);
  assert.deepEqual(Object.keys(receipt).sort(),
    'advisor artifacts cases commit completedAt editorial navigation outcome publicationAllowed rippleScroll runId schemaVersion startedAt target tree'.split(' ').sort());
  assert.deepEqual([receipt.schemaVersion,receipt.outcome,receipt.runId,receipt.publicationAllowed],
    ['local-milestone-b-diagnostic-v1','local-passed',null,false]);
  assert(time(receipt.startedAt)<time(receipt.completedAt),'Invalid diagnostic interval');
}
function checkCloudLanding(c,reader) {
  if(!/^(?:cloud-107|cloud-108-service-table|observability-october|observability-november)-(?:default|cisco)$/.test(c.id)){
    assert(!Object.hasOwn(c,'cloudLanding'));
    return;
  }
  const shape=(v,names)=>{
    assert(v && typeof v==='object' && !Array.isArray(v));
    assert.deepEqual(Object.keys(v).sort(),names.split(' ').sort());
  };
  const x=c.cloudLanding;
  assert.equal(reader.reader,'vc-3dda4ea72eed8223');
  shape(x,'caseId desktop phone phonePublication');
  assert.equal(x.caseId,c.id);
  assert.deepEqual(x.phonePublication,{caseId:c.id,step:'direct-phone',reader:reader.reader,
    revision:reader.revision,engineRevision:reader.engineRevision,delivery:'bundled',representation:'compact'});
  for(const [s,width,height] of [[x.desktop,1440,1000],[x.phone,390,844]]){
    shape(s,'width height y edge hash label title intro active overflow open tabOffset focus frames');
    assert.deepEqual([s.width,s.height,s.hash,s.active,s.overflow,s.open,s.focus],
      [width,height,'#technical-title',true,false,false,'body']);
    assert([s.y,s.edge,s.tabOffset].every(Number.isFinite) && s.y>0 && s.edge>0 && s.edge<height && s.tabOffset>=0);
    assert(Number.isSafeInteger(s.frames) && s.frames>=8);
    for(const q of [s.label,s.title,s.intro]){
      shape(q,'top bottom lines visible');
      assert(q.visible===true && Number.isSafeInteger(q.lines) && q.lines>0);
      assert(Number.isFinite(q.top) && Number.isFinite(q.bottom) && q.top>=s.edge && q.top<q.bottom && q.bottom<=height);
    }
    assert(s.label.bottom<=s.title.top);
    if(width===390)assert(s.title.bottom<=s.intro.top);
  }
}
module.exports={schema,limits,record,gate,additions,validate,projectReader,requireLocal,checkCloudLanding,commitBody,load};
