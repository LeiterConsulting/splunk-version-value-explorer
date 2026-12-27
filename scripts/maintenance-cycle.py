"""Local read-only cycle. No scheduler, service writes, owner credentials or publication path."""
from __future__ import annotations
import datetime as dt, hashlib, json, os, pathlib, sqlite3, subprocess, urllib.parse, fcntl, re
from pathlib import Path
import runpy, tempfile, selectors, time
OUTPUTS=frozenset(("observations","packets","deferrals","context","evidence","tables"))
ROOT=Path(__file__).resolve().parents[1]
TABLE_READER=ROOT/'scripts/table_evidence.py'
TABLE_PIN=hashlib.sha256(TABLE_READER.read_bytes()).hexdigest()
tables=runpy.run_path(str(TABLE_READER))
H=lambda x:hashlib.sha256(x).hexdigest()
encode=lambda x:json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
stamp=lambda:dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def require(ok,reason):
 if not ok:raise ValueError(reason)
def inventory():
 return json.loads(subprocess.check_output(['node','scripts/source-health.cjs','--inventory'],cwd=ROOT,timeout=30))
def plan(g):
 jobs={}
 for c in g['claims']:
  for s in c['sources']+c['alternatives']:
   u=s['url'].split('#')[0]
   jobs.setdefault(u,[]).append([c['key'],s.get('id',s.get('sourceId')),s['section']])
 for z in g['locations']:
  jobs.setdefault(z['checked'].split('#')[0],[]).extend([x['key'],s['id'],s['section']] for x in g['claims'] for s in x['sources'] if s['url']==z['original'])
 for u,links in jobs.items():
  p=urllib.parse.urlsplit(u)
  require(links and p.scheme=='https' and p.netloc in g['hosts'] and not p.fragment and p.query in ('','locale=en_us'),'non-registry transport')
 return jobs
ARCHIVE='https://www.splunk.com/en_us/download/previous-releases.html'
DOCUMENT=ROOT/'tools/export-verification/archive-document.mjs'
def archive_document():
 # Only the fixed reader is launched. No arbitrary URL, command or redirect.
 try:
  r=subprocess.run(['node',str(DOCUMENT)],cwd=ROOT,capture_output=True,timeout=26)
  meta,_,body=r.stdout.partition(b'\n')
  if r.returncode or len(body)>8388608:return {'error':'transport'},b''
  info=json.loads(meta)
  require(info['complete']==bool(body) and (not body or info['status']==200),'archive receipt')
  return dict(info,method='public WebKit document'),body
 except subprocess.TimeoutExpired:return {'error':'timeout'},b''
 except (OSError,ValueError,KeyError,TypeError):return {'error':'transport'},b''
def fetch(u):
 if u==ARCHIVE and (DOCUMENT.parent/'node_modules/playwright').is_dir():return archive_document()
 # No redirects, credentials, cookies, subresource loading, free-form input or retries.
 cmd=['/usr/bin/curl','--disable','--silent','--max-time','15','--connect-timeout','6','--max-filesize','8388608','--proto','=https','--header','Accept: text/html','--header','Accept-Encoding: identity','--user-agent','VersionCompass public documentation review','--write-out','\n%header{retry-after}\n%{http_code}|%{content_type}|%{redirect_url}',u]
 try:r=subprocess.run(cmd,capture_output=True,timeout=18)
 except subprocess.TimeoutExpired:return {'error':'timeout'},b''
 if r.returncode:return {'error':'timeout' if r.returncode==28 else 'transport'},b''
 data,_,end=r.stdout.rpartition(b'\n');code,_,tail=end.decode('ascii','replace').partition('|')
 data,separator,delay=data.rpartition(b'\n')
 if not separator:return {'error':'transport'},b''
 mime,_,target=tail.partition('|')
 if not code.isdigit():return {'error':'transport'},b''
 keep=code=='200' and len(data)<=8388608 and mime.lower().split(';')[0] in ('text/html','application/xhtml+xml')
 info=dict(status=int(code),contentType=mime[:100],complete=keep)
 # Keep this field in memory only. The journal receives a sanitized time floor.
 if delay:info['retryAfter']=delay[:65].decode('ascii','replace')
 if target and int(code) in (301,302,307,308):
  for route in inventory()['locations']:
   if route=={'original':u,'checked':target}:info['verifiedTarget']=target
 return info,data if keep else b''

def response(u,result,g):
 # Never persist unrecognized response attributes, headers or exception text.
 try:
  meta,body=result
  require(type(meta)==dict and type(body)==bytes and len(body)<=8388608,'invalid response')
  if 'error'in meta:
   require(meta['error'] in ('timeout','transport','provider-deferred') and not body,'bad error')
   return {'error':meta['error']},b''
  status=meta['status']
  require(type(status)==int and 100<=status<=599,'bad status')
  mime=meta.get('contentType','')
  keep=bool(status==200 and body and meta.get('complete') is True)
  info=dict(status=status,complete=keep,contentType=mime if type(mime)==str and
   re.fullmatch(r'(?:text/html|application/xhtml\+xml)(?:\s*;\s*charset="?utf-8"?)?',mime,re.I) else '')
  if status in (301,302,307,308):
   for pair in g['locations']:
    if pair['original']==u and pair['checked']==meta.get('verifiedTarget'):info['verifiedTarget']=pair['checked']
  return info,body if keep and info['contentType'] else b''
 except (TypeError,KeyError,ValueError):
  return {'error':'transport'},b''
def retry_not_before(value,at):
 # Keep only a canonical UTC boundary. Ambiguous instructions need review.
 from email.utils import parsedate_to_datetime,format_datetime
 if type(value) is not str or len(value)>64:return 'review'
 now=dt.datetime.strptime(at,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc)
 try:
  if re.fullmatch('[0-9]{1,9}',value):
   until=now+dt.timedelta(seconds=int(value))
  else:
   until=parsedate_to_datetime(value)
   if format_datetime(until,usegmt=True)!=value:return 'review'
  return until.strftime('%Y-%m-%dT%H:%M:%SZ') if until>now else 'review'
 except (TypeError,ValueError,OverflowError,AttributeError,IndexError):
  return 'review'

def provider_paused(previous):
 # Only same-provider results from this run. An uncertain reservation
 # withholds that document but is not evidence the provider failed.
 if not previous:return False
 last=previous[-1]
 if last.get('status')==429 or last.get('retryNotBefore'):return True
 if last.get('error')=='provider-deferred':return not last.get('indeterminate')
 if len(previous)<3:return False
 tail=previous[-3:]
 return all(r.get('status') in (401,403) for r in tail) or all(
  r.get('error') in ('timeout','transport') or 500<=r.get('status',0)<600 for r in tail)

def validate_time(at):
 require(type(at)==str and dt.datetime.strptime(at,'%Y-%m-%dT%H:%M:%SZ').strftime('%Y-%m-%dT%H:%M:%SZ')==at and at<=stamp(),'invalid UTC time')
 return at

class Run:
 def __init__(self,folder,run_id,kind,g,*,as_of=None,retained=None,experiment=None):
  require(re.fullmatch('[a-zA-Z0-9_-]{1,80}',run_id) and kind in ('live-read','replay','retained'),'run context')
  self.g=g; self.jobs=plan(g);self.dir=Path(folder).resolve()/run_id
  self.experiment=experiment
  if experiment is not None:
   require(kind=='replay' and as_of is None and retained is None,'isolated replay only')
   order=experiment.ticket['order']
   require(len(order)==len(self.jobs) and set(order)==set(self.jobs),'trial scope changed')
   self.jobs={u:self.jobs[u] for u in order}
  if kind=='retained':
   validate_time(as_of)
   require(isinstance(retained,dict) and set(retained)==set(self.jobs) and all(
    re.fullmatch('[0-9a-f]{64}',v) for v in retained.values()),'incomplete retained manifest')
  else:require(as_of is None and retained is None,'only historical input may select a time')
  self.as_of=as_of
  if experiment is not None:self.as_of=validate_time(experiment.ticket['at'])
  self.retained=dict(retained or {})
  require(ROOT not in self.dir.parents and not self.dir.is_symlink(),'use separate evidence store')
  # A pre-existing run ID is a resume, even if its checkpoint is absent.
  # Never turn partial recovery into a fresh collection under the same ID.
  try:
   self.dir.mkdir(parents=True,exist_ok=False,mode=0o700)
   fresh=True
  except FileExistsError:
   require(self.dir.is_dir(),'invalid run directory')
   fresh=False
  lock=self.dir/'lock'
  require(not lock.is_symlink(),'invalid lock path')
  self.lock=lock.open('a')
  try:
   fcntl.flock(self.lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
   self.path=self.dir/'state.db'
   require(not self.path.is_symlink(),'invalid state path')
   if fresh:
    with self.path.open('xb'):pass
   else:
    require(self.path.is_file() and self.path.stat().st_size>0,'lost run checkpoint')
   # SQLite can recover a hot journal, but cannot create a replacement file.
   self.db=sqlite3.connect(self.path.as_uri()+'?mode=rw',uri=True,timeout=2)
   if not fresh:
    require(self.db.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='identity'").fetchone()==(1,)
            and self.db.execute('SELECT singleton FROM identity').fetchall()==[(1,)],'lost run identity')
  except BaseException:
   if hasattr(self,'db'):self.db.close()
   self.lock.close()
   raise
  self.db.execute('PRAGMA synchronous=FULL')
  self.db.executescript("""
   CREATE TABLE IF NOT EXISTS identity(singleton integer primary key check(singleton=1),name text,mode text,manifest text,started text);
   CREATE TABLE IF NOT EXISTS results(address text primary key,metadata blob not null,body blob not null,seal text not null);
   CREATE TABLE IF NOT EXISTS claims(name text primary key,payload blob not null,seal text not null);
   CREATE TABLE IF NOT EXISTS evaluation(singleton integer primary key check(singleton=1),at text,seal text);
   CREATE TABLE IF NOT EXISTS closure(singleton integer primary key check(singleton=1),at text,digest text,files blob);
  """)
  code={str(p.relative_to(ROOT)):H(p.read_bytes()) for p in [Path(__file__).resolve(),ROOT/'scripts/cycle-observations.cjs',DOCUMENT,ROOT/'scripts/enterprise-archive.py',ROOT/'scripts/lib/source-health.cjs',ROOT/'scripts/lib/source-observation.cjs',ROOT/'scripts/source-health.cjs',ROOT/'content/source-health/observations.json',ROOT/'dist/content-manifest.json']}
  for name in ['lib/issue-bindings.cjs','section-reader.py','provider_sections.py','section-expectations.json','location-headings.json']:
   code['scripts/'+name]=H((ROOT/'scripts'/name).read_bytes())
  code['scripts/table_evidence.py']=TABLE_PIN
  for f in ['dist/source-register.js','scripts/review_coverage.py']:
   code[f]=H((ROOT/f).read_bytes())
  if experiment is not None:
   code['scripts/recovery_series.py']=H((ROOT/'scripts/recovery_series.py').read_bytes())
  self.code=code
  self.ident=(run_id,kind,self.manifest())
  if experiment is not None:experiment.attach(self.db)
  self.ordinary=not self.retained and experiment is None
  with self.db:
   created=self.db.execute('insert or ignore into identity values (1,?,?,?,?)',(*self.ident,self.as_of if experiment is not None else stamp())).rowcount
   if created:
    self.db.execute('CREATE TABLE inspecting(n integer primary key,kind text not null,address text not null,payload blob not null,seal text not null,unique(kind,address));')
    self.db.execute('CREATE TABLE cursor_state(singleton integer primary key check(singleton=1),n integer,seal text);')
    self.db.execute('INSERT INTO cursor_state VALUES (1,0,?)',(self._idle(),))
   if created and self.ordinary:
    self.db.execute('CREATE TABLE position(singleton integer primary key check(singleton=1),address text,at text,seal text not null)')
    self._position({})
  rec=self.db.execute('select name,mode,manifest,started from identity').fetchone()
  try:
   require(rec[:3]==self.ident,'different input or execution mode')
   self.started=rec[3];self.mode=kind
   # Check the input identity before opening a new schema in any earlier run.
   self.db.execute('CREATE TABLE IF NOT EXISTS checkpoint(singleton integer primary key check(singleton=1),payload blob not null,seal text not null)')
   self.read()
  except Exception:
   self.close()
   raise
 def close(self):
  self.db.close();self.lock.close()
 def manifest(self):
  state=[self.g,self.jobs,self.code,self.as_of,self.retained]
  if self.experiment is not None:state.extend([list(self.jobs),self.experiment.ticket])
  return H(encode(state))
 def read(self):
  return self._state()[:3]
 def _state(self):
  require(self.ident==(self.dir.name,self.mode,self.manifest()),'changed collector contract')
  require(self.db.execute('SELECT name,mode,manifest,started FROM identity').fetchall()==[(*self.ident,self.started)],'identity mismatch')
  require(all(H((ROOT/name).read_bytes())==pin for name,pin in self.code.items()),'source changed during cycle')
  stage=self.db.execute('SELECT payload,seal FROM checkpoint').fetchone()
  rows={}
  for url,meta,body,seal in self.db.execute('select address,metadata,body,seal from results order by rowid'):
   require(url in self.jobs and H(meta)==seal,'receipt mismatch')
   row=json.loads(meta);require(row['url']==url and row['body']==H(body) and row['run']==self.ident[0] and row['input']==self.ident[2],'body or run mismatch')
   require(validate_time(row['at'])<=self.as_of if self.as_of else self.started<=validate_time(row['at']),'invalid observation time')
   require(row['size']==len(body),'invalid response size')
   if stage and body:
    target=self.dir/row['body']
    require(not target.is_symlink() and target.is_file() and target.read_bytes()==body,'changed body mirror')
   rows[url]=row
  if self.ordinary:self._pending(rows)
  self._progress(rows,stage)
  packets={}
  for key,blob,seal in self.db.execute('select name,payload,seal from claims order by name'):
   require(H(blob)==seal and json.loads(blob)['key']==key,'packet mismatch')
   packets[key]=seal
  end=self.db.execute('select at,digest,files from closure').fetchone()
  snapshot=self.db.execute('SELECT at,seal FROM evaluation').fetchone()
  if snapshot:
   when,seal=snapshot
   require((when==self.as_of if self.as_of else self.started<=validate_time(when)) and
      seal==H(encode([self.ident,when,rows])) and len(rows)==len(self.jobs),'evaluation changed')
   require(stage and stage[1]==H(encode(['assessment-v1',seal,H(stage[0])])),'checkpoint mismatch')
  else:require(not end and not packets and not stage,'missing evaluation')
  if end:
   files=json.loads(end[2])
   require(len(rows)==len(self.jobs) and set(packets)=={c['key'] for c in self.g['claims']} and end[1]==H(encode([self.ident,end[0],rows,packets,files,stage[1]])),'incomplete closed run')
   require(set(files)==OUTPUTS,'invalid outputs')
   for name,checksum in files.items():
    p=self.dir/(name+'.json')
    require(p.is_file() and not p.is_symlink() and H(p.read_bytes())==checksum,'tampered output')
   end=end[:2]
  if self.experiment is not None:self.experiment.verify(rows,end)
  return rows,packets,end,stage
 def _position(self,rows,u=None,when=None):
  seal=H(encode(['dispatch-v1',self.ident,rows,u,when]))
  self.db.execute('INSERT OR REPLACE INTO position VALUES (1,?,?,?)',(u,when,seal))
 def _pending(self,rows):
  state=self.db.execute('SELECT address,at,seal FROM position').fetchall()
  require(len(state)==1 and list(rows)==list(self.jobs)[:len(rows)],'missing dispatch position')
  u,at,seal=state[0]
  require(seal==H(encode(['dispatch-v1',self.ident,rows,u,at])),'dispatch drift')
  require((u is None and at is None) or (len(rows)<len(self.jobs) and u==list(self.jobs)[len(rows)] and
          self.started<=validate_time(at)),'wrong pending address')
  return u,at
 def step(self,limit,read=None,after=lambda u:None):
  require((read is not None)==(self.mode!='live-read'),'mixed inputs')
  retained=self.mode=='retained'
  require(0<limit<=len(self.jobs),'batch size')
  rows,_,end=self.read()
  if end:return 0
  if read is None:require(self.g==inventory(),'registry drift')
  pending,reserved=self._pending(rows) if self.ordinary else (None,None)
  n=0
  for u in self.jobs:
   if u in rows:continue
   host=urllib.parse.urlsplit(u).hostname
   previous=[v for k,v in rows.items() if urllib.parse.urlsplit(k).hostname==host]
   # A provider explicitly refusing or rate-limiting repeated reads gets a bounded pause.
   at=None
   if self.experiment is not None:
    at=self.as_of
    info,body=self.experiment.issue(u,previous,read,response,self.g)
   elif pending is not None:
    # The request may have left before a crash. No second request. A
    # reservation is distinct from a check and carries no verification date.
    require(self.ordinary and u==pending,'unexpected dispatch position')
    info,body={'error':'provider-deferred','indeterminate':True},b''
    at=reserved
    pending=None
   elif not retained and provider_paused(previous):
    info,body={'error':'provider-deferred'},b''
   else:
    try:
     if self.ordinary:
      with self.db:self._position(rows,u,stamp())
     result=(read or fetch)(u)
     if retained:
      original,raw=result
      require(original['url']==u and original['body']==H(raw) and original['size']==len(raw)
        and H(encode(original))==self.retained[u],'mixed historical input')
      at=validate_time(original['at'])
      require(at<=self.as_of,'receipt after replay point')
     info,body=response(u,result,self.g)
     if self.ordinary and 'status' in info and 'retryAfter' in result[0]:
      at=stamp()
      info['retryNotBefore']=retry_not_before(result[0]['retryAfter'],at)
     if retained:
      require(body==raw,'retained body rejected')
      if original.get('indeterminate') is True:
       require(info=={'error':'provider-deferred'},'indeterminate response has a result')
       info['indeterminate']=True
    except (OSError,TimeoutError):
     if retained:raise
     info,body={'error':'transport'},b''
   require(not retained or at,'missing retained time')
   row=dict(info,url=u,run=self.ident[0],input=self.ident[2],at=at or stamp(),body=H(body),size=len(body))
   meta=encode(row)
   with self.db:
    self.db.execute('insert into results values(?,?,?,?)',(u,meta,body,H(meta)))
    if self.experiment is not None:self.experiment.settled(u,H(meta))
    if self.ordinary:self._position({**rows,u:row})
   rows[u]=row;n+=1;after(u)
   if n==limit:break
  return n
 def _materialize(self,raw,checksum):
  # Never leave a partly written document at its evidence address. A file
  # already at that address is checked, never silently replaced or trusted.
  target=self.dir/checksum
  if not target.is_symlink() and not target.exists():
   with tempfile.NamedTemporaryFile(dir=self.dir,prefix='.capture-') as stage:
    stage.write(raw)
    stage.flush()
    os.fsync(stage.fileno())
    os.link(stage.name,target)
  require(not target.is_symlink() and target.is_file() and target.read_bytes()==raw,'materialized body changed')
 def _idle(self):
  return H(encode(['inspection-idle',self.ident]))
 def _progress(self,rows,stage):
  # Partial work only exists between complete retrieval and the atomic
  # assessment. Rebuild its chain on every open before reusing any document.
  parts={'table':{},'start':{},'observation':{},'reserve':{}}
  saved=self.db.execute('SELECT n,seal FROM cursor_state').fetchall()
  cursor=H(encode(['inspection-v1',self.ident,rows]))
  n=0
  for seq,kind,url,payload,seal in self.db.execute('SELECT n,kind,address,payload,seal FROM inspecting ORDER BY n'):
   n+=1
   require(not stage and set(rows)==set(self.jobs) and seq==n and kind in parts,'invalid partial inspection')
   require(seal==H(encode([cursor,n,kind,url,H(payload)])),'partial inspection changed')
   if kind=='start':
    require(url=='' and len(parts['table'])==len(rows) and payload.isdigit() and int(payload)>0,'invalid start')
   elif kind=='reserve':
    require(url=='' and payload==b'1' and len(parts['observation'])==len(rows),'invalid retry')
   else:
    require(url in rows and not parts['reserve'] and (kind=='table' or parts['start']),'unknown partial input')
    r=rows[url]
    if kind=='table':
     require(json.loads(payload)['receipt']==H(encode(r)),'wrong table receipt')
     if r['size']:
      path=self.dir/r['body']
      require(not path.is_symlink() and path.is_file() and H(path.read_bytes())==r['body'],'lost inspection bytes')
    else:
     self._check_part(url,payload,r)
   parts[kind][url]=payload
   cursor=seal
  require(saved==[(n,cursor if n else self._idle())],'missing inspection progress')
  return parts,n,cursor
 def _check_part(self,url,payload,r):
  x=json.loads(payload)
  require(set(x)=={'observations','deferrals','parserEvents'},'unexpected document fields')
  values=x['observations']+x['deferrals']
  paused=r.get('error')=='provider-deferred'
  require(values and not x['observations' if paused else 'deferrals'] and
    all(y['url'].partition('#')[0]==url and y['at']==r['at'] for y in values),'wrong inspected document')
  require(all(e['body']==r['body'] and e['at']==r['at'] and e['attempts']==1 for e in x['parserEvents']),'unexpected retry')
 def _first_pass(self,rows,done,save,deadline):
  # Only this parent writes to SQLite. Bounded frames carry no raw HTML.
  command=['node','scripts/cycle-observations.cjs',str(self.dir),'--inspect-documents']
  with tempfile.TemporaryFile(dir=self.dir) as source,selectors.DefaultSelector() as ready:
   source.write(encode(dict(rows=list(rows.values()),done=sorted(done))));source.seek(0)
   with subprocess.Popen(command,cwd=ROOT,stdin=source,stdout=subprocess.PIPE) as child:
    try:
     ready.register(child.stdout,selectors.EVENT_READ)
     buf=b''
     while True:
      left=deadline-time.monotonic()
      if left<=0 or not ready.select(left):raise subprocess.TimeoutExpired(command,60)
      chunk=os.read(child.stdout.fileno(),65536)
      if not chunk:break
      buf+=chunk
      require(len(buf)<=2*1024*1024,'inspection frame too large')
      while b'\n' in buf:
       frame,buf=buf.split(b'\n',1)
       u,part=json.loads(frame)
       require(u in rows and u not in done and type(part)==str,'unexpected inspection')
       payload=part.encode()
       self._check_part(u,payload,rows[u])
       save('observation',u,payload)
     require(child.wait(timeout=max(0,deadline-time.monotonic()))==0 and not buf,'incomplete inspection frame')
    except BaseException:
     if child.poll() is None:child.kill()
     raise
 def _inspect(self,rows,when):
  documents={}
  headings=json.loads((ROOT/'scripts/location-headings.json').read_bytes())
  parts,n,cursor=self._progress(rows,None)
  def save(kind,u,payload):
   nonlocal n,cursor
   require(u not in parts[kind],'duplicate partial inspection')
   n+=1
   cursor=H(encode([cursor,n,kind,u,H(payload)]))
   with self.db:
    self.db.execute('INSERT INTO inspecting VALUES (?,?,?,?,?)',(n,kind,u,payload,cursor))
    self.db.execute('INSERT OR REPLACE INTO cursor_state VALUES (1,?,?)',(n,cursor))
   parts[kind][u]=payload
  for u,body in self.db.execute('select address,body from results order by rowid'):
   require(H(body)==rows[u]['body'],'changed capture')
   if u not in parts['table']:
    if body:self._materialize(body,rows[u]['body'])
    save('table',u,encode(tables['observe_document'](rows[u],body,headings)))
   documents[u]=json.loads(parts['table'][u])
  started=time.monotonic()
  if not parts['start']:save('start','',str(time.time_ns()).encode())
  done=parts['observation']
  if len(done)<len(rows):self._first_pass(rows,done,save,started+60)
  require(set(done)==set(rows),'incomplete inspections')
  # At most one bounded round of local timeout retries. If the process
  # disappears after reserving it, retain the first outcome and keep it held.
  interrupted=bool(parts['reserve'])
  elapsed=time.time_ns()-int(parts['start'][''])
  retry=not interrupted and 0<=elapsed<35_000_000_000 and time.monotonic()-started<35 and any(
    json.loads(v)['parserEvents'] for v in done.values())
  if retry:save('reserve','',b'1')
  require(self._progress(rows,None)==(parts,n,cursor),'progress changed during inspection')
  payload=dict(rows=list(rows.values()),asOf=when,documents={u:v.decode() for u,v in done.items()},retry=retry)
  left=60-(time.monotonic()-started)
  require(left>0,'inspection deadline exceeded')
  checked=self._evaluate('--finish-documents',payload,timeout=left)
  if interrupted:
   for event in checked['parserEvents']:
    event['retryBatch']='interrupted-outcome-unknown'
  packets=checked['packets']
  context=dict(mode=self.mode,asOf=when,input=self.ident[2],readOnly=True,reviewCredit=0,publicationAllowed=False)
  if self.mode!='live-read':
   require(not packets['prepared'],'replay may not prepare approvals')
   packets['simulation']=self.mode=='replay'
   packets['retained']=self.mode=='retained'
  structural=tables['inspection'](self.g,documents,checked['evidence'],context)
  return dict(checked,context=context,tables=structural)
 def _evaluate(self,option,payload,timeout=60):
  data=subprocess.check_output(['node','scripts/cycle-observations.cjs',str(self.dir),option],
     cwd=ROOT,input=encode(payload),timeout=timeout)
  return json.loads(data)
 def _packets(self,packets):
  require(packets['publicationAllowed'] is False and packets['reviewCredit']==0,'authority')
  require(self.mode=='live-read' or not packets['prepared'],'replay authority')
  expected={c['key']:c for c in self.g['claims']}
  allrows=packets['held']+packets['prepared']
  require(len(allrows)==len(expected) and {p['key'] for p in allrows}==set(expected),'coverage')
  for p in allrows:
   c=expected[p['key']]
   require(p['binding']==c['binding'] and p['owner']==c['owner'] and p['reviewers']==c['reviewers'],'routing')
  return allrows
 def _stage(self,rows):
  # Atomically replace the partial scratch rows with the complete sealed result.
  when=self.as_of or stamp()
  prepared=self._inspect(rows,when)
  self._packets(prepared['packets'])
  events=prepared.pop('parserEvents')
  require(set(prepared)==OUTPUTS and isinstance(events,list),'incomplete evaluation')
  payload=encode(dict(results=prepared,events=events))
  require(self.read()==(rows,{},None) and self.g==inventory(),'input changed during inspection')
  seal=H(encode([self.ident,when,rows]))
  digest=H(encode(['assessment-v1',seal,H(payload)]))
  with self.db:
   self.db.execute('insert into evaluation values(1,?,?)',(when,seal))
   self.db.execute('insert into checkpoint values(1,?,?)',(payload,digest))
   self.db.execute('DELETE FROM inspecting')
   self.db.execute('UPDATE cursor_state SET n=0,seal=? WHERE singleton=1',(self._idle(),))
  return prepared,digest
 def finish(self):
  rows,existing,end,stage=self._state()
  require(set(rows)==set(self.jobs),'unfinished schedule')
  if end:return end
  require(self.g==inventory(),'registry drift')
  if stage is None:
   results,checkpoint=self._stage(rows)
  else:
   results,checkpoint=json.loads(stage[0])['results'],stage[1]
  # Preflight every already committed part before adding even one new row.
  packets={p['key']:encode(p) for p in self._packets(results['packets'])}
  require(all(k in packets and H(packets[k])==s for k,s in existing.items()),'partial planning drift')
  for key,blob in packets.items():
   if key not in existing:
    with self.db:self.db.execute('insert into claims values(?,?,?)',(key,blob,H(blob)))
  files={}
  for name,val in results.items():
   p=self.dir/(name+'.json');tmp=p.with_suffix('.tmp')
   require(not tmp.is_symlink() and not p.is_symlink(),'unexpected output link')
   data=encode(val)
   # Publish the local diagnostic as a complete file even after an abandoned write.
   with tempfile.NamedTemporaryFile(dir=self.dir,prefix='.review-',delete=False) as stream:
    stream.write(data);stream.flush();os.fsync(stream.fileno())
   os.replace(stream.name,tmp)
   tmp.replace(p)
   files[name]=H(data)
  at=self.as_of if self.experiment is not None else stamp()
  now,saved,end,again=self._state()
  require(not end and now==rows and again[1]==checkpoint and saved=={k:H(v) for k,v in packets.items()},'inconsistent checkpoint')
  proof=H(encode([self.ident,at,rows,saved,files,checkpoint]))
  with self.db:self.db.execute('insert into closure values(1,?,?,?)',(at,proof,encode(files)))
  return self.read()[2]
 def table_index(self):
  # Always recheck the sealed closure before reading a diagnostic. These
  # digests cannot make a packet ready or replace semantic reassessment.
  rows,_,end=self.read()
  require(end,'unclosed inspection')
  content=(self.dir/'tables.json').read_bytes()
  fingerprints=json.loads(self.db.execute('SELECT files FROM closure').fetchone()[0])
  require(H(content)==fingerprints['tables'],'inspection changed')
  return json.loads(content)
 def review_coverage(self):
  # A diagnostic consumes only closed inputs. No reader failure can discard
  # a valid collector closure, alter a packet or enroll another address.
  inspected=self.table_index()
  require(self.g==inventory() and inspected['context']['input']==self.ident[2],'review binding changed')
  register=(ROOT/'dist/source-register.js').read_bytes()
  require(H(register)==self.code['dist/source-register.js'],'different reader')
  coverage=runpy.run_path(str(ROOT/'scripts/review_coverage.py'))
  batch=coverage['project'](coverage['register'](register),self.g,inspected,
      json.loads((ROOT/'dist/content-manifest.json').read_bytes())['revision'])
  self.read()
  return batch
 def review_targets(self):
  # Read-only diagnostic. Never enqueue addresses from a draft or an archive.
  queue=self.review_coverage()
  coverage=runpy.run_path(str(ROOT/'scripts/review_coverage.py'))
  register=(ROOT/'dist/source-register.js').read_bytes()
  require(H(register)==self.code['dist/source-register.js'],'reader changed during planning')
  targets=coverage['review_targets'](coverage['register'](register),queue)
  self.read()
  return targets
 def coverage_changes(self,previous):
  # The prior and current scopes may differ. Never carry a clearance across them.
  coverage=runpy.run_path(str(ROOT/'scripts/review_coverage.py'))
  return coverage['compare'](previous.review_coverage(),self.review_coverage())
 def review_changes(self,previous):
  require(self.g==previous.g and self.code==previous.code and self.mode==previous.mode,'different review inputs')
  return tables['changes'](previous.table_index(),self.table_index())
 def _current(self,at=None):
  # The clock can only be simulated on a completed non-live run. Recheck
  # current decisions and deadlines even if the stored report was identical.
  rows,_,end,stage=self._state()
  require(end and self.g==inventory(),'closed bound input required')
  require((at is None)==(self.mode=='live-read'),'clock mode')
  saved=json.loads(stage[0])['results']
  when=stamp() if at is None else at
  require(isinstance(when,str) and when>=saved['context']['asOf'],'clock regression')
  pins={k:H(encode(saved[k])) for k in ('context','observations','deferrals')}
  value=self._evaluate('--clock',dict(hashes=pins,rows=list(rows.values()),asOf=when))
  require(value['diagnosticOnly'] is True and value['input']==self.ident[2] and value['sourceMode']==self.mode
    and value['simulation'] is (self.mode!='live-read') and value['originalAsOf']==saved['context']['asOf']
    and value['asOf']==when.replace('Z','.000Z'),'wrong clock result')
  self._packets(value)
  require(end==self.read()[2] and self.g==inventory(),'changed during recheck')
  return end,value
 def parser_diagnostics(self):
  _,_,end,stage=self._state()
  require(end,'unclosed inspection')
  return dict(mode=self.mode,input=self.ident[2],events=json.loads(stage[0])['events'],
              reviewCredit=0,publicationAllowed=False,diagnosticOnly=True)
 def preview_clock(self,at):
  require(self.mode in ('replay','retained') and at,'simulation only')
  return self._current(at)[1]
 def handoff(self):
  require(self.mode=='live-read','closed live input required')
  end,current=self._current()
  return dict(evaluated=current['asOf'],held=len(current['held']),receipt=end,publicationAllowed=False)
if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser()
 parser.add_argument('--read-public-documents',action='store_true',required=True)
 parser.add_argument('folder');parser.add_argument('run');parser.add_argument('--batch',type=int,default=12)
 args=parser.parse_args()
 os.umask(0o077)
 task=Run(args.folder,args.run,'live-read',inventory())
 try:
  while task.step(args.batch):print('durable receipts',len(task.read()[0]),flush=True)
  task.finish()
  print(task.handoff())
 finally:task.close()
