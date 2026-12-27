'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {graph,prepare,packets}=require('./lib/source-health.cjs');
const {triage}=require('./lib/source-observation.cjs');
function main(args) {
  const g=graph(), snapshot=require('../content/source-health/observations.json');
  const [mode,file]=args;
  const read=()=>JSON.parse(fs.readFileSync(file,'utf8'));
  if(args.length===2 && mode==='--triage')return triage(g,read());
  if(args.length===2 && ['--observations','--packets'].includes(mode)){
    // Fresh diagnostics can restrict preparation, never mint a review or
    // remove an unresolved older hold simply by omitting the affected URL.
    const incoming=read();
    assert(Array.isArray(incoming));
    const now=Date.now();
    prepare(g,incoming,now);
    const rows=new Map(snapshot.observations.map(x=>[x.url,x]));
    for(const r of incoming){
      assert(!rows.has(r.url)||r.at>rows.get(r.url).at,'Observation replay or downgrade');
      rows.set(r.url,r);
    }
    const next=prepare(g,[...rows.values()],now);
    return mode==='--packets'?packets(next):next;
  }
  assert(args.length===1 && ['--report','--inventory','--check','--packets'].includes(mode),
    'Use --packets [FILE], --report, --inventory, --check, --observations FILE or --triage FILE');
  const plan=prepare(g,snapshot.observations);
  if(mode==='--packets')return packets(plan);
  if(mode==='--report')return plan;
  if(mode==='--inventory')return g;
  return {registry:g.registry,scopes:g.scopes,families:g.families,references:g.references.length,
    claims:g.claims.length,diagnostics:snapshot.observations.length,prepared:plan.prepared.length,
    holds:plan.assignments.filter(x=>!x.ready).length,reviewCredit:0,publicationAllowed:false};
}
if(require.main===module) {
  try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2));}
  catch{console.error('Source health validation failed. Check the local inputs and review bindings.');process.exitCode=1;}
}
module.exports={main};
