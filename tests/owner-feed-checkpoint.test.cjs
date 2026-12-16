const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
let requireFeedCheckpoint;
before(async()=>{({requireFeedCheckpoint}=await import('../tools/export-verification/owner-feed-checkpoint.mjs'));});
const bytes=Buffer.from('{"records":[]}\n'), sha256=createHash('sha256').update(bytes).digest('hex');
const id='vci-'+sha256, path='snapshots/'+sha256+'.json';
const entry={publicationId:id,path,sha256,byteLength:bytes.length};
const read=file=>{assert.equal(file,path);return bytes};
test('accepts byte-matching canonical and retained fork snapshots',()=>{
  requireFeedCheckpoint({publications:[entry]},id,read);
  requireFeedCheckpoint({publications:[],retainedForks:[{publications:[entry]}]},id,read);
  requireFeedCheckpoint({publications:[entry],retainedForks:[{publications:[entry]}]},id,read);
});
test('missing or malformed identity never reads a file',()=>{
  const never=()=>assert.fail('Unexpected read');
  assert.throws(()=>requireFeedCheckpoint({publications:[]},id,never),/not retained/);
  assert.throws(()=>requireFeedCheckpoint({publications:[entry]},undefined,never),/invalid/);
});
test('refuses altered bytes and conflicting or noncanonical descriptors',()=>{
  const never=()=>assert.fail('Unexpected read');
  assert.throws(()=>requireFeedCheckpoint({publications:[entry],retainedForks:[{publications:[{...entry,byteLength:1}]}]},id,never),/descriptor differs/);
  assert.throws(()=>requireFeedCheckpoint({publications:[{...entry,path:'../arbitrary'}]},id,never),/descriptor differs/);
  assert.throws(()=>requireFeedCheckpoint({publications:[entry]},id,()=>Buffer.alloc(bytes.length)),/bytes differ/);
});
