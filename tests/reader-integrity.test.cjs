'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={},doc={addEventListener(){}};
for(const file of ['data','product-data','comparison','guidance-data','guidance','environment-data','editions-data',
  'source-register','answer-core','route-brief','evidence','forwarders-data','forwarders'])
  vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window,document:doc,URL,URLSearchParams});
const engine=s=>window.VersionCompassComparison.create(window.SPLUNK_DATA,s);
const forward=window.VersionCompassForwarders;
const summary=s=>window.VersionCompassBrief.brief(s,engine(s));
test('KV Store prerequisite follows the last edge, including older origins and HF only',()=>{
  for(const from of window.SPLUNK_DATA.enterprise.releases.slice(0,-1)){
    const s={product:'platform',platform:'enterprise',from,to:'10.6'},e=engine(s);
    const hold=!['10.2','10.4'].includes(from);
    assert.equal(!!e.routeCondition(),hold);
    if(hold){
      assert.equal(e.selectedPath().at(-2),'10.0');
      assert.match(summary(s).limit,/10\.2 or higher.*KV Store 7\.0\+/);
      assert.match(window.VersionCompassGuidance.takeaway(s).prerequisite.text,/stop before/);
      assert(summary(s).sources.some(r=>r.url.endsWith('/upgrade-the-kv-store-server-version')));
      assert(summary(s).sources.some(r=>r.url.endsWith('/how-to-upgrade-splunk-enterprise')));
    }
  }
  for(const type of ['uf','hf'])for(const to of ['10.0','10.2','10.4','10.6']){
    const report=forward.assess({...forward.defaults,type,to});
    assert.equal(report.claims[0].source,report.steps.at(-1).source);
    assert.equal(!!report.claims[0].condition,type==='hf'&&to==='10.6');
  }
});
test('ES 8.7 conflict stays on the affected historical step and cites both documents',()=>{
  for(const platform of ['enterprise','cloud']){
    const s={product:'es',platform,host:platform==='enterprise'?'10.4':'10.4.2604',from:'8.6',to:'8.8'};
    const e=engine(s),brief=summary(s);
    const f=e.selectedFeatures().find(x=>x.title.startsWith('Connector and'));
    assert.equal(f.supportingSource,window.VersionCompassEditions.sources.agentic.u);
    assert.equal(f.source,window.VersionCompassEditions.sources.rn87.u);
    for(const row of [f,e.selectedReadinessItems().find(r=>r.title.includes('8.7 edition'))]){
      assert.match(row.detail,/Cloud only with paired SOAR.*8\.7\.1.*Essentials access is disputed/);
      for(const url of [row.source,row.supportingSource])assert(brief.sources.some(r=>r.url===url));
    }
    assert(!summary({...s,from:'8.7'}).limit.includes('Connector Builder'));
  }
});
test('a managed milestone has a stack check, even in migration summaries',()=>{
  for(const platform of ['migration','cloud']){
    const s={product:'platform',platform,from:'10.2',to:'10.8'};
    assert.match(summary(s).limit,/Cloud 10\.7, ES 8\.7 and ITSI 5\.0/);
    assert.equal(summary(s).unmappedCount,0);
    if(platform==='migration'){
      const features=engine(s).selectedFeatures().filter(r=>r.milestone.includes('Cloud 10.8'));
      assert.equal(features.length,4);
      assert(features.every(r=>r.supportingSource&&/rollout, eligibility/.test(r.detail)));
    }
  }
});
test('only ordinary 10.6 receiver readings carry the group-header hold',()=>{
  for(const destination of ['cmp','hybrid'])for(const topology of ['direct','intermediate','edge'])
    for(const type of ['uf','hf'])for(const to of ['10.0','10.2','10.4','10.6']){
      const model=receiver=>forward.assess({...forward.defaults,type,to,destination,topology,receiver}).claims[1];
      const held=model('10.6');
      if(topology==='edge'){
        assert.equal(held.status,'not_established');assert(!held.condition);
      }else{
        assert.equal(held.status,'conditional');
        assert.equal(held.condition.id,'receiver-column');
        assert.equal(held.condition.status,'hold_for_verification');
        assert.match(held.detail,/identified by position/);
        assert.equal(model('10.4').status,'available');
      }
      assert(!model('10.4').condition);
      assert.equal(model('9.3').status,'not_established');
    }
  assert(!forward.options.receiver.includes('10.9'));
});
test('commercial renewal requires a recognized region, an AWS match and a direct commercial output',()=>{
  const status=(region,provider='aws')=>forward.renewal({...forward.defaults,destination:'cloud',provider,region}).status;
  for(const region of ['us-gov-east-1','us-gov-west-1','unspecified','fake','us-east-99'])
    assert.equal(status(region),'not_established');
  assert.equal(status('us-east-1','unspecified'),'not_established');
  assert.equal(status('us-east-1'),'conditional');
  assert.equal(status('ap-south-1'),'unavailable');
  const saved=window.VersionCompassEnvironmentData;
  try{delete window.VersionCompassEnvironmentData;assert.equal(status('us-east-1'),'not_established');}
  finally{window.VersionCompassEnvironmentData=saved;}
});
test('a mismatched source, label, undated claim or record date never verifies the selection',()=>{
  const technicalRecord={component:'A',implication:'B',source:'https://example.invalid/a',verified:'2025-09-19'};
  const input={claim:'A: B',scope:'test',urls:[technicalRecord.source],technicalRecord};
  const html=x=>window.VersionCompassEvidence.html({...input,...x});
  // A fabricated row can match every supplied label and still have no provenance.
  assert.match(html({}),/Claim last verified:<\/strong> Not separately recorded/);
  const selection={product:'platform',platform:'cloud',from:'10.5.2605',to:'10.6'};
  const row=engine(selection).selectedTechnicalChanges().find(t=>t.component==='Cloud 10.6.2.3 maintenance patch');
  const good={scope:'platform · cloud · 10.5.2605 → 10.6',selection,technicalRecord:row,claim:row.component+': '+row.implication,
    urls:[row.source,row.supportingSource].filter(Boolean),qualification:row.action};
  assert.match(html(good),/Claim last verified:<\/strong> 2026-11-11/);
  for(const bad of [{scope:'wrong'},{selection:{...selection,to:'10.7'}},{technicalRecord:{...row}},{urls:[]},{qualification:'unassessed'}]){
    const result=html({...good,...bad});
    assert.match(result,/Claim last verified:<\/strong> Not separately recorded/);
    assert.match(result,/Keep this step on hold/);
    assert(!result.includes('unassessed'));
  }
  for(const host of ['bogus','',null]){
    const invalid={product:'es',platform:'enterprise',host,from:'8.7',to:'8.8'};
    const change=engine(invalid).selectedTechnicalChanges()[0];
    assert(change);
    assert.equal(window.VersionCompassTechnical.trace(change,invalid).id,null);
  }
  for(const x of [{claim:'other'},{urls:['https://example.invalid/b']},{technicalRecord:null,verified:'2025-09-19',recordChecked:'2025-09-19'},
    {technicalRecord:{...technicalRecord,supportingSource:'https://example.invalid/c'}}])
    assert.match(html(x),/Claim last verified:<\/strong> Not separately recorded/);
});
test('report links point to the printed path and technical headings, never to hidden live controls',()=>{
  const w={};
  vm.runInNewContext(fs.readFileSync('dist/release-print.js','utf8'),{window:w});
  const contents={'route-takeaway':'<a href="#path-title">Route</a><a href="#technical-title">Changes</a>',
    'technical-content':'Example change','path-line':'10.0 to 10.6'};
  const document={getElementById(id){return {innerHTML:contents[id]||'',textContent:'',hidden:true}}};
  const html=w.VersionCompassReleasePrint.build(document,'https://versioncompass.invalid/');
  for(const key of ['path-title','technical-title']){
    assert.equal(html.split('id="report-'+key+'"').length,2);
    assert(html.includes('href="#report-'+key+'"'));
    assert(!html.includes('href="#'+key+'"'));
  }
});
test('a partly mapped decision retains its known citations and discloses the missing count without echoing the input',()=>{
  const a=window.VersionCompassAnswers,first=window.VersionCompassSources.sources.find(r=>r.usage==='In use');
  const value=a.answer({title:'A',recorded:'B',limit:'C',next:'D',
    refs:new Map([[first.url,'Known'],['https://example.invalid/private','owner input']])});
  assert.equal(value.unmappedCount,1);assert.equal(value.sources.length,1);
  const text=window.VersionCompassBrief.render(value);
  assert.match(text,/Source mapping pending/);
  assert(!text.includes('example.invalid')&&!text.includes('owner input'));
  assert.match(a.summary([first.url,'none']),/1 registered citations · 1 unregistered citations/);
});

test('removing, replacing or duplicating a registered URL cannot transfer its history',()=>{
 const local={};
 for(const name of ['source-register','answer-core'])
   vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),{window:local,URL,URLSearchParams});
 const api=local.VersionCompassAnswers,list=local.VersionCompassSources.sources;
 const at=list.findIndex(r=>r.reviewed&&r.usage==='In use'&&r.status==='Needs reconciliation');
 assert(at>=0);
 const row=list[at],url=row.url;
 const initial=JSON.stringify(api.source(url));
 assert.equal(api.source(url).recordedReview,row.reviewed);
 const withheld=()=>{
   const source=api.source(url),history=api.sourceHealth([url])[0];
   assert.equal(source.url,null);
   assert.equal(source.recordedReview,null);
   assert.equal(source.clearance,false);
   assert.equal(history.recordedReview,null);
   assert.equal(history.grantsApproval,false);
 };
 list.splice(at,1);withheld();
 list.splice(at,0,{...row,url:url+'#other'});withheld();
 list[at]={...row,reviewed:'2001-01-01'};assert.equal(api.source(url).recordedReview,'2001-01-01');
 list.push(row);withheld();
 assert.equal(api.sourceHealth([url])[0].needsReconciliation,true);
 list.pop();list[at]=row;
 assert.equal(JSON.stringify(api.source(url)),initial);
});

test('reusing a matched digest still checks live deadlines and nested edits',()=>{
 const local={};
 for(const name of ['content-revision','content-hash','source-register','answer-core'])
   vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),{window:local,URL,URLSearchParams,TextEncoder});
 const scope='release-guide.enterprise',api=local.VersionCompassAnswers;
 const references=api.healthScope(scope);
 assert(references?.length);
 const url=references[0],entry=local.VersionCompassSources.health.entries[url];
 const use=entry.usage.find(x=>x.scope===scope);
 let decisions=0;
 local.VersionCompassHealth.decision=(s,f,urls,now)=>{
   decisions++;assert(urls.includes(url));
   return now<2?[]:['expired'];
 };
 assert.equal(api.healthReasons(scope,null,1).length,0);
 assert.equal(api.healthReasons(scope,null,2)[0],'expired');
 assert.equal(decisions,2);
 const original=use.finding;
 use.finding='synthetic';
 assert.equal(api.healthReasons(scope,null,2),null);
 assert.equal(decisions,2);
 use.finding=original;
 assert.equal(api.healthReasons(scope,null,3)[0],'expired');
 assert.equal(decisions,3);
 local.VersionCompassHash=()=>null;
 assert.equal(api.healthReasons(scope,null,4),null);
});

test('interrupted source context shows an explicit warning, then restores the original markup',()=>{
 const w={};
 for(const file of ['content-revision','source-register','evidence']){
  vm.runInNewContext(fs.readFileSync('dist/'+file+'.js','utf8'),{window:w,document:doc});
 }
 const entries=w.VersionCompassSources.health.entries,records=w.VersionCompassSources.sources;
 const url=Object.keys(entries).find(k=>entries[k].usage?.length>0);
 const other=Object.keys(entries).find(k=>entries[k].usage?.length>0&&k!==url);
 const show=u=>w.VersionCompassEvidence.html({claim:'Local test',scope:'example',urls:[u]});
 const before=show(url),neighbor=show(other),health=w.VersionCompassHealth;
 assert(!before.includes('Source health unavailable'));
 for(const [obj,key,value]of [[w,'VersionCompassHealth',undefined],[w.VersionCompassSources,'sources',records.filter(r=>r.url!==url)],[entries[url],'usage',[]],[health,'describe',()=>{throw Error('failed description');}]]){
  const original=obj[key];
  try{
   obj[key]=value;
   const result=show(url);
   assert(result.includes('<span class="health-indicator">Source health unavailable</span>'));
   assert(!result.includes('Source last verified'));
   if(key==='sources'||key==='usage')assert.equal(show(other),neighbor);
  }finally{obj[key]=original}
  assert.equal(show(url),before);
 }
});

test('a warm Enterprise comparison rescans the same release and exact sources before presenting guidance',()=>{
  const state={product:'platform',platform:'enterprise',from:'8.1',to:'10.6'};
  const name='ES cohosted KV Store boundary';
  const rows=window.SPLUNK_DATA.enterprise.releasesData['10.6'].technicalChanges;
  const source=rows.find(t=>t.component===name);
  const neighbor=rows.find(t=>t.component==='Legacy TLS protocols');
  const selected=engine(state).selectedTechnicalChanges();
  const projection=selected.find(t=>t.component===name);
  const show=()=>window.VersionCompassTechnical.present(projection,state);
  const registered=window.VersionCompassSources.sources.find(r=>r.url===source.source);
  const held=()=>{const row=show();assert(row.held);assert(!row.source&&!row.verified&&!row.technicalEvidence.clearance);};
  const ok=()=>assert.equal(show(),projection);
  const change=(obj,k,value)=>{
    const original=obj[k];
    try{obj[k]=value;held();}finally{obj[k]=original}
    ok();
  };
  ok();ok();
  change(neighbor,'component','  ＥＳ   cohosted KV store BOUNDARY  ');
  change(source,'component',name+' (changed)');
  change(source,'action','Stale alternative action');
  change(registered,'title',registered.title+' (changed)');
  const refs=window.VersionCompassSources.sources;
  try{refs.push({...registered});held();}finally{refs.pop()}
  ok();
  const pos=rows.indexOf(source);
  try{rows.splice(pos,1);held();}finally{rows.splice(pos,0,source)}
  ok();
});
test('reconciliation labels follow current exact membership, including a duplicate',()=>{
  const api=window.VersionCompassAnswers,rows=window.VersionCompassSources.sources;
  const entry=rows.find(r=>r.usage==='In use'&&!api.needsReview(r.url));
  assert(entry);
  const warning=()=>api.reviewLabels()(entry.url);
  assert.equal(warning(),'');
  try{
    rows.push({...entry,status:'Needs reconciliation'});
    assert.match(warning(),/Needs reconciliation/);
    assert(!api.reviewLabels()(entry.url+'#other'));
    rows.at(-1).usage='Retired';
    assert.equal(warning(),'');
  }finally{rows.pop()}
  assert.equal(warning(),'');
});
