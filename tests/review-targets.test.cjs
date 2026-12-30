'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
test('snapshot creates field-specific questions without changes to collection or review authority',()=>{
 const details=JSON.parse(execFileSync('python3',['-B','-c',String.raw`
from pathlib import Path
import runpy,json
m=runpy.run_path('scripts/review_coverage.py')
r=m['register'](Path('dist/source-register.js').read_bytes())
policy=r['health']['questions']
jobs=set(policy['additional'])|{u.split('#')[0] for u,x in r['health']['entries'].items()if x.get('usage')}
gap=set(policy['sectionGaps'])
D={};cases={c['id']:{'card':c} for c in policy['cards']}
for x in r['sources']:
 if x['usage']!='In use':continue
 u=x['url'];doc=u.split('#')[0];outside=doc not in jobs
 p=D.setdefault(doc,dict(locations={},requiresScopeReview=True,scheduled=False,recorded=None if outside else {}))
 p['locations'][u]=dict(kind='outside'if outside else 'unassigned' if u in gap else 'assigned',
     uses=[]if outside or u in gap else [1],scope=m['digest']([x,[]]),holdKeys=[],
     questions=sorted(i for i,v in cases.items() if u in v['card']['urls']))
q=dict(schema='review-coverage-v1',cases=cases,reader='sample',context=dict(input='sample'),documents=D,
    register=m['digest'](r),claimChangesConfirmed=0,assignmentsAdded=0,reviewCredit=0,publicationAllowed=False,scheduled=False)
initial=m['digest'](q)
a=m['review_targets'](r,q)
assert a==m['review_targets'](r,q) and initial==m['digest'](q)
targets={u:t for d in a['documents'].values() for u,t in d.items()}
assert len(set(t['identity']for t in targets.values()))==len(targets)
for x in r['sources']:
 if x['url']in targets:
  t=targets[x['url']]
  assert t['recorded']==x['reviewed'] and t['fields'].keys()==set(x['references'])
  assert all(t['fields'][f['path']]==f for f in x.get('claimReferences',[]))
for k in ('reviewCredit','assignmentsAdded','claimChangesConfirmed','publicationAllowed','scheduled'):
 assert not a[k]
def reject(obj,key,bad):
 old=obj[key];obj[key]=bad
 try:m['review_targets'](r,q)
 except ValueError:pass
 else:raise AssertionError(key)
 finally:obj[key]=old
reject(q,'scheduled',True)
reject(q,'reviewCredit',1)
reject(q,'register','other')
d=next(k for k,v in D.items() if v['recorded'] is None)
item=next(iter(D[d]['locations'].values()))
reject(item,'scope','other')
reject(item,'kind','assigned')
reject(D[d],'locations',{})
reject(D[d],'recorded',{})
print(json.dumps([len(a['documents']),len(targets),len(gap)]))
`],{encoding:'utf8'}));
 // Unassigned sibling fragments remain independent of the new exact uses.
 assert.deepEqual(details,[192,209+2,11]);
});
