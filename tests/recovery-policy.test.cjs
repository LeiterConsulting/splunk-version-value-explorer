'use strict';
const test=require('node:test');
const {execFileSync}=require('node:child_process');
test('replay-only recovery honors the provider and cannot refresh evidence or release a hold',()=>{
 execFileSync('python3',['-I','-B','-c',String.raw`
import sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path('scripts').resolve()))
from recovery_series import Series,TRIAL,START,host,consecutive
assert consecutive(2,[{'status':x} for x in [404,503,302,503]],503)==1
assert consecutive(2,[{'error':'timeout'},{'status':502}],503)==0
with tempfile.TemporaryDirectory() as tmp:
    with Series(tmp,mode='fixed',policy=TRIAL) as s:
        first=s.jobs[0]
        h=host(first)
        args=dict(number=1,parent=START,at='2026-12-26T20:21:00Z',
                 budgets={host(u):102 for u in s.jobs},
                 fixtures={u:({'status':503},b'') for u in s.jobs})
        for bad in [{'status':200,'error':'timeout'},{'error':'provider-deferred'}]:
            try:s.play(**{**args,'fixtures':{**args['fixtures'],first:(bad,b'')}})
            except ValueError:pass
            else:raise AssertionError('invalid input was used')
            assert not s.pending and s.db.execute('SELECT COUNT(*) FROM witness').fetchone()[0]==0
        a=s.play(**args)
        assert sum(host(u)==h and r.get('status')==503 for u,r in a['rows'].items())==3
        assert s.state['paused'][h]=='2026-12-26T20:26:00Z'
        args['parent']=s.head
    try:Series(tmp)
    except ValueError:pass
    else:raise AssertionError('silent substitution of policy')
    with Series(tmp,mode='fixed',policy=TRIAL) as s:
        args.update(number=2,at='2026-12-26T20:26:00Z')
        args['fixtures'][first]=({'status':429,'retryAfter':'3600'},b'')
        b=s.play(**args)
        assert s.state['paused'][h]=='2026-12-26T21:26:00Z'
        assert sum(host(u)==h and 'status' in r for u,r in b['rows'].items())==1
        assert not s.state['readable'] and not b['credit'] and not b['publication']
        s.recover(all_windows=True)
`],{timeout:90000,stdio:'pipe'});
});
