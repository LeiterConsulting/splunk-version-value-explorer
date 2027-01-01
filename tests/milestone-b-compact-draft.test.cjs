'use strict';
require('./helpers/technical-history.cjs')(__filename);
'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const api=require('../scripts/export-evidence.cjs');
const gate=require('../scripts/lib/milestone-b-cloud.cjs');
const history=require('../scripts/lib/editorial-history.cjs');
test('The draft source check runs before build and binds every transport and verifier input',()=>{
  const {s,a}=gate.load('.');
  assert.equal(s.schemas.draft,'milestone-b-453-compact-sync-v1');
  assert.equal(s.schemas.main,'milestone-b-453-compact-main-v1');
  const draft=require('../docs/audits/milestone-b-compact-draft.json');
  assert.equal(draft.scope.schemas.draft,'milestone-b-453-compact-draft-v1');
  assert.equal(draft.audit.scopeSHA256,s.compactDraftScope);
  assert.equal(s.latest.head,'a658d97a7d98f60f9db6cc85a13ad7c55e5d37a0');
  assert.equal(s.latest.merge,'fbff2f5f31e41d9d99c42a8325382b0e07d761fa');
  assert.equal(s.latest.run,'53063466261');
  assert.equal(s.transport.commit,'252d38e04412d93fbbd0228568c63217c8e674c4');
  assert.equal(s.transport.tree,'ab19bce4c5e6649911f4856d07eebe695e594d0f');
  assert.equal(s.transport.limit,512*1024*1024);
  assert.equal(s.files['.github/workflows/validate.yml'],'f3f00929f31bf77b9a580c117a6cc92aa59b4252770567d18d91bbca1ec9e5fd');
  assert.equal(s.before['.github/workflows/validate.yml'],'e02ddaf30c346fe69406bfd0c52bcd3fd9d027ef9281c747890f54f2e6e3e760');
  assert.equal(gate.delta.length,27);
  const {editorial:e,proofs,expected}=api.reviewedInputs();
  assert.equal(e.header.checkedAt,a.checkedAt);
  assert.equal(e.header.verifier,a.scopeSHA256);
  assert.equal(e.expiresAt,'2026-12-30T14:18:51Z');
  assert.equal(history.outstanding(process.cwd()).length,10);
  assert.equal(proofs.length,78);
  assert.equal(proofs.filter(p=>p.priorProofId&&p.checkedAt===null&&p.receipt===null).length,12);
  assert.deepEqual([e.holds,e.pauses,e.restrictedArchives,e.deferred],[8,14,2,'SPL-313801']);
  assert.deepEqual([e.publicationAllowed,e.editorialAuthority,e.sourceDatesAdvanced,e.reviewCredit,e.exportCredit],[false,false,0,0,false]);
  for(const f of gate.delta)assert.deepEqual(expected.inputs.filter(x=>x.file===f),[{file:f,sha256:api.hash(fs.readFileSync(f))}]);
});
test('No draft recognition after a transport, workflow, protected control, test or decision changes',t=>{
  const read=fs.readFileSync;
  const {s}=gate.load('.');
  for(const f of [...gate.delta,...Object.keys(s.protected)]){
    const target=path.resolve(f);
    let seen=false;
    const m=t.mock.method(fs,'readFileSync',(name,options)=>{
      if(name!==target)return read(name,options);
      seen=true;
      const bad=Buffer.concat([read(name),Buffer.from(' ')]);
      const encoding=typeof options==='string'?options:options?.encoding;
      return encoding?bad.toString(encoding):bad;
    });
    try{assert.throws(()=>gate.load('.'),f);assert.ok(seen,f);}
    finally{m.mock.restore();}
  }
  assert.doesNotThrow(()=>gate.load('.'));
});
test('A local decision, old schema, later attempt or authority flag cannot supply the draft receipt',()=>{
  const {s,a}=gate.load('.');
  for(const patch of [{decision:'qualified-compact-local-only'},{checkedAt:s.expiresAt},{role:'owner'},{findings:[]}]){
    assert.throws(()=>gate.audit(s,{...a,...patch}));
  }
  const b={phase:'draft',schema:s.schemas.draft,attempt:1,checkedAt:a.checkedAt,expiresAt:s.expiresAt,
    runId:'99000000001',merge:'a'.repeat(40),tree:'b'.repeat(40),...gate.limits};
  const now=Date.parse(a.checkedAt)+3000;
  function check(binding){
    const r={schemaVersion:binding.schema,outcome:'passed',publicationAllowed:false,runId:b.runId,
      commit:b.merge,tree:b.tree,verification:binding,startedAt:a.checkedAt,completedAt:new Date(now-500).toISOString(),
      navigation:{cases:Array.from({length:6},()=>({passed:true,headerDisclosure:true}))}};
    gate.receiptMatches(r,binding,now);
  }
  check(b);
  for(const schema of ['milestone-b-453-compact-draft-v1',s.schemas.main,'local-milestone-b-diagnostic-v1','milestone-b-453-cloud-draft-v1',1])
    assert.throws(()=>check({...b,schema}));
  for(const k of Object.keys(gate.limits))assert.throws(()=>check({...b,[k]:true}));
  assert.throws(()=>check({...b,attempt:2}));
});
