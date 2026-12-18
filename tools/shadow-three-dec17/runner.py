import hashlib, json, os, re, subprocess as sp, sys, time
from datetime import datetime, timezone
from pathlib import Path
from three import check, source_map, packet, jsond

BASE='62a353a5c0f61e5cb5e72138f09f91685a526c5e'
P=Path('shadow-evidence')
def now(): return datetime.now(timezone.utc).isoformat(timespec='microseconds').replace('+00:00','Z')
def sha(b): return hashlib.sha256(b).hexdigest()
def encode(obj): return (json.dumps(obj,sort_keys=True,separators=(',',':'))+'\n').encode()
def store(path,obj):
    data=encode(obj)
    with path.open('xb') as f: f.write(data)
    return sha(data)
def output(k,v):
    assert re.fullmatch(r'[a-f0-9]{64}',v)
    with open(os.environ['GITHUB_OUTPUT'],'a') as f: print(k+'='+v,file=f)
def identity():
    return {k:os.environ[k] for k in ['GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT','GITHUB_SHA']}
def read_verified(path,wanted):
    raw=path.read_bytes()
    if sha(raw)!=wanted: raise ValueError('artifact digest mismatch')
    a=json.loads(raw)
    if a['attempt']!=identity() or a['base']!=BASE: raise ValueError('run or base mismatch')
    return a
def capture(files, archive):
    archive.mkdir()
    t0=time.monotonic()
    result={}
    for file,url in files.items():
        for i in range(2):
            if time.monotonic()-t0>75:
                result[file]={'state':'unavailable','reason':'capture cutoff','observedAt':now()};break
            p=sp.run(['curl','--proto','=https','--connect-timeout','4','--max-time','10','--max-filesize','1500000','--silent','--show-error','--write-out','\n%{http_code}\t%{url_effective}',url],capture_output=True,timeout=12)
            when=now()
            body,_,tail=p.stdout.rpartition(b'\n')
            m=tail.decode('ascii','replace').split('\t',1)
            code=m[0] if len(m)==2 else '000'
            if p.returncode or code!='200' or m[1]!=url:
                retry=p.returncode in (5,6,7,28,52,56) or code in ('429','500','502','503','504')
                if i==0 and retry: time.sleep(1);continue
                result[file]={'state':'unavailable','reason':'transport-or-location','http':code,'exit':p.returncode,'observedAt':when}
                break
            (archive/(file+'.html')).write_bytes(body)
            try:
                facts=check(file,body,url,when)
                result[file]={'state':'checked','observedAt':when,'sha256':sha(body),'facts':facts}
            except ValueError:
                result[file]={'state':'held','reason':'header-or-claim-mismatch','observedAt':when,'sha256':sha(body)}
            break
    return result
def load_inputs():
    return source_map(jsond('content/automation-coverage.json'),jsond('tools/export-verification/owner-questions.json'),jsond('content/datasets/guidance.json'))
def verify_repo():
    if os.environ.get('SHADOW_FIXTURE')=='1':
        assert os.environ.get('GITHUB_ACTIONS')!='true'
        return
    assert os.environ['GITHUB_REF']=='refs/heads/shadow/versioncompass-one-cycle-dec18'
    assert sp.check_output(['git','rev-parse','HEAD^'],text=True).strip()==BASE
    assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==identity()['GITHUB_SHA']
def main(stage):
    verify_repo()
    d={'schema':1,'base':BASE,'attempt':identity(),'startedAt':now(),'reviewCredit':0,'publicationAllowed':False}
    if stage=='collect':
        P.mkdir(); d['sources']=capture(load_inputs(),P/'collector-inputs');d['finishedAt']=now()
        output('digest',store(P/'capture.json',d)); print('COLLECT',json.dumps(d))
        return
    r=read_verified(P/'capture.json',os.environ['CAPTURE_SHA'])
    d['captureSha256']=os.environ['CAPTURE_SHA']
    if stage=='process':
        d['rows']=packet(r['sources']);d['finishedAt']=now()
        output('digest',store(P/'process.json',d));print('PROCESS',json.dumps(d));return
    p=read_verified(P/'process.json',os.environ['PROCESS_SHA'])
    assert p['rows']==packet(r['sources']) and p['captureSha256']==d['captureSha256']
    d['processSha256']=os.environ['PROCESS_SHA']
    if stage=='audit':
        independent=capture(load_inputs(),P/'auditor-inputs')
        verified={f:x for f,x in r['sources'].items() if x['state']=='checked' and independent[f]['state']=='checked' and independent[f]['facts']==x['facts']}
        d.update(independent=independent,rows=packet(verified));d['finishedAt']=now()
        output('digest',store(P/'audit.json',d));print('AUDIT',json.dumps(d));return
    if stage=='admission':
        a=read_verified(P/'audit.json',os.environ['AUDIT_SHA'])
        assert (a['processSha256'],a['captureSha256'])==(d['processSha256'],d['captureSha256'])
        d['auditSha256']=os.environ['AUDIT_SHA']
        d['rows']=a['rows'];d['finishedAt']=now()
        d['verdict']='scoped-three-owner-corroboration' if all(x['state']=='ready-for-shadow-audit' for x in d['rows']) else 'partial-audit-held'
        d['remaining']=['full scope evidence','current reader proof','signed export']
        output('digest',store(P/'admission.json',d));print('FINAL_SHADOW',json.dumps(d));return
    raise ValueError('unknown stage')
if __name__=='__main__': main(sys.argv[1])

