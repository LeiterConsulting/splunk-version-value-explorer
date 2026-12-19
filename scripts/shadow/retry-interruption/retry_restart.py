#!/usr/bin/env python3
"""VersionCompass shadow only: controlled HTTP + terminated retry worker."""
import email.utils, hashlib, http.client, http.server, json, math, pathlib
import re, sqlite3, subprocess, sys, tempfile, threading, time
from datetime import datetime, timezone

LIMIT = 512 * 1024
BODY = b'{"claim":"fixture only","padding":"' + b'x' * 256_000 + b'"}'
def sha(b): return hashlib.sha256(b).hexdigest()
def now(): return time.time()
def utc(t): return datetime.fromtimestamp(t, timezone.utc).isoformat()
def mark(x): print(json.dumps(x), flush=True)
def not_before(raw, seen, minimum):
    raw = raw.strip()
    if re.fullmatch('[0-9]+', raw):
        try: target = seen + int(raw)
        except (ValueError, OverflowError): return None
    else:
        try:
            parsed = email.utils.parsedate_to_datetime(raw)
            if parsed.tzinfo is None: parsed = parsed.replace(tzinfo=timezone.utc)
            if parsed.utcoffset().total_seconds() != 0: return None
            target = parsed.timestamp()
        except (TypeError, ValueError, OverflowError, OSError): return None
    return max(seen + minimum, target) if math.isfinite(target) else None

def db(path):
    conn = sqlite3.connect(path, timeout=1)
    conn.execute('PRAGMA synchronous=FULL')
    return conn

def classify(conn, key, cutoff):
    row = conn.execute('SELECT body, digest, recorded FROM retry WHERE id=?', (key,)).fetchone()
    if row is None: return 'unclaimed'
    body, digest, recorded = row
    if (body is None) != (digest is None) or (recorded is not None and body is None): return 'corrupt'
    if body is not None and sha(body) != digest: return 'corrupt'
    if recorded is not None and recorded < cutoff: return 'durable-recovered'
    return 'uncertain-pending' if now() < cutoff else 'uncertain-deferred'

def worker(dbfile, key, port, route, earliest, cutoff, reserve):
    conn = db(dbfile)
    existing = classify(conn, key, cutoff)
    if existing != 'unclaimed':
        mark({'state': existing}); return
    conn.execute('BEGIN IMMEDIATE')
    t = now()
    if not earliest <= t < cutoff - reserve:
        conn.rollback()
        mark({'state': 'wait' if t < earliest else 'no-reserve'}); return
    inserted = conn.execute('INSERT OR IGNORE INTO retry(id) VALUES (?)', (key,)).rowcount
    conn.commit()
    if not inserted:
        mark({'state': classify(conn,key,cutoff)}); return
    if not now() < cutoff - reserve:
        mark({'state': 'claimed-no-dispatch'}); return
    start = time.monotonic()
    c = http.client.HTTPConnection('127.0.0.1', port, timeout=max(.01,cutoff-now()))
    try:
        c.request('GET', route)
        response = c.getresponse()
        payload = response.read(LIMIT + 1)
        if response.status != 200 or len(payload) > LIMIT or json.loads(payload)['claim'] != 'fixture only':
            mark({'state': 'invalid-body'}); return
    except (TimeoutError, ValueError, KeyError, http.client.HTTPException) as e:
        mark({'state': 'transport-or-body-failure', 'type': type(e).__name__}); return
    finally: c.close()
    digest = sha(payload)
    conn.execute('UPDATE retry SET body=?, digest=? WHERE id=?', (payload,digest,key))
    conn.commit()
    persisted = now()
    elapsed = (time.monotonic() - start) * 1000
    # Seal only if the body fsync was observed to finish before cutoff. An
    # interruption before the seal is conservative: retain bytes, no credit.
    if persisted < cutoff:
        conn.execute('UPDATE retry SET recorded=? WHERE id=?', (persisted,key))
        conn.commit()
    mark({'state': 'sealed' if persisted < cutoff else 'late-body-held', 'digest':digest,
          'fetch_validation_body_fsync_ms':round(elapsed,3),
          'through_seal_ms':round((time.monotonic()-start)*1000,3), 'recorded_utc':utc(persisted)})
    if route == '/recover': time.sleep(8) # force owner termination before acknowledgment

def run(root, export=None):
    exposed = {}
    counts, events, arrived = {}, {}, threading.Event()
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self,*ignored): pass
        def do_GET(self):
            n = counts[self.path] = counts.get(self.path,0)+1
            events.setdefault(self.path, []).append(now())
            if self.path == '/pricing':
                self.send_response(403); self.end_headers(); return
            if n == 1:
                status = 429 if self.path == '/crash' else 503
                header = '1' if self.path == '/crash' else email.utils.formatdate(math.ceil(now()+1),usegmt=True)
                self.send_response(status); self.send_header('Retry-After',header); self.end_headers(); return
            if self.path == '/crash':
                arrived.set(); time.sleep(4)
            else: time.sleep(.075)
            try:
                self.send_response(200); self.send_header('Content-Length',str(len(BODY))); self.end_headers()
                self.wfile.write(BODY)
            except (BrokenPipeError,ConnectionResetError): pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    port = server.server_address[1]
    fp = str(root / 'fixture.sqlite')
    outputs = {}
    with db(fp) as conn:
        conn.execute('CREATE TABLE retry (id TEXT PRIMARY KEY, body BLOB, digest TEXT, recorded REAL)')
    def first(route):
        c = http.client.HTTPConnection('127.0.0.1',port,timeout=2)
        try:
            c.request('GET',route); r=c.getresponse()
            v=(r.status,r.getheader('Retry-After'),now()); r.read(); return v
        finally: c.close()
    def launch(key, route, earliest, cutoff, reserve=.2):
        return subprocess.Popen([sys.executable,__file__,'worker',fp,key,str(port),route,
          str(earliest),str(cutoff),str(reserve)], stdout=subprocess.PIPE, text=True)
    def result(p):
        stdout, _ = p.communicate(timeout=5)
        assert p.returncode == 0, p.returncode
        return json.loads(stdout)
    def kill(p):
        p.kill(); assert p.wait(timeout=2)==-9
    assert not_before('1.5',now(),0) is None
    assert not_before('bogus',now(),0) is None
    for route, status, key in [('/crash',429,'run1|exactStart1|scoped-a'),('/recover',503,'run1|exactStart1|scoped-b')]:
        got, h, seen = first(route); assert got == status
        earliest = not_before(h,seen,.1)
        cutoff = earliest + (1.2 if route == '/crash' else 5)
        assert result(launch(key,route,earliest,cutoff))['state']=='wait'
        assert counts[route]==1
        time.sleep(max(0,earliest-now())+.015)
        p = launch(key,route,earliest,cutoff)
        duplicate_worker = launch(key,route,earliest,cutoff)
        # Only one process is allowed to claim. The first process normally wins,
        # but the competing worker can win too; identify the loser by output/exit.
        if route == '/crash':
            assert arrived.wait(timeout=2)
            deadline = now()+.5
            while p.poll() is None and duplicate_worker.poll() is None and now()<deadline:
                time.sleep(.01)
            loser, winner = (p,duplicate_worker) if p.poll() is not None else (duplicate_worker,p)
            assert result(loser)['state']=='uncertain-pending'
            kill(winner)
            assert result(launch(key,route,earliest,cutoff))['state']=='uncertain-pending'
            time.sleep(max(0,cutoff-now())+.015)
            assert result(launch(key,route,earliest,cutoff))['state']=='uncertain-deferred'
            outputs[route] = {'initial':status,'retry_after':h,'fixture_requests':counts[route],
              'outcome':'killed after fixture received retry, no second retry; deferred at cutoff'}
        else:
            # The winning worker sleeps after storing; the loser exits.
            deadline = now()+2
            while p.poll() is None and duplicate_worker.poll() is None and now()<deadline:
                time.sleep(.01)
            loser, winner = (p,duplicate_worker) if p.poll() is not None else (duplicate_worker,p)
            assert result(loser)['state'] in {'uncertain-pending','durable-recovered'}
            sealed = json.loads(winner.stdout.readline())
            assert sealed['state']=='sealed' and sealed['digest']==sha(BODY)
            kill(winner)
            assert result(launch(key,route,earliest,cutoff))['state']=='durable-recovered'
            with db(fp) as conn:
                saved = conn.execute('SELECT body FROM retry WHERE id=?',(key,)).fetchone()[0]
                assert saved == BODY
                if export:
                    export.mkdir(parents=True, exist_ok=True)
                    with sqlite3.connect(export / 'checkpoint.sqlite') as snap: conn.backup(snap)
                conn.execute('UPDATE retry SET body=? WHERE id=?',(b'changed',key))
            assert result(launch(key,route,earliest,cutoff))['state']=='corrupt'
            outputs[route] = {'initial':status,'retry_after':h,'fixture_requests':counts[route],**sealed,
              'outcome':'killed after durable save; clean worker recovered exact bytes; tampering refused'}
        exposed[route] = {'key':key, 'earliest':earliest, 'cutoff':cutoff}
        assert len(events[route])==2 and earliest <= events[route][1] < cutoff
        outputs[route]['retry_observed_utc']=utc(events[route][1])
        outputs[route]['not_before_utc']=utc(earliest)
    assert result(launch('new|start|a','/crash',now()-1,now()+.08))['state']=='no-reserve'
    assert counts['/crash']==2
    assert first('/pricing')[0]==403 and counts['/pricing']==1
    outputs['/pricing']={'fixture_requests':1,'status':403,'retried':False,'note':'fixture only; original upstream 403 unchanged'}
    server.shutdown()
    if export:
        import os, socket
        values = {'exact_hosted_attempt':os.environ.get('GITHUB_RUN_ID','local') + '/' +
                  os.environ.get('GITHUB_RUN_ATTEMPT','1'),
                  'first_worker':socket.gethostname(), 'source_evidence':False,
                  'sha256':sha((export/'checkpoint.sqlite').read_bytes()), 'scopes':exposed,
                  'controlled_cases':outputs}
        (export/'manifest.json').write_text(json.dumps(values,sort_keys=True)+'\n')
    mark({'observed_utc':utc(now()),'controlled_cases':outputs,'publication_allowed':False})

if __name__=='__main__':
    if sys.argv[1:2]==['worker']:
        _,_,f,k,p,r,e,c,s=sys.argv
        worker(f,k,int(p),r,float(e),float(c),float(s))
    else:
        with tempfile.TemporaryDirectory(prefix='vc-retry-test-') as root: run(pathlib.Path(root), pathlib.Path(sys.argv[1]) if len(sys.argv)==2 else None)

