import hashlib, json, re, sys, time, urllib.request, urllib.error, subprocess
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

BASE="https://help.splunk.com/en/"
RULES={
 "release":("release-guide.cloud","splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new"),
 "es":("es-editions.workflows","splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/splunk-enterprise-security-editions-cloud-capability-matrix"),
 "fedramp":("ai.regional-platform","splunk-enterprise/search/splunk-ai-assistant/2.3.6/install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-cloud-customers")}
def stamp():return datetime.now(timezone.utc).isoformat().replace("+00:00","Z")
def normal(s):return ' '.join(s.split()).casefold()
class Extract(HTMLParser):
 def __init__(self):
  super().__init__(); self.row=None; self.cell=None; self.skip=0; self.rows=[]; self.text=[]
 def handle_starttag(self,t,a):
  if t in ('script','style'):self.skip+=1
  if t=='tr':self.row=[]
  if self.row is not None and t in ('td','th'):self.cell=[]
 def handle_endtag(self,t):
  if t in ('script','style'):self.skip=max(0,self.skip-1)
  if t in ('td','th') and self.cell is not None and self.row is not None:self.row.append(normal(' '.join(self.cell)));self.cell=None
  if t=='tr' and self.row is not None:self.rows.append(self.row);self.row=None;self.cell=None
 def handle_data(self,d):
  if not self.skip:
   self.text.append(d)
   if self.cell is not None:self.cell.append(d)
def assess(owner,body):
 p=Extract();p.feed(body.decode('utf-8','strict'));text=normal(' '.join(p.text))
 if owner=='release':
  found=[r for r in p.rows if len(r)==2 and 'python runtime changes' in r[0]]
  if len(found)==1 and 'version 10.7' in text and all(x in found[0][1] for x in ('python 3.9 is turned off by default','python 3.13 remains the default interpreter','python 3.14 is available as an opt-in interpreter')):return 'cloud-10.7-python-defaults'
 if owner=='es':
  headers=[r for r in p.rows if len(r)==3 and r[0]=='version' and 'essentials' in r[1] and 'premier only' in r[2]]
  found=[r for r in p.rows if len(r)==3 and r[0]=='es 8.8']
  if len(headers)==len(found)==1 and 'investigation aggregation' in found[0][1] and 'investigation aggregation' not in found[0][2]:return 'es-8.8-investigation-aggregation-essentials'
 if owner=='fedramp':
  start=text.find('splunk ai assistant for fedramp deployments'); end=text.find('supported regions',start+1)
  if start!=-1 and end>start and end-start<4000:
   sec=text[start:end]
   if 'does not include the agent mode feature' in sec and 'il 2 fedramp deployments' in sec and 'splunk-hosted models only' in sec:return 'saia-2.3.6-documented-fedramp-agent-mode-exclusion'
 return None
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*a,**k):return None
def acquire(url,opener=None,sleep=time.sleep):
 opener=opener or urllib.request.build_opener(NoRedirect()).open
 attempts=[]
 for n in range(2):
  try:
   with opener(urllib.request.Request(url,headers={'User-Agent':'VersionCompass source verification'}),timeout=12) as r:
    if r.status!=200 or r.geturl()!=url or r.headers.get_content_type()!='text/html':return None,attempts+['wrong-response']
    b=r.read(5000001)
    return (b,attempts+['200']) if 0<len(b)<=5000000 else (None,attempts+['invalid-size'])
  except urllib.error.HTTPError as e:
   attempts.append(str(e.code))
   if e.code not in (429,500,502,503,504):break
  except (urllib.error.URLError,TimeoutError):attempts.append('network')
  if n==0:sleep(2)
 return None,attempts
def curl_fetch(req,timeout):
 from email.message import Message
 class Response:
  def __init__(self, url, status, body, mime):
   self.url=url;self.status=status;self.body=body;self.headers=Message();self.headers['content-type']=mime
  def __enter__(self):return self
  def __exit__(self,*args):pass
  def geturl(self):return self.url
  def read(self,n):return self.body[:n]
 url=req.full_url
 p=subprocess.run(['curl','--silent','--show-error','--connect-timeout','5','--max-time',str(timeout),'--max-filesize','5000000','--proto','=https','--write-out','\n%{http_code}\t%{content_type}',url],capture_output=True,timeout=timeout+2)
 if p.returncode in (5,6,7,28,52,55,56):raise urllib.error.URLError('curl transport')
 if p.returncode: return Response(url,0,b'','application/octet-stream')
 b,meta=p.stdout.rsplit(b'\n',1);status,mime=meta.decode().split('\t',1);status=int(status)
 if status>=400:raise urllib.error.HTTPError(url,status,'source http status',{},None)
 return Response(url,status,b,mime or 'application/octet-stream')
def main():
 out=[]
 for owner,(scope,route) in RULES.items():
  url=BASE+route
  body,attempts=acquire(url,opener=curl_fetch)
  try: claim=assess(owner,body) if body else None
  except (ValueError,UnicodeError):claim=None
  out.append({'owner':owner,'scope':scope,'url':url,'observedAt':stamp(),'attempts':attempts,'sha256':hashlib.sha256(body).hexdigest() if body else None,'claimCheck':claim,'status':'narrow-check-passed' if claim else ('source-shape-held' if body else 'source-unavailable'),'publicationAllowed':False})
 print(json.dumps(out,indent=2))
if __name__=='__main__':main()
