'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const v=require('./shadow-handoff.cjs'), bytes=Buffer.from('synthetic checkpoint');
const input={version:1,day:'2026-12-17',owner:'release',run:'9f4d00b9-7270-832f-b9e9-9d8fa74dfcaa',startedAt:'2026-12-17T08:00:00.111111Z',checkpoint:v.sha(bytes)};
const cutoff='2026-12-17T13:15:00Z', early='2026-12-17T13:00:00Z';
function temp(t){const p=fs.mkdtempSync(path.join(os.tmpdir(),'vc-handoff-'));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;}
test('fresh consumer processes recover acknowledgments and a repeated handoff is a no-op',t=>{
  const p=temp(t);v.record(p,input,bytes);
  for(const role of ['processor','audit','publisher-check']){
    const run=()=>spawnSync(process.execPath,['-e',"const [f,p,input,role,b,clock]=process.argv.slice(1);console.log(require(f).ack(p,JSON.parse(input),role,Buffer.from(b),clock));",require.resolve('./shadow-handoff.cjs'),p,JSON.stringify(input),role,bytes.toString(),early],{encoding:'utf8'});
    a.equal(run().stdout.trim(),'true');a.equal(run().stdout.trim(),'false');
  }
  a.equal(v.status(p,[input],cutoff,cutoff)[0].status,'handoff-complete');
  a.equal(v.status(p,[input],cutoff,cutoff)[0].publicationAllowed,false);
});
test('a missing dependency waits before cutoff and defers at cutoff without holding another owner',t=>{
  const p=temp(t),s={...input,owner:'es'};v.record(p,input,bytes);v.record(p,s,bytes);
  for (const r of ['processor','audit','publisher-check'])v.ack(p,s,r,bytes,early);
  a.deepEqual(v.status(p,[input,s],'2026-12-17T13:14:59Z',cutoff).map(x=>x.status),['pending','handoff-complete']);
  a.deepEqual(v.status(p,[input,s],cutoff,cutoff).map(x=>x.status),['deferred','handoff-complete']);
});
test('replacement attempts do not inherit old acknowledgments, even in the same millisecond',t=>{
  const p=temp(t);v.record(p,input,bytes);v.ack(p,input,'processor',bytes,early);
  const retry={...input,startedAt:'2026-12-17T08:00:00.111112Z'};
  a.notEqual(v.record(p,retry,bytes),v.record(p,input,bytes));a.equal(v.status(p,[retry],cutoff,cutoff)[0].pending.length,3);
});
test('schema, altered bytes and handoffs not yet recorded fail closed',t=>{
  const p=temp(t);a.throws(()=>v.record(p,{...input,version:0},bytes),/invalid/);
  a.throws(()=>v.record(p,input,Buffer.from('different')),/mismatch/);
  a.throws(()=>v.ack(p,input,'audit',bytes,early),/ENOENT/);
  const i=v.record(p,input,bytes);a.throws(()=>v.ack(p,input,'audit',Buffer.from('different'),early),/mismatch/);
  fs.writeFileSync(path.join(p,'ack-'+i+'-audit.json'),'{}');a.throws(()=>v.status(p,[input],cutoff,cutoff),/invalid acknowledgment/);
});
test('late acknowledgments do not retroactively qualify the window',t=>{const p=temp(t);v.record(p,input,bytes);v.ack(p,input,'processor',bytes,early);v.ack(p,input,'audit',bytes,early);const late='2026-12-17T13:16:00Z';v.ack(p,input,'publisher-check',bytes,late);a.equal(v.status(p,[input],late,cutoff)[0].status,'deferred');a.equal(v.status(p,[input],late,'2026-12-17T14:00:00Z')[0].status,'handoff-complete');});
