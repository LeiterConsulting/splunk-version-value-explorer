import pathlib,sys,json,hashlib,subprocess
here=pathlib.Path(__file__).parent.resolve()
archive=pathlib.Path(sys.argv[1]).resolve()
assert hashlib.file_digest(archive.open('rb'),'sha256').hexdigest()=='97438fb59506422f5b556da34c450b0f6e320e3766d6ffc5d404532af3caa9a5'
review=here.joinpath('review-itsi.py').read_text().replace("ZipFile('captured.zip')","ZipFile(sys.argv[1])").replace('import hashlib, html, json, re','import hashlib, html, json, re, sys')
fresh=json.loads(subprocess.check_output([sys.executable,'-c',review,str(archive)]))
evidence=here.joinpath('evidence.json').read_bytes()
assert fresh==json.loads(evidence)
m=json.loads(here.joinpath('manifest.json').read_text())
assert m['attempt']==fresh['attempt'] and m['scope']==fresh['scope'] and m['sourceProofDigest']==hashlib.sha256(evidence).hexdigest()
assert sorted(m['pins'],key=lambda p:p['id'])==sorted([{'id':k,'url':v['url'],'checkedAt':v['observedAt'],'digest':v['digest']} for k,v in fresh['receipts'].items()],key=lambda p:p['id'])
subprocess.run(['git','apply','--check',str(here/'advisor.patch')],check=True)
subprocess.run(['git','apply',str(here/'advisor.patch')],check=True)
target=pathlib.Path('dist/advisor.js')
text=target.read_text()
anchor="  const ai=window.VersionCompassAIAvailability"
assert text.count(anchor)==1
target.write_text(text.replace(anchor,"  const SHADOW_RECEIPT="+json.dumps(m,separators=(',',':'))+";\n"+anchor))
needle="due,claims:admitted.claims};"
assert target.read_text().count(needle)==1
target.write_text(target.read_text().replace(needle,"due,claims:admitted.claims,...(goal==='itsi-versions'&&day<=due?{itsiReview:{checks:SHADOW_RECEIPT.pins.map(pin=>({id:pin.id,day:pin.checkedAt.slice(0,10)}))}}:{})};"))
subprocess.run(['git','apply','--check',str(here/'report-dates.patch')],check=True)
subprocess.run(['git','apply',str(here/'report-dates.patch')],check=True)
print('Exact source artifact, attempt and three receipt pins verified; shadow-only immutable script overlay staged')
