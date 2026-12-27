'use strict';
// A local admission check, never a source review. This identity comes from the
// retained VC2 technical reader. No regeneration command can update it.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=x=>createHash('sha256').update(canonical(x)).digest('hex');
const BASELINE='0d869a6487bd3968d6eb3f75f8483b80fa78ff082deaf8722ab0fef857a14ef4';
const SIMPLE=['enterprise','cloud'];
const identity=(dataset,track,release,component)=>'technical-'+digest({component,dataset,release,track});
function inputs(root){
  const read=f=>fs.readFileSync(path.join(root,f),'utf8');
  const parse=f=>JSON.parse(read(f));
  const line=read('dist/source-register.js').split('\n').filter(l=>l.startsWith('window.VersionCompassSources = '));
  if(line.length!==1||!line[0].endsWith(';'))throw Error('Incomplete generated source register');
  return {
    platform:parse('content/datasets/platform.json'),products:parse('content/datasets/products.json'),
    registry:JSON.parse(line[0].slice(line[0].indexOf(' = ')+3,-1)),
    reader:read('client/comparison.js'),baseline:parse('content/technical-evidence.json')
  };
}
function analyze({platform,products,registry,reader,baseline}){
  if(digest(baseline)!==BASELINE)throw Error('Historical technical inventory changed. Independent review required.');
  const data={...platform,productTracks:products.productTracks};
  const config=new Map([...SIMPLE.map(t=>[t,data[t]]),...Object.entries(data.productTracks)]);
  const pins={schema:1,paths:{...baseline.paths},records:{}};
  const counts=new Map(),collisions=new Map(),candidates=new Map(),seen=new Map(),blocked=new Set();
  const held=new Map(),append=[];
  function remember(track,release,rows){
    const family=track==='migration'||SIMPLE.includes(track)?'platform':'products';
    if(!Array.isArray(rows))throw Error('Bad technical array in '+track);
    for(const row of rows){
      if(typeof row?.component!=='string'||!row.component.trim())throw Error('Missing technical component in '+track);
      const id=identity(family,track,release,row.component);
      const group=identity(family,track,release,row.component.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase());
      if(collisions.has(group)){
        held.set(collisions.get(group),'ambiguous');held.set(id,'ambiguous');
      }
      collisions.set(group,id);
      candidates.set(id,{row,track,release});
      if(!Object.hasOwn(baseline.records,id)&&!held.has(id))held.set(id,'unregistered');
    }
  }
  for(const [track,model]of config){
    const releases=model.releases;
    if(!Array.isArray(releases)||!releases.length||!releases.every(x=>typeof x==='string'&&x))throw Error('Bad release sequence in '+track);
    // An appended milestone can never credit a new row. Keep existing records
    // only when their exact historical order is still the beginning of the path.
    const original=baseline.paths[track];
    if(new Set(releases).size!==releases.length||!original||
       !releases.every(v=>model.releasesData?.[v]))blocked.add(track);
    else if(original!==digest(releases)){
      if(releases.some((_,i)=>i>0&&digest(releases.slice(0,i))===original)){
        pins.paths[track]=digest(releases);append.push(track);
      }else blocked.add(track);
    }
    for(const [release,r] of Object.entries(model.releasesData??{})){
      if(r.technicalChanges!==undefined)remember(track,release,r.technicalChanges);
    }
  }
  remember('migration',null,data.migration.technicalChanges??[]);
  for(const id of Object.keys(baseline.records))if(!candidates.has(id))held.set(id,'absent');
  // Run the checked-in comparison engine. Inspect every distinct deployment
  // variant against the historical fingerprint before exposing it. Never turn
  // a changed measurement into its own expected value.
  const testPins={...pins,records:baseline.records};
  const window={VersionCompassTechnicalPins:testPins,VersionCompassSources:registry};
  vm.runInNewContext(reader,{window,TextEncoder},{filename:'client/comparison.js',timeout:2000});
  if(!window.VersionCompassTechnical?.trace||!window.VersionCompassComparison?.create)throw Error('Missing technical reader');
  function replay(product,platform){
    const core=product==='platform',migration=platform==='migration';
    const track=core?platform:product;
    const src=config.get(migration?'enterprise':track);
    const dest=migration?data.cloud:src;
    if(blocked.has(track)||(migration&&SIMPLE.some(t=>blocked.has(t))))return;
    if(![...src.releases].every(x=>src.releasesData[x])||!dest.releases.every(x=>dest.releasesData[x]))return;
    const state={product,platform,from:src.releases[0],to:dest.releases.at(-1)};
    if(!core)state.host=data[platform].releases[0];
    const engine=window.VersionCompassComparison.create(data,state);
    for(const view of engine.selectedTechnicalChanges()){
      const origin=migration&&view.milestone!=='Enterprise → Cloud'?'cloud':track;
      const release=origin==='migration'?null:core?view.milestone.slice(origin.length+1):view.milestone;
      const id=identity(core?'platform':'products',origin,release,view.component);
      if(!candidates.has(id)||held.has(id))continue;
      const proof=window.VersionCompassTechnical.trace(view,state);
      if(proof.id!==id||proof.clearance!==false||!proof.sources.length){
        held.set(id,'evidence-change');continue;
      }
      const key=id+'|'+platform;
      if(seen.has(key)){held.set(id,'ambiguous');continue}
      seen.set(key,true);counts.set(id,(counts.get(id)||0)+1);
    }
  }
  for(const t of SIMPLE)replay('platform',t);
  replay('platform','migration');
  for(const product of Object.keys(data.productTracks))for(const t of SIMPLE)replay(product,t);
  for(const id of Object.keys(baseline.records).sort()){
    if(held.has(id))continue;
    const {track}=candidates.get(id);
    const required=track==='enterprise'||track==='migration'?1:track==='cloud'&&blocked.has('enterprise')?1:2;
    if(counts.get(id)!==required)held.set(id,'incomplete-route');
    else pins.records[id]=baseline.records[id];
  }
  const report={
    schema:1,baseline:BASELINE,observed:candidates.size,retained:Object.keys(pins.records).length,
    held:[...held.keys()].sort().map(id=>({id,reason:held.get(id)})),
    extended:append.sort(),changedTracks:[...blocked].sort(),reviewCredit:0,publicationAllowed:false
  };
  return {pins,report};
}
function render(src,pins){return 'window.VersionCompassTechnicalPins = '+JSON.stringify(pins)+';\n'+src}
module.exports={inputs,analyze,render};
