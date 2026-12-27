const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const hash=value=>crypto.createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
const script=fs.readFileSync('scripts/sync-content.cjs','utf8');
const derivation=script.slice(script.indexOf('const engineFiles ='),script.indexOf('\n',script.indexOf('const engineRevision =')));
function engine(sourceRegister){return vm.runInNewContext(derivation+';({engineRevision,engineFiles});',{hash,fs:{readFileSync(file,encoding){return file==='dist/source-register.js'?sourceRegister:fs.readFileSync(file,encoding);}}});}
function decorate(sourceRegister){const context={window:{VersionCompassRevision:{id:'vc-static',publication:'2000-01-01'},VersionCompassContent:{revision:'content-'+'a'.repeat(24),engineRevision:'engine-'+'b'.repeat(20),status:'database'}},document:{addEventListener(){}}};vm.runInNewContext(sourceRegister,context);vm.runInNewContext(fs.readFileSync('dist/report-tools.js','utf8'),context);return context.window;}
test('source citation metadata participates in engine compatibility without changing canonical data or evidence',()=>{
 const original=fs.readFileSync('dist/source-register.js','utf8'),a=engine(original);
 assert(a.engineFiles.includes('dist/source-register.js'));
 const sources=decorate(original).VersionCompassSources;
 const chosen=sources.sources.find(s=>s.url&&s.verificationScope);assert(chosen);
 // Synthetic in-memory change only: no saved source date or fact is edited.
 chosen.reviewed='2000-01-02';chosen.verificationScope='Synthetic scope change for compatibility test only';
 const changed='window.VersionCompassSources = '+JSON.stringify(sources)+';';
 assert.notEqual(engine(changed).engineRevision,a.engineRevision,'Changed source date/scope must require a different runtime engine');
 const report=decorate(changed).VersionCompassReports.decorate('<p>Fixture report</p>',[chosen.url]);
 assert(report.includes('2000-01-02'));assert(report.includes('Synthetic scope change for compatibility test only'));
 assert(report.includes('Dataset content-'+'a'.repeat(24)));assert(report.includes('Delivery database'));
 assert.equal(fs.readFileSync('dist/source-register.js','utf8'),original,'No actual verification date changed');
});
test('native check dates remain distinct from a recorded editorial review and carry their limits',()=>{
 const w=decorate(fs.readFileSync('dist/source-register.js','utf8'));
 const guidance=JSON.parse(fs.readFileSync('content/datasets/guidance.json','utf8'));
 for(const key of ['aiObsA2A','aiObsDatabaseAssistant','aiEsTriageNote88','aiEsAgents88','aiEsThreatGraph88','aiEsSocTask88']){
  const native=guidance.sources[key];
  const store=w.VersionCompassSources;
  const row=store.sources.find(x=>x.url===native.url);
  const check=store.checkDetails[row.url].find(x=>x.path==='release.guidance.sources.'+key+'.url');
  assert.equal(check.reviewed,native.reviewed||null);
  assert.equal(check.checked,native.checked);
  assert.equal(check.section,native.section);
  assert.equal(check.scope,native.verificationScope||'');
  const description=w.VersionCompassHealth.describe(row.url);
  const body=w.VersionCompassReports.decorate('<p>Example</p>',[row.url]);
  assert(body.includes('Check recorded '+check.checked));
  assert(description.descriptions.some(v=>v.includes('Check recorded '+check.checked)));
  if(check.scope)assert(body.includes('No new matrix capability admitted.'));
  if(key==='aiObsDatabaseAssistant'){
   assert.equal(row.reviewed,null);
   assert.equal(row.status,'Review date unknown');
   assert(!description.flags.includes('previous'));
   assert(body.includes('Bounded discovery only.'));
   assert(!body.includes('Last verified '+check.checked));
  }
 }
});
test('only an explicit annotation or review can produce an active review date',()=>{
 const store=decorate(fs.readFileSync('dist/source-register.js','utf8')).VersionCompassSources;
 const notes=JSON.parse(fs.readFileSync('docs/source-annotations.json','utf8'));
 const days=new Map();
 function walk(d){
   if(!d||typeof d!=='object')return;
   for(const v of Object.values(d)){
     if(typeof v==='string'&&v.startsWith('https://')&&d.outcome!=='unavailable'&&/^\d{4}-\d{2}-\d{2}$/.test(d.reviewed||'')){
       if(!days.has(v))days.set(v,new Set());
       days.get(v).add(d.reviewed);
     }
     walk(v);
   }
 }
 for(const key of ['platform','products','guidance','editions','forwarders','environment','soar'])walk(require('../content/datasets/'+key+'.json'));
 for(const row of store.sources.filter(r=>r.usage==='In use')){
   const expected=notes[row.url]?.reviewed||Array.from(days.get(row.url)||[]).sort().at(-1)||null;
   assert.equal(row.reviewed,expected,row.title);
 }
});
test('shared check dates keep separate ES sections and a superseded SOAR notice keeps its limitation',()=>{
 const w=decorate(fs.readFileSync('dist/source-register.js','utf8'));
 const {sources}=require('../content/datasets/guidance.json');
 const a=sources.aiEsTriageNote88,b=sources.aiEsAgents88;
 assert.equal(a.url,b.url);assert.notEqual(a.section,b.section);
 const es=w.VersionCompassReports.decorate('<p>Fixture report</p>',[a.url]);
 for(const {section} of [a,b])assert(es.includes(section),section);
 const notice=require('../content/datasets/soar.json').sources.securityNotice;
 const text=w.VersionCompassReports.decorate('<p>Fixture report</p>',[notice.url]);
 assert(text.includes('Superseded by definitive advisories.'));
 assert(text.includes('Retained for history only.'));
 assert(text.includes(notice.checked)&&text.includes(notice.reviewed));
});
