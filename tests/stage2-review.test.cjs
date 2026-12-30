'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const stage=require('../scripts/lib/stage2-review.cjs');
const history=require('../scripts/lib/editorial-history.cjs');
const root=process.cwd();
test('The successor rejects modified decisions, sources, controls and historical scope',()=>{
  const {scope,audit}=stage.load(root),differences=history.outstanding(root);
  for(const change of [
    s=>s.evidence.pop(),s=>s.evidence[0].roles=[],s=>s.evidence[1].status=403,
    s=>s.evidence[2].complete=false,s=>s.evidence[3].sameSignal=false,s=>s.evidence[4].at=s.expiresAt,
    s=>s.reassessOnly.pop(),s=>s.approvedCorrections.pop(),s=>s.deferred=null,s=>s.esSHA256='',
    s=>s.expiresAt=s.observationsExpireAt,s=>s.stage1Scope='',s=>s.c2Scope='',s=>s.ownerDecisionSHA256='',
    s=>delete s.controls['scripts/lib/source-health.cjs']
  ]){
    const copy=structuredClone(scope);
    change(copy);
    assert.throws(()=>stage.validateAudit(copy,audit));
    assert.throws(()=>stage.validateScope(root,differences,copy));
  }
  for(const change of [{holds:7},{restrictedArchives:3},{signed:true},{role:'owner'},
    {sourceApproval:true},{editorialAuthority:true},{sourceDatesAdvanced:1},{reviewCredit:1},
    {publicationAllowed:true},{checkedAt:scope.expiresAt},{guidance:'accept-qualified-stage1'}]){
    assert.throws(()=>stage.validateAudit(scope,{...audit,...change}));
  }
});
test('Historical replay grants no future export credit outside the exact evidence window',t=>{
  const qualified=require('../scripts/lib/qualified-review.cjs');
  const actual=history.requireIndependentReview(root);
  const current=require('../scripts/lib/soar-review.cjs');
  assert.equal(actual.decision,current.guidance);
  const {scope,audit}=qualified.load(root);
  const editorial={decision:qualified.guidance,checkedAt:audit.checkedAt,expiresAt:scope.expiresAt};
  assert.equal(editorial.decision,qualified.guidance);
  assert.throws(()=>stage.requireCurrent(editorial));
  const {checkedAt,expiresAt}=editorial;
  const end=Date.parse(expiresAt),start=Date.parse(checkedAt);
  const clock=t.mock.method(Date,'now',()=>start-1);
  assert.throws(()=>qualified.requireCurrent(editorial));
  const last=new Date(end-1).toISOString(),before=new Date(start-1).toISOString();
  clock.mock.mockImplementation(()=>end-1);
  assert.doesNotThrow(()=>qualified.requireCurrent(editorial,{startedAt:checkedAt,completedAt:last}));
  for(const [startedAt,completedAt] of [[before,last],[last,checkedAt],[checkedAt,expiresAt]]){
    assert.throws(()=>qualified.requireCurrent(editorial,{startedAt,completedAt}));
  }
  clock.mock.mockImplementation(()=>end);
  assert.throws(()=>qualified.requireCurrent(editorial));
  assert.throws(()=>current.requireCurrent(actual),/outside current window/);
  const renewed=Date.parse(actual.checkedAt);
  assert(end<renewed && renewed<Date.parse(actual.expiresAt));
  clock.mock.mockImplementation(()=>renewed);
  assert.doesNotThrow(()=>current.requireCurrent(actual));
  assert.throws(()=>qualified.requireCurrent(editorial));
  assert.throws(()=>current.requireCurrent(actual,{startedAt:checkedAt,completedAt:last}),/outside reviewed window/);
  clock.mock.mockImplementation(()=>Date.parse(actual.expiresAt));
  assert.throws(()=>current.requireCurrent(actual),/outside current window/);
  clock.mock.restore();
  assert.deepEqual(history.requireIndependentReview(root),actual);
});

test('The previous reader still enforces its own evidence window',t=>{
  const {scope,audit}=stage.load(root);
  const editorial={decision:stage.guidance,checkedAt:audit.checkedAt,expiresAt:scope.expiresAt};
  const end=Date.parse(scope.expiresAt),start=Date.parse(audit.checkedAt);
  const clock=t.mock.method(Date,'now',()=>start-1);
  assert.throws(()=>stage.requireCurrent(editorial));
  clock.mock.mockImplementation(()=>end-1);
  const valid={startedAt:audit.checkedAt,completedAt:new Date(end-1).toISOString()};
  assert.doesNotThrow(()=>stage.requireCurrent(editorial,valid));
  for(const invalid of [{startedAt:new Date(start-1).toISOString()},{completedAt:scope.expiresAt},
    {startedAt:valid.completedAt,completedAt:valid.startedAt}])
    assert.throws(()=>stage.requireCurrent(editorial,{...valid,...invalid}));
  clock.mock.mockImplementation(()=>end);
  assert.throws(()=>stage.requireCurrent(editorial));
  assert.deepEqual(stage.load(root).audit,audit);
});
