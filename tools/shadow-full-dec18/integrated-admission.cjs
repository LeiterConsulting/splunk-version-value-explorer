'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex');
const json=p=>JSON.parse(fs.readFileSync(p));
const emit=(f,x)=>fs.writeFileSync(f,JSON.stringify(x),{flag:'wx'});
const mode=process.argv[2]; assert(['audit','admission'].includes(mode));assert(process.env.GITHUB_JOB===mode);
const source=json('captured/checkpoint.json'), control=json('captured/control.json');
const processor=json('processor/after-cutoff.json'), replay=json('transport-replay.json');
const ids=Object.fromEntries(['version-release-watch','es-editions-watch','csp-fedramp-watch'].map(x=>[x,0]));
const held=[];
assert.equal(source.attempt.runId,process.env.GITHUB_RUN_ID);assert.equal(source.attempt.runAttempt,'1');
assert.equal(source.attempt.commit,process.env.GITHUB_SHA);
assert.equal(process.env.COLLECTOR_DIGEST,sha(JSON.stringify(source)));
assert.deepEqual(replay.attempt,processor.attempt);assert.deepEqual(replay.attempt,source.attempt);
assert(replay.observedAt>=replay.cutoff&&processor.observedAt>=processor.cutoff);
assert.equal(replay.cutoff,control.cutoff);assert.equal(processor.cutoff,control.cutoff);
assert.deepEqual(replay.dispositions,processor.dispositions);assert.equal(replay.dispositions.length,42);
assert.equal(new Set(replay.dispositions.map(x=>x.scope)).size,42);
for(const x of replay.dispositions){
 assert(x.owner in ids);
 if(x.state==='collected'){assert.equal(x.gaps.length,0);ids[x.owner]++;}
 else{assert(x.state==='deferred'&&x.gaps.length);held.push({scope:x.scope,owner:x.owner,gaps:x.gaps});}
}
const proof={attempt:replay.attempt,sourceDigest:process.env.COLLECTOR_DIGEST,processorDigest:sha(fs.readFileSync('processor/after-cutoff.json')),sourceDispositionCount:42,collected:ids,held};
assert.equal(Object.values(ids).reduce((a,b)=>a+b,0)+held.length,42);
if(mode==='audit'){
 const receipt={...proof,role:mode,observedAt:replay.observedAt,reviewCredit:0,publicationAllowed:false};
 emit('audit.json',receipt);console.log(JSON.stringify(receipt));
}else{
 const previous=json('audited/audit.json');
 for(const k of Object.keys(proof))assert.deepEqual(previous[k],proof[k]);
 assert(previous.role==='audit'&&previous.reviewCredit===0&&previous.publicationAllowed===false);
 // Source reachability and an independent disposition replay do not prove that the
 // claims, reader paths, or package pass production release criteria.
 const required={claimAndReaderProof:false,signedCurrentCandidate:false,independentReviewOfThoseArtifacts:false};
 const receipt={...proof,role:mode,auditDigest:sha(fs.readFileSync('audited/audit.json')),observedAt:replay.observedAt,
  required,decision:'hold',reason:'Missing fresh section claim-and-reader review and signed candidate; do not waste a full render on source coverage alone.',
  qualifyingCycle:false,nativeReviewCredit:0,publicationAllowed:false,externalWrites:0};
 emit('admission.json',receipt); console.log(JSON.stringify(receipt));
}
