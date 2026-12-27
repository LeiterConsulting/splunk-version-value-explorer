"""Local bounded collection and recovery. No timer, delivery client or approval path."""
from contextlib import contextmanager
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import re
import runpy
import sqlite3
import subprocess
import tempfile
from html.parser import HTMLParser
import time
from urllib.parse import urlsplit

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
C=runpy.run_path(str(HERE/'maintenance-cycle.py'))
H,encode,need,stamp=(C[k] for k in ('H','encode','require','stamp'))
READER=ROOT/'tools/vc2-window/window-document.mjs'
GRAPH='fb5df9d85b1cf12c610b4c448c3a9540c293cf18f685cbbeceeaec02f0b5a193'
ORDER='7f71819ea285b0378c684831f3172d4edc48f335d54b4c6854bb40ceb5b76fd6'
SAMPLE=(3,6,23,30,31,28,101,34,51,59,60,71)
def digest(obj):return H(encode(obj))
def host(u):return urlsplit(u).hostname
def read(p):return json.loads(p.read_bytes())
def later(at,secs):
 return (dt.datetime.strptime(at,'%Y-%m-%dT%H:%M:%SZ')+dt.timedelta(seconds=secs)).strftime('%Y-%m-%dT%H:%M:%SZ')
def files():
 paths=[Path(__file__).resolve(),READER,ROOT/'tools/export-verification/package-lock.json',
        ROOT/'dist/content-manifest.json',ROOT/'dist/source-register.js',ROOT/'content/source-health/observations.json']
 paths.extend(HERE/p for p in ['maintenance-cycle.py','cycle-observations.cjs','source-health.cjs',
 'lib/source-health.cjs','lib/source-observation.cjs','lib/issue-bindings.cjs','enterprise-archive.py',
 'provider_sections.py','section-reader.py','section-expectations.json','location-headings.json','table_evidence.py','review_coverage.py'])
 return {str(p.relative_to(ROOT)):H(p.read_bytes()) for p in paths}
def registry():
 g=C['inventory']();urls=list(C['plan'](g))
 need(digest(g)==GRAPH and digest(urls)==ORDER,'changed graph or order')
 return g,urls
def selected(g,urls,observations,at,through):
 # One document can have both daily and long uses. Bind both redirect legs.
 need(at<=through<=later(at,86400),'lookahead')
 target=set()
 dest={r['original']:r['checked']for r in g['locations']}
 by={v['url']:v for v in observations}
 for claim in g['claims']:
  seconds=claim['windows']['sourceCheckDays']*86400
  for ref in claim['sources']+claim['alternatives']:
   u=ref['url'];addresses=[u]+([dest[u]] if u in dest else [])
   hits=[by.get(k) for k in addresses]
   if not all(hits):continue
   if len(hits)==2 and (hits[0].get('outcome')!='redirect' or hits[0].get('verifiedTarget')!=dest[u]):continue
   if hits[-1]['outcome']!='received':continue
   if min(later(x['at'],seconds) for x in hits)<=through:
    target.update(urls.index(k.partition('#')[0])for k in addresses)
 return tuple(sorted(target))
def save(path,value):
 data=encode(value)
 if path.exists():
  need(not path.is_symlink() and path.read_bytes()==data,'changed output')
  return
 with tempfile.NamedTemporaryFile(dir=path.parent)as t:
  t.write(data);t.flush();os.fsync(t.fileno());os.link(t.name,path)
def document(urls,i):
 u=urls[i]
 if host(u)!='help.splunk.com' and u!=C['ARCHIVE']:return C['fetch'](u)
 try:
  child=subprocess.run(['node',str(READER)],input=encode(dict(addresses=urls,index=i)),
                       capture_output=True,cwd=ROOT,timeout=25)
  if child.returncode:return {'error':'transport'},b''
  meta,_,b=child.stdout.partition(b'\n')
  return json.loads(meta),b
 except subprocess.TimeoutExpired:return {'error':'timeout'},b''
 except (OSError,ValueError):return {'error':'transport'},b''
def pause_after(rows):
 """Compute a conservative next-window floor. Never automatically retry a refusal."""
 if not rows:return None
 last=rows[-1]
 if last.get('retryNotBefore'):return last['retryNotBefore']
 if last.get('status') in (429,401,403) and C['provider_paused'](rows):return 'review'
 if C['provider_paused'](rows):return later(last['at'],300)
 return None
def store(root):
 """Explicit creation. Missing journals on resume are never initialized."""
 root=Path(root).resolve()
 need(ROOT not in (root,*root.parents),'external state directory required')
 root.mkdir(parents=True,mode=0o700,exist_ok=False)
 (root/'lock').touch(mode=0o600,exist_ok=False)
 db=sqlite3.connect(root/'witness.db')
 try:
  db.executescript("""
   CREATE TABLE tickets(seq INTEGER PRIMARY KEY,name TEXT UNIQUE,contract BLOB,seal TEXT,result BLOB,head TEXT);
   CREATE TABLE calls(name TEXT,n INTEGER,i INTEGER,start TEXT,seal TEXT,value BLOB,b BLOB,stamp TEXT,
     PRIMARY KEY(name,n),UNIQUE(name,i));
   CREATE TABLE alerts(event TEXT PRIMARY KEY,name TEXT,claim TEXT,reason TEXT);
  """)
 finally:db.close()
@contextmanager
def locked(root):
 root=Path(root).resolve()
 for f in ('lock','witness.db'):
  need((root/f).is_file() and not (root/f).is_symlink(),'missing witness store')
 with (root/'lock').open('rb') as guard:
  fcntl.flock(guard,fcntl.LOCK_EX|fcntl.LOCK_NB)
  db=sqlite3.connect((root/'witness.db').as_uri()+'?mode=rw',timeout=1,uri=True)
  try:
   db.execute('PRAGMA synchronous=FULL')
   need(db.execute('PRAGMA quick_check').fetchone()==('ok',),'witness damaged')
   yield db
  finally:db.close()
def history(db,root):
 parent='0'*64;seen={}
 for name,con,seal,result,head in db.execute('select name,contract,seal,result,head from tickets order by seq'):
  need(parent is not None,'successor to open window')
  t=json.loads(con);p=root/name
  need(t['name']==name and parent==t['parent'] and digest(t)==seal and p.is_dir()
       and not p.is_symlink() and (p/'ticket').read_bytes()==con,'lost window or stale parent')
  if result is None:
   need(head is None,'missing conclusion')
   parent=None;seen[name]=(t,None,None)
  else:
   v=json.loads(result)
   need(digest([seal,v])==head,'changed conclusion')
   for key,d in v['files'].items():
    path=p/key
    need(not path.is_symlink() and path.is_file() and H(path.read_bytes())==d,'changed closed evidence')
   need(sorted(db.execute('select event from alerts where name=?',(name,)).fetchall())==[(x,) for x in sorted(v['events'])],'notification journal mismatch')
   if 'routing' in v:
    actual=list(db.execute('select event,claim,reason from alerts where name=? order by event',(name,)))
    need(actual==[(e,*v['routing'][e])for e in v['events']],'wrong alert routing')
   parent=head;seen[name]=(t,v,head)
 need({p.name for p in root.iterdir() if p.is_dir()}==set(seen),'missing ticket')
 return parent,seen
def reserve(db,root,name,parent,mode,order,seed,until):
 need(re.fullmatch('[a-z0-9-]{1,55}',name) and mode in ('fixture','local','trial'),'bad mode')
 need(0<len(order)<=102 and len(set(order))==len(order) and all(type(i)==int and 0<=i<102 for i in order),'bad dispatch')
 if mode=='trial':need(tuple(order)==SAMPLE,'wrong trial plan')
 if mode=='local':need(len(order)<=59,'local limit')
 con=dict(name=name,parent=parent,mode=mode,order=list(order),seed=seed,graph=GRAPH,documents=ORDER,
          files=files(),until=until)
 latest,seen=history(db,root)
 if name in seen:
  ticket,closed,head=seen[name]
  need(ticket==dict(con,opened=ticket['opened']),'window contract mismatch')
  need(latest==head,'not the latest window')
  return ticket,closed,head
 need(latest==parent and parent is not None,'not the current parent')
 need(not seen or all(t[0]['mode']==mode for t in seen.values()),'mode change')
 if seen:need(list(seen.values())[-1][1]['nextSeed']==seed,'stale evidence seed')
 now=stamp()
 need(now<=until<=later(now,3600),'expired or unbounded window')
 con['opened']=now
 p=root/name;p.mkdir(mode=0o700)
 save(p/'ticket',con)
 with db:db.execute('insert into tickets(name,contract,seal) values(?,?,?)',(name,encode(con),digest(con)))
 return con,None,None
def journal(db,t,urls):
 rows={};tail=digest(t)
 for n,i,start,seal,value,b,proof in db.execute('select n,i,start,seal,value,b,stamp from calls where name=? order by n',(t['name'],)):
  need(tail is not None and n<len(t['order']) and n==len(rows) and t['order'][n]==i and digest([tail,n,i,start])==seal,'bad dispatch')
  need(t['opened']<=C['validate_time'](start),'bad reservation clock')
  if value is None:
   need(b is None and proof is None,'partial dispatch')
   rows[i]=None;tail=None
   continue
  r=json.loads(value)
  need(sha_result(seal,r,b)==proof and r['url']==urls[i] and r['body']==H(b) and r['size']==len(b)
       and start<=C['validate_time'](r['at']),'receipt mismatch')
  need(start<=t['until'] or (r.get('error')=='provider-deferred' and r.get('expired')),'late dispatch')
  rows[i]=(r,b);tail=proof
 # Each intent is durable outside SQLite before transport. Detect tail loss.
 directory=Path(db.execute('pragma database_list').fetchone()[2]).parent/t['name']
 for marker in directory.glob('intent-*'):
  n=int(marker.name[7:])
  need(not marker.is_symlink() and db.execute('select seal from calls where name=? and n=?',(t['name'],n)).fetchone()==(read(marker),),'lost reservation')
 return rows,tail
def sha_result(seal,row,b):return digest([seal,row,H(b)])
def settle(db,t,n,i,seal,row,b):
 proof=sha_result(seal,row,b)
 with db:
  need(db.execute('update calls set value=?,b=?,stamp=? where name=? and n=? and i=? and value is null and seal=?',
            (encode(row),b,proof,t['name'],n,i,seal)).rowcount==1,'reservation lost')
 return proof
def dispatch(db,t,g,urls,previous,fixture=None):
 need((fixture is not None)==(t['mode']=='fixture'),'transport mismatch')
 saved,last=journal(db,t,urls)
 limits=dict(previous.get('limits',{}))
 stopped=set()
 histories={};tail=digest(t);name=t['name']
 for n,i in enumerate(t['order']):
  u=urls[i];h=host(u);prior=histories.setdefault(h,[])
  if i in saved:
   if saved[i] is None:
    start,seal=db.execute('select start,seal from calls where name=? and n=?',(name,n)).fetchone()
    row=dict(url=u,at=start,error='provider-deferred',indeterminate=True,size=0,body=H(b''))
    if start>t['until']:
     row.pop('indeterminate');row['expired']=True
    tail=settle(db,t,n,i,seal,row,b'');saved[i]=(row,b'')
   else:
    row=saved[i][0]
    tail=db.execute('select stamp from calls where name=? and n=?',(name,n)).fetchone()[0]
  else:
   at=stamp();need(t['opened']<=at,'clock moved backwards')
   seal=digest([tail,n,i,at])
   with db:db.execute('insert into calls(name,n,i,start,seal) values(?,?,?,?,?)',(name,n,i,at,seal))
   directory=Path(db.execute('pragma database_list').fetchone()[2]).parent/name
   save(directory/('intent-'+str(n)),seal)
   floor=limits.get(h)
   expired=at>t['until']
   if h in stopped or expired or (floor and (floor=='review' or at<floor)):
    raw=({'error':'provider-deferred'},b'')
   else:
    if not fixture:time.sleep(.35)
    expired=stamp()>t['until']
    try:raw=({'error':'provider-deferred'},b'') if expired else (fixture(i) if fixture else document(urls,i))
    except (TimeoutError,OSError):raw=({'error':'transport'},b'')
   info,b=C['response'](u,raw,g);at=stamp()
   if expired:info['expired']=True
   if 'status' in info and 'retryAfter' in raw[0]:
    info['retryNotBefore']=C['retry_not_before'](raw[0]['retryAfter'],at)
   row=dict(info,url=u,at=at,body=H(b),size=len(b))
   tail=settle(db,t,n,i,seal,row,b);saved[i]=(row,b)
  if row.get('error')=='provider-deferred':continue
  # Mirror the released parser's access screen detection even for HTTP 200.
  screened=row.get('status')==200 and re.search(
   rb'access denied|checking your browser|<title[^>]*>[^<]*(?:not found|sign in|captcha)',saved[i][1],re.I)
  prior.append(dict(row,status=403) if screened else row);floor=limits.get(h)
  if floor and floor!='review' and row['at']>=floor:
   if row.get('complete') and row.get('status')==200 and C['tables']['observe_document'](row,saved[i][1],{})['state']=='observed':limits.pop(h)
   else:limits[h]=row.get('retryNotBefore','review')
  pause=pause_after(prior)
  if pause:
   # A short Retry-After must not unlock additional requests in this ticket.
   stopped.add(h)
   if limits.get(h)!='review':limits[h]=pause
 checked,witness=journal(db,t,urls)
 need(witness==tail and len(checked)==len(t['order']),'incomplete collection')
 return checked,limits,witness

def put_seed(urls,seed):
 need(list(seed)==urls,'seed order')
 for u,(r,b) in seed.items():
  need(u==r['url'] and len(b)==r['size'] and H(b)==r['body'],'seed capture mismatch')
 return digest([x[0]for x in seed.values()])
def empty_seed(urls,at):
 return {u:(dict(url=u,at=at,error='provider-deferred',size=0,body=H(b'')),b'') for u in urls}
def evaluate(p,g,urls,seed,records,asof):
 data=dict(seed)
 for i,v in records.items():data[urls[i]]=v
 pins={u:digest(r) for u,(r,_)in data.items()}
 run=C['Run'](p,'analysis','retained',g,as_of=asof,retained=pins)
 try:
  while run.step(24,read=lambda u:data[u]):pass
  seal=run.finish()
  need(seal==run.finish(),'unstable closure')
  pk=read(run.dir/'packets.json')
  need(not pk['prepared'] and not pk['reviewCredit'] and not pk['publicationAllowed'] and len(pk['held'])==101,'authority mismatch')
  need(all(not s['confirmedBroken'] and not s['accepted'] for c in pk['held'] for s in c['evidence']),'unauthorized status')
  save(p/'parser.json',run.parser_diagnostics())
  save(p/'coverage.json',run.review_coverage())
  save(p/'records.json',[r for r,b in data.values()])
  return data,pk,seal
 finally:run.close()

class Article(HTMLParser):
 def __init__(self):
  super().__init__();self.parts=[];self.inside=0;self.skip=0
 def handle_starttag(self,t,a):
  if t in ('main','article'):self.inside+=1
  if t in ('script','style','noscript','template'):self.skip+=1
 def handle_endtag(self,t):
  if t in ('main','article'):self.inside-=1
  if t in ('script','style','noscript','template'):self.skip-=1
 def handle_data(self,d):
  if self.inside and not self.skip and d.strip():self.parts.append(' '.join(d.split()))
def fingerprint(u,b):
 """Triage change hints only. Neither a match nor a difference is a finding."""
 if not b:return None
 try:
  if u==C['ARCHIVE']:
   rows=runpy.run_path(str(HERE/'enterprise-archive.py'))['scan'](b)
   return digest([{k:v for k,v in r.items() if k!='digest'}for r in rows])
  if host(u)=='splunkbase.splunk.com':
   one,=re.findall(br'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>',b,re.S)
   return digest(json.loads(one)['props']['pageProps']['appDetails'])
  parser=Article();parser.feed(b.decode());parser.close()
  if u.endswith('/edge-and-ingest-processors-with-spl2-and-splunk-ai-assistant-achieve-fedramp-high.html'):
   # Only this inspected template, only its rotating recommendation rail.
   headings=[i for i,x in enumerate(parser.parts) if x=='Related Articles']
   if len(headings)==2 and parser.parts[headings[0]+1:headings[0]+4]==['Filter','Category','Blog Limit']:
    parser.parts=parser.parts[:headings[-1]+1]
  if parser.parts:return H(' '.join(parser.parts).encode())
 except Exception:pass
 return H(b)
def signals(folder,seed):
 ev=read(folder/'evidence.json')
 pk=read(folder/'packets.json')
 docs=read(folder/'tables.json')['documents']
 words={u:fingerprint(u,b)for u,(r,b) in seed.items()}
 out={}
 for c in pk['held']:
  key=c['key'];refs=[]
  for use in ev[key]['inputs']:
   u=use['url'].partition('#')[0]
   need(use['body']==docs[u]['body']==(seed[u][0]['body'] if seed[u][1] else None),'unbound evidence')
   refs.append([use['role'],use['outcome'],docs[u]['state'],words[u]])
  out[key]=digest([c['binding'],refs,c['action'],[
   (v['state'],v['check'],[(a.get('eligibleForReview'),a.get('conflict'),a.get('matched'))
                          for a in v.get('candidates',[])]) for v in c['evidence']]])
 need(len(out)==101,'incomplete assessment queue')
 return out
def summarize(pk,rows):
 ready=[v for v in pk['held'] if all(a['state']=='awaiting-assessment' for a in v['evidence'])]
 return dict(reserved=len(rows),attempted=sum(r.get('error')!='provider-deferred' for r,b in rows.values()),
             indeterminate=sum(bool(r.get('indeterminate')) for r,b in rows.values()),
             deferred=sum(r.get('error')=='provider-deferred' and not r.get('indeterminate') for r,b in rows.values()),
             readable=len(ready),readableOverdue=sum(bool(v['originalReviewBy']) for v in ready),
             reviewCredit=0,publicationAllowed=False)
def execute(root,name,parent,mode,order,seed,until,fixture=None,baseline=None):
 """One invocation can start, resume, or verify the same immutable work order."""
 root=Path(root).resolve()
 g,urls=registry()
 binding=put_seed(urls,seed)
 if baseline is not None:
  need(parent=='0'*64,'unexpected import')
  first=signals(baseline,seed)
  binding=digest([binding,first])
 else:first={}
 with locked(root) as db:
  need((fixture is not None)==(mode=='fixture'),'wrong transport')
  _,chain=history(db,root)
  previous={}
  for earlier,v,h in chain.values():
   if v is None:continue
   prior,tail=journal(db,earlier,urls)
   need(tail==v['witness'],'lost prior witness')
   previous=v
  t,closed,head=reserve(db,root,name,parent,mode,order,binding,until)
  if closed is not None:
   rows,tail=journal(db,t,urls)
   need(tail==closed['witness'] and len(rows)==len(order),'changed closed journal')
   return closed,head
  p=root/name
  rows,limits,witness=dispatch(db,t,g,urls,previous,fixture)
  clock=p/'clock'
  if not clock.exists():save(clock,stamp())
  asof=C['validate_time'](read(clock))
  need(t['opened']<=asof and t['files']==files(),'changed processing inputs')
  data,pk,seal=evaluate(p,g,urls,seed,rows,asof)
  current=signals(p/'analysis',data)
  before=previous.get('signals',first)
  events={}
  for k,v in current.items():
   if k in before and before[k]!=v:
    events[digest([digest(t),k,before[k],v])]=k
  paths=['clock','parser.json','coverage.json','records.json','analysis/state.db']
  paths.extend('analysis/'+n+'.json' for n in sorted(C['OUTPUTS']))
  routing={e:[k,'inspect changed evidence or availability'] for e,k in events.items()}
  result=dict(routing=routing,summary=summarize(pk,rows),asOf=asof,witness=witness,closure=list(seal),
         limits=limits,signals=current,events=sorted(events),nextSeed=put_seed(urls,data),
         files={f:H((p/f).read_bytes()) for f in paths})
  result=json.loads(encode(result))
  head=digest([digest(t),result])
  with db:
   db.executemany('insert into alerts values(?,?,?,?)',
     [(e,name,*routing[e]) for e in events])
   need(db.execute('update tickets set result=?,head=? where name=? and result is null',
        (encode(result),head,name)).rowcount==1,'concurrent conclusion')
  need(history(db,root)[0]==head,'unverified conclusion')
  return result,head


def plan_next(g,urls,seed,observations,limits,at,through):
 """Return expiring work, transient recovery and visible holds. Never retry within a ticket."""
 due=set(selected(g,urls,observations,at,through))
 recovery=set();held={};by={}
 for ob in observations:by.setdefault(ob['url'].partition('#')[0],set()).add(ob['outcome'])
 for i,u in enumerate(urls):
  row=seed[u][0];floor=limits.get(host(u));states=by.get(u,set())
  if floor and (floor=='review' or at<floor):
   held[i]=floor
  elif row.get('status') in (401,403) or 'denied' in states:
   held[i]='access review'
  elif row.get('indeterminate'):
   held[i]='reconcile interrupted request'
  elif row.get('status')==429 or row.get('retryNotBefore'):
   when=row.get('retryNotBefore','review')
   if when=='review' or at<when:held[i]=when
   else:recovery.add(i)
  elif row.get('error') or 500<=row.get('status',0)<600:
   if row.get('error')=='provider-deferred' or at>=later(row['at'],300):recovery.add(i)
   else:held[i]=later(row['at'],300)
  elif 'redirect' in states and not row.get('verifiedTarget'):
   held[i]='unconfirmed redirect'
  elif states!={'received'} and states!={'redirect'}:
   held[i]='source review'
 # Pair both legs when reopening a previously verified redirect.
 for pair in g['locations']:
  group={urls.index(pair[k].partition('#')[0]) for k in ('original','checked')}
  if (due|recovery)&group:
   if set(held)&group:
    for i in group:held.setdefault(i,'route held')
   else:recovery.update(group-due)
 picks=(due|recovery)-set(held)
 ordered=sorted(picks,key=lambda i:(seed[urls[i]][0]['at'],i))
 for pair in g['locations']:
  a,b=[urls.index(pair[k].partition('#')[0]) for k in ('original','checked')]
  if a in picks:
   pos=min(ordered.index(a),ordered.index(b))
   ordered.remove(a);ordered.remove(b);ordered[pos:pos]=[a,b]
 # Never split a pair at the ceiling.
 order=ordered[:59]
 for pair in g['locations']:
  group={urls.index(pair[k].partition('#')[0]) for k in ('original','checked')}
  if len(set(order)&group)==1:order=[i for i in order if i not in group]
 return dict(order=order,waiting=sorted(picks-set(order)),blocked=held,transient=sorted(recovery))

def carry(root,name,receipt,urls):
 """Recover original timestamps and bytes from the sealed, previous analysis."""
 p=Path(root)/name
 for part in ('records.json','analysis/state.db'):
  need(H((p/part).read_bytes())==receipt['files'][part],'lost prior material')
 db=sqlite3.connect((p/'analysis/state.db').resolve().as_uri()+'?mode=ro',uri=True)
 try:bodies=dict(db.execute('select address,body from results'))
 finally:db.close()
 seed={r['url']:(r,bodies[r['url']]) for r in read(p/'records.json')}
 need(put_seed(urls,seed)==receipt['nextSeed'],'changed predecessor')
 return seed

def advance(root,name,parent,at,through,until,fixture=None):
 """Single external wake, with the parent and immutable times supplied by its caller."""
 root=Path(root).resolve()
 g,urls=registry()
 C['validate_time'](at)
 with locked(root) as db:
  _,chain=history(db,root)
  prior,receipt,head=next((entry for entry in chain.values() if entry[2]==parent),(None,None,None))
  need(receipt and receipt['asOf']<=at and prior['mode'] in ('local','fixture'),'bad predecessor')
  seed=carry(root,prior['name'],receipt,urls)
  obs=read(root/prior['name']/'analysis/observations.json')
  plan=plan_next(g,urls,seed,obs,receipt['limits'],at,through)
  if not plan['order']:
   need(list(chain)[-1]==prior['name'],'stale idle wake')
   return plan,None,parent
 result,head=execute(root,name,parent,prior['mode'],plan['order'],seed,until,fixture=fixture)
 return plan,result,head
