"""Verify scoped source and reader proof from one hosted shadow run; never admit release."""
import hashlib,json,os,re,sys
from datetime import datetime
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'shadow-three-dec17'))
from three import GROUPS,check,source_map

ROOT=Path('captured')
READER=Path('scoped-reader-output')
ROUTES=['cloud-107','editions-88-investigation-aggregation','ai-high']
SHA=re.compile('[a-f0-9]{64}')
def parse(p): return json.loads(p.read_bytes())
def digest(b): return hashlib.sha256(b).hexdigest()
def need(ok,why):
    if not ok: raise ValueError(why)
def instant(s):
    need(bool(re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z',s)),'invalid UTC time')
    return datetime.fromisoformat(s)
def join(checkpoint,control,replay,reader,env,rows,body,artifact):
    attempt=checkpoint['attempt']
    need(attempt==control['attempt']==replay['attempt'],'different collection attempt')
    keys=('commit','runId','runAttempt')
    identity=tuple(env[k] for k in ('GITHUB_SHA','GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT'))
    need(tuple(attempt[k] for k in keys)==('de97f983d8b214a13bb02eef68d96f251a19f85a','50439035795','1') and
         attempt['startedAt']=='2026-12-19T03:41:52.327Z','exact original capture')
    need(tuple(reader[k] for k in ('commit','runId','attempt'))==identity
         and reader['runId']!=attempt['runId'],'independent reader run identity')
    need(digest(json.dumps(checkpoint,separators=(',',':'),ensure_ascii=False).encode())==
         env['COLLECTOR_DIGEST']==control['digest'],'checkpoint digest')
    need(checkpoint['planDigest']==replay['planDigest'] and replay['cutoff']==control['cutoff'] and instant(replay['observedAt'])>=instant(control['cutoff']),'wrong collection plan or cutoff')
    need(reader['mode']=='shadow' and reader['schemaVersion']==1 and all(
        p.get('publicationAllowed') is False for p in (control,replay,reader)) and
        replay['reviewCredit']==reader['reviewCredit']==0,'shadow policy mismatch')
    results={}
    for c in reader['cases']+reader['failures']:
        rid=c['id']
        need(rid in ROUTES and rid not in results,'duplicate or unexpected reader')
        need(instant(c['observedAt'])>=instant(control['capturedAt']),'reader predates capture')
        results[rid]=c
    need(set(results)==set(ROUTES),'incomplete reader roster')
    table={r['url']:r for r in checkpoint['rows']}
    need(len(table)==len(checkpoint['rows']),'duplicate source')
    out=[]
    for (owner,scope,bindings),route in zip(GROUPS,ROUTES):
        s=[d for d in replay['dispositions'] if d['scope']==scope and d['owner']==owner]
        need(len(s)==1,'unknown disposition')
        c=results[route]
        verified=[]
        gaps=[]
        for source_id,key in bindings:
            u=rows[key].split('#',1)[0]
            b=table.get(u)
            if not b or b['status']!='received' or b['http']!=200 or b['finalUrl']!=u:
                gaps.append({'sourceId':source_id,'reason':'exact-source-unavailable'});continue
            if not instant(attempt['startedAt'])<=instant(b['observedAt'])<=instant(control['cutoff']):
                gaps.append({'sourceId':source_id,'reason':'source-outside-cutoff'});continue
            h=b['digest']
            need(bool(SHA.fullmatch(h)),'invalid checksum')
            raw=body(h)
            need(digest(raw)==h,'source body hash mismatch')
            try: facts=check(key,raw,u,b['observedAt'])
            except ValueError:
                gaps.append({'sourceId':source_id,'reason':'source-claim-mismatch'});continue
            verified.append({'sourceId':source_id,'url':u,'digest':h,'observedAt':b['observedAt'],'facts':facts})
        pass_reader=all(c.get(k) is True for k in ('screen','offline','pdf'))
        if pass_reader:
            need(set(c['files'])=={route+'.html',route+'.pdf'},'incorrect artifact paths')
            need(all(digest(artifact(f))==h for f,h in c['files'].items()),'reader artifact hash mismatch')
            if route==ROUTES[1]:need(c.get('wrongEditionRejected') is True,'missing wrong-edition rejection')
        out.append({'scope':scope,'owner':owner,'route':route,'claims':verified,'claimGaps':gaps,
          'collectionState':s[0]['state'],'collectionGaps':s[0]['gaps'],
          'readerPassed':pass_reader,'claimAndReaderMatched':pass_reader and not gaps})
    need(len(out)==3 and all(r['collectionState']=='collected' for r in out),'audit did not collect all scoped lanes')
    return {'mode':'independent-reader-linked-to-exact-original','attempt':attempt,'readerRun':reader['runId'],'readerCommit':reader['commit'],'cutoff':control['cutoff'],'rows':out,
            'qualifyingCycle':False,'reviewCredit':0,'publicationAllowed':False}
def main():
    args=['content/automation-coverage.json','tools/export-verification/owner-questions.json','content/datasets/guidance.json']
    c,control,rep,r=map(parse,[ROOT/'checkpoint.json',ROOT/'control.json',Path('cutoff/after-cutoff.json'),READER/'receipt.json'])
    result=join(c,control,rep,r,os.environ,source_map(*(parse(Path(p)) for p in args)),
                lambda h:(ROOT/'bytes'/h).read_bytes(),lambda f:(READER/f).read_bytes())
    p=READER/'same-attempt-proof.json'
    p.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='rows'}))
    print(json.dumps([{k:r[k] for k in ('scope','readerPassed','collectionState','claimAndReaderMatched')} for r in result['rows']]))
    need(all(r['claimAndReaderMatched'] for r in result['rows']),'at least one source/reader lane held')
if __name__=='__main__':main()
