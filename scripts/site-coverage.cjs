'use strict';
// Portable local impact analysis. Execute only the versioned router in a mock DOM.
// A shared script load is a reason to test a section, never proof of a reviewed claim.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sha=raw=>require('node:crypto').createHash('sha256').update(raw).digest('hex');
const base=__dirname+'/../',read=k=>fs.readFileSync(base+k,'utf8');
// Private review can supply a frozen inventory and extra route cases. The
// repository command only needs this checkout and the existing route fixtures.
async function inventory({binding,plan}={}){
if(!binding){
  const entries=fs.readdirSync(base+'dist',{recursive:true}).filter(n=>/\.(?:js|html)$/.test(n)&&n!=='server/index.js');
  binding={assets:Object.fromEntries(entries.map(k=>['dist/'+k,sha(read('dist/'+k))]))};
}
const assets=new Map(Object.entries(binding.assets).map(([k,h])=>[k.slice(5),h]));
function file(name){
  const body=read('dist/'+name);
  assert.equal(sha(body),assets.get(name),name);
  return body;
}
const router=file('site-router.js'),shell=file('index.html'),navigationSource=file('site-navigation.js');
const reg={module:{exports:{}}};
vm.runInNewContext(navigationSource,reg,{timeout:500});
const destinations=reg.module.exports.destinations.filter(d=>!d.planned);
const rev=JSON.parse(file('content-revision.js').split(' = ')[1].split(';')[0]);
if(binding.reader)assert.equal(rev.id,binding.reader);
const routes=JSON.parse(read('tools/export-verification/routes.json'));
const tracks=Object.keys(JSON.parse(read('content/datasets/products.json')).productTracks);
const productNames=[...shell.matchAll(/name="product" value="([^"]+)"/g)].map(m=>m[1]);
const landing=['release-guide','ripple','about'];
const canonical=['enterprise','cloud','migration',...tracks];
const directScripts=html=>[...html.matchAll(/<script[^>]*\ssrc="\/?([^"?]+)"/g)].map(m=>m[1]);
const shared=directScripts(shell);
function partition(query){
  const q=new URLSearchParams(query);
  const view=q.get('view')||q.get('preview');
  if(view)return view;
  const product=q.get('product')||'platform';
  return product==='platform'?q.get('platform')||'enterprise':product;
}
function model(section){
  if(canonical.includes(section)||['es-editions','soar','forwarders'].includes(section))return 'comparison';
  if(['ai-availability','exact-releases','splunk-11'].includes(section))return 'directory';
  if(section==='advisor')return 'brief';
  throw Error('unassigned section '+section);
}
function classify(q,held){
  const section=partition(q),kind=model(section);
  return {section,kind:held?'hold':kind};
}
function checkCatalog(names,links,records,table){
  const tracked=new Set(),ids=new Set();
  for(const r of records){
    assert(!ids.has(r.id),'duplicate '+r.id);ids.add(r.id);
    const {section,kind}=classify(r.query,r.invalid||r.exportsBlocked);
    for(const theme of ['cisco','default']){
      const v=table[r.id+'-'+theme];
      assert(v&&v.theme===theme&&v.query===r.query&&v.adapter===kind,'missing test or changed hold '+r.id);
    }
    if(kind!=='hold')tracked.add(section);
  }
  assert(names.includes('platform')&&new Set(names).size===names.length);
  assert.deepEqual(new Set(names),new Set(['platform','forwarders','soar',...tracks]),'product inventory');
  const expected=new Set([...canonical,...names.filter(x=>x!=='platform'),...links.map(v=>v.id).filter(id=>!landing.includes(id))]);
  for(const k of landing)assert(links.some(d=>d.id===k),'missing navigation '+k);
  assert.deepEqual(tracked,expected,'navigation or product coverage changed');
  for(const [id,v]of Object.entries(table)){
    const {kind,section}=classify(v.query,v.adapter==='hold');
    assert.equal(kind,v.adapter,id);
    assert(tracked.has(section)&&table[id.replace(/(cisco|default)$/,v.theme==='cisco'?'default':'cisco')]?.query===v.query,id);
  }
  return Array.from(expected).sort();
}
async function load(query,bundled){
  const loaded=[...shared],el={classList:{add(){}},replaceChildren(){throw Error('router failed')}};
  const document={createElement:()=>({}),head:{appendChild(){}},querySelector:()=>el,querySelectorAll:()=>[],
    body:{...el,appendChild(x){
      const url=new URL(x.src,'https://versioncompass.invalid/'),name=url.pathname.slice(1);
      assert.equal(url.searchParams.get('vc'),rev.id);
      assert.equal(x.integrity,'sha256-'+Buffer.from(assets.get(name),'hex').toString('base64'),name);
      loaded.push(name);x.onload();
    }}};
  const window={location:{search:'?'+query.replace(/^\?/,'')},VersionCompassRevision:rev,VersionCompassContent:{load:async()=>{},loaded:bundled,status:bundled?'bundled':'bundled-fallback'}};
  await vm.runInNewContext(router,{document,window,URLSearchParams},{timeout:1000});
  assert(loaded.includes('source-register.js')&&loaded.every(k=>assets.has(k)));
  return loaded;
}
 if(!plan){
   plan={};
   for(const r of routes){
     const {kind}=classify(r.query,r.invalid||r.exportsBlocked);
     for(const theme of ['default','cisco'])plan[r.id+'-'+theme]={theme,query:r.query,adapter:kind};
   }
 }
 const covered=JSON.parse(read('content/technical-evidence.json')).paths;
 for(const t of canonical)assert(t==='migration'||Object.hasOwn(covered,t),'missing evidence adapter '+t);

 const sections=checkCatalog(productNames,destinations,routes,plan);
 const bad=[];
 function reject(name,fn){assert.throws(fn);bad.push(name)}
 reject('new product',()=>checkCatalog([...productNames,'example'],destinations,routes,plan));
 reject('uncovered navigation',()=>checkCatalog(productNames,[...destinations,{id:'example'}],routes,plan));
 reject('uncovered product route',()=>classify('product=example',false));
 reject('uncovered view',()=>classify('view=example',true));
 reject('duplicate route',()=>checkCatalog(productNames,destinations,[...routes,routes[0]],plan));
 const h=routes.find(x=>x.exportsBlocked||x.invalid).id+'-default';
 reject('released hold',()=>checkCatalog(productNames,destinations,routes,{...plan,[h]:{...plan[h],adapter:'brief'}}));
 reject('dropped test',()=>checkCatalog(productNames,destinations,routes,{...plan,[h]:null}));
 const suite={},cache=new Map();
 for(const [key,v]of Object.entries(plan)){
   const section=partition(v.query);
   const x=suite[section]??={adapter:model(section),technical:canonical.includes(section)?'direct':section==='forwarders'?'borrowed Enterprise only':'separate',allowed:0,held:0};
   x[v.adapter==='hold'?'held':'allowed']++;
   if(!cache.has(v.query)) cache.set(v.query,{bundled:await load(v.query,true),fallback:await load(v.query,false)});
   const pair=cache.get(v.query);
   for(const [k,scripts] of Object.entries(pair)){
     assert(scripts.includes('report-tools.js'));
     if(x.technical!=='separate')assert(scripts.includes('comparison.js'));
     if(x[k])assert.deepEqual(scripts,x[k],section+' requires explicit variant');
     else x[k]=scripts;
   }
 }
 // The bare Enterprise entry can receive one private note. Optional scripts
 // are requested identically, independent of the presence of private context.
 const bare='product=platform&platform=enterprise';
 const receiver=await load(bare,true);
 const extra=receiver.filter(k=>!suite.enterprise.bundled.includes(k));
 assert.deepEqual(extra,['ai-availability.js','advisor-admission.js','advisor-goals.js','advisor.js']);
 assert.deepEqual(await load(bare+'&theme=cisco',true),receiver);
 assert.deepEqual(await load(bare,false),suite.enterprise.fallback);
 for(const tail of ['&from=9.4','&theme=bogus','&theme=cisco&theme=cisco','&platform=enterprise'])
   assert.deepEqual(await load(bare+tail,true),suite.enterprise.bundled);
 suite.enterprise.optional=extra;
 const nav={};
 for(const d of destinations){
   const u=new URL(d.href,'https://versioncompass.invalid');
   assert.equal(reg.module.exports.selected(u),d.id);
   if(d.id==='ripple'){assert.equal(u.pathname,'/ripple');continue;}
   const selected=partition(u.search);
   if(d.id!=='release-guide')assert.equal(selected,d.id);
   if(selected==='about')suite.about={adapter:'source health and maintenance',technical:'separate',bundled:await load(u.search,true),fallback:await load(u.search,false)};
   nav[d.id]=selected;
   for(const active of [true,false])assert.deepEqual(await load(u.search,active),suite[selected][active?'bundled':'fallback']);
 }
 for(const key of ['ripple/index.html','ripple/updates.html']){
   const scripts=directScripts(file(key));
   assert.deepEqual(scripts,['ripple/app.js','site-navigation.js']);
   suite[key]={adapter:'separate research page',technical:'separate',static:scripts};
 }
 const alias=file('perspectives.html'),url='https://versioncompass.invalid/perspectives.html?lab=true&theme=cisco#check';
 let to;vm.runInNewContext(alias.split('<script>')[1].split('</script>')[0],{URL,location:{href:url,replace:x=>to=x}},{timeout:500});
 assert.equal(to,'https://versioncompass.invalid/?theme=cisco&platform=cloud&csp=aws#check');
 const byScript={};
 for(const [key,x] of Object.entries(suite)){
   for(const script of new Set([...(x.static||[]),...(x.bundled||[]),...(x.fallback||[]),...(x.optional||[])])){
     assert(assets.has(script));(byScript[script]??=[]).push(key);
   }
 }
 const impact=k=>{assert(Object.hasOwn(byScript,k),'unmapped dependency, require full review');return byScript[k]};
 reject('unmapped dependency',()=>impact('future.js'));
 // Require a named consumer or explicit server boundary for every script.
 function coverage(names){
   const client=names.filter(k=>k.endsWith('.js')&&k!=='server/index.js');
   assert.deepEqual(Object.keys(byScript).sort(),client.sort(),'unowned reader component');
 }
 coverage([...assets.keys()]);
 reject('unowned reader component',()=>coverage([...assets.keys(),'orphan.js']));
 assert.equal(impact('source-register.js').length,sections.length+1);
 assert.equal(impact('site-navigation.js').length,sections.length+3);
 return {reader:rev.id,routes:routes.length,reportSections:sections,fixtures:Object.keys(plan).length,
    nav,alias:to,byScript,suite,controls:bad,routeInputs:sha(JSON.stringify(routes)),harness:sha(fs.readFileSync(__filename)),
    scope:'Script load simulation only. Static markup for Ripple. No API or semantic approval.',publicationAllowed:false,reviewCredit:0};
}
module.exports={inventory};
if(require.main===module)inventory().then(result=>{
 const args=process.argv.slice(2);
 if(args.length===2&&args[0]==='--impact'){
   const key=args[1].replace(/^dist\//,'');
   assert(Object.hasOwn(result.byScript,key),'No known reader coverage. Review this dependency separately.');
   console.log(JSON.stringify({script:key,sections:result.byScript[key],scope:result.scope,reviewCredit:0}));
 }else if(args.length===1&&args[0]==='--report')console.log(JSON.stringify(result,null,2));
 else{
   assert(args.length===1&&args[0]==='--check','Use --check, --report or --impact SCRIPT');
   console.log(JSON.stringify({reader:result.reader,sections:result.reportSections.length,
     routes:result.routes,scripts:Object.keys(result.byScript).length,negativeControls:result.controls.length,reviewCredit:0}));
 }
}).catch(e=>{console.error(e.stack.slice(0,540));process.exitCode=1});
