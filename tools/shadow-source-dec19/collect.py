import concurrent.futures as cf, datetime as dt, hashlib, html.parser, json, os, pathlib, re, urllib.request as req, urllib.error as err, urllib.parse as url
def now(): return dt.datetime.now(dt.timezone.utc).isoformat(timespec="microseconds")
def hash(b): return hashlib.sha256(b).hexdigest()
allow={'www.splunk.com','help.splunk.com','marketplace.fedramp.gov','www.fedramp.gov','fedramp.gov'}
def safe(u):
    a=url.urlparse(u)
    return a.scheme=="https" and a.netloc in allow
class Redirect(req.HTTPRedirectHandler):
    def redirect_request(self,r,fp,c,m,h,target):
        if not safe(target): raise ValueError('unapproved redirect')
        return super().redirect_request(r,fp,c,m,h,target)
class Visible(html.parser.HTMLParser):
    def __init__(self): super().__init__();self.p=[];self.mute=[]
    def handle_starttag(self,t,attrs):
        if t in ('script','style','noscript'):self.mute.append(t)
    def handle_endtag(self,t):
        if self.mute and self.mute[-1]==t:self.mute.pop()
    def handle_data(self,d):
        if not self.mute:self.p.append(d)
def matches(t, pat): return bool(re.search(pat,t,re.I))
spec={
 'es-licensing88':('https://help.splunk.com/en/splunk-enterprise-security-8/user-guide/8.8/introduction/licensing-for-splunk-enterprise-security',{'essentials_30':r'ES Essentials trial.{0,20}30.day','premier_90':r'ES Premier trial.{0,20}90.day','limits_not_new_ingest':r'do not receive any additional ingestion capacity'}),
 'es-pricing-current':('https://www.splunk.com/en_us/products/pricing.html',{}),
 'es-pricing-models':('https://www.splunk.com/en_us/products/pricing/pricing-models.html',{'es_workload_available':r'Workload pricing is available for.{0,155}Splunk Enterprise Security'}),
 'soar-service':('https://help.splunk.com/en/splunk-soar/soar-cloud/soar-cloud-service-description/the-splunk-soar-service/splunk-soar-cloud-introduction',{'capacity_and_users':r'sized for capacity.{0,30}number of individual users'}),
 'csp-compliance-current':('https://www.splunk.com/en_us/about-splunk/splunk-data-security-and-privacy/compliance-at-splunk.html',{}),
 'csp-service-10.7':('https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details',{'moderate_govcloud':r'FedRAMP Moderate\s+GovCloud','high_govcloud':r'FedRAMP High\s+GovCloud','not_product_entitlement':r'does not indicate that they are authorized'}),
 'csp-market-moderate':('https://www.fedramp.gov/marketplace/products/F1607197917/',{'moderate_id':r'F1607197917','moderate_class':r'Class C.{0,18}Moderate'}),
 'csp-market-high':('https://www.fedramp.gov/marketplace/products/FR2314156865/',{'high_id':r'FR2314156865','high_class':r'Class D.{0,18}High'}),
 'csp-named-high':('https://www.splunk.com/en_us/blog/industries/edge-and-ingest-processors-with-spl2-and-splunk-ai-assistant-achieve-fedramp-high.html',{'named_features':r'Edge and Ingest Processors.{0,100}Splunk AI Assistant.{0,65}FedRAMP High'})
}
out=pathlib.Path('evidence');out.mkdir(); (out/'bytes').mkdir()
def read(item):
    key,(src,checks)=item
    record={'key':key,'url':src,'startedAt':now(),'reviewCredit':0}
    try:
        if not safe(src):raise ValueError('unapproved source')
        op=req.build_opener(Redirect())
        with op.open(req.Request(src,headers={'User-Agent':'VersionCompass scoped shadow documentation check','Accept':'text/html'}),timeout=12) as f:
            b=f.read(8_000_001)
            if len(b)<200 or len(b)>8_000_000:raise ValueError('unexpected size')
            parser=Visible();parser.feed(b.decode('utf-8','replace')); words=' '.join(' '.join(parser.p).split())
            if len(words)<250 or matches(words[:250],r'access denied|request rejected|just a moment'): raise ValueError('non-substantive body')
            digest=hash(b); (out/'bytes'/key).write_bytes(b)
            record.update(http=f.status,finalUrl=f.geturl(),sha256=digest,checks={k:matches(words,p) for k,p in checks.items()})
    except err.HTTPError as e:record.update(http=e.code,reason='source unavailable')
    except Exception as e:record.update(reason=type(e).__name__+': '+str(e)[:140])
    record.update(observedAt=now());return record
with cf.ThreadPoolExecutor(max_workers=4) as pool: rows=list(pool.map(read,spec.items()))
for row in rows: print(json.dumps(row),flush=True)
assert all(r['reviewCredit']==0 for r in rows)
report={'schema':1,'head':os.environ['GITHUB_SHA'],'run':os.environ['GITHUB_RUN_ID'],'attempt':os.environ['GITHUB_RUN_ATTEMPT'],'rows':rows,'publicationAllowed':False}
(out/'receipt.json').write_text(json.dumps(report,sort_keys=True,separators=(',',':')))
