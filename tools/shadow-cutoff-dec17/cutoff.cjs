'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {record,ack,status,sha}=require('./handoff.cjs');
const stage=process.argv[2], dir='window/ledger', result='window/frozen.json';
const cut='2026-12-17T13:15:00.000000Z', before='2026-12-17T13:14:59.999999Z';
const late='2026-12-17T13:15:00.000001Z', next='2026-12-17T13:25:00.000000Z';
const owners=['release','es','fedramp'], roles=['processor','audit','publisher-check'];
const rows=owners.map((owner,i)=>({version:1,day:'2026-12-17',owner,run:'10000000-0000-4000-8000-00000000000'+i,startedAt:'2026-12-17T13:00:00Z',checkpoint:sha(Buffer.from('synthetic '+owner))}));
const lastVerified={release:'2026-12-13',es:'2026-12-10',fedramp:'2026-12-11'};
function checks(now,cutoff,sharedOK=true){
 return status(dir,rows,now,cutoff).map((s,i)=>{
  const durable=fs.existsSync(path.join(dir,'offer-'+s.digest+'.json'));
  return {owner:s.owner,status:s.status,reason:!durable?'missing-receipt':s.pending.length?'awaiting-'+s.pending.join('+'):sharedOK?'eligible-in-shadow':'shared-integrity-failed',
   mayAdvanceInShadow:s.status==='handoff-complete'&&sharedOK,priorVerifiedOn:lastVerified[rows[i].owner],newReviewCredit:0,publicationAllowed:false};
 });
}
const bytes=o=>Buffer.from('synthetic '+o.owner);
function saveAll(o,t){record(dir,o,bytes(o));for(const role of roles)ack(dir,o,role,bytes(o),t);}
if(stage==='freeze'){
 saveAll(rows[0],before);
 fs.mkdirSync('window',{recursive:true});
 const pending=checks(before,cut), frozen=checks(cut,cut);
 a.deepEqual(pending.map(x=>x.status),['handoff-complete','pending','pending']);
 a.deepEqual(frozen.map(x=>[x.status,x.reason,x.mayAdvanceInShadow]),[
 ['handoff-complete','eligible-in-shadow',true],['deferred','missing-receipt',false],['deferred','missing-receipt',false]]);
 fs.writeFileSync(result, JSON.stringify({schemaVersion:1,cutoff:cut,rows:frozen})+'\n',{flag:'wx'});
 console.log('FREEZE', sha(fs.readFileSync(result)), JSON.stringify(frozen));
}else if(stage==='readback'){
 const saved=fs.readFileSync(result), frozen=JSON.parse(saved);
 a.equal(frozen.cutoff,cut);
 a.deepEqual(checks(cut,cut), frozen.rows);
 saveAll(rows[1],late);
 // The current handoff status helper does not filter existence of offers by observed time.
 // The immutable freeze, rather than reclassifying old reasons after late arrivals, is authoritative.
 const oldWindow=checks(late,cut);
 a.deepEqual(oldWindow.map(x=>x.mayAdvanceInShadow),[true,false,false]);
 a.equal(oldWindow[2].reason,'missing-receipt');
 a.deepEqual(fs.readFileSync(result),saved);
 const laterWindow=checks(late,next);
 a.deepEqual(laterWindow.map(x=>x.mayAdvanceInShadow),[true,true,false]);
 a.deepEqual(laterWindow.map(x=>x.priorVerifiedOn),Object.values(lastVerified));
 a.equal(laterWindow[2].reason,'missing-receipt');
 const failed=checks(late,next,false);
 a.deepEqual(failed.map(x=>x.mayAdvanceInShadow),[false,false,false]);
 const out={schemaVersion:1,frozenSha:sha(saved),oldWindow:frozen.rows,laterWindow,sharedFailure:failed,fixtureOnly:true,publicationAllowed:false};
 fs.writeFileSync('window-proof.json',JSON.stringify(out)+'\n',{flag:'wx'});
 console.log('CUTOFF_PROOF',JSON.stringify(out));
}else throw Error('unknown stage');
