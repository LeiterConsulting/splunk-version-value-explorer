"""Private replay controller. Only caller-supplied bytes, no live path or scheduling.

One exclusive local sequence. A frozen manifest binds the graph, order, exact input
fingerprints, budgets, clock and parent. Unfinished intents consume a slot and
stop that host. A subsequent opening needs its own explicit, increasing inputs.
No simulation can be handed off as a live read.
"""
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime, format_datetime
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit
import fcntl
import json
import re
import runpy
import sqlite3
import subprocess

HERE = Path(__file__).resolve().parent
engine = runpy.run_path(str(HERE / 'maintenance-cycle.py'))
require, encode = engine['require'], engine['encode']
START = '0' * 64
TRIAL = 'service-recovery-v1'
CONFIRM = 'service-confirmation-v1'
EXPERIMENTS = (TRIAL, CONFIRM)
HELP = 'help.splunk.com'
def host(u):
    return urlsplit(u).hostname
def digest(x):
    return sha256(encode(x)).hexdigest()
def instant(s):
    t = datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
    require(utc(t) == s, 'whole UTC seconds required')
    return t
def utc(t):
    return t.strftime('%Y-%m-%dT%H:%M:%SZ')


def retry_bound(value, at):
    """Only a recheck floor can survive. Never persist arbitrary response headers."""
    now = instant(at)
    if type(value) is not str or len(value) > 64:
        return 'review'
    try:
        if re.fullmatch(r'[0-9]{1,9}', value):
            until = now + timedelta(seconds=int(value))
        else:
            until = parsedate_to_datetime(value)
            if format_datetime(until, usegmt=True) != value:
                return 'review'
        return utc(until) if until > now else 'review'
    except (TypeError, ValueError, OverflowError, AttributeError, IndexError):
        return 'review'


def lanes(graph):
    spans = defaultdict(set)
    routes = {r['original']:r['checked'] for r in graph['locations']}
    for c in graph['claims']:
        days = c['windows']['sourceCheckDays']
        require(type(days) is int and days in (1, 14), 'unknown retrieval window')
        for s in c['sources'] + c['alternatives']:
            u = s['url']
            spans[u.partition('#')[0]].add(days)
            if u in routes:
                spans[routes[u].partition('#')[0]].add(days)
    return {k:min(v) for k,v in spans.items()}


def ordered(jobs, days, state, mode, at):
    """Reserve enough slots for both cadences at the minimum feasible capacity.
    Don't reselect a recently attempted URL at the expense of untouched peers.
    This orders synthetic openings only. Service history is never review credit.
    """
    require(mode in ('fixed','deferred','balanced'), 'unknown experiment')
    groups = defaultdict(list)
    for u in jobs:
        groups[host(u)].append(u)
    queues = {}
    for h, urls in groups.items():
        if mode == 'fixed':
            queues[h] = iter(urls)
            continue
        def age(u):
            return (state['last'].get(u,0), u not in state['seed'], jobs.index(u))
        pending = sorted(urls,key=age)
        if mode == 'balanced':
            # Integer quota per host, distributed through a stable repeating
            # sequence. Advance only on actually consumed turns.
            fast = sum(days[u]==1 for u in urls)
            quota = (len(urls)-fast+13)//14
            period = fast+quota
            start = state['served'].get(h,0)
            ranked = pending
            pending = []
            recent = {u for u in urls if u in state['seen'] and
                      instant(state['seen'][u])+timedelta(days=1)>instant(at)}
            for served in (False,True):
                daily = [u for u in ranked if days[u]==1 and (u in recent)==served]
                slow = [u for u in ranked if days[u]!=1 and (u in recent)==served]
                while daily or slow:
                    index = (start + len(pending) + max(0,period-2)) % period
                    pick_slow = (index+1)*quota//period > index*quota//period
                    choice = slow if pick_slow else daily
                    pending.append((choice or daily or slow).pop(0))
        queues[h] = iter(pending)
    return [next(queues[host(u)]) for u in jobs]


def family(u):
    parts = urlsplit(u).path.strip('/').split('/')
    return parts[1] if host(u)==HELP and len(parts)>=3 and parts[0]=='en' else None


def references(graph,known):
    # A prior success on one fragment cannot vouch for the other locations.
    urls = {s['url'] for c in graph['claims'] for s in c['sources']+c['alternatives']}
    urls.update(r['checked'] for r in graph['locations'])
    require(set(known)<=urls,'unregistered reference')
    groups = defaultdict(set)
    for u in urls:
        groups[u.partition('#')[0]].add(known.get(u))
    return {u:next(iter(values)) for u,values in groups.items() if len(values)==1 and None not in values}


def nominate(t,previous,u):
    if host(u)!=HELP or any(x.get('confirmation') for x in previous):
        return None
    recent = t['tail503'] + [x['url'] for x in previous] + [u]
    excluded = {family(url) for url in recent[-3:]}
    if len(recent)<3 or None in excluded:
        return None
    allowed = [url for url in t['order'] if host(url)==HELP][:t['budgets'][HELP]]
    return next((url for url in allowed[len(previous)+1:] if family(url) and
                 family(url) not in excluded and url in t['references']),None)


def confirmed(t,u,info,body):
    # Reuse the registered location parser, including fragments. A matching
    # digest alone cannot make an incomplete or denied document readable.
    if (info.get('status')!=200 or not body or not info.get('complete') or
            sha256(body).hexdigest()!=t['references'][u]):
        return False
    script = """
const {graph}=require('./scripts/lib/source-health.cjs');
const {locations}=require('./scripts/cycle-observations.cjs');
const {observe}=require('./scripts/lib/source-observation.cjs');
const [u,at,contentType,expected]=process.argv.slice(1);
const body=require('node:fs').readFileSync(0);
const urls=locations(graph()).get(u);
if (!urls?.size || ![...urls].every(url=>{
    const o=observe(url,at,{status:200,complete:true,contentType,body,finalUrl:url});
    return o.outcome==='received' && o.digest===expected;
}))process.exitCode=1;
"""
    try:
        result=subprocess.run(['node','-e',script,u,t['at'],info['contentType'],t['references'][u]],
            cwd=HERE.parent,input=body,timeout=12,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        return result.returncode==0
    except (OSError,subprocess.TimeoutExpired):
        return False


class ConfirmationRun(engine['Run']):
    """Keep Run's original job manifest. Only the next replay slot can move."""
    def step(self,limit,read=None,after=lambda u:None):
        require(self.mode=='replay' and read is not None and 0<limit<=len(self.jobs),'replay only')
        rows,_,end=self.read()
        if end:
            return 0
        completed=0
        while completed<limit and len(rows)<len(self.jobs):
            u=self.experiment.sequence(rows)[len(rows)]
            previous=[r for url,r in rows.items() if host(url)==host(u)]
            info,body=self.experiment.issue(u,previous,read,engine['response'],self.g)
            row=dict(info,url=u,run=self.ident[0],input=self.ident[2],at=self.as_of,
                     body=sha256(body).hexdigest(),size=len(body))
            with self.db:
                self.db.execute('INSERT INTO results VALUES(?,?,?,?)',(u,encode(row),body,digest(row)))
                self.experiment.settled(u,digest(row))
            rows[u]=row
            completed+=1
            after(u)
        return completed


class Opening:
    def __init__(self, ticket, hook, ledger):
        self.ticket, self.hook = ticket, hook
        self.ledger = ledger
        self.pin = digest(ticket)
        self.slot = {u:i for i,u in enumerate(ticket['order'])}

    def attach(self, db):
        self.db = db
        # Keep an independent dispatch witness in the series database. Both
        # files are on one local filesystem in rollback-journal mode.
        db.execute('ATTACH DATABASE ? AS history',(str(self.ledger),))
        for alias in ('main','history'):
            require(db.execute('PRAGMA '+alias+'.journal_mode').fetchone()==('delete',),'rollback journal required')
            db.execute('PRAGMA '+alias+'.synchronous=FULL')
        with db:
            db.execute('CREATE TABLE IF NOT EXISTS dispatch(url text primary key, slot integer unique, intent text, receipt text)')
    def intent(self,u):
        return digest([self.pin,self.slot[u],u])
    def sequence(self,rows):
        seq=self.ticket['order']
        if self.ticket.get('policy')!=CONFIRM:
            return seq
        # Derive the move solely from committed rows. Preserve unrelated host
        # slots and bind the actual position in both dispatch witnesses.
        promoted=None
        prior=[]
        for u,r in rows.items():
            if host(u)!=HELP:
                continue
            if r.get('confirmNext'):
                require(promoted is None and r.get('status')==503 and not r.get('stop') and
                    HELP not in self.ticket['probes'] and
                    consecutive(self.ticket['streak'].get(HELP,0),prior+[r],503)==3 and
                    r['confirmNext']==nominate(self.ticket,prior,u),'invalid confirmation')
                promoted=r['confirmNext']
                slots=[i for i,x in enumerate(seq) if host(x)==HELP]
                queue=[seq[i] for i in slots]
                queue.remove(promoted)
                queue.insert(len(prior)+1,promoted)
                seq=list(seq)
                for i,x in zip(slots,queue):
                    seq[i]=x
                self.slot={x:i for i,x in enumerate(seq)}
            require(bool(r.get('confirmation'))==(u==promoted),'unexpected confirmation')
            prior.append(r)
        return seq
    def verify(self,rows,end):
        seq=self.sequence(rows)
        require(self.pin == digest(self.ticket) and list(rows)==seq[:len(rows)],'changed order')
        slots = {u:(i,h,r) for u,i,h,r in self.db.execute('select * from dispatch')}
        require(slots=={u:(i,h,r) for u,i,h,r in self.db.execute(
            'SELECT url,slot,intent,receipt FROM history.witness WHERE n=?',(self.ticket['number'],))},
            'mismatched attempt history')
        for u,row in rows.items():
            if row.get('error') == 'provider-deferred' and not row.get('indeterminate'):
                require(u not in slots,'unaccounted dispatch')
            else:
                require(slots.pop(u,None)==(self.slot[u],self.intent(u),digest(row)),'lost receipt')
        if slots:
            require(not end and len(rows)<len(seq),'unresolved dispatch')
            u = seq[len(rows)]
            require(slots=={u:(len(rows),self.intent(u),None)},'invalid outstanding dispatch')
    def settled(self,u,seal):
        if self.db.execute('SELECT count(*) FROM dispatch WHERE url=?',(u,)).fetchone()[0]:
            n = self.db.execute('UPDATE dispatch SET receipt=? WHERE url=? AND intent=? AND receipt IS NULL',
                                (seal,u,self.intent(u))).rowcount
            require(n==1,'duplicate settlement')
            n = self.db.execute('UPDATE history.witness SET receipt=? WHERE n=? AND url=? AND intent=? AND receipt IS NULL',
                                (seal,self.ticket['number'],u,self.intent(u))).rowcount
            require(n==1,'changed attempt witness')

    def issue(self,u,previous,read,normalize,graph):
        t = self.ticket
        h = host(u)
        checking = bool(previous and previous[-1].get('confirmNext')==u)
        if self.db.execute('select 1 from dispatch where url=?',(u,)).fetchone():
            # The request may have escaped before a crash. No second attempt.
            unknown=dict(error='provider-deferred',indeterminate=True,stop='unknown',until='review')
            if checking:
                unknown['confirmation']=True
            return unknown,b''
        prior = t['paused'].get(h)
        if prior or (previous and h in t.get('probes', {})) or len(previous)>=t['budgets'][h] or (previous and
                (previous[-1].get('stop') or previous[-1].get('error')=='provider-deferred')):
            return {'error':'provider-deferred'},b''
        with self.db:
            self.db.execute('INSERT INTO dispatch VALUES (?,?,?,NULL)',(u,self.slot[u],self.intent(u)))
            self.db.execute('INSERT INTO history.witness VALUES (?,?,?,?,NULL)',
                            (t['number'],u,self.slot[u],self.intent(u)))
        self.hook('reserved',u)
        raw,body = read(u)
        self.hook('returned',u)
        require(digest([raw,sha256(body).hexdigest()])==t['inputs'][u],'response drift')
        info,body = normalize(u,(raw,body),graph)
        require(info.get('error')!='provider-deferred','provider cannot report its own deferral')
        status = info.get('status')
        trial = t.get('policy') in EXPERIMENTS
        if checking:
            info['confirmation']=True
        if status==401 or (status==403 and (checking or not trial or
                consecutive(t['denials'].get(h,0),previous+[info],403)>=3)) or status==200 and re.search(
                rb'access denied|checking your browser|<title[^>]*>[^<]*(?:not found|sign in|captcha)',body,re.I):
            info.update(stop='denied',until='review')
        elif 'retryAfter' in raw:
            info.update(stop='retry-after',until=retry_bound(raw['retryAfter'],t['at']))
            if checking:
                info['until']=max(info['until'],utc(instant(t['at'])+timedelta(seconds=300)))
        elif status==429:
            info.update(stop='rate-limited',until='review')
        elif trial:
            if checking:
                if not confirmed(t,u,info,body):
                    info.update(stop='outage',until=utc(instant(t['at'])+timedelta(seconds=300)))
            elif h not in t['probes'] and consecutive(t['streak'].get(h,0),previous+[info],503)>=3:
                target=nominate(t,previous,u) if t['policy']==CONFIRM else None
                if target:
                    info['confirmNext']=target
                    return info,body
                info.update(stop='outage',until=utc(instant(t['at'])+timedelta(seconds=300)))
        elif streak(t['streak'].get(h,0),previous+[info])>=3:
            info.update(stop='outage',until='review')
        return info,body


def consecutive(n,rows,status):
    for r in rows:
        n = n+1 if r.get('status') == status else 0
    return n


def streak(n,rows):
    for r in rows:
        if r.get('error') in ('timeout','transport') or r.get('status',0)>=500:
            n += 1
        elif (r.get('status')==200 and r.get('complete') and r.get('contentType')) or r.get('verifiedTarget'):
            n = 0
    return n


def advance(old,ticket,rows,observations=(),known=None):
    state = dict(last=dict(old['last']),seen=dict(old['seen']),seed=old['seed'],served=dict(old['served']),paused=dict(ticket['paused']),
                 streak=dict(old['streak']))
    trial = ticket.get('policy') in EXPERIMENTS
    if ticket.get('policy')==CONFIRM:
        state['tail503']=list(ticket['tail503'])
        known=ticket['references']
    if trial:
        # This is a ledger of simulation times, never an input to editorial packets.
        state.update(denials=dict(old['denials']),recovery=dict(old['recovery']),readable=dict(old['readable']))
        observed = defaultdict(list)
        for receipt in observations:
            observed[receipt['url'].partition('#')[0]].append(receipt)
    for u,r in rows.items():
        h = host(u)
        if r.get('stop'):
            state['paused'][h] = r['until']
        if r.get('error')=='provider-deferred':
            continue
        if h==HELP and 'tail503' in state:
            state['tail503']=(state['tail503']+[u])[-2:] if r.get('status')==503 else []
        prior = state['streak'].get(h,0)
        state['streak'][h] = consecutive(prior,[r],503) if trial else streak(prior,[r])
        if trial:
            state['denials'][h] = consecutive(state['denials'].get(h,0),[r],403)
            checks = observed[u]
            require(checks and all(x['at']==ticket['at'] for x in checks),'missing measured outcome')
            for receipt in checks:
                if receipt['outcome']=='received' and receipt.get('digest')==r['body']:
                    state['readable'][receipt['url']] = dict(at=ticket['at'],digest=r['body'])
            if h in ticket['probes']:
                # Failure includes HTTP 200 shells, changed bytes and missing headings.
                # A recheck floor or denial always outranks a successful read.
                if not r.get('stop') and known.get(u)==r['body'] and all(
                        x['outcome']=='received' and x.get('digest')==r['body'] for x in checks):
                    del state['recovery'][h]
                else:
                    failures = state['recovery'][h]+1
                    state['recovery'][h] = failures
                    floor = utc(instant(ticket['at'])+timedelta(seconds=300*2**failures))
                    state['paused'][h] = 'review' if failures>=3 else max(floor,r.get('until',''))
            elif r.get('stop') in ('outage','retry-after'):
                state['recovery'][h] = 0
        if r.get('status')!=429 and not r.get('indeterminate'):
            state['last'][u] = ticket['number']
            state['seen'][u] = ticket['at']
            state['served'][h] = state['served'].get(h,0) + 1
    return state


class Series:
    """Exclusive, local, replay-only. One caller supplies a new window or resumes exactly one."""
    def __init__(self,folder,*,seed=(),mode='balanced',policy='legacy',known=None):
        self.root = Path(folder).resolve()
        require(HERE.parent not in [self.root,*self.root.parents], 'use a private evidence directory')
        self.root.mkdir(parents=True,exist_ok=True,mode=0o700)
        require(all(not (self.root/n).is_symlink() for n in ('series.lock','series.db')), 'regular store required')
        self.lock = (self.root/'series.lock').open('a')
        try:
            fcntl.flock(self.lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            self.graph = engine['inventory']()
            self.jobs = list(engine['plan'](self.graph))
            self.days = lanes(self.graph)
            self.mode = mode
            self.policy = policy
            self.known = dict(known or {})
            require((policy=='legacy' and known is None) or (policy in EXPERIMENTS and
                    ((policy==CONFIRM and mode=='balanced') or (policy==TRIAL and set(self.known)<=set(self.jobs)))
                    and all(type(v) is str and re.fullmatch('[0-9a-f]{64}',v)
                    for v in self.known.values())), 'invalid replay policy or document references')
            if policy==CONFIRM:
                references(self.graph,self.known)
            self.seed = sorted(seed)
            require(set(self.days)==set(self.jobs) and set(self.seed)<=set(self.jobs) and
                    len(set(self.seed))==len(self.seed), 'unregistered seed')
            self.code = {n:sha256((HERE/n).read_bytes()).hexdigest() for n in
                         ['maintenance-cycle.py','recovery_series.py','cycle-observations.cjs','lib/source-health.cjs','lib/issue-bindings.cjs',
                          'lib/source-observation.cjs','source-health.cjs','section-reader.py','table_evidence.py','provider_sections.py',
                          'section-expectations.json','location-headings.json','enterprise-archive.py',
                          '../content/source-health/observations.json','../dist/content-manifest.json',
                          '../tools/export-verification/archive-document.mjs']}
            self.contract = digest([self.graph,self.jobs,self.days,self.mode,self.seed,self.code,self.policy,self.known])
            self.db = sqlite3.connect(self.root/'series.db',timeout=2)
            self.db.execute('PRAGMA synchronous=FULL')
            with self.db:
                self.db.execute('CREATE TABLE IF NOT EXISTS windows(n integer primary key,ticket blob,pin text,ready integer,result blob,seal text)')
                self.db.execute('CREATE TABLE IF NOT EXISTS witness(n integer,url text,slot integer,intent text,receipt text,primary key(n,url))')
            self.recover()
        except Exception:
            self.close()
            raise

    def close(self):
        if hasattr(self,'db'):
            self.db.close()
        self.lock.close()
    def __enter__(self):
        return self
    def __exit__(self,*_):
        self.close()

    def recover(self,all_windows=False):
        require(self.contract==digest([self.graph,self.jobs,self.days,self.mode,self.seed,self.code,self.policy,self.known])
                and all(sha256((HERE/p).read_bytes()).hexdigest()==h for p,h in self.code.items())
                and self.graph==engine['inventory'](),'registry or collector changed')
        self.head = START
        self.last_at = ''
        self.state = dict(seed=self.seed,last={},seen={},served={},paused={},streak={})
        if self.policy in EXPERIMENTS:
            self.state.update(denials={},recovery={},readable={})
        if self.policy==CONFIRM:
            self.state['tail503']=[]
        self.count = 0
        self.pending = None
        self.previous = None
        history = []
        for n,raw,pin,ready,result,seal in self.db.execute('SELECT * FROM windows ORDER BY n'):
            t = json.loads(raw)
            require(not self.pending and n==self.count+1==t['number'] and pin==digest(t) and
                    t['contract']==self.contract and t['at']>self.last_at and t['parent']==self.head and
                    t['order']==ordered(self.jobs,self.days,self.state,self.mode,t['at']),'changed history or implementation')
            if self.policy in EXPERIMENTS:
                require(self.trial_fields(t['at'])=={k:t[k] for k in self.trial_fields(t['at'])},
                        'changed recovery limits')
            if result is None:
                require(seal is None,'missing closure')
                self.pending = (t,ready)
                continue
            outcome = json.loads(result)
            require(ready==1 and seal==digest([pin,outcome]) and not outcome['credit'] and
                    outcome['publication'] is False,'tampered history')
            self.head,self.last_at,self.count,self.state = seal,t['at'],n,outcome['state']
            self.previous = t,outcome
            history.append(self.previous)
        # A renamed or truncated ledger must not create a new opening.
        known = {self.name(i+1) for i in range(self.count)}
        actual = {p.name for p in self.root.glob('trial-*')}
        allow = {self.name(self.count+1)} if self.pending else set()
        require(known<=actual<=known|allow,'missing or orphan window')
        for index,(t,outcome) in enumerate(history):
            if not all_windows and index<len(history)-1:
                continue
            job = self.open_job(t,True)
            try:
                rows,_,end = job.read()
                require(list(end or [])==outcome['closure'] and digest(rows)==outcome['rows'],'changed parent')
                if self.policy in EXPERIMENTS:
                    old = history[index-1][1]['state'] if index else dict(
                        seed=self.seed,last={},seen={},served={},paused={},streak={},
                        denials={},recovery={},readable={})
                    observations = json.loads((job.dir/'observations.json').read_bytes())
                    require(outcome['state']==advance(old,t,rows,observations,self.known),'changed progression')
            finally:
                job.close()

    def trial_fields(self,at):
        pauses = {h:t for h,t in self.state['paused'].items() if t=='review' or t>at}
        fields=dict(policy=self.policy,paused=pauses,streak=dict(self.state['streak']),
                    denials=dict(self.state['denials']),
                    probes={h:n for h,n in self.state['recovery'].items() if h not in pauses})
        if self.policy==CONFIRM:
            fields.update(tail503=list(self.state['tail503']),references=references(self.graph,self.known))
        return fields

    @staticmethod
    def name(number):
        return 'trial-%06d'%number

    def open_job(self,t,exists,hook=lambda *_:None):
        name = self.name(t['number'])
        if exists:
            path=self.root/name/'state.db'
            require(path.is_file() and not path.is_symlink() and path.stat().st_size>0,'lost window checkpoint')
            # Opening the existing file permits SQLite to complete a hot-journal
            # rollback. Never initialize an empty checkpoint as a fresh attempt.
            db=sqlite3.connect(path.as_uri()+'?mode=rw',uri=True)
            try:
                require(db.execute('SELECT name,mode,started FROM identity').fetchall()==[(name,'replay',t['at'])],
                        'missing or replaced identity')
                db.execute('SELECT * FROM dispatch LIMIT 0')
            finally:
                db.close()
        runner=ConfirmationRun if self.policy==CONFIRM else engine['Run']
        return runner(self.root,name,'replay',self.graph,experiment=Opening(t,hook,self.root/'series.db'))

    def review_recent(self,limit=8):
        """Offline review only. Keep availability and last-readable differences distinct."""
        require(not self.lock.closed and type(limit) is int and 2<=limit<=8,'invalid comparison bound')
        self.recover()
        require(self.count>=2 and not self.pending,'two complete openings required')
        def snapshots():
            for raw,result in self.db.execute(
                    'SELECT ticket,result FROM windows ORDER BY n DESC LIMIT ?',(limit,)):
                ticket,outcome=json.loads(raw),json.loads(result)
                job=self.open_job(ticket,True)
                try:
                    rows,_,seal=job.read()
                    require(list(seal or [])==outcome['closure'] and digest(rows)==outcome['rows'],'changed review input')
                    index=job.table_index()
                finally:
                    job.close()
                yield ticket['number'],index
        history=snapshots()
        number,current=next(history)
        prior,previous=next(history)
        compare=engine['tables']['changes']
        delta=compare(previous,current)
        missing={u for u,d in delta['documents'].items() if d['state']=='first readable comparison input'}
        restored={}
        # Search per document. Reopening the provider does not refresh the
        # evidence and must not be reported as a substantive product change.
        while missing:
            pair=next(history,None)
            if not pair:break
            older,index=pair
            readable={u for u in missing if index['documents'][u]['state']=='observed'}
            if not readable:continue
            comparison=compare(index,current)
            for u in sorted(readable):
                entry=comparison['documents'].get(u)
                restored[u]=dict(fromWindow=older,priorIndex=comparison['older'],
                    state=entry['state'] if entry else 'identical bytes',lead=entry)
            missing-=readable
        return dict(number=number,prior=prior,limit=limit,delta=delta,restored=restored,
            noEarlierReading=sorted(missing),reviewCredit=0,claimChangesConfirmed=0,publicationAllowed=False)

    def play(self, *, number, parent, at, budgets, fixtures, hook=lambda *_:None):
        """Input is an exact offline map. No URL, dispatch service or retry route is accepted."""
        require(not self.lock.closed,'closed series')
        self.recover()
        require(type(number) is int and number==self.count+1 and parent==self.head,
                'stale generation')
        engine['validate_time'](at)
        require(at>self.last_at and set(fixtures)==set(self.jobs) and
                set(budgets)==set(map(host,self.jobs)) and all(type(n) is int and 0<=n<=len(self.jobs)
                for n in budgets.values()),'invalid time, input or limits')
        require(all(type(meta) is dict and type(body) is bytes and len(body)<=8388608
                    for meta,body in fixtures.values()),'bounded replay inputs only')
        pauses = {h:t for h,t in self.state['paused'].items()if t=='review' or t>at}
        ticket = dict(contract=self.contract,number=number,parent=parent,at=at,
                      budgets=dict(budgets),paused=pauses,streak=dict(self.state['streak']),
                      order=ordered(self.jobs,self.days,self.state,self.mode,at),
                      inputs={u:digest([meta,sha256(body).hexdigest()])for u,(meta,body)in fixtures.items()})
        if self.policy in EXPERIMENTS:
            require(all((m.get('error') in ('timeout','transport') and 'status' not in m and not b)
                    or ('error' not in m and type(m.get('status')) is int and 100<=m['status']<=599)
                    for m,b in fixtures.values()),'ambiguous or synthetic deferral')
            ticket.update(self.trial_fields(at))
        if self.pending:
            require(ticket==self.pending[0],'changed unfinished opening')
        else:
            with self.db:
                self.db.execute('INSERT INTO windows VALUES(?,?,?,0,NULL,NULL)',(number,encode(ticket),digest(ticket)))
            self.pending = (ticket,0)
        job = self.open_job(ticket,self.pending[1],hook)
        try:
            with self.db:
                self.db.execute('UPDATE windows SET ready=1 WHERE n=?',(number,))
            self.pending = (ticket,1)
            while job.step(23, fixtures.__getitem__,lambda u:hook('committed',u)):
                pass
            end = job.finish()
            rows,_,check = job.read()
            require(end==check,'incomplete evaluation')
            hook('sealed',None)
            packets = json.loads((job.dir/'packets.json').read_bytes())
            require(packets['simulation'] and not packets['prepared'] and not packets['reviewCredit'] and
                    not packets['publicationAllowed'] and len(packets['held'])==len(self.graph['claims']),'invalid authority')
            observations = json.loads((job.dir/'observations.json').read_bytes()) if self.policy in EXPERIMENTS else []
            state = advance(self.state,ticket,rows,observations,self.known)
            outcome = dict(closure=list(end),rows=digest(rows),state=state,credit=0,publication=False)
            seal = digest([digest(ticket),outcome])
            with self.db:
                result = self.db.execute('UPDATE windows SET result=?,seal=? WHERE n=? AND pin=? AND result IS NULL',
                                         (encode(outcome),seal,number,digest(ticket)))
                require(result.rowcount==1,'stale writer')
            self.head,self.last_at,self.count,self.state,self.pending = seal,at,number,state,None
            self.previous = ticket,outcome
            hook('finalized',None)
            return dict(seal=seal,rows=rows,folder=job.dir,ticket=ticket,closure=end,
                        simulation=True,publication=False,credit=0)
        finally:
            job.close()
