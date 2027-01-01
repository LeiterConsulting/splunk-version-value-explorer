/* Local receipt/byte inspector. No network, publication, credentials or authority. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const repo='LeiterConsulting/splunk-version-value-explorer';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const fail=x=>{throw Error(x);};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
function exact(ok,reason){if(!ok)fail(reason);}
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
function receipt(value){const copy=JSON.parse(JSON.stringify(value));return {...copy,receiptSha256:hash(canonical(copy)),transportOrigin:'caller-retained-service-response',authenticatedByThisModule:false,claimedDelivered:false};}
// A caller-retained ZIP can identify bytes but never choose how to interpret them.
// Earlier trees predate compact uploads. A malformed marker cannot select legacy.
function archivePolicy(read,tree){
 const entry=read('ls-tree',tree,'--','scripts/compact_exports.py');
 if(!entry)return 'legacy';
 exact(/^100(644|755) blob [a-f0-9]{40}\tscripts\/compact_exports\.py$/.test(entry),'invalid-format-marker');
 return 'compact';
}
function archiveHash(file,size){
 const digest=crypto.createHash('sha256'),chunk=Buffer.allocUnsafe(1024*1024);
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{
  const info=fs.fstatSync(fd);
  exact(info.isFile()&&info.size===size,'archive-size-mismatch');
  let total=0,n;
  while((n=fs.readSync(fd,chunk,0,chunk.length,null))){
   total+=n;exact(total<=size,'archive-size-mismatch');
   digest.update(chunk.subarray(0,n));
  }
  exact(total===size,'archive-size-mismatch');
  return digest.digest('hex');
 }finally{fs.closeSync(fd);}
}
function inspectCandidate({root,zipPath,run,artifact,expectedCommit,expectedTree}){
 exact(sha(expectedCommit)&&sha(expectedTree),'invalid-source-identity');
 // Environment overrides must never change the selected complete checkout.
 const gitEnv={...process.env};for(const k of Object.keys(gitEnv))if(k.startsWith('GIT_'))delete gitEnv[k];
 Object.assign(gitEnv,{GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'file',GIT_OPTIONAL_LOCKS:'0'});
 delete gitEnv.NODE_OPTIONS;delete gitEnv.NODE_PATH;
 root=path.resolve(root);zipPath=path.resolve(zipPath);
 const read=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',env:gitEnv}).trim();
 exact(fs.realpathSync(read('rev-parse','--show-toplevel'))===fs.realpathSync(root),'source-root-mismatch');
 exact(read('rev-parse','HEAD')===expectedCommit&&read('rev-parse','HEAD^{tree}')===expectedTree,'source-identity-mismatch');
 exact(read('status','--porcelain','--untracked-files=all')==='','dirty-source');
 exact(run?.repository?.full_name===repo&&run.head_sha===expectedCommit&&run.status==='completed'&&run.conclusion==='success'&&run.event==='push'&&run.head_branch==='main'&&run.path==='.github/workflows/validate.yml','run-mismatch');
 exact(Number.isSafeInteger(run.id)&&run.id>0&&run.run_attempt===1,'invalid-run-attempt');
 exact(artifact?.workflow_run?.id===run.id&&artifact.workflow_run.head_sha===expectedCommit&&artifact.expired===false&&artifact.name==='export-evidence-'+expectedCommit,'artifact-run-mismatch');
 const binding=artifact.workflow_run;
 exact(Number.isSafeInteger(artifact.id)&&artifact.id>0&&
   (!Object.hasOwn(binding,'head_branch')||binding.head_branch==='main')&&
   (!Object.hasOwn(binding,'repository_id')||binding.repository_id===1366223729)&&
   (!Object.hasOwn(binding,'head_repository_id')||binding.head_repository_id===1366223729)&&
   (!Object.hasOwn(run.repository,'id')||run.repository.id===1366223729),'artifact-identity');
 const policy=archivePolicy(read,expectedTree);
 const limit=(policy==='compact'?512:1024)*1024*1024;
 const stat=fs.lstatSync(zipPath);
 exact(stat.isFile()&&stat.size>0&&stat.size<=limit&&stat.size===artifact.size_in_bytes,'archive-size-mismatch');
 const zipSha256=archiveHash(zipPath,stat.size);
 exact(artifact.digest==='sha256:'+zipSha256,'archive-digest-mismatch');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'vc-receipt-'));
 try{
  // Use our own decoder, never scripts from the inspected checkout or the archive.
  const decoder=path.resolve(__dirname,'../compact_exports.py'),files=path.resolve(temp,'files');
  const decoded=JSON.parse(execFileSync('python3',['-E','-s','-B',decoder,'unpack',
   '--archive',zipPath,'--output',files,'--trust-zip',zipSha256,'--policy',policy],
   {cwd:path.dirname(decoder),env:gitEnv,encoding:'utf8',timeout:360000,stdio:['ignore','pipe','pipe'],maxBuffer:8192}));
  exact(decoded.format===(policy==='compact'?'compact-v1':'legacy')&&
   Number.isSafeInteger(decoded.files)&&decoded.files>0&&decoded.files<=10000&&
   typeof decoded.logicalManifestSha256==='string'&&/^[0-9a-f]{64}$/.test(decoded.logicalManifestSha256)&&
   hash(fs.readFileSync(path.join(files,'evidence.json')))===decoded.receiptSha256,'decoded-identity-mismatch');
  const verifier=path.resolve(__dirname,'../export-evidence.cjs');
  const evidence=JSON.parse(execFileSync(process.execPath,['-e',"console.log(JSON.stringify(require(process.argv[1]).verify(process.argv[2],process.argv[3]).receipt))",verifier,files,root],{cwd:root,env:gitEnv,encoding:'utf8',timeout:60000,maxBuffer:16*1024*1024}));
  exact(evidence.commit===expectedCommit&&evidence.tree===expectedTree&&String(evidence.runId)===String(run.id),'export-provenance-mismatch');
  exact(Array.isArray(evidence.artifacts)&&decoded.files===evidence.artifacts.length+1,'export-file-count-mismatch');
  exact(archiveHash(zipPath,stat.size)===zipSha256,'archive-changed-during-inspection');
  exact(read('rev-parse','HEAD')===expectedCommit&&read('rev-parse','HEAD^{tree}')===expectedTree&&read('status','--porcelain','--untracked-files=all')==='','source-changed-during-inspection');
  const binding=policy==='compact'?{exportFormat:decoded.format,evidenceSha256:decoded.receiptSha256,
   logicalManifestSha256:decoded.logicalManifestSha256}:{};
  return receipt({kind:'candidate-byte-inspection',...binding,commit:expectedCommit,tree:expectedTree,runId:run.id,observedRunAttempt:run.run_attempt,artifactAttempt:'unverified',artifactId:artifact.id,zipSha256,reportFingerprint:evidence.target.fingerprint,engineRevision:evidence.target.engineRevision,contentRevision:evidence.target.contentRevision,cases:evidence.cases.length,artifactFiles:evidence.artifacts.length});
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
function inspectDeployment({archivePath,version,deployment,environment,expected}){
 exact(expected&&sha(expected.sourceCommit)&&typeof expected.projectId==='string'&&typeof expected.versionId==='string','invalid-deployment-expectation');
 exact(version?.project_id===expected.projectId&&version.id===expected.versionId&&version.source?.commit_sha===expected.sourceCommit,'saved-source-mismatch');
 const stat=fs.statSync(archivePath),archiveSha256=hash(fs.readFileSync(archivePath));
 exact(stat.isFile()&&stat.size>0&&stat.size===version.archive_storage?.size_bytes&&version.archive_storage?.content_hash==='sha256:'+archiveSha256,'saved-archive-mismatch');
 exact(deployment?.project_id===expected.projectId&&deployment.version_id===version.id&&deployment.id===version.deployment_id&&deployment.status==='succeeded'&&deployment.failure_message===null,'deployment-mismatch');
 exact(environment?.project_id===expected.projectId&&environment.revision===expected.environmentRevision&&deployment.env_set_revision===environment.revision,'environment-mismatch');
 const controls={};for(const key of ['VC_ACTIVE_DELIVERY','VC_PUBLISHER_ACTIVATION','VC_PUBLISHER_OIDC']){const values=environment.entries.filter(e=>e.key===key);exact(values.length===1&&values[0].value===expected.controls[key],'control-mismatch');controls[key]=values[0].value;}
 return receipt({kind:'deployment-byte-inspection',projectId:expected.projectId,versionId:version.id,versionNumber:version.version_number,sourceCommit:version.source.commit_sha,archiveSha256,archiveBytes:stat.size,deploymentId:deployment.id,environmentRevision:environment.revision,controls});
}
module.exports={inspectCandidate,inspectDeployment,hash,canonical};
