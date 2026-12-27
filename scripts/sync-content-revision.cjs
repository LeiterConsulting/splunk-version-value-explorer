const fs=require('node:fs'),crypto=require('node:crypto');
const {discover}=require('./release-archive.cjs');
const files=fs.readdirSync('dist').filter(f=>/\.(js|css|html)$/.test(f)&&f!=='content-revision.js').sort();
const hash=crypto.createHash('sha256');for(const f of files)hash.update(f+'\0').update(fs.readFileSync('dist/'+f)).update('\0');
const publication=discover(process.cwd())[0].date;
// Pin the manifest identity to the generated reader. Fixture archives without a client have no bundle.
const bundle=files.includes('content-client.js') ? JSON.parse(fs.readFileSync('dist/content-manifest.json','utf8')) : null;
const pin=bundle&&Object.fromEntries(['schemaVersion','revision','engineRevision','digest','recordCount'].map(k=>[k,bundle[k]]));
// Bind the browser representation to this complete catalog, including its identity.
let readerDigest;
if(pin){
  const {manifest,globals,catalog}=JSON.parse(fs.readFileSync('dist/content-bundle.json','utf8'));
  const sha=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
  if(JSON.stringify(manifest)!==JSON.stringify(bundle)||catalog.schemaVersion!==1||
     !Array.isArray(catalog.records)||catalog.records.length!==pin.recordCount||
     sha({schemaVersion:1,globals,catalog})!==pin.digest)throw Error('Reader and publication differ');
  readerDigest=sha({manifest,globals});
  hash.update(JSON.stringify(pin)).update(readerDigest);
}
// Route dependencies are fetched concurrently, but only the script bytes
// belonging to this reader may run. This does not change the dataset pin.
const scripts=Object.fromEntries(files.filter(f=>f.endsWith('.js')).map(f=>
  [f,'sha256-'+crypto.createHash('sha256').update(fs.readFileSync('dist/'+f)).digest('base64')]));
// Snapshot the exact public health rows per scope. The reader uses this to
// detect incomplete or mixed inputs. A digest never admits a product claim.
const healthScopes={},healthFamilies={};
if(pin&&files.includes('source-register.js')){
  const source=fs.readFileSync('dist/source-register.js','utf8');
  const line=source.split('\n').find(s=>s.startsWith('window.VersionCompassSources = '));
  if(!line?.endsWith(';'))throw Error('Missing generated source register');
  const register=JSON.parse(line.slice(line.indexOf(' = ')+3,-1));
  const rows=new Map(register.sources.map(r=>[r.url,r])),groups=new Map();
  for(const [url,{usage,check}]of Object.entries(register.health.entries)){
    const record=rows.get(url);
    if(!record||!Array.isArray(usage))throw Error('Unbound health input');
    for(const use of usage){
      if(!groups.has(use.scope))groups.set(use.scope,[]);
      groups.get(use.scope).push([url,record.usage,record.outdatedAsOf,check,use]);
    }
  }
  for(const [scope,uses]of groups)healthScopes[scope]=crypto.createHash('sha256').update(JSON.stringify(uses)).digest('hex');
  // Only pay for finer bindings on surfaces with separate family checks.
  for(const scope of ['ai.saia-itsi','ai.es-capabilities','ai.observability-capabilities','ai.regional-es','ai.regional-platform','ai.regional-observability']){
    const uses=groups.get(scope);
    if(!uses)continue;
    const families=[...new Set(uses.map(row=>row[4].family))];
    if(families.some(f=>typeof f!=='string'||!f))throw Error('Missing health family');
    healthFamilies[scope]=Object.fromEntries(families.map(f=>[f,
      crypto.createHash('sha256').update(JSON.stringify(uses.filter(row=>row[4].family===f))).digest('hex')]));
  }
  hash.update(JSON.stringify(healthScopes)).update(JSON.stringify(healthFamilies));
}
const output='window.VersionCompassRevision = '+JSON.stringify({id:'vc-'+hash.digest('hex').slice(0,16),publication,...(pin?{pin,readerDigest,scripts,healthScopes,healthFamilies}:{})})+';\n',file='dist/content-revision.js';
if(process.argv.includes('--check')){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==output)throw Error('Content revision is stale; run sync-content-revision.cjs');}else fs.writeFileSync(file,output);
console.log('Content revision synchronized');
