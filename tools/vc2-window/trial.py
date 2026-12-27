"""One synthetic checkpoint handoff and a separate bounded public access sample."""
import json
import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "scripts")]
import preflight
import maintenance_window as w

ZERO = '0' * 64
NAME = 'interruption'
PICKS = w.SAMPLE
FAKE = ({'status': 404, 'contentType': '', 'complete': False}, b'')
need = w.need

def interrupted(root):
    w.store(root)
    when = w.stamp()
    w.save(root / 'seed', when)
    _, urls = w.registry()
    def stop(i):
        if i == PICKS[4]:
            os._exit(75)  # genuine process exit after durable reservation
        return FAKE
    w.execute(root, NAME, ZERO, 'fixture', PICKS, w.empty_seed(urls, when),
              w.later(when, 3600), fixture=stop)
    raise ValueError('expected interruption')

def synthetic(ticket, timeline, urls):
    """Regenerate only fixed empty, synthetic replies. No external payload is imported."""
    need(len(timeline) == 5, 'count')
    tail = w.digest(ticket)
    last = ticket['opened']
    rows = []
    for n, (start, end) in enumerate(timeline):
        i = PICKS[n]
        need(last <= w.C['validate_time'](start) <= ticket['until'], 'intent time')
        intent = w.digest([tail, n, i, start])
        if n == 4:
            need(end is None, 'pending intent')
            value = body = tail = None
        else:
            need(start <= w.C['validate_time'](end), 'reply time')
            last = end
            body = b''
            row = dict(FAKE[0], at=end, url=urls[i], size=0, body=w.H(body))
            tail = w.sha_result(intent, row, body)
            value = w.encode(row)
        rows.append((NAME, n, i, start, intent, value, body, tail))
    return rows

def checkpoint(root, run, sha):
    _, urls = w.registry()
    with w.locked(root) as db:
        latest, windows = w.history(db, root)
        ticket, _, _ = windows[NAME]
        need(len(windows) == 1 and latest is None, 'unexpected close')
        saved, tail = w.journal(db, ticket, urls)
        need(len(saved) == 5 and tail is None, 'wrong interruption')
        rows = db.execute('select * from calls order by n').fetchall()
        times = [[r[3], json.loads(r[5])['at'] if r[5] else None] for r in rows]
        need(rows == synthetic(ticket, times, urls), 'unexpected replies')
        return dict(schema=1, synthetic=True, run=run, sha=sha, start=w.read(root/'seed'),
                    opened=ticket['opened'], times=times, contract=w.digest(ticket),
                    seals=[r[7] or r[4] for r in rows])

def resume(root, obj, run, sha):
    _, urls = w.registry()
    start = w.C['validate_time'](obj['start'])
    until = w.later(start, 3600)
    need(start <= w.C['validate_time'](obj['opened']) <= w.stamp() <= until, 'stale checkpoint')
    seed = w.empty_seed(urls, start)
    ticket = dict(name=NAME, parent=ZERO, mode='fixture', order=list(PICKS),
                  seed=w.put_seed(urls, seed), graph=w.GRAPH, documents=w.ORDER,
                  files=w.files(), until=until, opened=obj['opened'])
    need(w.digest(ticket) == obj['contract'], 'different inputs')
    rows = synthetic(ticket, obj['times'], urls)
    w.store(root)
    (root/NAME).mkdir()
    w.save(root/'seed', start)
    w.save(root/NAME/'ticket', ticket)
    with w.locked(root) as db, db:
        db.execute('insert into tickets(name,contract,seal) values(?,?,?)',
                   (NAME, w.encode(ticket), w.digest(ticket)))
        db.executemany('insert into calls values(?,?,?,?,?,?,?,?)', rows)
        for row in rows:
            w.save(root/NAME/('intent-'+str(row[1])), row[4])
    need(w.encode(checkpoint(root, run, sha)) == w.encode(obj), 'checkpoint mismatch')
    calls = []
    def remaining(i):
        calls.append(i)
        return FAKE
    args = root, NAME, ZERO, 'fixture', PICKS, seed, until
    v, head = w.execute(*args, fixture=remaining)
    need(calls == list(PICKS[5:]), 'repeated or lost dispatch')
    need((v, head) == w.execute(*args, fixture=remaining) and calls == list(PICKS[5:]), 'duplicate')
    table = w.read(root/NAME/'analysis/tables.json')['documents'][urls[PICKS[4]]]
    need(table['state'] == 'indeterminate' and table['at'] is None, 'unknown credited')
    need(v['summary']['attempted'] == 11 and v['summary']['indeterminate'] == 1, 'accounting')
    return dict(synthetic=True, retained=4, unknown=1, resumed=7, duplicateRequests=0,
                head=head, run=run, sha=sha, transfer=w.digest(obj))

def sample(root, proof, *, fixture=None):
    """Never read live sources from a replay. Emit fixed fields exclusively."""
    _, urls = w.registry()
    w.store(root)
    start = w.stamp()
    mode = 'trial' if fixture is None else 'fixture'
    args = root, 'sample', ZERO, mode, PICKS, w.empty_seed(urls, start), w.later(start, 360)
    v, head = w.execute(*args, fixture=fixture)
    need(w.execute(*args, fixture=fixture) == (v, head), 'duplicate sample')
    folder = root/'sample'/'analysis'
    observations = w.read(folder/'observations.json')
    results = []
    allowed = {'received','redirect','denied','incomplete','unavailable','unverified','invalid','unreachable','rate-limited'}
    with w.locked(root) as db:
        ticket, _, _ = w.history(db, root)[1]['sample']
        saved, _ = w.journal(db, ticket, urls)
    for i in PICKS:
        row, raw = saved[i]
        vals = [x for x in observations if x['url'].partition('#')[0] == urls[i]]
        states = [x['outcome'] if x['outcome'] in allowed else 'other' for x in vals]
        code = row.get('status', 0)
        ok = code == 200 and bool(raw) and bool(states) and set(states) == {'received'}
        if i == 28:
            ok = states == ['redirect'] and row.get('verifiedTarget') == urls[101]
        if i == 51:
            packages = vals[0].get('packages', []) if vals else []
            ok = ok and len(packages) == 2 and all(
                x['matched'] == 6 and not x['conflictingBuild'] and not x['accepted'] for x in packages)
        if i in (60, 71):
            # Known incomplete evidence must stay held. A new complete listing needs review.
            ok = code == 200 and bool(raw) and states == ['incomplete']
        results.append(dict(index=i, status=code, category=row.get('error'),
                            state=states, expected=bool(ok)))
    need(v['summary']['reserved']==12 and v['summary']['attempted']<=12, 'budget')
    return dict(recovery=proof, mode=mode, asOf=v['asOf'], sample=results, head=head,
                accounting=v['summary'], allExpected=all(x['expected'] for x in results),
                editorialApprovals=0, qualified=False)

def main(step):
    env = os.environ
    head = preflight.identity(env)
    preflight.verify_tree(head, False)
    run = env['GITHUB_RUN_ID']
    need(step in (('interrupt','seal') if env['GITHUB_JOB']=='checkpoint' else ('resume','sample')), 'job')
    temp = Path(env['RUNNER_TEMP'])/('vc2-window-'+run)
    public = Path('public')
    path = public/'checkpoint.json'
    if step == 'interrupt':
        interrupted(temp/'first')
    if step == 'seal':
        receipt = checkpoint(temp/'first', run, head)
        public.mkdir()
        w.save(path, receipt)
        with open(env['GITHUB_OUTPUT'], 'a') as f:
            print('seal='+w.H(path.read_bytes()), file=f)
        return
    preflight.receipt('checkpoint', env)
    obj = w.read(path)
    need(w.digest(obj) == env['CHECKPOINT_SHA256'], 'handoff')
    if step == 'resume':
        proof = resume(temp/'second', obj, run, head)
        w.save(temp/'resumed', proof)
        return
    proof = w.read(temp/'resumed')
    with w.locked(temp/'second') as db:
        latest, _ = w.history(db, temp/'second')
    need(proof == dict(synthetic=True, retained=4, unknown=1, resumed=7, duplicateRequests=0,
                       head=latest, run=run, sha=head, transfer=w.digest(obj)), 'missing recovery')
    try:
        result = sample(temp/'live', proof)
    except Exception:
        w.save(public/'result.json', dict(recovery=proof, complete=False, qualified=False))
        raise
    w.save(public/'result.json', result)
    need(result['allExpected'], 'partial result')

if __name__=='__main__':
    os.umask(0o077)
    try:
        step, = sys.argv[1:]
        with open(os.devnull, 'w') as null:
            os.dup2(null.fileno(), 2)
            main(step)
    except BaseException:
        print('Trial incomplete. Inspect validated receipts if available.')
        sys.exit(1)
