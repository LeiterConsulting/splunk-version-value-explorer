#!/usr/bin/env python3
"""Shadow only: an immutable retry claim outlives a failed dispatch job."""
import datetime, hashlib, http.client, http.server, json, os, signal, sys, threading, time
from pathlib import Path

MODE, ROOT = sys.argv[1], Path(sys.argv[2])
RUN = os.environ['GITHUB_RUN_ID']
ATTEMPT = os.environ['GITHUB_RUN_ATTEMPT']
COMMIT = os.environ['GITHUB_SHA']
JOB = os.environ['GITHUB_JOB']
def stamp(t): return datetime.datetime.fromtimestamp(t, datetime.timezone.utc).isoformat()
def emit(obj): print(json.dumps(obj,sort_keys=True), flush=True)
def sha(data): return hashlib.sha256(data).hexdigest()
def need(cond, why):
    if not cond: raise RuntimeError(why)
def claim():
    body=(ROOT/'claim.json').read_bytes()
    x=json.loads(body)
    need(sha(body)==(ROOT/'claim.sha256').read_text().strip(),'claim digest differs')
    need(x['schema']==1 and x['run']==RUN and x['attempt']==ATTEMPT and x['commit']==COMMIT,'wrong attempt or source')
    need(x['dispatch_job']=='loss' and x['scope']=='fixture.retry' and x['state']=='reserved-before-dispatch','wrong owner or scope')
    need(x['original_status']==429 and x['fixture_only'] is True,'retry eligibility unknown')
    need(0<x['cutoff']-x['created']<=60 and x['created']<=time.time(),'invalid time boundary')
    need(x['not_before']==x['created']+1,'invalid not-before')
    return x, sha(body)
def guard(x, job, observed):
    return job==x['dispatch_job'] and x['not_before']<=observed<x['cutoff']-2
def verdict(x, observed):
    return 'uncertain-deferred' if observed>=x['cutoff'] else 'uncertain-pending'

if MODE=='prepare':
    need(JOB=='loss' and ATTEMPT=='1','not the original owner')
    # Controlled 429/delay-seconds; prior hosted test covered real fixture headers.
    t=time.time()
    x={'schema':1,'run':RUN,'attempt':ATTEMPT,'commit':COMMIT,'dispatch_job':'loss',
       'scope':'fixture.retry','created':t,'not_before':t+1,'cutoff':t+30,
       'state':'reserved-before-dispatch','original_status':429,'fixture_only':True}
    ROOT.mkdir(parents=True,exist_ok=True)
    body=(json.dumps(x,sort_keys=True)+'\n').encode()
    with (ROOT/'claim.json').open('xb') as f: f.write(body)
    with (ROOT/'claim.sha256').open('x') as f: f.write(sha(body)+'\n')
    emit({'claim_created':stamp(t),'claim_sha256':sha(body),'cutoff':stamp(x['cutoff'])})
elif MODE=='dispatch':
    x,digest=claim()
    need(ATTEMPT=='1' and JOB=='loss','replacement cannot dispatch')
    time.sleep(max(0,x['not_before']-time.time()))
    need(guard(x, JOB, time.time()),'no time for dispatch')
    calls=[]
    received=threading.Event()
    class Fixture(http.server.BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_GET(self):
            calls.append(time.time())
            emit({'controlled_fixture_retry_received':stamp(calls[-1]),'count':len(calls),'claim_sha256':digest})
            received.set()
            time.sleep(40)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Fixture)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    def send():
        c=http.client.HTTPConnection('127.0.0.1',server.server_address[1],timeout=25)
        c.request('GET','/retry')
        c.getresponse()
    threading.Thread(target=send,daemon=True).start()
    need(received.wait(timeout=1) and len(calls)==1,'retry not delivered')
    # Abrupt process loss after fixture receives request; no response or result upload.
    os.kill(os.getpid(),signal.SIGKILL)
elif MODE=='recover':
    x,digest=claim()
    t=time.time()
    need(JOB=='recover' and ATTEMPT=='1','wrong recovery job')
    need(not guard(x,JOB,x['not_before']+.01),'recovery may not dispatch')
    need(not guard(x,'loss',x['not_before']-.01),'too early accepted')
    need(not guard(x,'loss',x['cutoff']-1),'cutoff reserve ignored')
    need(verdict(x,x['cutoff']-.01)=='uncertain-pending','premature deferral')
    need(verdict(x,x['cutoff'])=='uncertain-deferred','late claim not deferred')
    emit({'observed_utc':stamp(t),'run':RUN,'attempt':ATTEMPT,'claim_sha256':digest,
        'scope':x['scope'],'scope_disposition':verdict(x,t),'cutoff_utc':stamp(x['cutoff']),
        'unaffected_scope_disposition':'unchanged','recovery_requests_sent':0,'publication_allowed':False})
else:
    raise RuntimeError('bad mode')
