import copy,hashlib,json,re,sys
from pathlib import Path
from lxml import html
from fedramp_proof import validate as fedramp

GROUPS=[
 ('version-release-watch','release-guide.cloud',[('cloud107Notes','cloud107Notes')]),
 ('es-editions-watch','es-editions.workflows',[('matrix88','matrix88')]),
 ('csp-fedramp-watch','ai.regional-platform',[('aiHighAnnouncement20261019','aiHighAnnouncement20261019'),('aiSaiaRelease240','aiSaiaRelease240')]),
 ('csp-fedramp-watch','cloud-environment.fedramp',[('highAnnouncement20261019','aiHighAnnouncement20261019'),('aiSaiaRelease240','aiSaiaRelease240')])
]
def norm(n): return ' '.join(n.text_content().split())
def only(a,label):
    if len(a)!=1: raise ValueError(label)
    return a[0]
def jsond(p): return json.loads(Path(p).read_bytes())
def source_map(reg,qs,g):
    result={}
    for owner,scope,sources in GROUPS:
        c=only([x for x in reg['capabilities'] if x['id']==scope],'scope')
        if c['primaryOwner']!=owner: raise ValueError('owner drift')
        for id,file in sources:
            rows=[x for x in c['sources'] if x['id']==id]
            if rows:
                url=only(rows,'source uniqueness')['url']
            elif id=='aiSaiaRelease240' and owner=='csp-fedramp-watch':
                url=g['sources'][id]['url']
                if not any(x['capabilityId']==scope and url in x.get('additionalCitationUrls',[]) for x in qs):
                    raise ValueError('unregistered supplemental source')
            else: raise ValueError('missing registered source')
            if file in result and result[file]!=url: raise ValueError('shared source mismatch')
            result[file]=url
    return result
def check(file,raw,url,utc):
    if file=='aiSaiaRelease240':
        p=fedramp(raw,url,utc)
        return ['2.4.0','supported FedRAMP High','core generation and explanation','Agent Mode excluded']
    d=html.fromstring(raw)
    main=only(d.xpath('//main'),'document main')
    title=only(main.xpath('.//h1'),'article heading')
    if file=='cloud107Notes':
        h=only([x for x in main.xpath('./article/article/h2') if norm(x)=='Version 10.7'],'exact Cloud version')
        row=only([x for x in h.getparent().xpath('.//table/tbody/tr') if x.xpath('./td') and norm(x.xpath('./td')[0])=='Python runtime changes'],'Python row')
        cols=row.xpath('./td')
        if len(cols)!=2: raise ValueError('Python columns')
        s=norm(cols[1])
        if not all(x in s for x in ('Python 3.9 is turned off by default','Python 3.13 remains the default interpreter','Python 3.14 is available as an opt-in interpreter')): raise ValueError('Python semantics')
        return ['Cloud 10.7','3.9 off by default','3.13 default','3.14 opt-in']
    if file=='matrix88':
        if norm(title)!='Splunk Enterprise Security Editions Cloud Capability Matrix': raise ValueError('ES page')
        table=only([x for x in main.xpath('.//table') if [norm(h) for h in x.xpath('./thead/tr/th')]==['Version','Essentials (Included in Premier)','Premier Only']],'ES exact table')
        row=only([x for x in table.xpath('./tbody/tr') if x.xpath('./td') and norm(x.xpath('./td')[0])=='ES 8.8'],'ES exact version')
        cols=row.xpath('./td')
        if len(cols)!=3 or 'Investigation Aggregation' not in [norm(x) for x in cols[1].xpath('.//li')] or 'Investigation Aggregation' in norm(cols[2]): raise ValueError('ES edition assignment')
        return ['ES 8.8','Investigation Aggregation in Essentials (included in Premier)']
    if file=='aiHighAnnouncement20261019':
        if 'Splunk AI Assistant Achieve FedRAMP High' not in norm(title): raise ValueError('FedRAMP announcement article')
        row=only([x for x in main.xpath('.//p') if 'help author and explain SPL' in norm(x)], 'SPL announcement paragraph')
        if not re.search(r'Splunk AI Assistant,.*?help author and explain SPL queries.*?has also achieved FedRAMP High authorization',norm(row)): raise ValueError('FedRAMP announcement scope')
        return ['FedRAMP High announcement','Assistant SPL authoring/explanation']
    raise ValueError('unknown source')
def packet(results):
    return [{'owner':o,'scope':s,'state':'ready-for-shadow-audit' if all(results.get(f,{}).get('state')=='checked' for _,f in files) else 'deferred',
     'sources':[i for i,_ in files],'reviewCredit':0,'productionAllowed':False} for o,s,files in GROUPS]
def run():
    r,qs,g=[jsond(p) for p in ['coverage.json','questions.json','guidance.json']]
    assert r['registryVersion']=='1.5.4'
    results={}
    for file,url in source_map(r,qs,g).items():
        status,final=Path(file+'.http').read_text().strip().split('\t',1)
        utc=Path(file+'.time').read_text().strip()
        if (status,final)!=('200',url):
            results[file]={'state':'unavailable','http':status,'observedAt':utc}; continue
        raw=Path(file+'.html').read_bytes()
        try: value=check(file,raw,url,utc)
        except ValueError as e: results[file]={'state':'held','reason':str(e)}; continue
        results[file]={'state':'checked','url':url,'observedAt':utc,'sha256':hashlib.sha256(raw).hexdigest(),'facts':value}
    return {'inputSources':results,'pendingAudits':packet(results),'submitted':False}
if __name__=='__main__': print(json.dumps(run(),sort_keys=True))
