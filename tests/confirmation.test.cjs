'use strict';
const test = require('node:test');
const {execFileSync} = require('node:child_process');

test('one optional in-budget confirmation survives reorder, loss and explicit stops', () => {
  execFileSync('python3', ['-I', '-B', '-c', String.raw`
import sys, tempfile, json
from pathlib import Path
from hashlib import sha256
sys.path.insert(0,str(Path('scripts').resolve()))
from recovery_series import Series, CONFIRM, TRIAL, START, HELP, engine, ordered, lanes, host, family, references

at='2026-12-26T20:21:00Z'
graph=engine['inventory']()
jobs=list(engine['plan'](graph))
queue=ordered(jobs,lanes(graph),dict(last={},seen={},served={},seed=[]),'balanced',at)
helpq=[u for u in queue if host(u)==HELP]
groups={family(u) for u in helpq[:3]}
# Keep the same two synthetic references when a new daily document
# moves the eligible, unrelated reference one slot later in the queue.
def ref(key):
    [url]={s['url'] for c in graph['claims'] for s in c['sources'] if s['id']==key}
    return url
same,target=ref('exactUF'),ref('aiEsDetectionTask88')
assert 5<helpq.index(same)<helpq.index(target)
through_target=helpq.index(target)+1
assert family(same) in groups and family(target) not in groups
body=b'<html><main>Offline diagnostic fixture</main></html>'
known={u:sha256(body).hexdigest() for u in (same,target)}
ok=({'status':200,'complete':True,'contentType':'text/html'},body)
closed='2026-12-26T20:26:00Z'

# A document with multiple enrolled locations needs all their prior successes.
urls={s['url'] for c in graph['claims'] for s in c['sources']+c['alternatives']}
urls.update(r['checked'] for r in graph['locations'])
parts={v for v in urls if '#' in v}
assert parts
for u in parts:
    page=u.partition('#')[0]
    group={v:known[target] for v in urls if v.partition('#')[0]==page}
    assert page in references(graph,group)
    del group[u]
    assert page not in references(graph,group)

def play(*,policy=CONFIRM,budget=through_target,reply=ok,cuts=(),third=None):
    calls=[]
    stages=list(cuts)
    def hook(stage,u):
        if stage=='reserved':
            assert u not in calls
            calls.append(u)
        if stages and (stage,u)==stages[0]:
            stages.pop(0)
            raise InterruptedError('injected cut')
    fixtures={u:({'status':503},b'') for u in jobs}
    fixtures[target]=reply
    if third:
        fixtures[helpq[2]]=third
    opts=dict(number=1,parent=START,at=at,fixtures=fixtures,
              budgets={host(u):budget if host(u)==HELP else 0 for u in jobs})
    with tempfile.TemporaryDirectory() as d:
        while True:
            with Series(d,policy=policy,known=known) as series:
                try:r=series.play(**opts,hook=hook)
                except InterruptedError:continue
                assert not stages and r['simulation'] and not r['publication'] and not r['credit']
                assert r['ticket']['order']==queue and set(r['rows'])==set(jobs)
                assert len(calls)<=budget and set(calls)<=set(helpq[:budget])
                assert sum(bool(x.get('confirmation')) for x in r['rows'].values())<=1
                series.recover(all_windows=True)
                packets=json.loads((r['folder']/'packets.json').read_bytes())
                assert len(packets['held'])==101 and not packets['prepared'] and not packets['reviewCredit']
                return calls,r['rows'][target],series.state['paused'].get(HELP),r['seal']

control=play()
assert control[0]==helpq[:3]+[target]+helpq[3:6] and control[1]['confirmation']
assert control[2]==closed and not control[1].get('stop')
assert play(cuts=[('committed',helpq[2]),('committed',target),('sealed',None)])==control
for stage in ('reserved','returned'):
    calls,row,pause,_=play(cuts=[(stage,target)])
    assert calls==helpq[:3]+[target] and row['indeterminate'] and row['confirmation'] and pause=='review'
for parameters in (dict(budget=through_target-1),dict(policy=TRIAL),dict(third=({'status':503,'retryAfter':'600'},b''))):
    calls,row,pause,_=play(**parameters)
    assert calls==helpq[:3] and not row.get('confirmation')
    assert pause==('2026-12-26T20:31:00Z' if 'third' in parameters else closed)
for reply,expected in [
    ((ok[0],body.replace(b'Offline',b'Changed')),closed),
    (({'status':403},b''),'review'),
    (({'status':429},b''),'review'),
    (({**ok[0],'retryAfter':'900'},body),'2026-12-26T20:36:00Z')]:
    calls,row,pause,_=play(reply=reply)
    assert calls==helpq[:3]+[target] and row['confirmation'] and pause==expected
`], {timeout: 150000, stdio: 'pipe'});
});
