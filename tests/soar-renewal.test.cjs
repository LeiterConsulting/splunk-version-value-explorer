'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const gate=require('../scripts/lib/soar-review.cjs'),history=require('../scripts/lib/editorial-history.cjs');
const root=process.cwd();
test('Only the complete reviewed comparison qualifies the unchanged reader',()=>{
  const {scope,audit}=gate.load(root),diff=history.outstanding(root);
  gate.validateScope(root,diff,scope);
  assert.equal(scope.expiresAt,'2026-12-31T00:38:12Z');
  for(const change of [
    r=>r.documents.pop(),r=>r.documents[1]=r.documents[0],r=>r.documents[0].uses.pop(),
    r=>r.documents[0].body='f'.repeat(64),r=>r.documents[1].receipt=r.documents[2].receipt,
    r=>r.documents[2].at=scope.expiresAt,r=>r.documents[1].uses[0].sectionSHA256=null,
    r=>r.documents.flatMap(d=>d.uses).find(u=>u.role==='PS/o11yRealmUs2').urlSHA256='f'.repeat(64),
    r=>r.qualified.C6=9,r=>r.formal=r.owner,r=>r.ownerAt=r.inheritedExpiresAt,
    r=>r.transfer=true,r=>r.reviewCredit=1,r=>r.inheritedExpiresAt=scope.expiresAt]){
    const s=structuredClone(scope);change(s.renewal);
    assert.throws(()=>gate.validateScope(root,diff,s),undefined,change.toString());
    assert.throws(()=>gate.validateAudit(s,audit),undefined,change.toString());
  }
  const late={...scope,expiresAt:scope.localExpiresAt};
  assert.throws(()=>gate.validateScope(root,diff,late));
  assert.throws(()=>gate.validateAudit(scope,{...audit,checkedAt:scope.expiresAt}));
});
