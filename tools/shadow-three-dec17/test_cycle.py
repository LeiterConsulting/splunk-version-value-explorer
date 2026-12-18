import unittest
from cycle import bind,BINDINGS,BASE

class Gate(unittest.TestCase):
    def setUp(self):
        self.a={'GITHUB_SHA':'2'*40,'GITHUB_RUN_ID':'10','GITHUB_RUN_ATTEMPT':'1'}
        self.source={'schema':1,'base':BASE,'attempt':self.a,
          'reviewCredit':0,'publicationAllowed':False,'startedAt':'2026-12-18T07:45:00Z','finishedAt':'2026-12-18T07:45:01Z',
          'rows':[{'scope':s,'owner':o,'state':'ready-for-shadow-audit','productionAllowed':False,'reviewCredit':0} for s,(o,r) in BINDINGS.items()]}
        self.reader={'schemaVersion':1,'mode':'shadow','commit':self.a['GITHUB_SHA'],'runId':'10','attempt':'1','reviewCredit':0,
          'publicationAllowed':False,'cases':[{'id':r,'screen':True,'offline':True,'pdf':True,'observedAt':'2026-12-18T07:45:15Z',
            'wrongEditionRejected':True,'files':{r+'.html':'1'*64,r+'.pdf':'2'*64}} for o,r in BINDINGS.values()]}
    def gate(self,check=lambda *_:None,when='2026-12-18T07:47:00Z'):
        return bind(self.source,self.reader,self.a,when,check)
    def test_success_no_authority(self):
        rows=[]
        x=self.gate(lambda a,b:rows.append(a))
        self.assertEqual(len(rows),8)
        self.assertTrue(all(r['state']=='ready-in-shadow' for r in x['rows']))
        self.assertEqual(x['reviewCredit'],0)
        self.assertIs(x['publicationAllowed'],False)
    def test_wrong_attempt(self):
        self.reader['attempt']='2'
        with self.assertRaisesRegex(ValueError,'reader-attempt'):self.gate()
    def test_wrong_candidate(self):
        self.reader['commit']=BASE
        with self.assertRaisesRegex(ValueError,'reader-attempt'):self.gate()
    def test_reader_before_audit(self):
        self.reader['cases'][0]['observedAt']='2026-12-18T07:45:00Z'
        with self.assertRaisesRegex(ValueError,'reader-clock'):self.gate()
    def test_expired_window(self):
        with self.assertRaisesRegex(ValueError,'cycle-window'):self.gate(when='2026-12-18T08:06:00Z')
    def test_one_missing_keeps_other_scopes(self):
        self.reader['cases'].pop()
        self.assertEqual([r['state'] for r in self.gate()['rows']],['ready-in-shadow']*3+['deferred'])
    def test_one_source_missing_keeps_other_scopes(self):
        self.source['rows'][0]['state']='unavailable'
        self.assertEqual(self.gate()['rows'][0]['reason'],'source-not-ready')
        self.assertEqual(self.gate()['rows'][1]['reason'],'joined')
    def test_corrupt_evidence_never_joins(self):
        def corruption(a,b):raise ValueError('reader-member-digest')
        with self.assertRaisesRegex(ValueError,'reader-member-digest'):self.gate(corruption)
    def test_attempt_id_without_attempt_number_not_enough(self):
        self.reader['attempt']=None
        with self.assertRaisesRegex(ValueError,'reader-attempt'):self.gate()
    def test_classified_reader_hold(self):
        missing=self.reader['cases'].pop()
        self.reader['failures']=[{**missing,'stage':'native-pdf'}]
        self.assertEqual(self.gate()['rows'][-1]['reason'],'reader-held:native-pdf')
    def test_wrong_owner(self):
        self.source['rows'][1]['owner']='version-release-watch'
        with self.assertRaisesRegex(ValueError,'scope-owner'):self.gate()
if __name__=='__main__': unittest.main()
