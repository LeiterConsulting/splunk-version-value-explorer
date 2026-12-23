"""Inert extraction. Never execute or follow document links. No body leaves the job."""
from html.parser import HTMLParser
from hashlib import sha256
from collections import Counter
import re,json,unicodedata
def digest(x):
    if not isinstance(x,bytes):
        x=json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()
    return sha256(x).hexdigest()
def require(ok,reason):
    if not ok:raise ValueError(reason)
def norm(data):return ' '.join(unicodedata.normalize('NFC',''.join(data)).split())
class Reader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.src=[]; self.cards=[]; self.tr=[]; self.td=None
        self.grid=0; self.blocks=[]; self.rows=[]; self.discard=None; self.count=0
        self.links=[]; self.in_body=False; self.mains=0
    def handle_starttag(self,tag,attrs):
        if self.discard:return
        if tag in ('style','script','noscript','template','svg'):
            self.discard=tag;return
        attr=dict(attrs)
        cl=attr.get('class','')
        if tag=='main':self.in_body=True;self.mains+=1
        if tag=='div' and cl=='article-list-grid':
            require(not self.grid and self.in_body and norm(self.src).endswith('Related Articles'),'wrong boundary')
            self.grid=1;self.count+=1;self.src.append(' [recommendations] ');return
        if self.grid:
            if tag=='div':
                if self.grid==1:require(cl=='article-list-card','unexpected card')
                self.grid+=1
                self.blocks.append(cl)
                require(cl in {'article-list-card','article-card-content','article-card-image','article-card-meta','article-card-description','article-card-category','article-card-read-time','article-card-title'},'unexpected element')
            require(tag in ('div','img','source','a','picture','span','p','strong','em','br','time','h3','h4','h5'),'unknown markup')
            if (tag,cl) in [('a','article-card-category'),('h3','article-card-title')]:self.blocks.append(cl)
            if tag=='a': require((attr.get('href') or '').startswith('/en_us/blog/'),'foreign recommendation')
            return
        if tag=='a' and self.in_body:self.links.append(attr.get('href',''))
        if tag=='tr':self.tr=[]
        if tag in ('td','th'):self.td=[]
        if tag in ('br','li','p','div','h1','h2','h3','tr','td','th','section'):self.handle_data(' ')
    def handle_endtag(self,tag):
        if self.discard:
            if tag==self.discard:self.discard=None
            return
        if tag=='main':self.in_body=False
        if self.grid:
            if tag=='div':self.grid-=1
            return
        if tag in ('td','th') and self.td is not None:self.tr.append(norm(self.td));self.td=None
        if tag=='tr' and self.tr:self.rows.append(self.tr)
        if tag in ('br','li','p','div','h1','h2','h3','tr','td','th','section'):self.handle_data(' ')
    def handle_data(self,s):
        if self.discard:return
        if self.grid:
            if s.strip():self.cards.append(s.strip())
        elif self.in_body:
            self.src.append(s)
        if self.td is not None:self.td.append(s)
def inspect(i,b):
    if i in (89,90,91,94):return {}
    p=Reader();p.feed(b.decode('utf-8'));p.close()
    text=norm(p.src)
    require(p.mains==1 and not p.in_body and not p.discard and len(text)>80, 'missing main')
    # The service article includes changing asset URLs. Its prose is compared separately.
    if i==4:return {'focus':digest(text)}
    if i==28:
        require(len(p.rows)==4 and {r[1] for r in p.rows[1:]}==
                {'ARI-619','BLUERIDGE-26142','BLUERIDGE-26180'},'issue inventory changed')
    if i in (29,53,55,77,78):
        require(not p.rows,'issue rows need review')
        if i==77:require('Release 8.8.0' in text and 'version 8.7.0' in text,'SOAR conflict changed')
    if i not in (49,92,93):return {'focus':digest([text,p.links])}
    if i==49:
        header=['Splunk Enterprise','Splunk Enterprise Security (ES)']
        selected=[r[:2] for r in p.rows if len(r)>1 and r[0].startswith('10.6')]
        require(header in [r[:2] for r in p.rows] and len(selected)==1,'matrix shape')
        host,cell=selected[0]
        require(host=='10.6.0' and cell.startswith('8.4.1*, 8.5.1*, 8.7.x*, 8.8 ') and
                'not compatible with Splunk Enterprise versions 10.6.1 and 10.6.2.' in cell and
                '8.7 and lower are not compatible with the co-hosted KV store version 1.0' in cell,'matrix changed')
        return {'focus':digest([selected,text,p.links]),'oldExactRowAbsent':True}
    counts=Counter(p.blocks)
    require(not p.grid and p.count==1 and len(p.cards)==12 and
            all(counts[k]==3 for k in ('article-list-card','article-card-title','article-card-category','article-card-read-time','article-card-description')),'unexpected recommendations')
    require(all(re.fullmatch('[0-9]+ Minutes? Read',p.cards[j]) for j in (1,5,9)),'unexpected time label')
    require(text.count('[recommendations]')==1 and 'Related Articles [recommendations] /en_us/blog/fragments/about-splunk' in text,'unexpected footer')
    primary=text.split('[recommendations]')[0]
    anchors={92:['October 19, 2026','AWS GovCloud (US)','Eligible stacks','Edge Processor','Essentials tier for Ingest Processor','AI Assistant'],
             93:['September 30, 2026','Keep Apps and Integrations Ready for Updated Versioning','supported product identification methods','version number alone']}
    require(all(x in primary for x in anchors[i]),'substantive change')
    return {'focus':digest([text,p.links]),'cards':digest(p.cards)}
