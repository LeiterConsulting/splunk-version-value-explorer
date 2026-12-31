'use strict';
// Supplement the frozen diagnostic harness for one private release candidate.
// The original hosted verifier, historical decisions and publication hold stay in force.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const api = require('./export-evidence.cjs');
const b = require('./lib/milestone-b-review.cjs');
const sha = api.hash;
const digest = v => sha(JSON.stringify(v));
const root = path.resolve(__dirname, '..');
const record = 'docs/audits/milestone-b-candidate.json';
const checker = 'scripts/check-milestone-b-candidate.cjs';
const tests = 'tests/milestone-b-candidate.test.cjs';
const pin = '34cb49bb9f3e732cc5b67f35a827598566386237eb0583da46072ef7c3091e66';
const accepted = '844d237c1d1439532cdc0cfa6ba08274e764d437';
const parent = '202b19c77fe83f639c9038b3554e56ca4565199e';
const windowMs = 86400000;
const limits = Object.freeze({localOnly:true, hostedAllowed:false, publicationAllowed:false,
  reviewCredit:0, exportCredit:false, transfer:false, signed:false, sourceApproval:false,
  technicalApproval:false, releaseApproval:false, editorialAuthority:false, sourceDatesAdvanced:0});

function bytes(dir, name, expected) {
  const file = path.join(dir,name);
  assert(fs.lstatSync(file).isFile() && fs.realpathSync(file) === file, name);
  const data = fs.readFileSync(file);
  if (expected !== undefined) assert.equal(sha(data),expected,name);
  return data;
}
const read = (dir,name,h) => JSON.parse(bytes(dir,name,h));
const git = (...args) => execFileSync('git',['--no-replace-objects',...args],
  {cwd:root,encoding:'utf8',env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'}});
function time(value) {
  const t = Date.parse(value);
  const iso = new Date(t).toISOString();
  assert(value===iso || value===iso.replace('.000Z','Z'),'non-canonical UTC');
  return t;
}
function current(s,a,render) {
  const end=time(s.expiresAt), decision=time(a.checkedAt), now=Date.now();
  assert.equal(end,time(s.firstStarted)+windowMs);
  assert(time(s.firstStarted)<=time(s.completedAt) && time(s.completedAt)<=time(s.evidenceReviewedAt)
    && time(s.evidenceReviewedAt)<=time(s.preparedAt) && time(s.preparedAt)<=decision
    && decision<=now && now<end,'outside local evidence window');
  if (render) {
    assert(decision<=time(render.startedAt) && time(render.startedAt)<=time(render.completedAt)
      && time(render.completedAt)<=now,'render outside review interval');
    assert.equal(render.runId,null);
    assert.equal(render.publicationAllowed,false);
  }
}
function review(s,a) {
  assert.equal(s.accepted,accepted);
  assert.equal(s.base,parent);
  assert.deepEqual(s.limits,limits);
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-local-candidate-only',
    checkedAt:a.checkedAt,scopeSHA256:digest(s),findings:a.findings,limits});
  assert(Array.isArray(a.findings) && a.findings.length && a.findings.every(f=>typeof f==='string' && f.trim()));
  assert(time(s.completedAt)<=time(s.evidenceReviewedAt) && time(s.evidenceReviewedAt)<=time(s.preparedAt)
    && time(s.preparedAt)<=time(a.checkedAt) && time(a.checkedAt)<time(s.expiresAt));
}
function priorBindings() {
  const scope = name => read(root,'docs/audits/'+name+'-assessment.json').scope;
  return [
    ...scope('stage1').evidence.map(x=>['stage1',x.key,x.urlSHA256,x.sha256]),
    ...scope('stage2').evidence.flatMap(x=>x.roles.map(role=>['stage2',role,x.urlSHA256,x.sha256])),
    ...Object.entries(scope('qualified').bindings).flatMap(([k,x])=>x.uses.map(u=>['qualified',k+'/'+u.id,u.urlSHA256,u.body]))
  ].map(x=>JSON.stringify(x)).sort();
}
function matchUses(rows) {
  const uses=rows.flatMap(x=>x.uses);
  assert.equal(uses.length,111);
  assert.equal(new Set(uses.map(u=>u.url)).size,57);
  const actual=uses.map(u=>JSON.stringify([u.stage,u.role,sha(u.url),u.prior])).sort();
  assert.deepEqual(actual,priorBindings());
}
function evidence(s,dir) {
  const plan=read(dir,'records/plan.json',s.plan);
  const cap=read(dir,'records/capture.json',s.capture);
  const comp=read(dir,'records/comparisons.json',s.comparisons);
  const retained=read(dir,'records/retained.json',s.retained);
  const audit=read(dir,'audit/evidence.json',s.evidenceAudit);
  assert.deepEqual([audit.role,audit.accepted,audit.acceptanceSHA256,audit.inventorySHA256,
    audit.planSHA256,audit.captureSHA256,audit.comparisonsSHA256,audit.observationsSHA256,
    audit.checkedAt,audit.recheckBefore,audit.reviewCredit,audit.publicationAllowed,audit.sourceApproval],
    ['Independent Codex Guidance Audit',accepted,s.acceptance,plan.inventory,s.plan,s.capture,s.comparisons,
      retained.observations,s.evidenceReviewedAt,s.expiresAt,0,false,false]);
  assert.deepEqual([plan.commit,plan.base,plan.acceptance,plan.qualificationTrial,plan.attemptsPerURL,
    cap.plan,cap.paused,cap.attempts,cap.completed,comp.commit,comp.capture,comp.inventory,
    comp.firstObserved,comp.recheckBy,comp.unresolved,comp.reviewCredit,comp.sourceApproval,comp.publicationAllowed],
    [accepted,parent,s.acceptance,false,1,s.plan,{},55,s.completedAt,accepted,s.capture,plan.inventory,
      s.firstStarted,s.expiresAt,[],0,false,false]);
  assert.equal(comp.rows.length,55);
  assert.equal(new Set(comp.rows.map(x=>x.url)).size,55);
  assert.equal(new Set(plan.sequence).size,55);
  assert.deepEqual(comp.rows.map(x=>x.i),plan.sequence);
  assert.equal(Math.min(...comp.rows.map(x=>time(x.started))),time(s.firstStarted));
  matchUses(comp.rows);
  let pairs=0;
  for(const x of comp.rows){
    const file='evidence/'+String(x.i).padStart(2,'0');
    const intent=read(dir,file+'.intent',x.intent);
    const result=read(dir,file+'.json',x.receipt);
    const body=bytes(dir,file+'.body',x.sha256);
    assert.deepEqual(intent,{i:x.i,url:x.url,started:x.started,attempt:true,plan:s.plan});
    assert.deepEqual([result.i,result.url,result.started,result.at,result.body,result.receipt,result.status,
      result.complete,result.size,result.accepted,result.reviewCredit,cap.receipts[x.i],sha(x.url)],
      [x.i,x.url,x.started,x.at,x.sha256,x.intent,200,true,body.length,false,0,x.receipt,x.urlSHA256]);
    assert(body.length && time(plan.opened)<=time(x.started) && time(x.started)<=time(x.at)
      && time(x.at)<=time(cap.completed) && time(cap.completed)<=time(plan.until));
    for(const [h,v] of Object.entries(x.comparisons)){
      assert.equal(v.prior,h);assert.equal(v.current,x.sha256);
      assert(['identical response','identical main','same ordered text and links',
        'main differs only in asset token values'].includes(v.mode));
      pairs++;
    }
    for(const u of x.uses){
      const [url,fragment]=u.url.split('#');
      assert.equal(url,x.url);
      assert.equal(x.comparisons[u.prior].mode,u.method);
      if(fragment) assert.equal(body.toString().split('id="'+fragment+'"').length,2);
    }
  }
  assert.equal(pairs,189);
  assert.deepEqual(retained.rows.map(x=>x.i),[7,8,9,10,11,12,23,24,30,31]);
  for(const x of retained.rows){
    assert.equal(x.outcome,'received');
    assert.equal(time(x.expiresAt),time(x.at)+14*windowMs);
    assert(time(x.at)<time(s.firstStarted) && time(x.expiresAt)>=time(s.expiresAt));
    assert(bytes(dir,'evidence/retained-'+x.i+'.body',x.digest).length);
  }
  assert.deepEqual(retained.historicalOnly.map(x=>[x.i,x.outcome,x.digest]),
    [[0,'denied'],[1,'denied'],[79,'incomplete'],[80,'incomplete']].map(v=>[...v,undefined]));
}
function template() {
  const text=bytes(root,checker).toString();
  const token="const pin = '"+pin+"';";
  assert.equal(text.split(token).length,2);
  return sha(text.replace(token,"const pin = '"+'0'.repeat(64)+"';"));
}
function identity(s) {
  assert.equal(git('status','--porcelain','--untracked-files=all'),'');
  const [commit,tree,base,...others]=git('show','-s','--format=%H %T %P','HEAD').trim().split(' ');
  assert.deepEqual([base,...others],[parent]);
  const names=[record,checker,tests];
  const tracked=git('ls-tree','-rz','HEAD').split('\0');
  const extra=e=>names.includes(e.split('\t')[1]);
  assert.equal(tracked.filter(extra).length,3);
  assert(tracked.filter(extra).every(e=>e.startsWith('100644 blob ')));
  assert.equal(sha(tracked.filter(e=>!extra(e)).join('\0')),s.acceptedFiles);
  assert.equal(template(),s.checker);
  bytes(root,tests,s.tests);
  bytes(root,'dist/server/index.js',s.worker);
  return {commit,tree};
}
function preflight(dir) {
  assert(!process.env.GITHUB_ACTIONS && !process.env.GITHUB_RUN_ID,'local execution only');
  const {scope:s,audit:a}=read(root,record,pin);
  review(s,a);
  current(s,a);
  const id=identity(s);
  const {editorial:e,proofs,expected}=api.reviewedInputs(root);
  assert.deepEqual(api.exportReader(root),s.reader);
  assert.equal(expected.fingerprint,s.originalInputs);
  assert.equal(e.scopeSHA256,s.originalScope);
  b.requireDiagnostic(e,true);
  assert.deepEqual([e.expiresAt,e.deferred,e.holds,e.restrictedArchives,e.pauses,e.revised.length],
    ['2026-12-30T14:18:51Z','SPL-313801',8,2,14,12]);
  assert.equal(proofs.length,78);
  assert(proofs.filter(p=>p.priorProofId).every(p=>p.checkedAt===null && p.receipt===null));
  evidence(s,dir);
  return {id,s,a};
}
const output=path.join(root,'export-artifacts');
function witness(id,a,r,intent,done,receiptSHA256) {
  assert.deepEqual(intent,{...id,scope:a.scopeSHA256,startedAt:intent.startedAt});
  assert.deepEqual(done,{intent:digest(intent),exit:0,receiptSHA256,completedAt:done.completedAt});
  assert(time(a.checkedAt)<=time(intent.startedAt) && time(intent.startedAt)<=time(r.startedAt)
    && time(r.completedAt)<=time(done.completedAt) && time(done.completedAt)<=Date.now(),
    'render outside witnessed execution');
}
function render(dir) {
  const {id,a}=preflight(dir);
  assert(!fs.existsSync(output),'render requires a clean output location');
  const write=(name,data)=>fs.writeFileSync(path.join(dir,'records',name),
    JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
  const intent={...id,scope:a.scopeSHA256,startedAt:new Date().toISOString()};
  write('render-start.json',intent);
  execFileSync(process.execPath,['tools/export-verification/verify.mjs'],{cwd:root,stdio:'inherit'});
  write('render-end.json',{intent:digest(intent),exit:0,receiptSHA256:sha(bytes(output,'evidence.json')),
    completedAt:new Date().toISOString()});
  return verifyCandidate(dir);
}
function verifyCandidate(dir) {
  const {id,s,a}=preflight(dir);
  const intent=read(dir,'records/render-start.json'),done=read(dir,'records/render-end.json');
  const receiptSHA256=sha(bytes(output,'evidence.json'));
  assert.equal(receiptSHA256,done.receiptSHA256);
  const local=api.verifyLocal(output,root);
  const r=local.receipt;
  assert(local.diagnosticOnly && local.localOnly && !local.publicationAllowed && !('checks' in local));
  assert.equal(r.commit,id.commit);assert.equal(r.tree,id.tree);
  assert.throws(()=>api.verify(output,root),/execution identity/);
  const checks=r.cases.flatMap(c=>c.readerChecks||[]);
  assert.deepEqual([r.cases.length,r.cases.filter(c=>c.exportsBlocked).length,
    r.cases.filter(c=>c.pdf && c.html?.offlineReopened).length,checks.length,
    new Set(checks.map(x=>x.proofId)).size],[260,52,208,156,78]);
  const policy=read(root,'content/soak-policy.json');
  const synthetic={baseline:{deployedAt:r.startedAt},evaluatedAt:r.completedAt,
    checks:Object.fromEntries(policy.requiredGates.map(g=>[g,{outcome:'passed',
      checkedAt:r.completedAt,evidence:'Synthetic local safeguard only'}]))};
  const {assess}=require('./check-soak.cjs');
  assert.equal(assess(synthetic,policy).status,'eligible-to-advance');
  const held=assess(synthetic,policy,null,r.editorial);
  assert(held.status==='hold' && held.diagnosticOnly);
  witness(id,a,r,intent,done,receiptSHA256);
  assert.deepEqual(read(output,'evidence.json',receiptSHA256),r);
  assert.deepEqual(identity(s),id);
  current(s,a,r);
  return {type:'local-milestone-b-candidate-v1',...id,reader:s.reader,scopeSHA256:a.scopeSHA256,
    reviewSHA256:pin,receiptSHA256,witnessSHA256:digest(done),sourceDocuments:55,uses:111,retained:10,expiresAt:s.expiresAt,
    completedAt:new Date().toISOString(),publication:'hold',...limits};
}
if(require.main===module){
  const [mode,privateDir,...extra]=process.argv.slice(2);
  assert(extra.length===0 && privateDir && ['preflight','render','verify'].includes(mode));
  const dir=fs.realpathSync(privateDir);
  console.log(JSON.stringify(mode==='render'?render(dir):mode==='verify'?verifyCandidate(dir):preflight(dir).id,null,2));
}
module.exports={review,matchUses,evidence,current,identity,template,preflight,verifyCandidate,limits,witness};
