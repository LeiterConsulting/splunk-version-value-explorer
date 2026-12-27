"""Only synthetic bytes. No use of the transport adapter."""
import json,runpy,hashlib
from copy import deepcopy
m=runpy.run_path('scripts/table_evidence.py')
raw=b'''<html><main><section><h2 id="now">Current</h2>
<table id="a"><thead><tr><th id="v">Version</th><th id="e">Essentials</th><th id="p">Premier</th></tr></thead>
<tbody><tr><td headers="v e p">8.8</td><td headers="v e p"></td><td headers="v e p">X</td></tr></tbody></table>
<p>Only on Cloud</p></section><section><h2 id="old">Older</h2>
<table id="b"><thead><tr><th id="i">Icon</th><th id="d">Description</th></tr></thead>
<tbody><tr><td headers="i">Pending</td><td headers="d"><img src="example" alt="Waiting"></td></tr></tbody></table>
</section></main></html>'''
def row(body):
    return dict(url='https://example.invalid/doc',status=200,complete=True,body=hashlib.sha256(body).hexdigest(),
                size=len(body),contentType='text/html',at='2026-12-26T00:00:00Z')
def check(body):
    return m['observe_document'](row(body),body,{'https://example.invalid/doc#now':'Current'})
old=check(raw)
def difference(body):
    return m['difference'](old,check(body))

assert [t['association'] for t in old['tables']]==['positional','column IDs']
moved=raw.replace(b'></td><td headers="v e p">X',b'>X</td><td headers="v e p">')
state,edits=difference(moved)
assert state=='table change' and len(edits)==1
assert edits[0]['change']=='positions changed with identical text' and edits[0]['locators']==[[1,2],[1,3]]
for edit in [raw.replace(b'<table id="a"',b'<table hidden id="a"'),
             raw.replace(b'<td headers=',b'<td colspan="2" headers=',1),
             raw.replace(b'<main>',b'<main aria-hidden="true">'),
             raw.replace(b'<main>',b'<main><span id="v"></span>'),
             raw.replace(b'<td headers="v e p">8.8',b'<td headers="e">8.8')]:
    assert check(edit)['tables'][0]['association']=='unresolved'
assert difference(raw.replace(b'id="a"',b'id="b"'))[1][0]['change']=='table identity unresolved'
assert difference(raw.replace(b'Only on Cloud',b'Check deployment'))==('surrounding context changed',[])
assert difference(raw.replace(b'Current',b'Proposed'))[1][0]['change']=='heading context changed'

new=check(raw.replace(b'example',b'new-image'))
assert new['regions']==old['regions'] and len(old['regions'])==1
state,edits=m['difference'](old,new)
assert state=='table change' and len(edits)==1
assert edits[0]['ordinal']==2 and edits[0]['change']=='image address changed'
assert edits[0]['locators']==[[1,2]]
assert 'new-image' not in json.dumps(new) and 'Premier' not in json.dumps(new)
assert not check(raw.replace(b'id="old"',b'id="now"'))['regions']
for body in [raw.replace(b'<main>',b'<main></main><main>'),b'<html><main>',raw.replace(b'Version',b'\xff'),
             raw.replace(b'<html>',b'<html><title>Sign in</title>')]:
    assert check(body)['state']=='structure unresolved'
for meta,state in [({'error':'provider-deferred'},'deferred'),({'indeterminate':True},'indeterminate'),({'status':404},'retrieval incomplete')]:
    v=m['observe_document']({**row(b''),**meta},b'',{})
    assert v['state']==state and not v['body']
    if state!='retrieval incomplete':assert v['at'] is None
try:m['observe_document'](row(raw),raw+b'X',{})
except ValueError:pass
else:raise AssertionError('altered bytes accepted')
def broken(*args):raise RuntimeError('private body')
saved=m['Document'].read
m['Document'].read=broken
try:
    result=check(raw)
    assert result['state']=='parser error' and 'private body' not in json.dumps(result)
finally:m['Document'].read=saved
assert check(raw)==old

def record(doc,day):
    doc=deepcopy(doc)
    doc['at']='2026-12-2%dT00:00:00Z'%day
    use=dict(key='only',binding='a',sourceId='s',role='primary',fragment=m['digest']('now'),matched=True,outcome='received')
    return dict(schema=m['SCHEMA'],documents={'u':doc},context={'mode':'replay','asOf':doc['at']},uses={'u':[use]})
a,b=record(old,4),record(new,5)
before=deepcopy([a,b])
result=m['changes'](a,b)
assert [a,b]==before and result['byAssignment']['only'][0]['scope']=='outside named section'
assert result['reviewCredit']==result['claimChangesConfirmed']==0 and not result['publicationAllowed']
for fault in ['direction','binding','mode','graph']:
    x,y=deepcopy(a),deepcopy(b)
    if fault=='direction':x,y=y,x
    if fault=='binding':y['uses']['u'][0]['binding']='other'
    if fault=='mode':x['context']['mode']='retained'
    if fault=='graph':y['documents'].pop('u')
    try:m['changes'](x,y)
    except ValueError:pass
    else:raise AssertionError(fault)
lost=dict(state='retrieval incomplete',body=None,transport=503)
a,b=record(lost,4),record(lost,5)
r=m['changes'](a,b)
assert 'u' in r['outstanding'] and not r['byAssignment']

# One bad sibling cannot hide a second, still-identifiable table.
for edit in (b'id="renamed"',b'aria-label="unknown"'):
    body=raw.replace(b'id="a"',edit).replace(b'example',b'new-image')
    items=difference(body)[1]
    assert len(items)==2 and items[-1]['locators']==[[1,2]]
    assert items[0]['change'] in ('table identity unresolved','table set changed')

# The exact heading is insufficient when the parent scope or header identity changes.
def scope_change(x,y):
    return m['changes'](record(check(x),4),record(check(y),5))['byAssignment']['only'][0]['scope']
context=raw.replace(b'<main>',b'<main><h1>Cloud</h1>')
assert scope_change(context,context.replace(b'<h1>Cloud',b'<h1>Enterprise'))=='named section changed'
dub=raw.replace(b'<main>',b'<main><span id="v"></span>')
assert scope_change(raw,dub)=='named section changed'
assert m['changes'](record(check(dub),4),record(check(dub),5))['ambiguousTables']=={'u':[1]}

# Exact same bytes can produce different section outcomes. Keep unaffected uses quiet.
x,y=record(old,4),record(old,5)
for snap in (x,y):
    snap['uses']['u'].append(dict(snap['uses']['u'][0],key='sibling',sourceId='other'))
y['uses']['u'][0]['outcome']='incomplete'
delta=m['changes'](x,y)
assert set(delta['byAssignment'])=={'only'} and delta['documents']['u']['state']=='assessment changed'
assert delta['outstandingUses']['u'][0]['key']=='only' and len(delta['outstandingUses']['u'])==1
z=deepcopy(y)
z['context']['asOf']='2026-12-26T00:00:00Z'
assert m['changes'](y,z)['outstandingUses']==delta['outstandingUses'] and not m['changes'](y,z)['byAssignment']
z['uses']['u'][0]['outcome']='received'
assert m['changes'](y,z)['byAssignment']['only'][0]['scope']=='inspection recovered'
assert not m['changes'](y,z)['outstandingUses']
# A reversed document clock is held locally. An unrelated update still routes.
x,y=record(old,4),record(new,5)
for snap,day in ((x,4),(y,3)):
    snap['documents']['other']=record(old,day)['documents']['u']
    snap['uses']['other']=[dict(snap['uses']['u'][0],key='stale')]
result=m['changes'](x,y)
assert result['outstanding']['other']['state']=='chronology unresolved'
assert result['documents']['other']['tables']==[] and result['documents']['u']['tables'][0]['locators']==[[1,2]]
