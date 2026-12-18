"""Link the exact source and reader receipts. Never grants review or authority."""
from datetime import datetime,timedelta
from pathlib import Path
import json, os, re, subprocess
from runner import BASE, identity, now, sha, store, verify_repo

BINDINGS={
 'release-guide.cloud':('version-release-watch','cloud-107'),
 'es-editions.workflows':('es-editions-watch','editions-88-investigation-aggregation'),
 'ai.regional-platform':('csp-fedramp-watch','ai-high'),
 'cloud-environment.fedramp':('csp-fedramp-watch','cloud-fedramp-high'),
}
HEX=re.compile('[0-9a-f]{64}\\Z')
def expected(ok,reason):
    if not ok: raise ValueError(reason)
def stamp(value):
    expected(isinstance(value,str) and value.endswith('Z'),'not-utc')
    return datetime.fromisoformat(value)
def parse(path, digest):
    raw=path.read_bytes()
    expected(bool(HEX.fullmatch(digest)) and sha(raw)==digest,'digest')
    return json.loads(raw)
def bind(admission,reader,attempt,current,verify_member):
    expected(admission['schema']==1 and admission['base']==BASE
             and admission['attempt']==attempt,'source-attempt')
    expected(reader['schemaVersion']==1 and reader['mode']=='shadow'
             and (reader['commit'],reader['runId'],reader['attempt'])==
             (attempt['GITHUB_SHA'],attempt['GITHUB_RUN_ID'],attempt['GITHUB_RUN_ATTEMPT']),'reader-attempt')
    for packet in [admission,reader]:
        expected(packet['publicationAllowed'] is False and type(packet['reviewCredit']) is int
                 and packet['reviewCredit']==0,'shadow-policy')
    opened,source_end=stamp(admission['startedAt']),stamp(admission['finishedAt'])
    observed=stamp(current)
    expected(opened<=source_end<=observed<=opened+timedelta(minutes=20),'cycle-window')
    scopes={x['scope']:x for x in admission['rows']}
    expected(len(scopes)==len(admission['rows']) and scopes.keys()==BINDINGS.keys(),'scope-roster')
    readers={x['id']:x for x in reader['cases']}
    expected(len(reader['cases'])==len(readers) and readers.keys()<={r for _,r in BINDINGS.values()},'reader-roster')
    failures={x['id']:x for x in reader.get('failures',[])}
    expected(not readers.keys()&failures.keys() and failures.keys()<={r for _,r in BINDINGS.values()},'reader-failure-roster')
    for f in failures.values(): expected(source_end<=stamp(f['observedAt'])<=observed,'reader-failure-clock')
    rows=[]
    for scope,(owner,route) in BINDINGS.items():
        s=scopes[scope];p=readers.get(route)
        expected(s['owner']==owner and s['productionAllowed'] is False and s['reviewCredit']==0,'scope-owner')
        if p:
            expected(source_end<=stamp(p['observedAt'])<=observed,'reader-clock')
            expected(set(p['files'])=={route+'.html',route+'.pdf'},'reader-file-set')
            for name,digest in p['files'].items(): verify_member(name,digest)
        source_ok=s['state']=='ready-for-shadow-audit'
        reader_ok=p and all(p[k] is True for k in ['screen','offline','pdf'])
        if route.startswith('editions') and p: reader_ok=reader_ok and p['wrongEditionRejected'] is True
        reason='joined' if source_ok and reader_ok else 'source-not-ready' if not source_ok else 'reader-held:'+failures[route]['stage'] if route in failures else 'reader-not-ready'
        rows.append({'scope':scope,'owner':owner,'route':route,'state':'ready-in-shadow' if reason=='joined' else 'deferred',
                     'reason':reason,'nextCheck':None if reason=='joined' else 'next-qualified-cycle'})
    return {'schema':1,'attempt':attempt,'base':BASE,'observedAt':current,'rows':rows,'verdict':'scoped-proof-only',
            'remaining':['full primary section coverage','independent shadow signature'],
            'publicationAllowed':False,'reviewCredit':0}
def main():
    verify_repo()
    p=Path('shadow-evidence')
    r=Path('scoped-reader-output')
    source_sha=os.environ['SOURCE_ADMISSION_SHA']
    reader_sha=os.environ['READER_RECEIPT_SHA']
    a=parse(p/'admission.json',source_sha)
    c=parse(p/'capture.json',a['captureSha256'])
    pr=parse(p/'process.json',a['processSha256'])
    au=parse(p/'audit.json',a['auditSha256'])
    for receipt in [c,pr,au]:
        expected(receipt['attempt']==identity() and receipt['base']==BASE,'source-chain')
    expected(au['rows']==a['rows'] and au['captureSha256']==a['captureSha256']
             and au['processSha256']==a['processSha256'] and pr['captureSha256']==a['captureSha256'],'source-chain')
    for dirname, observations in [('collector-inputs',c['sources']),('auditor-inputs',au['independent'])]:
        for name, seen in observations.items():
            if 'sha256' not in seen: continue
            expected(re.fullmatch('[A-Za-z0-9]+',name) is not None,'source-name')
            expected(sha((p/dirname/(name+'.html')).read_bytes())==seen['sha256'],'source-member-digest')
    b=parse(r/'receipt.json',reader_sha)
    def member(name,digest):
        expected(bool(HEX.fullmatch(digest)) and sha((r/name).read_bytes())==digest,'reader-member-digest')
    result=bind(a,b,identity(),now(),member)
    result['tree']=subprocess.check_output(['git','rev-parse','HEAD^{tree}'],text=True).strip()
    result['sourceAdmissionSha256']=source_sha
    result['readerReceiptSha256']=reader_sha
    store(p/'combined-cycle.json',result)
    print(json.dumps(result,sort_keys=True))
if __name__=='__main__': main()
