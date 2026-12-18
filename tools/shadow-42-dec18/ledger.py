import argparse,hashlib,json,re,sys,zipfile
from datetime import datetime,timezone
from pathlib import Path

SOURCE='fc415c24964c178ff1fe4611e1b8fc5b043f528827c74c53beca7e6988f5fd11'
READER='b944a90b2115386de3adbf8377452b9e6fdb54baf393efa153bb6617f97f1a69'
PROOF='e5e19d171ea0b828f332b9b4c629816fbf73cd5d9b680a89147953ebe85b9472'
CONTROL='7eac994582bb95979d056d0413e70efb082e75113b845bdae4f11d1f3974d8de'
RUN=('50340079214','1','00aba128925bfb5b117df1cf85eb7f923710d696','2026-12-18T16:37:47.746Z')
OWNERS={'version-release-watch':29,'es-editions-watch':6,'csp-fedramp-watch':7}
ROLE_LIST=('collector','processor','audit','publisher-admission')
def sha(b): return hashlib.sha256(b).hexdigest()
def encode(x): return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def read(p): return json.loads(Path(p).read_bytes())
def need(test,tag):
 if not test: raise ValueError(tag)
def timestamp(s):
 need(re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z',s),'UTC form')
 return datetime.fromisoformat(s)
def open_archive(p,expected):
 need(Path(p).stat().st_size<8*1024**2,'archive size')
 need(sha(Path(p).read_bytes())==expected,'original archive digest')
 z=zipfile.ZipFile(p)
 need(len(set(z.namelist()))==len(z.namelist()),'duplicate ZIP name')
 return z
def item(z,n,limit=8*1024**2):
 info=z.getinfo(n)
 need(info.file_size<=limit,'ZIP entry size')
 return z.read(info)
def build(s,r,observed):
 asof=timestamp(observed)
 ckraw=item(s,'checkpoint.json'); checkpoint=json.loads(ckraw)
 c=json.loads(item(s,'control.json'))
 jraw=item(r,'same-attempt-proof.json'); j=json.loads(jraw)
 replay=json.loads(item(r,'transport-replay.json'))
 att=checkpoint['attempt']
 need((att['runId'],att['runAttempt'],att['commit'],att['startedAt'])==RUN,'attempt identity')
 need(att==j['attempt']==replay['attempt']==c['attempt'] and sha(ckraw)==c['digest']==CONTROL,'attempt continuity')
 need(j['cutoff']==replay['cutoff']==c['cutoff'] and asof>=timestamp(c['cutoff']),'cutoff')
 need(sha(jraw)==PROOF and all(p.get('publicationAllowed') is False for p in (j,replay,c)),'qualified proof')
 raws={x['url']:x for x in checkpoint['rows']}
 need(len(raws)==len(checkpoint['rows'])==89,'source roster')
 for x in raws.values():
  if x['status']=='received':
   need(bool(re.fullmatch(r'[0-9a-f]{64}',x['digest'])) and sha(item(s,'bytes/'+x['digest']))==x['digest'],'source body digest')
 reader=json.loads(item(r,'receipt.json'))
 for case in reader['cases']:
  for file,h in case['files'].items(): need(sha(item(r,file))==h,'reader bytes mismatch')
 claims={x['scope']:x for x in j['rows']}
 need(len(claims)==4,'scoped proof roster')
 roster={}
 for d in replay['dispositions']:
  name=d['scope']; owner=d['owner']; exact=claims.get(name)
  need(name not in roster and owner in OWNERS,'scope identity')
  if exact: need(exact['owner']==owner,'scoped proof owner')
  gaps=[dict(url=g['url'],reason=g['reason'],primary=g['primary']) for g in d['gaps']]
  if gaps: state='deferred-source'
  elif exact and exact['claimAndReaderMatched']: state='scoped-proof-only'
  else: state='missing-full-review'
  roster[name]=dict(owner=owner,state=state,transportGaps=gaps,scopedReader=bool(exact and exact['claimAndReaderMatched']),
                    fullAssessment=False,admissionAllowed=False,nextCheck='next-cycle' if gaps else 'complete-claim-and-reader-scope')
 need({k:sum(v['owner']==k for v in roster.values()) for k in OWNERS}==OWNERS,'full ownership roster')
 return dict(schema='vc-shadow-ledger/v1',at=observed,attempt=att,cutoff=c['cutoff'],archiveDigests=[SOURCE,READER],sections=roster,qualifiesCycle=False,reviewCredit=0,publicationAllowed=False)
def ack(ledger,ledger_path,role,prior,out):
 need(ledger['schema']=='vc-shadow-ledger/v1' and ledger['reviewCredit']==0 and ledger['publicationAllowed'] is False and ledger['qualifiesCycle'] is False,'shadow only')
 n=ROLE_LIST.index(role); sha_l=sha(Path(ledger_path).read_bytes())
 want_prev=None; prev_digest=None
 if n:
  need(prior is not None,'missing prerequisite')
  prev_raw=Path(prior).read_bytes(); prev=json.loads(prev_raw)
  want_prev=ROLE_LIST[n-1]
  need(prev.get('schema')=='vc-shadow-ack/v1' and prev['role']==want_prev and prev['ledgerSha256']==sha_l and prev['attempt']==ledger['attempt'] and prev['publicationAllowed'] is False,'predecessor mismatch')
  need(timestamp(prev['at'])>=timestamp(ledger['at']),'pre-ledger predecessor clock')
  prev_digest=sha(prev_raw)
 else: need(prior is None,'collector has no prerequisite')
 roster=ledger['sections']
 need({k:sum(v['owner']==k for v in roster.values()) for k in OWNERS}==OWNERS,'scope counts')
 need(all(v['fullAssessment'] is False and v['admissionAllowed'] is False for v in roster.values()),'unearned section claim')
 now=datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
 need(timestamp(now)>=timestamp(ledger['at']) and (not n or timestamp(now)>=timestamp(prev['at'])),'receipt clock')
 rec=dict(schema='vc-shadow-ack/v1',role=role,scopeCount=len(roster),ledgerSha256=sha_l,
  earlierRole=want_prev,earlierSha256=prev_digest,attempt=ledger['attempt'],at=now,reviewCredit=0,publicationAllowed=False,
  disposition='HOLD' if n==3 else 'SHADOW-ACK')
 target=Path(out)
 try:
  with target.open('xb') as f:f.write(encode(rec))
 except FileExistsError:
  existing=read(out); rec['at']=existing['at']
  need(encode(rec)==target.read_bytes(),'duplicate conflicts')
  print('duplicate no-op',role);return
 print(role,rec['disposition'],sha(target.read_bytes()))
def main():
 verb,*p=sys.argv[1:]
 if verb=='build':
  s,r,dst,at=p
  with open_archive(s,SOURCE) as a,open_archive(r,READER) as b:
   ledger=build(a,b,at)
  with Path(dst).open('xb') as f:f.write(encode(ledger))
  print('ledger',sha(encode(ledger)))
  from collections import Counter
  for k in OWNERS: print(k,dict(Counter(v['state'] for v in ledger['sections'].values() if v['owner']==k)))
 else:
  role,l,pred,target=p
  ack(read(l),l,role,None if pred=='-' else pred,target)
try: main()
except (ValueError,KeyError,FileNotFoundError,TypeError) as e: sys.exit(str(e))
