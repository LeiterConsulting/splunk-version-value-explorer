from zipfile import ZipFile
import hashlib, html, json, re
ROOT='https://help.splunk.com/en/'
path='search/splunk-ai-assistant/'
base=ROOT+'splunk-enterprise/'+path+'2.3.6/'
cloud=ROOT+'splunk-cloud-platform/'+path+'2.4.0/'
about='about-splunk-ai-assistant/about-splunk-ai-assistant'
install='install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-cloud-customers'
checks={
 'aiSaiaAbout': (base+about, [r'Splunk ITSI version 5\.0\.0 and higher and Splunk MCP Server version 1\.2\.1 and higher',r'This feature is available on version 2\.2\.0 or higher of Splunk AI Assistant']),
 'aiSaiaInstall': (base+install, [r'The FedRAMP version of the assistant does not include the Agent Mode feature']),
 'aiSaiaAbout240': (cloud+about, [r'Splunk ITSI version 5\.0\.0 and higher and Splunk MCP Server version 1\.2\.1 and higher',r'This feature is available on version 2\.2\.0 or higher of Splunk AI Assistant']),
}
with ZipFile('captured.zip') as z:
 data=json.loads(z.read('checkpoint.json'))
 rows={x['url']:x for x in data['rows']}; receipts={}
 for k,(url,pats) in checks.items():
  row=rows[url]
  assert row['http']==200 and row['finalUrl']==url,(k,row.get('http'),row.get('finalUrl'))
  b=z.read('bytes/'+row['digest'])
  assert hashlib.sha256(b).hexdigest()==row['digest']
  q=re.sub(r'<(script|style|nav|footer|header)\b[^>]*>.*?</\1>',' ',b.decode(),flags=re.I|re.S)
  t=' '.join(html.unescape(re.sub(r'<[^>]+>',' ',q)).split())
  assert all(re.search(p,t) for p in pats), k
  receipts[k]={f:row[f] for f in ('url','digest','observedAt','http')}
 result={'attempt':data['attempt'],'scope':'advisor.itsi-versions','state':'scoped-source-assertions-passed','receipts':receipts,'confirmed':'Documented minimums: Splunk ITSI 5.0.0, Splunk MCP Server 1.2.1, and Splunk AI Assistant 2.2.0. The 2.4.0 overview still states these minimums. The Cloud installation page excludes Agent Mode from its limited FedRAMP offering.','notEstablished':'Complete pairing, tenant enablement and subagent-specific regional coverage. The installation limitation is not a claim that every ITSI capability is absent in every FedRAMP offering.','readerProof':False,'nativeReviewCredit':0,'publicationAllowed':False}
 print(json.dumps(result,indent=2))
