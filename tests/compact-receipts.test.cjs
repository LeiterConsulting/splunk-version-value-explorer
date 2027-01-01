'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {deflateSync}=require('node:zlib');
const {inspectCandidate,hash}=require('../scripts/lib/release-receipts.cjs');

// Construct a minimal independent v1 byte fixture. This is never a valid main
// release. The real downstream verifier must still reject the empty checkout.
function compact(files){
 const entries=Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0);
 const manifest=entries.map(([path,data])=>({path,size:data.length,sha256:hash(data)}));
 const meta=Buffer.from(JSON.stringify({version:1,receipt:hash(files['evidence.json']),
  logical:hash(JSON.stringify({schemaVersion:1,files:manifest})),
  files:manifest.map(({path,size,sha256})=>[path,size,sha256,[[sha256,size]]])}));
 const frame=data=>{
  const length=Buffer.alloc(4);length.writeUInt32BE(data.length);
  return [length,data];
 };
 return Buffer.concat([Buffer.from('VCEX\x00\x01\r\n'),...frame(meta),
  ...entries.flatMap(([,data])=>frame(deflateSync(data)))]);
}
function fixture(t,policy,format){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'compact-receipts-test-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const root=path.join(dir,'source'),zipPath=path.join(dir,'test.zip');
 const scripts=path.join(root,'scripts');fs.mkdirSync(scripts,{recursive:true});
 const env={...process.env};for(const name of Object.keys(env))if(name.startsWith('GIT_'))delete env[name];
 const git=(...args)=>execFileSync('git',['-c','core.hooksPath=/dev/null',...args],
  {cwd:root,env,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 git('init','--template=');
 fs.writeFileSync(path.join(root,'fixture'),'empty checkout');
 const marker=path.join(scripts,'compact_exports.py');
 if(policy==='compact')fs.writeFileSync(marker,'raise RuntimeError("wrong decoder")');
 if(policy==='symlink')fs.symlinkSync('../fixture',marker);
 git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','fixture');
 const commit=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}');
 const payload=Buffer.from('synthetic');
 const receipt=Buffer.from(JSON.stringify({outcome:'passed',publicationAllowed:false,
  commit,tree,runId:'123',artifacts:[{file:'file.txt',sha256:hash(payload)}]}));
 const files={'evidence.json':receipt,'file.txt':payload};
 const members=format==='legacy'?files:{'versioncompass-exports.vce':compact(files)};
 if(format==='mixed')Object.assign(members,files);
 if(format==='damaged')members['versioncompass-exports.vce'][0]^=1;
 execFileSync('python3',['-B','-c',[
   'import json,zipfile,sys',
   'with zipfile.ZipFile(sys.argv[1],"x") as z:',
   ' for name,data in json.loads(sys.argv[2]).items():z.writestr(name,bytes.fromhex(data))'
 ].join('\n'),zipPath,JSON.stringify(Object.fromEntries(Object.entries(members).map(([k,b])=>[k,b.toString('hex')])))]);
 return {root,zipPath,expectedCommit:commit,expectedTree:tree,
  run:{repository:{full_name:'LeiterConsulting/splunk-version-value-explorer'},head_sha:commit,
   status:'completed',conclusion:'success',event:'push',head_branch:'main',path:'.github/workflows/validate.yml',id:123,run_attempt:1},
  artifact:{id:456,workflow_run:{id:123,head_sha:commit},expired:false,name:'export-evidence-'+commit,
   size_in_bytes:fs.statSync(zipPath).size,digest:'sha256:'+hash(fs.readFileSync(zipPath))}};
}
for(const policy of ['legacy','compact']){
 test(policy+' decoder still requires the genuine downstream export verifier',t=>{
  const f=fixture(t,policy,policy);
  assert.throws(()=>inspectCandidate(f),e=>String(e.stderr).includes('content/publication.json'));
 });
}
for(const [policy,format] of [['compact','legacy'],['legacy','compact'],['compact','mixed'],
 ['legacy','mixed'],['compact','damaged']]){
 test(policy+' checkout refuses '+format+' archive before report verification',t=>{
  const f=fixture(t,policy,format);
  assert.throws(()=>inspectCandidate(f),e=>/Command failed.*python3/s.test(e.message)&&
    !String(e.stderr).includes('wrong decoder')&&!String(e.stderr).includes('content/publication.json'));
 });
}
test('symlink in the commit cannot downgrade the format',t=>{
 const f=fixture(t,'symlink','legacy');
 assert.throws(()=>inspectCandidate(f),/invalid-format-marker/);
});
test('compact consumer caps the actual ZIP before hashing',t=>{
 const f=fixture(t,'compact','compact');
 f.artifact.size_in_bytes=512*1024*1024+1;
 fs.truncateSync(f.zipPath,f.artifact.size_in_bytes);
 assert.throws(()=>inspectCandidate(f),/archive-size-mismatch/);
});
test('retained service metadata cannot contradict the verified main selection',t=>{
 const original=fixture(t,'compact','compact');
 for(const mutate of [x=>x.artifact.id=0,x=>x.artifact.id=2**53,x=>x.run.repository.id=42,
  x=>x.artifact.workflow_run.repository_id=null,x=>x.artifact.workflow_run.head_repository_id=17,
  x=>x.artifact.workflow_run.head_branch='feature']){
  const bad=structuredClone(original);mutate(bad);
  assert.throws(()=>inspectCandidate(bad),/artifact-identity/);
 }
});
