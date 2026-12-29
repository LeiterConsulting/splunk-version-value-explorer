'use strict';
const test=require('node:test');
const {execFileSync}=require('node:child_process');
function replay(source){
  execFileSync('python3',['-I','-B','-c',String.raw`
import json,sqlite3,tempfile,runpy
from contextlib import closing
from unittest.mock import patch
e=runpy.run_path('scripts/maintenance-cycle.py')
g=e['inventory']()
def reject(fn):
    try:fn()
    except ValueError:return
    raise AssertionError('accepted changed state')
def no(*a,**kw):raise AssertionError('duplicate read')
def check(job):
    assert job.read()[2]
    packets=json.loads((job.dir/'packets.json').read_bytes())
    assert len(packets['held'])==101 and not packets['prepared'] and not packets['publicationAllowed'] and not packets['reviewCredit']
    reject(job.handoff)
with tempfile.TemporaryDirectory()as folder:
    def opened():return closing(e['Run'](folder,'trial','replay',g))
`+source],{timeout:60000});
}
test('dispatch lost before commit stays unknown with no repeated request or verification time',()=>replay(String.raw`
    requests=[]
    def read(u):
        assert u not in requests
        requests.append(u)
        return {'error':'timeout'},b''
    with opened()as job:
        job.db.execute("CREATE TEMP TRIGGER cut BEFORE INSERT ON results BEGIN SELECT RAISE(ABORT,'lost'); END")
        try:job.step(1,read)
        except sqlite3.IntegrityError as exc:assert str(exc)=='lost'
        else:raise AssertionError('missed pause')
        assert not job.read()[0] and len(requests)==1
        at=job._pending({})[1]
    with opened()as job:
        assert job.step(1,no)==1
        assert job.step(len(job.jobs),read)==len(job.jobs)-1
        assert job.read()[0][requests[0]]['indeterminate']
        job.finish()
        check(job)
        binds=json.loads((job.dir/'evidence.json').read_bytes())
        uses=[s for v in binds.values() for s in v['inputs'] if s['url'].split('#')[0]==requests[0]]
        assert uses and all(s['attempted'] is s['at'] is None and s['reservedAt']==at for s in uses)
        assert len(requests)>1
        assert not any(x['url'].split('#')[0]==requests[0] for x in json.loads((job.dir/'observations.json').read_bytes()))
`));
test('resume the unfinished document set, fail closed on deleted scratch data and refuse premature review',()=>replay(String.raw`
    with opened() as job:
        assert job.step(len(job.jobs),lambda u:({'error':'timeout'},b''))==len(job.jobs)
        job.db.execute("""CREATE TEMP TRIGGER cut BEFORE INSERT ON inspecting
         WHEN NEW.kind='observation' AND (SELECT count(*) FROM inspecting WHERE kind='observation')=67
         BEGIN SELECT RAISE(ABORT,'stop'); END""")
        try:job.finish()
        except sqlite3.IntegrityError as exc:assert str(exc)=='stop'
        else:raise AssertionError('missed cut')
        reject(job.review_coverage)
        assert not job.read()[1] and not job.read()[2]
        for statements in [
             ["DELETE FROM inspecting WHERE n=2"],
             ["UPDATE inspecting SET payload=x'11' WHERE n=4"],
             ["UPDATE inspecting SET address='unrelated' WHERE n=3"],
             ["DELETE FROM cursor_state","DELETE FROM inspecting"]]:
            for sql in statements:job.db.execute(sql)
            reject(job.read)
            job.db.rollback()
    with opened() as job,patch.dict(e['tables'],observe_document=no):
        assert job.step(len(job.jobs),no)==0
        original=job._first_pass
        calls=[]
        def record(rows,done,save,deadline):
            assert len(done)==67
            original(rows,done,lambda k,u,v:(calls.append(u),save(k,u,v)),deadline)
        with patch.object(job,'_first_pass',record):end=job.finish()
        assert len(set(calls))==len(calls)==len(job.jobs)-67
        assert job.finish()==end and not job.db.execute('SELECT * FROM inspecting').fetchall()
        check(job)
`));
