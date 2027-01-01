'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const folder=path.resolve(__dirname,'../tools/export-verification');
const src=fs.readFileSync(path.join(folder,'technical-links.mjs'),'utf8');
const registry=JSON.parse(fs.readFileSync(path.join(folder,'routes.json')));
function section(start,stop){
  const i=src.indexOf(start), j=src.indexOf(stop,i);
  assert(i>=0 && j>i);
  return src.slice(i,j);
}
const prefixes=section('function introStart(','async function measure(');
const sampler=section('async function measure(','export async function settledCloud');

test('Technical destinations include every scope statement, including links outside the report fixtures',async()=>{
  const visits=[];
  const additional=section('function additionalRoutes(','export async function exportSuite').replace('export async','async');
  const api=vm.runInNewContext(prefixes+additional+'\n({introStart,verifyAdditionalTechnicalLinks})',{
    assert,fragment:'#technical-title',checkLink:async(_,origin,reader,route,theme)=>{
      assert(route.query.endsWith('#technical-title') && !route.invalid && !route.exportsBlocked);
      visits.push(route.id+'-'+theme);
    }
  });
  const before=JSON.stringify(registry);
  await api.verifyAdditionalTechnicalLinks(null,null,null,registry);
  assert.equal(JSON.stringify(registry),before);
  assert.deepEqual(visits,['migration','itsi','itsi-503-cloud-scope','es-88-controlled-availability-cloud',
    'observability-enterprise'].flatMap(id=>['default','cisco'].map(t=>id+'-'+t)));
  const routes=registry.filter(x=>x.query?.endsWith('#technical-title')).map(x=>x.id);
  assert.equal(routes.length,11);
  assert.deepEqual(routes.filter(id=>api.introStart(id)===null).sort(),[
    'forwarder-cloud-107','hf-inherited-runtime','soar-cmp88-conditional-bridge','soar-legacy-cloud']);
  for (const id of visits.map(x=>x.replace(/-(default|cisco)$/,''))) assert(api.introStart(id));
  assert.throws(()=>api.introStart('unclassified'),/No Technical introduction/);
});

// Execute the browser sampler without Playwright installed. A heading and
// keyboard target that never move must not mask a clipped or moving paragraph.
async function sample(change=()=>({}),open=false){
  let time=0, state={};
  const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
  const element=(...args)=>({getBoundingClientRect:()=>box(...args),contains(x){return x===this;}});
  const nav=element(0,70,1440,51), tab=element(600,70,120,51);
  nav.scrollLeft=0; tab.getAttribute=()=> 'location';
  const mast=element(0,0,1440,70), label=element(40,130,220,14), heading=element(40,155,500,32);
  const body={}, panel={open};
  const intro={
    contains(x){return x===this;},
    get innerText(){return state.text??'The migration view focuses on customer-actionable differences between deployments.';},
    checkVisibility(){return !state.invisible;}
  };
  const doc={
    body,activeElement:open?heading:body,documentElement:{scrollWidth:1440},
    getElementById(id){
      return {'technical-kicker':label,'technical-title':heading,'technical-panel':panel,
        'technical-intro':state.removed?null:intro}[id];
    },
    querySelector(s){return s==='.compass-masthead'?mast:s==='.report-navigator'?nav:tab;},
    elementFromPoint(x,y){
      if(y<121)return tab;
      if(x>=850)return state.covered && y>150 && y<170 && x>1180 ? body : intro;
      return y<150?label:heading;
    },
    createRange(){return {
      selectNodeContents(el){this.el=el;},
      getClientRects(){
        if(this.el!==intro)return [this.el.getBoundingClientRect()];
        if(state.empty)return [];
        return [box(850,state.first??130,420,19),box(850,155,420,19),box(850,state.last??180,state.width??320,19)];
      }
    };}
  };
  const probe=vm.runInNewContext("const button='tab';\n"+prefixes+sampler+
    "\n(page,open)=>measure(page,open,introStart('migration'))",{
      document:doc,innerHeight:1000,innerWidth:1440,scrollY:740,location:{hash:'#technical-title'},
      requestAnimationFrame(callback){time+=25;state=change(time);callback(time);},performance:{now:()=>time}
    });
  const result=await probe({evaluate:(fn,args)=>fn(args)},open);
  return {result,time};
}

test('Technical introduction must clear both sticky bars at every line and after activation',async()=>{
  assert.equal((await sample()).time,350);
  assert.equal((await sample(undefined,true)).result.focus,'heading');
  for (const fault of [{first:91},{first:120.9},{last:982},{width:591},{removed:true},
    {covered:true},{empty:true},{invisible:true},{text:'differences between deployments.'}]) {
    await assert.rejects(sample(()=>fault),/with a clear introduction/);
  }
  await assert.rejects(sample(()=>({first:91}),true),/with a clear introduction/);
  // A late reflow restarts the clock even if all lines are still visible.
  const moved=await sample(t=>t<350?{}:{first:135});
  assert.equal(moved.time,525);
  assert.equal(moved.result.frames,8);
  assert.equal((await sample(t=>t===325?{covered:true}:{})).time,525);
});
