import hashlib, json, re, sys
from lxml import html

URL='https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/release-notes/whats-new-in-splunk-ai-assistant'
def norm(e): return ' '.join(e.text_content().split())
def one(x,label):
    if len(x)!=1: raise ValueError(label)
    return x[0]
def titled(xs,tag,title):
    a=one([x for x in xs if any(norm(h)==title for h in x.xpath('./'+tag))],title)
    h=one([h for h in a.xpath('./'+tag) if norm(h)==title],title+' heading')
    if not h.get('id') or h.get('id')!=a.get('aria-labelledby'): raise ValueError('heading binding')
    return a,h.get('id')
def validate(raw,source,observed):
    if source!=URL or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{1,9}Z',observed): raise ValueError('source identity')
    d=html.fromstring(raw)
    top,article=titled(d.xpath('//main/article'),'h1',"What's new in Splunk AI Assistant")
    v,heading=titled(top.xpath('./article'),'h2','Version 2.4.0')
    row=one([norm(p) for p in v.xpath('./div/section//li/p') if 'FedRAMP High' in norm(p)],'exact FedRAMP row')
    if not re.fullmatch(r'Splunk AI Assistant is now available in supported Splunk Cloud Platform FedRAMP High environments, with core functionality for generating and explaining SPL\. Agent Mode is not supported in these environments\.',row): raise ValueError('release qualification')
    return {'schema':1,'sourceId':'aiSaiaRelease240','url':source,'observedAt':observed,'sourceSha256':hashlib.sha256(raw).hexdigest(),
      'locator':{'article':article,'versionHeading':heading},'version':'2.4.0','platform':'Splunk Cloud Platform',
      'environment':'supported FedRAMP High','coreSPL':['generation','explanation'],'agentMode':False,
      'readerRoutes':['ai-high','cloud-fedramp-high'],'reviewCredit':0,'publicationAllowed':False}
if __name__=='__main__': print(json.dumps(validate(sys.stdin.buffer.read(),URL,sys.argv[1]),sort_keys=True))
