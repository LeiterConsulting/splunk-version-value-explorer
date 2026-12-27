"""Bounded offline section checks. No navigation, form execution or response text in output."""
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from datetime import datetime

HERE = Path(__file__).resolve().parent
RULES = json.loads((HERE/'section-expectations.json').read_bytes())
HEADINGS = json.loads((HERE/'location-headings.json').read_bytes())
def require(ok):
    if not ok:
        raise ValueError('Unproven section')
def words(s):
    return ' '.join(s.split())
def digest(data):
    return hashlib.sha256(data).hexdigest()

class Reader(HTMLParser):
    """Only accept the visible heading and its own nonempty section in one main region."""
    def __init__(self,fragment):
        super().__init__()
        self.fragment=fragment
        self.main=self.roots=self.articles=self.article=self.tables=self.matches=0
        self.blocked=[]
        self.path=[]
        self.widgets=[]
        self.intros=[]
        self.tag=None
        self.focus=None
        self.scope=[]
        self.done=False
        self.ids=0
        self.table=None
        self.row=None
        self.cell=None
        self.completed=[]
    def handle_starttag(self,t,pairs):
        attr=dict(pairs)
        ids=[v for k,v in pairs if k=='id']
        hit=self.fragment and self.fragment in ids
        if hit:
            self.ids+=ids.count(self.fragment)
            require(len(ids)==1)
        if self.blocked:
            if self.blocked[-1]==t:self.blocked.append(t)
            return
        style=re.sub(r'\s+','',attr.get('style') or '').lower()
        if (t in ('script','style','noscript','template','nav','aside','footer','header','iframe','object')
            or 'hidden'in attr or (attr.get('aria-hidden') or '').lower()=='true'
            or 'display:none'in style or 'visibility:hidden'in style):
            if t not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):
                self.blocked.append(t)
            return
        if t=='main':
            self.roots+=1
            self.main+=1
        if t=='article':
            if not self.article:self.articles+=1
            self.article+=1
        if not (self.article if not self.fragment else self.main):return
        names=(attr.get('class') or '').split()
        if not self.fragment:
            if t=='table':
                require(self.table is None)
                self.tables+=1
                self.table=(self.path[:],[])
            if t=='tr':
                require(self.table and self.row is None)
                self.row=[]
            if t in ('th','td'):
                require(self.row is not None and self.cell is None and not ('colspan'in attr or 'rowspan'in attr))
                self.cell=(t,[])
        if re.fullmatch(r'h[1-6]',t):
            if self.focus and int(t[1])<=self.focus:self.done=True
            if hit:
                self.focus=int(t[1])
                self.matches+=1
            require(not self.tag)
            self.tag=t
            self.buf=[]
        if self.article and not self.fragment:
            if t=='p' and 'shortdesc' in names:
                require(not self.tag)
                self.tag=t
                self.buf=[]
            markers=[s for s in names if s.upper().startswith('JIRA:')]
            if markers:
                require(t=='p' and 'rna'in names and len(markers)==1)
                self.widgets.append((markers[0],list(self.path)))
    def handle_endtag(self,t):
        if self.blocked:
            if t==self.blocked[-1]:self.blocked.pop()
            return
        if self.article and not self.fragment:
            if t in ('th','td'):
                require(self.cell and self.cell[0]==t)
                self.row.append((t,words(''.join(self.cell[1]))))
                self.cell=None
            if t=='tr':
                require(self.table and self.row and self.cell is None)
                self.table[1].append(self.row)
                self.row=None
            if t=='table':
                require(self.table and self.row is None)
                self.completed.append(self.table)
                self.table=None
        if self.tag==t:
            title=words(''.join(self.buf))
            if t=='p':self.intros.append(title)
            else:
                level=int(t[1])
                self.path=self.path[:level-1]+[title]
                if self.focus and not self.done and level==self.focus:
                    require(title)
                    self.heading=title
            self.tag=None
        if t=='article':self.article-=1
        if t=='main':self.main-=1
    def handle_data(self,text):
        if self.blocked:return
        if self.cell:self.cell[1].append(text)
        if self.tag:self.buf.append(text)
        if self.focus and not self.done and self.main and not self.tag and words(text):self.scope.append(words(text))
    def inspect(self,raw,rule,at):
        self.feed(raw.decode())
        self.close()
        require(not self.main and not self.article and not self.blocked and self.tag is None)
        if self.fragment:
            require(self.roots==1 and self.matches==self.ids==1 and self.scope and hasattr(self,'heading'))
            return dict(kind='named heading',heading=digest(self.heading.encode()),
                section=digest(json.dumps(self.scope,ensure_ascii=False,separators=(',',':')).encode()))
        expected=rule['expected']
        require(self.articles==1 and self.widgets==[(w,expected['headings'])for w in expected['widgets']])
        versions={v for p in self.intros for v in re.findall(r'\b\d+(?:\.\d+)+\b',p)}
        # Inline examples and unfilled widgets can coexist. The examples
        # alone cannot establish a complete list for the release.
        items=[]
        if self.tables:
            require(expected['id']=='es-fixed' and self.tables==len(self.completed)==1)
            path,rows=self.completed[0]
            require(path==expected['headings'] and len(rows)>1 and
                rows[0]==[('th','Date resolved'),('th','Issue number'),('th','Description')])
            numbers=set()
            for row in rows[1:]:
                require([t for t,_ in row]==['td']*3)
                when,number,detail=[x for _,x in row]
                day=datetime.strptime(when,'%m-%d-%Y')
                require(day.strftime('%m-%d-%Y')==when and day.date().isoformat()<=at[:10])
                require(number not in numbers and re.fullmatch(r'(?:SECHELP|SOLNESS|BLUERIDGE|SPL|UEBA|SINT|ARI)-[0-9]+',number) and detail)
                numbers.add(number)
                items.append(dict(number=number,date=day.date().isoformat(),digest=digest(detail.encode())))
        return dict(kind='issue template',record=expected['id'],release=expected['release'],
                    widgets=len(self.widgets),tables=self.tables,itemized=bool(items),items=items,complete=False,
                    conflict=any(x!=expected['release'] for x in versions))

def inspect(url,raw,at):
    require(0<len(raw)<=8388608)
    rule=RULES.get(url)
    if rule and rule['type']=='section':
        sys.path.insert(0,str(HERE))
        from provider_sections import extract
        out=extract(url,raw)
        require(out and not out['accepted'] and out['credit']==0 and out['sections'])
        return out
    if rule and rule['type']=='issue':
        return Reader(None).inspect(raw,rule,at)
    fragment=url.partition('#')[2]
    require(fragment and not rule and url in HEADINGS)
    out=Reader(fragment).inspect(raw,rule,at)
    require(out['heading']==digest(HEADINGS[url].encode()))
    return out
if __name__=='__main__':
    try:
        row=inspect(sys.argv[1],sys.stdin.buffer.read(8388609),sys.argv[2])
        print(json.dumps(dict(row,credit=0,accepted=False),allow_nan=False))
    except (ValueError,KeyError,TypeError,IndexError,RecursionError):
        sys.exit(2)
