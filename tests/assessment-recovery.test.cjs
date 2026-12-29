'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {allocation,locations,collect,reassess,evaluate}=require('../scripts/cycle-observations.cjs');
const g=require('../scripts/lib/source-health.cjs').graph();
const at='2026-12-26T20:20:00Z',empty=createHash('sha256').update('').digest('hex');
const addresses=[...locations(g).keys()];
test('registered pages fit local parser and retry limits under the 60s subprocess bound',()=>{
  const rows=addresses.map(url=>({url,at,size:1,status:200,body:'0'.repeat(64)}));
  const {blocks,local}=allocation(rows,g);
  assert.equal(blocks.length,3);
  assert.equal(local.length+blocks.reduce((n,b)=>n+b.items.length,0),rows.length);
  for(const b of blocks){
    assert(b.cost>0 && b.cost<=8);
    assert((b.cost+Math.min(2,8-b.cost))*5<=40,'inspect the local parser budget before adding work');
  }
});
test('clock recheck cannot turn a transport failure into a retrieved page or hide a paused source',()=>{
  const rows=addresses.map((url,i)=>({url,at,size:0,body:empty,...(i%2?{status:403}:{error:'provider-deferred'})}));
  const batch=collect(rows,g,()=>assert.fail('body requested'));
  const check=x=>reassess(g,rows,x.observations,x.deferrals,Date.parse(at));
  assert.deepEqual(check(batch),evaluate(g,batch,Date.parse(at)));
  for(const change of [x=>x.observations.pop(),x=>x.deferrals.push(x.deferrals[0]),x=>x.deferrals[0].indeterminate=true,
          x=>Object.assign(x.observations[0],{outcome:'received',digest:empty}),x=>x.observations[0].at='2026-12-26T19:20:00Z']){
    const altered=structuredClone(batch);change(altered);
    assert.throws(()=>check(altered));
  }
});
test('partial review recovers immutable sealed bytes and reevaluates deadlines without renewed credit',()=>{
  const code=String.raw`
from pathlib import Path
import tempfile,runpy,json,sqlite3
from contextlib import closing
from unittest.mock import patch
e=runpy.run_path('scripts/maintenance-cycle.py')
g=e['inventory']()
at='2026-12-26T20:20:00Z'
body=b'<html><main><article>One local example</article></main></html>'
def capture(u):
    return dict(url=u,at=at,status=200,size=len(body),body=e['H'](body),contentType='text/html',complete=True),body
pins={u:e['H'](e['encode'](capture(u)[0]))for u in e['plan'](g)}
def denied(fn):
    try:fn()
    except ValueError:return
    raise AssertionError('accepted incorrect state')
with tempfile.TemporaryDirectory()as temp:
    def opened():
        return closing(e['Run'](temp,'retained','retained',g,as_of=at,retained=pins))
    with opened() as job:
        assert job.step(len(pins),capture)==len(pins)
        job.db.execute("""CREATE TEMP TRIGGER interrupt BEFORE INSERT ON claims
                      WHEN (SELECT count(*) FROM claims)=22 BEGIN SELECT RAISE(ABORT,'cut'); END""")
        try:job.finish()
        except sqlite3.IntegrityError as exc:assert str(exc)=='cut'
        else:raise AssertionError('did not interrupt')
        assert len(job.read()[1])==22
        denied(lambda:job.preview_clock(at))
        denied(job.parser_diagnostics)
    with opened() as job, patch.object(job,'_inspect',side_effect=AssertionError('reparsed')):
        assert job.step(1,lambda u:1/0)==0
        sealed=job.finish()
        denied(job.handoff)
        denied(lambda:job.preview_clock('2026-12-26T20:19:59Z'))
        assert job.parser_diagnostics()['diagnosticOnly']
        original=job.preview_clock(at)
        later=job.preview_clock('2027-01-09T20:20:00Z')
        assert job.finish()==sealed and later['originalAsOf']==at and later['sourceMode']=='retained'
        assert later['diagnosticOnly'] and later['simulation'] and not later['prepared'] and not later['reviewCredit'] and not later['publicationAllowed']
        assert len(later['held'])==101 and original['held']!=later['held']
        (job.dir/e['H'](body)).write_bytes(b'changed')
        denied(job.read)
        denied(lambda:job.preview_clock(at))
`;
  execFileSync('python3',['-B','-c',code],{timeout:90000});
});
