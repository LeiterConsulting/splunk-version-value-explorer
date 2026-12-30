'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const window={};const context=vm.createContext({window,document:{addEventListener(){}}});
for(const name of ['source-register','answer-core','report-tools','evidence'])
  vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),context);
const sources=window.VersionCompassSources.sources;
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const notes={outside:'Outside the document check plan.',unassigned:'This citation has no assigned review of its own.',
  limited:'Archive candidate for filename and build identity only.',historical:'Retired citation.'};
test('report, dialog and read-only answer all disclose the same limits for the exact citation',()=>{
 const seen={};
 for(const r of sources){
   const d=window.VersionCompassHealth.describe(r.url);
   const note=notes[d.coverage], urls=[r.url];
   const tool=window.VersionCompassAnswers.sourceHealth(urls)[0];
   const report=window.VersionCompassReports.decorate('',urls);
   const dialog=window.VersionCompassEvidence.html({urls,claim:'test',scope:'sample'});
   seen[d.coverage]=(seen[d.coverage]||0)+1;
   assert.equal(tool.grantsApproval,false);
   assert.equal(tool.coverage,d.coverage);
   for(const text of [report,dialog,tool.notes.join(' ')]){
     for(const line of Object.values(notes))assert.equal(text.split(line).length-1,Number(line===note));
   }
   const label=note?'Recorded review':'Last verified';
   if(note&&!r.reviewed){
     for(const t of [report,dialog]){
       assert(!/Recorded review(:<\/strong>)? not recorded/i.test(t));
       assert(t.includes('Review date unknown')&&t.includes(esc(r.status)));
     }
   }else{
     assert(report.includes(label+' '+esc(r.reviewedLabel||r.reviewed||'not recorded')+' · '+esc(r.status)));
     assert(dialog.includes((note?'Recorded review':'Source last verified')+':</strong> '+esc(r.reviewed||'Not recorded')+' · '+esc(r.status)));
   }
   assert(dialog.includes('Claim last verified:</strong> Not separately recorded'));
   if(note&&r.verificationScope){
     assert(report.includes('Historical scope · '+esc(r.verificationScope)));
     assert(dialog.includes('Historical scope:</strong> '+esc(r.verificationScope)));
   }
 }
 assert.deepEqual(seen,{assigned:108,historical:11,limited:1,unassigned:11,outside:198+2});
});
test('a distinct selection keeps its separate history and does not inherit the old matrix scope',()=>{
 const r=sources.find(r=>r.verificationScope&&window.VersionCompassHealth.describe(r.url).outside);
 const selection={product:'itsi',platform:'enterprise',host:'x',to:'sample'};
 window.SPLUNK_DATA={productTracks:{itsi:{compatibilitySource:r.url}}};
 try{
  for(const text of [window.VersionCompassReports.decorate('',[r.url],{selection}),
      window.VersionCompassEvidence.html({urls:[r.url],selection,claim:'sample',scope:'sample'})]){
   assert(text.includes('Separate source history'));
   assert(text.includes('does not verify this selection'));
   assert(text.includes(notes.outside));
   assert(!text.includes(esc(r.verificationScope)));
  }
 }finally{delete window.SPLUNK_DATA}
});
