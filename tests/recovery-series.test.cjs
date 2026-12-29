'use strict';
const test=require('node:test');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {graph}=require('../scripts/lib/source-health.cjs');
const {locations,collect,evaluate,bindings}=require('../scripts/cycle-observations.cjs');
const {createHash}=require('node:crypto');
test('uncertain dispatch has no new check, receipt, or editorial outcome',()=>{
 const g=graph(),at='2026-12-26T20:24:00Z',unknown=g.locations[0].original;
 const rows=[...locations(g).keys()].map(url=>({url,at,size:0,body:createHash('sha256').update('').digest('hex'),
            error:'provider-deferred',...(url===unknown?{indeterminate:true}:{})}));
 const batch=collect(rows,g,()=>assert.fail('body requested'));
 const plan=evaluate(g,batch,Date.parse(at));
 assert.equal(batch.observations.length,0);
 assert.equal(batch.deferrals.filter(r=>r.indeterminate).length,1);
 assert.equal(plan.prepared.length,0);
 const impacted=plan.held.flatMap(q=>q.evidence).filter(x=>x.original===unknown);
 assert.equal(impacted.length,5);
 assert(impacted.every(x=>x.indeterminate&&!x.accepted&&!x.confirmedBroken&&x.checkedAt!==at));
 const events=Object.values(bindings(g,rows,batch,plan)).flatMap(r=>r.inputs).filter(x=>x.url===unknown);
 assert.equal(events.length,5);
 assert(events.every(x=>x.outcome==='indeterminate'&&x.at===null&&x.attempted===null&&x.reservedAt===at));
});
test('local replay persists an interrupted reservation across opens without a duplicate request',()=>{
 const code=String.raw`
import tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path('scripts').resolve()))
from recovery_series import Series, START, host
with tempfile.TemporaryDirectory() as tmp:
    attempts=[]
    with Series(tmp) as s:
        inputs={u:({'status':200,'contentType':'text/html','complete':True},b'<html><article>Test</article></html>') for u in s.jobs}
        args=dict(number=1,parent=START,at='2026-12-26T20:21:00Z',
                  budgets={host(u):2 for u in s.jobs},fixtures=inputs)
        def interrupt(stage,u):
            if stage=='returned':
                attempts.append(u)
                raise InterruptedError('paused')
        try:s.play(**args,hook=interrupt)
        except InterruptedError:pass
        else:raise AssertionError('no interruption')
    with Series(tmp) as s:
        result=s.play(**args,hook=lambda stage,u:attempts.append(u) if stage=='returned' else None)
        assert len(set(attempts))==len(attempts)
        assert result['rows'][attempts[0]]['indeterminate']
        assert s.state['paused'][host(attempts[0])]=='review'
        assert set(result['rows'])==set(inputs)
        assert len(args['budgets'])==7 and {host(u) for u in attempts}==set(args['budgets'])
        assert sum(host(u)==host(attempts[0]) for u in attempts)==1
        assert result['simulation'] and not result['publication'] and not result['credit']
        try:s.play(**args)
        except ValueError:pass
        else:raise AssertionError('duplicate opening')
`;
 execFileSync('python3',['-I','-B','-c',code],{timeout:60000,stdio:'pipe'});
});
