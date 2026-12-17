'use strict';
const fs=require('node:fs'), path=require('node:path'),{execFileSync}=require('node:child_process');
const h=require('./shadow-handoff.cjs');
const examples=[
 ['es','es-editions-watch','5d4335d298a254e4b331e3e9e3c6b06f4417410a','e1cb6d893767a40a371e3312496beee326daa7bb','236871100499854','6ab2aa014df881918687cc1e30393ea9','c5fe4452-0074-832b-be43-fd0a779270e0','2026-12-16T09:03:28.612079Z','7a842b93e9e3ad4e50342f4cd19cd17fb4a6edeac218ff04f19c716b0b4c8c7d'],
 ['fedramp','csp-fedramp-watch','c7a9aeb0999e7699570e110da58aac1ea6bc6313','e1cb6d893767a40a371e3312496beee326daa7bb','222711893674192','6ab54b477dc88191873e8abb9c735bf7','422ed87f-fa44-8329-bf92-e08fc0ce10fe','2026-12-16T09:58:46.221245Z','ad979924515f5e4a91fb3f9dc345587cba30e3a0ed16e5dd0b0bdc7527cb7b82'],
 ['release','version-release-watch','31e57960f52e4b2d9425f078584f793ecef0825a','48a55ddff273c6508c4f1d8ac3455f1f82de04ba','175656461758','6aa950be0884819196ca3f8ae776f49b','9f4d00b9-7270-832f-b9e9-9d8fa74dfcaa','2026-12-16T17:56:56.461758Z','c94ef3300005d80e44afa902e8147431855c289e92655f2f93a5185ec6943103']
];
const day='2026-12-16';
const run=(cmd,args,options={})=>execFileSync(cmd,args,{maxBuffer:16*1024*1024,...options});
const cp=(...args)=>run(process.execPath,[path.resolve(__dirname,'../../scripts/lib/owner-recovery-checkpoint.cjs'),...args]);
const [role,root]=process.argv.slice(2);
const abs=path.resolve(root);
const phase=['collect','processor','audit','publisher-check'];
if(!phase.includes(role))throw Error('Wrong job role');
if(role==='collect')fs.mkdirSync(abs,{mode:0o700});
const now=new Date().toISOString();
const metaPath=path.join(abs,'window.json');
if(role==='collect')fs.writeFileSync(metaPath,JSON.stringify({run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,cutoff:new Date(Date.now()+20*60000).toISOString()}),{flag:'wx'});
const meta=JSON.parse(fs.readFileSync(metaPath,'utf8'));
if(meta.run!==process.env.GITHUB_RUN_ID||meta.attempt!==process.env.GITHUB_RUN_ATTEMPT)throw Error('Different workflow attempt');
const list=[];
for(const [owner,watch,head,base,stamp,task,runId,startedAt,digest] of examples){
 const stem='docs/audits/'+day+'-'+watch+'-review-'+stamp, packet=path.join(abs,owner+'.json');
 if(role==='collect'){
   const d=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vc-hosted-'));
   try {
     fs.mkdirSync(path.join(d,'docs/audits'),{recursive:true});
     for(const part of ['coverage','sources']){const file=stem+'-'+part+'.json';fs.writeFileSync(path.join(d,file),run('git',['show',head+':'+file]));}
     run(process.execPath,[path.resolve(__dirname,'../../scripts/lib/owner-recovery-checkpoint.cjs'),'pack',stem,base,watch,task,runId,startedAt,packet],{cwd:d});
   } finally {fs.rmSync(d,{recursive:true,force:true});}
 }
 cp('verify',packet,digest,base,watch,task,runId,startedAt);
 const bytes=fs.readFileSync(packet), o={version:1,owner,day,run:runId,startedAt,checkpoint:digest};list.push(o);
 if(role==='collect') h.record(path.join(abs,'ledger'),o,bytes);
 else {
  const prev=phase.slice(1,phase.indexOf(role));
  const check=h.status(path.join(abs,'ledger'),[o],now,meta.cutoff)[0];
  if(prev.some(p=>check.pending.includes(p)))throw Error('Prior role did not acknowledge on time: '+owner);
  h.ack(path.join(abs,'ledger'),o,role,bytes,now);
  if(h.ack(path.join(abs,'ledger'),o,role,bytes,now)!==false)throw Error('Duplicate acknowledgment was accepted');
 }
}
const observed=h.status(path.join(abs,'ledger'),list,now,meta.cutoff);
console.log(JSON.stringify({role,historicalReplay:true,observed,publicationAllowed:false}));
if(role==='publisher-check'&&observed.some(o=>o.status!=='handoff-complete'))throw Error('Ledger incomplete at cutoff');
