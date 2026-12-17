import hashlib, json, os, re, sys
from datetime import datetime, timezone
from pathlib import Path
import pilot

P=Path('shadow-state')
EXPECTED={
 'release':'cloud-10.7-python-defaults',
 'es':'es-8.8-investigation-aggregation-essentials',
 'fedramp':'saia-2.3.6-documented-fedramp-agent-mode-exclusion'}
def canonical(o):return json.dumps(o,sort_keys=True,separators=(',',':')).encode()
def now():return datetime.now(timezone.utc)
def time(s):return datetime.fromisoformat(s.replace('Z','+00:00'))
def inspect(blob, current):
 d=json.loads(blob); ident={k:os.environ[k] for k in ('GITHUB_SHA','GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT')}
 if d['schema']!=1 or d['kind']!='narrow-fresh-shadow' or d['identity']!=ident or d['publicationAllowed'] is not False:raise ValueError('identity/schema')
 rows=d['sources']
 if len(rows)!=3 or {r['owner'] for r in rows}!=set(EXPECTED):raise ValueError('source inventory')
 for r in rows:
  scope,route=pilot.RULES[r['owner']]
  if r['scope']!=scope or r['url']!=pilot.BASE+route or r['publicationAllowed'] is not False:raise ValueError('source routing')
  age=(current-time(r['observedAt'])).total_seconds()
  if not 0<=age<=1800:raise ValueError('source outside current test window')
  if r['status']=='narrow-check-passed':
   if r['claimCheck']!=EXPECTED[r['owner']] or not re.fullmatch('[0-9a-f]{64}',r.get('sha256') or '') or r['attempts'][-1:]!=['200']:raise ValueError('claim binding')
  elif r['status'] not in ('source-shape-held','source-unavailable') or r['claimCheck'] is not None:raise ValueError('source state')
 return d
def collect():
 from contextlib import redirect_stdout
 from io import StringIO
 capture=StringIO()
 with redirect_stdout(capture):pilot.main()
 return json.loads(capture.getvalue())
def make(rows):
 return {'schema':1,'kind':'narrow-fresh-shadow','identity':{k:os.environ[k] for k in ('GITHUB_SHA','GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT')},'sources':rows,'publicationAllowed':False}
def selftest():
 rows=[{'owner':k,'scope':s,'url':pilot.BASE+r,'observedAt':now().isoformat(),'attempts':['200'],'sha256':'a'*64,'status':'narrow-check-passed','claimCheck':EXPECTED[k],'publicationAllowed':False} for k,(s,r) in pilot.RULES.items()]
 d=make(rows);inspect(canonical(d),now())
 for field,value in [('claimCheck','wrong'),('sha256','short'),('observedAt','2026-01-01T00:00:00Z')]:
  bad=json.loads(canonical(d));bad['sources'][0][field]=value
  try:inspect(canonical(bad),now())
  except ValueError:continue
  raise RuntimeError('Bad evidence was accepted: '+field)
 print('3 negative receipt controls passed')
cmd=sys.argv[1]
if cmd=='selftest':selftest()
elif cmd=='collect':
 P.mkdir(mode=0o700)
 b=canonical(make(collect())); inspect(b,now())
 (P/'evidence.json').write_bytes(b)
 sha=hashlib.sha256(b).hexdigest()
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('receipt_sha='+sha+'\n')
 print('Required narrow sources retrieved:',sum(r['status']=='narrow-check-passed' for r in json.loads(b)['sources']))
elif cmd=='verify':
 r=(P/'evidence.json').read_bytes()
 h=hashlib.sha256(r).hexdigest()
 if h!=os.environ['EXPECTED_SHA']:raise ValueError('transferred receipt digest differs')
 first=inspect(r,now())
 second=inspect(canonical(make(collect())),now())
 second_by={r['owner']:r for r in second['sources']}
 results=[]
 for initial in first['sources']:
  last=second_by[initial['owner']]
  agree=initial['status']==last['status']=='narrow-check-passed' and initial['claimCheck']==last['claimCheck']
  results.append({'owner':initial['owner'],'first':initial,'independentRead':last,'status':'corroborated' if agree else 'deferred'})
 out={'kind':'two-runner-narrow-source-shadow','originalReceiptSha256':h,'sources':results,'publicationAllowed':False}
 (P/'independent.json').write_bytes(canonical(out))
 print({k:sum(r['status']==k for r in results) for k in ('corroborated','deferred')})
 if any(r['status']!='corroborated' for r in results):sys.exit(1)
else:raise ValueError('unknown command')
