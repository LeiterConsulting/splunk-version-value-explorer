import hashlib,json,re,sys
from pathlib import Path
from lxml import html

TITLE='Install Splunk AI Assistant for Splunk Enterprise customers with Splunk Cloud Connect'
URL='https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-enterprise-customers-with-splunk-cloud-connect'
def one(items, label):
    if len(items)!=1: raise ValueError(label)
    return items[0]
def norm(el): return ' '.join(el.text_content().split())
def direct(root, level, title):
    h=one([x for x in root.xpath(f'./{level}') if norm(x)==title],title)
    if not h.get('id') or root.get('aria-labelledby')!=h.get('id'): raise ValueError(title+' locator')
    return h.get('id')
def digest(b): return hashlib.sha256(b).hexdigest()
def extract(raw, observed):
    d=html.fromstring(raw)
    a=one([x for x in d.xpath('//main/article') if any(norm(t)==TITLE for t in x.xpath('./h1'))], 'article')
    title=direct(a,'h1',TITLE)
    def section(name):
        s=one([x for x in a.xpath('./article') if any(norm(h)==name for h in x.xpath('./h2'))],name)
        return s,direct(s,'h2',name)
    p,ph=section('Prerequisites')
    v,vh=section('Version compatibility')
    req={
       'license': ('Splunk Enterprise:',r'Version 10\.4 or higher, with a qualifying paid license\.'),
       'region': ('Region:',r'Select a supported AWS commercial region during setup\.'),
    }
    for key,(prefix,pattern) in req.items():
        item=one([norm(x) for x in p.xpath('./div//li/p') if norm(x).startswith(prefix)],key)
        if not re.match(pattern,item.removeprefix(prefix).strip()): raise ValueError(key+' wording')
    caution=one([x for x in a.xpath('./div/section//div') if 'note_caution' in x.get('class','').split()], 'fresh setup locator')
    if 'requires a fresh setup, and existing chat history will not carry over' not in norm(caution): raise ValueError('fresh setup')
    header=['Splunk AI Assistant version','Splunk Cloud Connect version','Splunk Enterprise version']
    table=one([t for t in v.xpath('./div//table') if [[norm(c) for c in r.xpath('./th')] for r in t.xpath('./thead/tr')]==[header]], 'compatibility table')
    rows=[[norm(c) for c in r.xpath('./td')] for r in table.xpath('./tbody/tr')]
    row=one([r for r in rows if r and r[0]=='2.4.0'], 'compatibility row')
    if row!=['2.4.0','2.0.x','10.4.x and higher']: raise ValueError('compatibility columns')
    evidence={'schema':1,'url':URL,'observedAt':observed,'sourceSha256':digest(raw),
      'locator':{'article':title,'prerequisites':ph,'compatibility':vh,'freshSetup':'article overview caution'},
      'requirements':{'qualifyingPaidLicense':True,'supportedCommercialAWS':True,'freshSetup':True,'existingChatHistoryCarriesOver':False},
      'documentedCompatibility':dict(zip(header,row)),
      'boundary':{'esEntitlementInferred':False,'reviewCredit':0,'publish':False}}
    return evidence
if __name__=='__main__':
 print(json.dumps(extract((sys.stdin.buffer.read() if sys.argv[1]=='-' else Path(sys.argv[1]).read_bytes()),sys.argv[2]),sort_keys=True))
