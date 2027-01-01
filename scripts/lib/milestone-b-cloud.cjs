'use strict';
// Check one draft synchronization or a separately authorized exact main push.
// No cross-event reuse. Neither a diagnostic nor its signature admits a release.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const sha=x=>createHash('sha256').update(x).digest('hex');
const pin='f418161ea82af436413d0b935e53ce5bc13ad344b481bf7c38b60a58562c13e5';
const draftPin='f82b1ca7f59e7c763d950040a7320aeec656e128e75119defd8c852400a043c8';
const gate='scripts/lib/milestone-b-cloud.cjs',record='docs/audits/milestone-b-compact-main.json';
const draftRecord='docs/audits/milestone-b-compact-draft.json';
const predecessor='docs/audits/milestone-b-cloud.json';
const workflowFile='.github/workflows/validate.yml';
const additions=[gate,record,draftRecord,predecessor,'scripts/compact_codec.py','scripts/compact_exports.py',
 'tests/compact-receipts.test.cjs','tests/test_compact_export_attestation.py','tests/milestone-b-compact-draft.test.cjs','tests/milestone-b-cloud.test.cjs','tools/export-verification/visual-evidence.mjs'];
const changes=['dist/content-revision.js','dist/site-chrome.css','scripts/check-soak.cjs',
 'scripts/export-evidence.cjs','scripts/lib/milestone-b-pr.cjs','scripts/lib/milestone-b-review.cjs',
 'tests/milestone-b-main.test.cjs','tests/stage1-advisor.test.cjs','tools/export-verification/advisor-scoped.mjs',
 'tools/export-verification/navigation.mjs','tools/export-verification/reader-checks.test.mjs','tools/export-verification/verify.mjs'];
changes.push(workflowFile,'scripts/lib/release-receipts.cjs','scripts/qualify_admission_exports.py',
 'tests/test_admission_export_attestation.py');
changes.sort();
const edits=[gate,'scripts/compact_exports.py','tests/milestone-b-compact-draft.test.cjs','tests/milestone-b-cloud.test.cjs'].sort();
const direct=[record,...edits].sort();
const delta=[...changes,...additions].sort();
const repo='LeiterConsulting/splunk-version-value-explorer',branch='codex/milestone-b-header-2fc370f8e285';
const base='202b19c77fe83f639c9038b3554e56ca4565199e',reader='vc-41bb5422d30a2b5d';
const previous=Object.freeze({
 head:'9cff0c02d245559d611939c15a8929082ed12e6e',tree:'30c0704665e5c0c22a421ece3378c0ca80860a22',
 merge:'089139d131198d67976eef32b2ef4e7ac0ee9a33',run:'53031567027',job:'164209010990',attempt:1,
 outcome:'automatic-validation-passed-visual-acceptance-held',
 receipt:'f470bc0ea82586d928831036bccca062a2d4f93357c4b9ff8f5ae99a25a37d1b',
 exports:'f6d9edcda536c15b8c3f080e780bb562a3055d1fcd5fb8aaade98e6972026f4b',
 visual:'8dcd032d0f4801b81e0d4f1ed5441153302d210123630a67ffcbbd727609aac4'
});
const workflow=repo+'/.github/workflows/validate.yml@';
const title='Merge pull request #453 from LeiterConsulting/'+branch;
const latest=Object.freeze({
  "head": "a658d97a7d98f60f9db6cc85a13ad7c55e5d37a0",
  "tree": "51128cbc1edc8dca99c7982a61022e988c2ad0a1",
  "merge": "fbff2f5f31e41d9d99c42a8325382b0e07d761fa",
  "run": "53063466261",
  "job": "164313783758",
  "attempt": 1,
  "receipt": "c06d4ef5ff009a93c62fd508ece8c1fc0ed68a340a401f128987a119057de601",
  "exports": "ef3f2e274c165bfb441e075cee25d40f0231c35a814f0363d4628624fdbacb33",
  "visual": "304fa8a49dab5b459d024cd495e745000082ad97e2b1a8886b839a87b954bb61",
  "verifiedAt": "2027-01-01T00:52:56.171Z"
});
const schemas={draft:'milestone-b-453-compact-sync-v1',main:'milestone-b-453-compact-main-v1'};
const limits={publicationAllowed:false,releaseApproval:false,exportCredit:false,reviewCredit:0,
  sourceDatesAdvanced:0,transfer:false,signed:false,editorialAuthority:false,hostedRunAuthorized:false};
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
function audit(s,a){
  assert.deepEqual(a,{role:'Independent Codex Guidance Audit',decision:'qualified-compact-draft-and-main-verification-only',
    scopeSHA256:sha(JSON.stringify(s)),checkedAt:a.checkedAt,findings:a.findings,limits});
  assert(Array.isArray(a.findings)&&a.findings.length&&a.findings.every(x=>typeof x==='string'&&x.trim()));
  assert.deepEqual([s.pr,s.branch,s.base,s.previous,s.schemas,s.limits],[453,branch,base,previous,schemas,limits]);
  assert.deepEqual([s.holds,s.pauses,s.archives,s.deferred],[8,14,2,'SPL-313801']);
  assert.equal(s.expiresAt,'2027-01-01T15:12:53Z');
  assert.deepEqual(s.latest,latest);
  assert.equal(s.reader.reader,reader);
  assert.equal(s.acceptance,'48f7b1bdf61f744309acdf0cde6f874329977bc0ba729fe4c2944091958d12f4');
  assert.equal(s.localReceipt,'3e107289d1130b514874a964444f2d422c71bf0caddc6f0e0142c5f98d89f843');
  assert.equal(s.worker,'de76eb72492d3c857b2d6521b559c8a98b7de64f7362d65f9c5235086596d62a');
  const t=s.transport;
  assert.deepEqual([t.commit,t.tree,t.localReceipt,t.owner],['252d38e04412d93fbbd0228568c63217c8e674c4','ab19bce4c5e6649911f4856d07eebe695e594d0f','a8b294bf0c91c7dbc938304620fd3f8158d25e66f46ad2e61d3a295238ccf208','8b8559753232100c3c8d9ece3c9c73a0807e6cd451c62a94d04ee4aa5b47db79']);
  assert.deepEqual([t.schema,t.member,t.limit],['compact-v1','versioncompass-exports.vce',536870912]);
  assert.deepEqual([s.refresh.documents,s.refresh.uses,s.refresh.comparisons,s.refresh.retained,
    s.refresh.historicalOnly,s.refresh.unresolved],[55,111,189,10,4,0]);
  assert(time(s.refresh.first)+86400000===time(s.refresh.recheckBy));
  assert(time(s.expiresAt)<=time(s.refresh.recheckBy));
  assert(time(s.refresh.first)<=time(s.refresh.completed)&&time(s.refresh.completed)<=time(s.recheckedAt));
  const timestamps=[s.localCompleted,s.acceptedAt,t.completed,t.accepted,s.recheckedAt,latest.verifiedAt,s.confirmedAt,s.preparedAt,a.checkedAt,s.expiresAt].map(time);
  assert(timestamps.every((v,i)=>i===0||timestamps[i-1]<=v)&&time(a.checkedAt)<time(s.expiresAt));
}
function load(root){
  const raw=bytes(root,record);
  assert.equal(sha(raw),pin,'Unreviewed compact successor assessment');
  const {scope:s,audit:a}=JSON.parse(raw);
  audit(s,a);
  const token="const pin='"+pin+"';",code=bytes(root,gate).toString();
  assert.equal(code.split(token).length,2);
  assert.equal(sha(code.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.deepEqual(Object.keys(s.files).sort(),delta.filter(x=>x!==record&&x!==gate));
  assert.deepEqual(Object.keys(s.before).sort(),changes);
  for(const [f,h]of Object.entries(s.files))assert.equal(sha(bytes(root,f)),h,f);
  for(const [f,h]of Object.entries(s.protected))assert.equal(sha(bytes(root,f)),h,f);
  // Keep all accepted bindings except the four explicitly replaced files.
  const draft=bytes(root,draftRecord);
  assert.equal(sha(draft),draftPin);
  const {scope:held,audit:historicalAudit}=JSON.parse(draft);
  assert.equal(historicalAudit.scopeSHA256,sha(JSON.stringify(held)));
  assert.equal(historicalAudit.scopeSHA256,s.compactDraftScope);
  assert.deepEqual(Object.keys(s.fromParent).sort(),edits);
  for(const key of Object.keys(held)){
    if(!['template','files','schemas','preparedAt'].includes(key))assert.deepEqual(s[key],held[key],key);
  }
  for(const [f,h]of Object.entries(held.files))
    assert.equal((edits.includes(f)?s.fromParent:s.files)[f],h,f);
  // The earlier draft assessment stays historical. Its workflow is a parent
  // input, never the workflow accepted for the compact receipt.
  const old=bytes(root,predecessor);
  assert.equal(sha(old),'29578666602e9010e3933dcd4258a13e42fc109c89d43516df97885b17d8382d');
  const {scope:prior,audit:decision}=JSON.parse(old);
  assert.equal(sha(JSON.stringify(prior)),decision.scopeSHA256);
  assert.equal(decision.scopeSHA256,s.priorDraftScope);
  for(const k of ['reader','acceptance','localReceipt','worker','expiresAt','inputsSHA256','previous','limits'])
    assert.deepEqual(prior[k],s[k],k);
  for(const [f,h]of Object.entries(prior.files))assert.equal(held.files[f],h,f);
  for(const [f,h]of Object.entries(prior.before))assert.equal(s.before[f],h,f);
  for(const [f,h]of Object.entries(prior.protected))
    assert.equal((f===workflowFile?s.before:s.protected)[f],h,f);
  assert.equal(s.files[workflowFile],'f3f00929f31bf77b9a580c117a6cc92aa59b4252770567d18d91bbca1ec9e5fd');
  return {s,a};
}
// Verify the previous assessment against its own inputs. Changed bytes must
// also pass load() above. Never use its older authorization on this reader.
function historical(root){
  const {s:active}=load(root),old=require('./milestone-b-main.cjs');
  const raw=bytes(root,old.additions[1]),{scope:s,audit:a}=JSON.parse(raw);
  assert.equal(sha(raw),'5d7df74a4bbe2e706102c02bf57dea9382cd2b9027b74372233a42f666ddf1c5');
  old.audit(s,a);
  const priorCode=bytes(root,old.additions[0]).toString(),token="const pin='"+sha(raw)+"';";
  assert.equal(priorCode.split(token).length,2);
  assert.equal(sha(priorCode.replace(token,"const pin='"+'0'.repeat(64)+"';")),s.template);
  assert.deepEqual(Object.keys(s.files).sort(),old.delta.filter(f=>!old.additions.slice(0,2).includes(f)));
  for(const [f,h]of Object.entries(s.files))assert.equal(active.before[f],h,f);
  assert.deepEqual({...s.reader,reader},active.reader);
  assert.equal(s.expiresAt,active.expiresAt);
  return {s,a,active};
}
function git(root,...args){
  return execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8',
    env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'}});
}
function commitBody(tree,at){
  assert.match(tree,/^[0-9a-f]{40}$/);
  const who='VersionCompass local engineering <engineering@localhost.invalid> '+Math.floor(time(at)/1000)+' +0000';
  return ['tree '+tree,'parent '+latest.head,'author '+who,'committer '+who,'',
    'Verify separate compact draft and main receipts for #453. Hold publication.',''].join('\n');
}
function inventory(root,s){
  const legacy=require('./milestone-b-pr.cjs');
  for(const line of git(root,'status','--porcelain','--untracked-files=all','-z').split('\0').filter(Boolean)){
    const source=legacy.cacheSource(line);
    assert(fs.lstatSync(path.join(root,line.slice(3))).isFile());
    assert.equal(git(root,'ls-files','--',source).trim(),source);
  }
  const {s:prior}=historical(root);
  assert.equal(git(root,'show','-s','--format=%T %P',latest.head).trim(),latest.tree+' '+previous.head);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',latest.head,'HEAD').trim().split('\n'),direct);
  for(const f of edits)assert.equal(sha(git(root,'show',latest.head+':'+f)),s.fromParent[f],f);
  const token="const pin='"+draftPin+"';",parentCode=git(root,'show',latest.head+':'+gate);
  assert.equal(parentCode.split(token).length,2);
  assert.equal(sha(parentCode.replace(token,"const pin='"+'0'.repeat(64)+"';")),JSON.parse(bytes(root,draftRecord)).scope.template);
  assert.equal(git(root,'show','-s','--format=%T %P',previous.head).trim(),previous.tree+' '+prior.failed.head);
  assert.equal(git(root,'show','-s','--format=%T %P',prior.failed.head).trim(),prior.failed.tree+' '+prior.prior);
  assert.equal(git(root,'show','-s','--format=%T %P',prior.prior).trim(),prior.previousTree+' '+base);
  assert.deepEqual(git(root,'diff','--no-renames','--name-only',previous.head,'HEAD').trim().split('\n'),delta);
  const tree=git(root,'ls-tree','-rz','HEAD').split('\0'),found=[];
  const kept=tree.filter(line=>{
    const name=line.slice(line.indexOf('\t')+1);
    if(!delta.includes(name))return true;
    assert.match(line,/^100644 blob [0-9a-f]{40}\t/);
    assert.equal(line.split('\t')[0].split(' ')[2],git(root,'hash-object','--no-filters','--',name).trim());
    found.push(name);return false;
  });
  assert.deepEqual(found.sort(),delta);
  assert.equal(sha(kept.join('\0')),s.unchangedTreeSHA256);
  for(const f of changes)assert.equal(sha(git(root,'show',previous.head+':'+f)),s.before[f],f);
  assert.equal(sha(bytes(root,'dist/server/index.js')),s.worker);
}
function context(env,event,frame,review,now){
  const {s,a}=review;
  audit(s,a);
  assert(time(a.checkedAt)<=now&&now<time(s.expiresAt),'Outside #453 verification window');
  const {merge,tree,head,parents,headTree,headParents}=frame;
  for(const value of [merge,head,tree])assert.match(value,/^[a-f0-9]{40}$/);
  const known=[base,previous.head,previous.tree,previous.merge,latest.head,latest.tree,latest.merge,...s.retiredObjects,s.transport.commit,s.transport.tree];
  assert.equal(new Set([...known,merge,head,tree]).size,known.length+3);
  assert.deepEqual([parents,headTree,headParents],[[base,head],tree,[latest.head]]);
  const id=env.GITHUB_RUN_ID;
  assert(typeof id==='string'&&/^[1-9]\d{0,19}$/.test(id)&&!['53013462466','53023393443',previous.run,latest.run].includes(id));
  const repository=r=>assert.deepEqual([r.id,r.full_name,r.owner.id],[1366223729,repo,152733483]);
  repository(event.repository);
  const isDraft=env.GITHUB_EVENT_NAME==='pull_request';
  const phase=isDraft?'draft':'main',ref=isDraft?'refs/pull/453/merge':'refs/heads/main';
  assert.deepEqual([env.GITHUB_ACTIONS,env.GITHUB_EVENT_NAME,env.GITHUB_RUN_ATTEMPT,env.GITHUB_JOB,
    env.GITHUB_REPOSITORY,env.GITHUB_REPOSITORY_ID,env.GITHUB_REF,env.GITHUB_SHA,
    env.GITHUB_WORKFLOW_REF,env.GITHUB_WORKFLOW_SHA],
    ['true',isDraft?'pull_request':'push','1','validate',repo,'1366223729',ref,merge,workflow+ref,merge]);
  if(isDraft){
    const pr=event.pull_request;
    assert(pr.auto_merge==null);
    repository(pr.base.repo);repository(pr.head.repo);
    assert.deepEqual([event.action,event.number,event.before,event.after,pr.number,pr.state,pr.draft,pr.merged,
      pr.base.ref,pr.base.sha,pr.head.ref,pr.head.sha,env.GITHUB_HEAD_REF,env.GITHUB_BASE_REF],
      ['synchronize',453,latest.head,head,453,'open',true,false,'main',base,branch,head,branch,'main']);
    // GitHub can snapshot the preceding test merge before recomputing it.
    // This hint never supplies the checkout, tree, parents or receipt identity.
    const hint=pr.merge_commit_sha;
    assert(hint==null||hint===merge||hint===latest.merge,'Unrecognized #453 merge hint');
  }else{
    assert(!env.GITHUB_HEAD_REF&&!env.GITHUB_BASE_REF&&!event.pull_request);
    assert.deepEqual([event.ref,event.before,event.after,event.head_commit.id,event.created,event.deleted,event.forced],
      [ref,base,merge,merge,false,false,false]);
    assert.equal(frame.subject,title);
    assert.equal(event.head_commit.message.split('\n')[0],title);
  }
  return {schema:schemas[phase],phase,repository:repo,pr:453,ref,base,prior:latest.head,head,merge,tree,runId:id,attempt:1,
    scopeSHA256:a.scopeSHA256,checkedAt:a.checkedAt,expiresAt:s.expiresAt,...limits};
}
function current(root){
  const env=process.env;
  assert(env.GITHUB_ACTIONS==='true'&&['pull_request','push'].includes(env.GITHUB_EVENT_NAME),'Only #453 validation');
  const review=load(root);
  inventory(root,review.s);
  const show=ref=>git(root,'show','-s','--format=%H %T %P',ref).trim().split(' ');
  const [merge,tree,...parents]=show('HEAD');
  assert.equal(parents.length,2);
  const [head,headTree,...headParents]=show('HEAD^2');
  assert.equal(git(root,'cat-file','commit','HEAD^2'),commitBody(headTree,review.a.checkedAt),'Unexpected #453 head commit');
  const subject=git(root,'show','-s','--format=%s','HEAD').trim();
  return context(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH)),
    {merge,tree,parents,head,headTree,headParents,subject},review,Date.now());
}
function receiptMatches(r,binding,now){
  assert(['draft','main'].includes(binding.phase)&&binding.schema===schemas[binding.phase]);
  assert.equal(binding.attempt,1);
  for(const [key,value] of Object.entries(limits))assert.equal(binding[key],value,key);
  assert.deepEqual([r.schemaVersion,r.outcome,r.publicationAllowed,r.runId,r.commit,r.tree,r.verification],
    [binding.schema,'passed',false,binding.runId,binding.merge,binding.tree,binding]);
  for(const k of ['draft','checks','error','admission','simulated','synthetic',
    ...Object.keys(limits).filter(k=>k!=='publicationAllowed')])
    assert(!Object.hasOwn(r,k),'Mixed validation receipt');
  assert.equal(r.navigation?.cases?.length,6);
  assert(r.navigation.cases.every(c=>c.passed===true&&c.headerDisclosure===true),'Missing date disclosure');
  assert(time(binding.checkedAt)<=time(r.startedAt)&&time(r.startedAt)<time(r.completedAt)&&
    time(r.completedAt)<=now&&now<time(binding.expiresAt),'Outside #453 receipt window');
}
function evaluate(input,receipt,binding,assess,policy,baseline,now){
  receiptMatches(receipt,binding,now);
  const {evaluatedAt,...actual}=input,{evaluatedAt:ignored,...expected}=baseline;
  assert.deepEqual(actual,expected);
  assert(time(receipt.completedAt)<=time(evaluatedAt)&&time(evaluatedAt)<=now);
  require('./milestone-b-pr.cjs').keyboard(receipt.cases);
  const gates=['keyboard','html-reopen','pdf-rendering','themes-and-narrow-screens'];
  const checks=Object.fromEntries(gates.map(g=>[g,{outcome:'passed',checkedAt:receipt.completedAt,
    evidence:{type:binding.schema,commit:receipt.commit,runId:receipt.runId}}]));
  const result=assess(input,policy,{checks,diagnosticOnly:true});
  assert(result.status==='hold'&&result.elapsedHours!==null&&result.elapsedHours>=result.minimumHours);
  assert.deepEqual([result.missing,result.failed,result.scopedOut,result.unresolved],[[],[],[],[]]);
  return {status:'hold',verification:binding,validation:'passed',reason:'Verification only. Publication remains held.',...limits};
}
// The audited capture checks actual heading pixels. At readback also require
// both exact paths, their digests, route-specific frame records and nonblank rasters.
function frames(r,directory){
 directory=path.resolve(directory);
 const routes=require('../../tools/export-verification/routes.json').filter(t=>t.id.startsWith('advisor'));
 const wanted=new Map(routes.flatMap(t=>['default','cisco'].map(k=>[t.id+'-'+k,t])));
 const cases=require('../../tools/export-verification/routes.json').flatMap(t=>['default','cisco'].map(theme=>({id:t.id+'-'+theme,blocked:!!(t.invalid||t.exportsBlocked)})));
 assert.deepEqual(r.cases.map(c=>c.id),cases.map(t=>t.id));
 const artifacts=new Map(r.artifacts.map(x=>[x.file,x.sha256]));
 assert.equal(wanted.size,42);assert.equal(artifacts.size,r.artifacts.length);
 const entries=fs.readdirSync(directory,{recursive:true,withFileTypes:true});
 assert(entries.every(e=>e.isDirectory()||e.isFile()),'Unexpected entry');
 const files=entries.filter(e=>e.isFile()).map(e=>path.relative(directory,path.join(e.parentPath,e.name)));
 assert.deepEqual(files.sort(),[...artifacts.keys(),'evidence.json'].sort());
 const primary=new Set();
 for(const [i,c] of r.cases.entries()){
   const prefix=c.id+'/';
   assert.equal(c.screen,prefix+'desktop.png');assert.equal(c.narrow.file,prefix+'narrow.png');
   assert.equal(!!c.exportsBlocked,cases[i].blocked);
   if(cases[i].blocked){
     assert(!c.pdf&&!c.html&&!c.keyboard);
     assert.deepEqual(files.filter(f=>f.startsWith(prefix)).sort(),[c.screen,prefix+'narrow-layout.json',c.narrow.file]);
   }else{
     assert.equal(c.html.file,prefix+'report.html');assert.equal(c.pdf.file,prefix+'report.pdf');
     primary.add(c.html.file);primary.add(c.pdf.file);
     assert.equal(c.pdf.inspection,prefix+'inspection.json');
     assert(c.pdf.pages.length===c.pdf.pageCount&&c.pdf.pages.length>0);
     for(const [n,p] of c.pdf.pages.entries())
       assert.equal(p.file,prefix+'page-'+String(n+1).padStart(String(c.pdf.pageCount).length,'0')+'.png');
   }
   const t=wanted.get(c.id);
   if(!t){assert(!Object.hasOwn(c,'advisorFrames'));continue}
   wanted.delete(c.id);
   const selector=t.invalid?'#advisor-warning h2':!t.exportsBlocked?'#advisor-brief-title':
     t.id==='advisor-overview'?'#advisor-title':'#advisor-legacy h3';
   assert.deepEqual(Object.keys(c.advisorFrames??{}).sort(),['desktop','narrow']);
   for(const [key,file,w,h] of [['desktop',c.screen,1440,1000],['narrow',c.narrow.file,390,844]]){
     assert.equal(file,c.id+'/'+key+'.png');
     const frame=c.advisorFrames[key];
     assert(Number.isSafeInteger(frame.lines)&&frame.lines>0);
     assert.deepEqual(frame,{selector,lines:frame.lines,painted:true});
     assert(artifacts.has(file));const image=bytes(directory,file);
     assert.equal(sha(image),artifacts.get(file));
     raster(image,w,h);
   }
 }
 assert.equal(wanted.size,0);
 assert.equal(primary.size,416);
 assert.deepEqual(files.filter(f=>/\/report\.(html|pdf)$/.test(f)).sort(),[...primary].sort());
}
function raster(bytes,w,h){
 const {PNG}=require('../../tools/export-verification/node_modules/playwright-core/lib/utilsBundle.js');
 const {width,height,data}=PNG.sync.read(bytes);
 assert.deepEqual([width,height],[w,h]);
 let edges=0;
 for(let i=5;i<data.length;i+=4)if(Math.abs(data[i]-data[i-4])>30)edges++;
 assert(edges>500,'Blank or sparse Advisor image');
}
module.exports={direct,edits,latest,additions,changes,delta,schemas,limits,previous,base,branch,load,historical,audit,inventory,commitBody,context,current,receiptMatches,evaluate,frames};
