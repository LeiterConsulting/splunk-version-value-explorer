"""Private table observations. Only digests, counts and bounded reason codes leave the parser.

A physical grid describes the received HTML, never product eligibility. Multiple
header references, spans and visual content require a separate scope review.
"""
from collections import Counter, defaultdict
from hashlib import sha256
from html.parser import HTMLParser
import json
import re

SCHEMA = 'table-inspection-v1'
def digest(value):
    return sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',',':')).encode()).hexdigest()
def norm(value):
    return ' '.join(value.split())
def insist(ok):
    if not ok:
        raise ValueError('unresolved structure')

class Document(HTMLParser):
    """No navigation or execution. Bound parser work independently for each response."""
    void = set('area base br col embed hr img input link meta param source track wbr'.split())
    inactive = {'script','style','template','noscript'}
    headings = {'h'+str(n):n for n in range(1,7)}
    tracked = set('thead tbody tfoot tr th td table'.split())
    def __init__(self):
        super().__init__()
        self.roots = self.count = self.depth = 0
        self.skip = []
        self.inside = False
        self.events = []
        self.focus = []
        self.heading = None
        self.outline = []
        self.starts = []
        self.ids = Counter()
        self.hidden = []
        self.hidden_depth = 0

    def charge(self):
        self.count += 1
        insist(self.count <= 250000)

    def handle_starttag(self,t,attributes):
        self.charge()
        if t in self.inactive:
            self.skip.append(t)
            return
        if self.skip:
            return
        a = dict(attributes)
        ident = a.get('id')
        if ident:
            self.ids[ident] += 1
        # Track blocked ancestors as well as the table itself. A hidden copy
        # cannot substitute for a visible table, even if both have identical text.
        blocked = ('hidden' in a or 'inert' in a or (a.get('aria-hidden') or '').strip().lower()=='true'
            or bool(re.search(r'(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))',a.get('style') or '',re.I)))
        if t not in self.void:
            if blocked or self.hidden:
                self.hidden.append((t,blocked))
                self.hidden_depth += int(blocked)
                insist(len(self.hidden)<=256)
        if t == 'main':
            self.inside = True
            self.roots += 1
        if not self.inside:
            return
        insist(len(a)==len(attributes))
        if t in self.headings and not self.depth:
            insist(self.heading is None)
            level = self.headings[t]
            while self.focus and self.focus[-1]['level']>=level:
                self.focus.pop()['end']=len(self.events)
            ancestors=[(x['level'],x['label'],x['anchor'],x['hidden']) for x in self.focus]
            self.heading = dict(tag=t,level=level,ident=ident,words=[],start=len(self.events),
                hidden=bool(self.hidden_depth),path=ancestors)
        if t=='table':
            if not self.depth:
                insist(not self.heading and len(self.starts)<256)
                self.starts.append(dict(start=len(self.events),ident=ident,ancestors=list(self.focus),
                    blocked=bool(self.hidden_depth)))
            self.depth += 1
        if self.depth and blocked:
            self.starts[-1]['blocked']=True
        self.events.append((t,sorted(a.items())))

    def handle_startendtag(self,t,attrs):
        self.handle_starttag(t,attrs)
        if t not in self.void:self.handle_endtag(t)

    def handle_endtag(self,t):
        self.charge()
        if self.skip:
            if t in self.inactive:insist(self.skip.pop()==t)
            return
        if self.hidden and t not in self.void:
            tag,flag=self.hidden.pop()
            insist(tag==t)
            self.hidden_depth-=int(flag)
        if not self.inside:return
        self.events.append(('/'+t,None))
        if self.heading and t==self.heading['tag']:
            h=self.heading
            h['label']=digest(norm(''.join(h.pop('words'))))
            h['anchor']=digest(h['ident']) if h['ident'] else None
            self.focus.append(h)
            self.outline.append(h)
            self.heading=None
        if t=='table':
            insist(self.depth>0)
            self.depth-=1
            if not self.depth:self.starts[-1]['end']=len(self.events)
        if t=='main':
            insist(not self.depth and not self.heading)
            while self.focus:self.focus.pop()['end']=len(self.events)
            self.inside=False

    def handle_data(self,text):
        if not self.inside or self.skip:return
        self.charge()
        if self.heading:self.heading['words'].append(text)
        if norm(text):self.events.append(('text',norm(text)))

    def read(self,raw,anchors):
        self.feed(raw.decode('utf-8','strict'))
        self.close()
        insist(self.roots==1 and not self.inside and not self.skip and not self.depth)
        # Expose only exact, already registered heading identities. No new
        # anchor or arbitrary heading from a response enters a packet.
        regions={}
        for fragment,title in anchors.items():
            hits=[h for h in self.outline if h['ident']==fragment and h['label']==digest(title) and not h['hidden']]
            if len(hits)==self.ids[fragment]==1:
                h=hits[0]
                regions[digest(fragment)]=h
        out=[]
        for index,part in enumerate(self.starts,1):
            ident=part['ident']
            path=[(h['level'],h['label'],h['anchor']) for h in part['ancestors']]
            events=self.events[part['start']:part['end']]
            item=dict(ordinal=index,identity=digest(ident) if ident and self.ids[ident]==1 else None,
                heading=digest(path),ancestors=[x[-1] for x in path if x[-1]],
                text=digest([v for t,v in events if t=='text']),structure=digest(events),
                withoutImageSources=digest([(t,[(k,v) for k,v in attrs if k!='src'] if t=='img' else attrs)
                                            for t,attrs in events]),
                media=sum(t in ('img','svg','object','picture','video','audio','canvas') for t,_ in events))
            try:
                insist(not part['blocked'] and item['identity'])
                item.update(grid(events,self.ids))
            except (TypeError,ValueError,KeyError,IndexError):
                item['association']='unresolved'
            out.append(item)
        for anchor,h in regions.items():
            # Scope includes the enclosing headings and structural eligibility.
            # Duplicate IDs elsewhere can invalidate an otherwise identical grid.
            bindings=[(t['identity'],t['heading'],t['association']) for t in out if anchor in t['ancestors']]
            regions[anchor]=digest([h['path'],self.events[h['start']:h['end']],bindings])
        return dict(state='observed',main=digest(self.events),tables=out,regions=regions)

def grid(events,unique):
    """One header row and physical row positions only. Never guess a row key."""
    stack=[];groups=[];header=[];rows=[];coords=[];labels=[];row=None
    positional=False
    for t,a in events:
        if t=='text':
            if stack and stack[-1] in ('th','td'):cell.append(a)
            elif 'tr' in stack:insist(False)
            continue
        if a is not None:
            fields=dict(a)
            insist(all(fields.get(k,'1')=='1' for k in ('rowspan','colspan','span')))
        if t.lstrip('/') not in Document.tracked:continue
        if t.startswith('/'):
            insist(stack and stack.pop()==t[1:])
            if t in ('/td','/th'):
                if t=='/th':labels.append(norm(' '.join(cell)))
                row.append(digest(cell))
            elif t=='/tr':
                insist(row and len(header)>=2 and len(row)==len(header))
                rows.append(row)
                row=None
            continue
        if t=='table':insist(not stack)
        elif t in ('thead','tbody','tfoot'):
            insist(stack==['table'])
            groups.append(t)
        elif t=='tr':
            insist(stack==['table','tbody' if rows else 'thead'])
            row=[]
        elif t in ('th','td'):
            insist(stack==['table','tbody' if rows else 'thead','tr'] and (t=='td')==bool(rows))
            cell=[]
            if t=='th':
                ident=fields.get('id')
                insist(ident and unique[ident]==1 and fields.get('scope','col')=='col')
                header.append(ident)
            else:
                refs=(fields.get('headers') or '').split()
                insist(len(row)<len(header) and (refs==header or refs==[header[len(row)]]))
                positional |= refs==header
                insist(len(coords)<4096)
                coords.append([len(rows),len(row)+1])
        stack.append(t)
    insist(groups==['thead','tbody'] and not stack and len(rows)>1 and all(labels) and len(set(labels))==len(labels))
    insist(sum(t=='col' for t,_ in events) in (0,len(header)))
    return dict(association='positional' if positional else 'column IDs',width=len(header),rows=len(rows)-1,
        blank=sum(c==digest([]) for row in rows[1:] for c in row),grid=digest(rows),
        header=digest(rows[0]),cells=cell_digests(events,coords))

def cell_digests(events,coords):
    values=[]
    for i,(t,_) in enumerate(events):
        if t=='td':start=i
        if t=='/td':values.append(digest(events[start:i+1]))
    insist(len(coords)==len(values))
    return values

def examine(row,raw,anchors):
    """Deferrals are separate from unsuccessful attempts and confirmed link breakage."""
    if row.get('indeterminate'):return {'state':'indeterminate'}
    if row.get('error')=='provider-deferred':return {'state':'deferred'}
    if row.get('status')!=200 or not row.get('complete') or not raw:
        return {'state':'retrieval incomplete'}
    if len(raw)>8388608:return {'state':'outside bounds'}
    if not re.fullmatch(r'(?:text/html|application/xhtml\+xml)(?:\s*;\s*charset="?utf-8"?)?',row.get('contentType','') or '',re.I):
        return {'state':'structure unresolved'}
    if not re.search(rb'</html\s*>',raw,re.I) or re.search(rb'access denied|checking your browser|<title[^>]*>[^<]*(?:not found|sign in|captcha)',raw,re.I):
        return {'state':'structure unresolved'}
    try:
        return Document().read(raw,anchors)
    except (ValueError,TypeError,KeyError,IndexError,RecursionError,AssertionError,OverflowError):
        return {'state':'structure unresolved'}

def assignments(graph):
    """Use existing role and fragment bindings. Every input is ordered as in evidence.json."""
    destination={p['original']:p['checked'] for p in graph['locations']}
    for claim in graph['claims']:
        order=[]
        for s in claim['sources']:
            order.append((s['url'],'primary',s['id']))
            if s['url'] in destination:
                order.append((destination[s['url']],'destination',s['id']))
        for a in claim['alternatives']:
            order.append((a['url'],'limited',a['sourceId']))
        yield claim,order

def observe_document(row,raw,headings):
    url = row['url']
    targets={k.partition('#')[2]:v for k,v in headings.items() if k.partition('#')[0]==url}
    insist(len(raw)==row['size'] and sha256(raw).hexdigest()==row['body'])
    try:
        proof=examine(row,raw,targets)
    except Exception:
        # Unexpected parser failures never erase a valid receipt or block a
        # sibling. Keep them visible and do not persist exception strings.
        proof={'state':'parser error'}
    return dict(proof,body=row['body'] if raw else None,receipt=digest(row),
                transport=row.get('error') or row.get('status'),
                at=None if proof['state'] in ('indeterminate','deferred') else row['at'])

def inspection(graph,documents,evidence,context):
    uses=defaultdict(list)
    for claim,order in assignments(graph):
        key=claim['key']
        binding=evidence[key]
        insist(binding['binding']==claim['binding'] and len(order)==len(binding['inputs']))
        for (url,role,sid),ref in zip(order,binding['inputs']):
            base,_,fragment=url.partition('#')
            page=documents[base]
            insist((ref['url'],ref['role'],ref['body'])==(url,role,page['body']))
            if page['at']:insist(page['at']==ref['at'])
            loc=digest(fragment) if fragment else None
            matched=bool(loc and loc in page.get('regions',{}))
            uses[base].append(dict(key=key,sourceId=sid,role=role,binding=claim['binding'],
                fragment=loc,matched=matched,outcome=ref['outcome'],evidence=binding['identity']))
    insist(set(uses)==set(documents))
    return dict(schema=SCHEMA,context=context,documents=documents,uses=dict(uses),
                reviewCredit=0,publicationAllowed=False,claimChangesConfirmed=0)

def pair_tables(before,after):
    """Identify tables by their unique ID and heading path, never by ordinal.
    A row number is just a locator. Insertion or reordering does not identify a claim.
    """
    def keyed(items):
        counts=Counter(r['identity'] for r in items)
        return {r['identity']:r for r in items if r['identity'] and counts[r['identity']]==1}
    old=keyed(before); new=keyed(after)
    changes=[]
    if len(old)!=len(before) or len(new)!=len(after):
        changes.append(dict(change='table identity unresolved'))
    elif old.keys()!=new.keys():
        changes.append(dict(change='table set changed',added=len(new.keys()-old.keys()),removed=len(old.keys()-new.keys())))
    for ident,x in new.items():
        if ident not in old:continue
        previous=old[ident]
        change=dict(ordinal=x['ordinal'],identity=ident,heading=x['heading'])
        if previous['heading']!=x['heading']:
            changes.append(dict(change,change='heading context changed'))
            continue
        if previous['ordinal']!=x['ordinal']:
            changes.append(dict(change,change='table order changed'))
        if (previous['structure']==x['structure'] and previous['association']==x['association']):continue
        if previous['association']!=x['association'] or 'grid' not in previous or 'grid' not in x:
            reason='inspect ambiguous structure'
        elif previous['header']!=x['header'] or (previous['rows'],previous['width'])!=(x['rows'],x['width']):
            reason='check axes and layout'
        elif previous['withoutImageSources']==x['withoutImageSources'] and previous['structure']!=x['structure']:
            reason='image address changed'
        elif previous['text']!=x['text']:
            reason='cell or table text changed'
        elif previous['grid']!=x['grid']:
            reason='positions changed with identical text'
        else:
            reason='markup or media changed'
        if ('grid'in previous and 'grid'in x and previous['header']==x['header'] and
            previous['rows']==x['rows'] and previous['width']==x['width']):
            cells=[[i//x['width']+1,i%x['width']+1] for i,(a,b) in enumerate(zip(previous['cells'],x['cells'])) if a!=b]
            change.update(locators=cells[:32],changedCells=len(cells))
        changes.append(dict(change,change=reason))
    return changes

def difference(before,after):
    if after['state']!='observed':
        return after['state'],[]
    if before['state']!='observed':
        return 'first readable comparison input',[]
    if before['body']==after['body']:return 'identical bytes',[]
    # Conditions outside a table (especially a nearby qualifier) also count.
    if before['main']==after['main'] and before['tables']==after['tables'] and before['regions']==after['regions']:
        return 'change outside parsed region',[]
    changes=pair_tables(before['tables'],after['tables'])
    return ('table change' if changes else 'surrounding context changed'),changes

def changes(previous,current):
    """Route changes and unresolved uses independently. No approval semantics."""
    insist(previous['schema']==current['schema']==SCHEMA and
           previous['context']['mode']==current['context']['mode'] and
           previous['context']['asOf']<current['context']['asOf'] and
           previous['documents'].keys()==current['documents'].keys())
    stable=lambda uses:[(u['key'],u['binding'],u['sourceId'],u['role'],u['fragment']) for u in uses]
    def available(u):
        return u['outcome'] in ('received','matched','changed') and (not u['fragment'] or u['matched'])
    documents={};by_key=defaultdict(list);outstanding={};pending={};ambiguous={}
    for url,new in current['documents'].items():
        old=previous['documents'][url]
        prior,uses=previous['uses'][url],current['uses'][url]
        insist(stable(prior)==stable(uses))
        stale=bool(old['at'] and new['at'] and (new['at']<old['at'] or
             (old['at']==new['at'] and new['body']!=old['body'])))
        state,items=('chronology unresolved',[]) if stale else difference(old,new)
        # Repeated unresolved observations stay on the worklist, even when
        # identical pages have no new changes to announce.
        if new['state']!='observed' or stale:
            outstanding[url]=dict(state=state,transport=new['transport'],assignments=sorted({u['key'] for u in uses}))
        invalid=[t['ordinal'] for t in new.get('tables',[]) if t['association']=='unresolved']
        if invalid:ambiguous[url]=invalid
        blocked=[{k:u[k] for k in ('key','sourceId','role','fragment','outcome','matched')} for u in uses
                 if stale or new['state']!='observed' or not available(u)]
        if blocked:pending[url]=blocked
        same=(old['state'],old['body'],old['transport'])==(new['state'],new['body'],new['transport'])
        entry=dict(state=state,before=old['body'],after=new['body'],tables=items,uses=[])
        for before,u in zip(prior,uses):
            fragment=u['fragment']
            if not stale and same:
                if (before['outcome'],before['matched'])==(u['outcome'],u['matched']):continue
                entry['state']='assessment changed'
            if stale:level='chronology unresolved'
            elif new['state']!='observed' or u['outcome'] not in ('received','matched','changed'):level='inspection unavailable'
            elif u['role']=='limited':level='limited alternative only'
            elif u['role']=='destination':level='check redirect separately'
            elif fragment and not u['matched']:level='section unresolved'
            elif same and not available(before):level='inspection recovered'
            elif not fragment:level='document only'
            elif fragment not in old.get('regions',{}):level='section unresolved'
            elif old['regions'][fragment]!=new['regions'][fragment]:level='named section changed'
            else:level='outside named section'
            ref=dict(key=u['key'],binding=u['binding'],sourceId=u['sourceId'],role=u['role'],
                     fragment=fragment,scope=level,observation=u['outcome'],previousObservation=before['outcome'])
            entry['uses'].append(ref)
            by_key[u['key']].append(dict(document=url,id=digest([url,ref,entry['state'],old['body'],new['body']]),**ref))
        if entry['uses']:documents[url]=entry
    return dict(schema=SCHEMA,older=digest(previous),newer=digest(current),documents=documents,
        byAssignment=dict(by_key),outstanding=outstanding,outstandingUses=pending,ambiguousTables=ambiguous,
        claimChangesConfirmed=0,reviewCredit=0,publicationAllowed=False)
