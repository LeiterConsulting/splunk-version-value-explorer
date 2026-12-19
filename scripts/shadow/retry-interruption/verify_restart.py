import contextlib, io, json, os, socket, sys
from pathlib import Path
from retry_restart import classify, db, sha, BODY, worker, now, utc, http

folder = Path(sys.argv[1])
m = json.loads((folder/'manifest.json').read_bytes())
attempt = os.environ.get('GITHUB_RUN_ID','local') + '/' + os.environ.get('GITHUB_RUN_ATTEMPT','1')
assert m['exact_hosted_attempt'] == attempt and m['source_evidence'] is False
if attempt != 'local/1': assert m['first_worker'] != socket.gethostname()
checkpoint = folder/'checkpoint.sqlite'
assert sha(checkpoint.read_bytes()) == m['sha256']
assert set(m['scopes']) == {'/crash','/recover'}
def no_request(*a,**k): raise AssertionError('recovery tried to request again')
http.client.HTTPConnection = no_request
report = {}
for path, meta in m['scopes'].items():
    key = meta['key']
    expected = 'durable-recovered' if path == '/recover' else 'uncertain-deferred'
    collector = io.StringIO()
    with contextlib.redirect_stdout(collector):
        worker(str(checkpoint), key, 1, path, meta['earliest'], meta['cutoff'], .2)
    observed = json.loads(collector.getvalue())['state']
    assert observed == expected, observed
    scope = m['controlled_cases'][path]
    assert scope['fixture_requests'] == 2
    if expected == 'durable-recovered':
        body, digest, seal = db(checkpoint).execute(
            'SELECT body,digest,recorded FROM retry WHERE id=?',(key,)).fetchone()
        assert body == BODY and digest == sha(body) and seal < meta['cutoff']
    assert classify(db(checkpoint), key.replace('exactStart1','otherStart'), meta['cutoff']) == 'unclaimed'
    report[path] = {'restored':observed, 'original_fixture_requests':2, 'recovery_dispatched':0}
assert sha(checkpoint.read_bytes()) == m['sha256']
print(json.dumps({'recorded_at_utc':utc(now()), 'attempt':attempt, 'archive_db_sha256':m['sha256'],
 'different_worker':m['first_worker']!=socket.gethostname(), 'outcomes':report,
 'publication_allowed':False},sort_keys=True))
