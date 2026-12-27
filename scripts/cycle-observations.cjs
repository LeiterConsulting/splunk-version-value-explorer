'use strict';
// One read per registered physical document. A separate result for every exact
// location. Preserve deferrals without manufacturing a new observation time.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto');
const {graph,prepare,packets,stamp}=require('./lib/source-health.cjs');
const {observe,needsParser}=require('./lib/source-observation.cjs');
const requirements=require('./section-expectations.json');
const census=require('../content/source-health/observations.json');
const base=url=>url.split('#')[0];
const hash=b=>createHash('sha256').update(b).digest('hex');
function locations(g){
  const grouped=new Map(),uses=new Map();
  function include(u){
    if(!grouped.has(base(u)))grouped.set(base(u),new Set());
    grouped.get(base(u)).add(u);
  }
  for(const c of g.claims){
    for(const s of c.sources){
      include(s.url);
      if(!uses.has(s.url))uses.set(s.url,[]);
      uses.get(s.url).push([c.key,s.id,s.section]);
      if(/issue rows\b/i.test(s.section))assert.equal(requirements[s.url]?.type,'issue','Unclassified issue rows');
    }
    for(const s of c.alternatives)include(s.url);
  }
  for(const {checked}of g.locations)include(checked);
  for(const [url,rule] of Object.entries(requirements))
    assert.deepEqual(uses.get(url)?.sort(),[...rule.uses].sort(),'Section responsibilities changed');
  return grouped;
}
function jobs(input,g){
  const groups=locations(g),byUrl=new Map(input.map(r=>[r.url,r]));
  assert(input.length===groups.size && byUrl.size===groups.size,'Missing or repeated job');
  return [...groups].map(([u,urls])=>{
    const r=byUrl.get(u);
    assert(r && stamp(r.at) && /^[0-9a-f]{64}$/.test(r.body) && Number.isSafeInteger(r.size) && r.size>=0 && r.size<=8388608);
    return {r,urls:[...urls]};
  });
}
function documentResult({r,urls},moves,get){
  const body=r.size?get(r):Buffer.alloc(0);
  assert(body.length===r.size && hash(body)===r.body,'Invalid retained bytes');
  if(r.error==='provider-deferred'){
    assert(!r.size && !r.status && !r.complete,'Invalid pause');
    return {observations:[],deferrals:urls.map(url=>({url,at:r.at,...(r.indeterminate===true?{indeterminate:true}:{})}))};
  }
  const observations=urls.map(url=>{
    const row=observe(url,r.at,{...r,body,finalUrl:url});
    // Only the enrolled destination may be retained. Never follow a Location.
    const move=moves.find(x=>x.original===url);
    if(move && row.outcome==='redirect' && [301,302,307,308].includes(r.status) && r.verifiedTarget===move.checked)
      row.verifiedTarget=move.checked;
    return row;
  });
  return {observations,deferrals:[]};
}
function merge(results){
  return {observations:results.flatMap(x=>x.observations),deferrals:results.flatMap(x=>x.deferrals)};
}
function collect(input,g,get){
  return merge(jobs(input,g).map(item=>documentResult(item,g.locations,get)));
}
function readBody(folder,r){
  const file=path.join(folder,r.body),stat=fs.lstatSync(file);
  assert(stat.isFile() && !stat.isSymbolicLink() && stat.size===r.size);
  return fs.readFileSync(file);
}
// Keep each physical document together. Spread expensive local parser deadlines
// across at most three workers. Network retrieval never runs inside a worker.
const {Worker,parentPort,workerData,isMainThread}=require('node:worker_threads');
const expired=x=>['section-check-timeout','archive-check-timeout'].includes(x.reason);
function firstPass({n,item},folder,moves){
  const out=documentResult(item,moves,r=>readBody(folder,r));
  out.parserEvents=out.observations.filter(expired).map(row=>
    ({url:row.url,at:row.at,body:item.r.body,first:row.reason,attempts:1,final:row.reason}));
  return {n,out};
}
if(!isMainThread && workerData?.mode==='inspect-sealed'){
  const {block,moves,folder,retry}=workerData;
  for(const job of block){
    if(!retry){parentPort.postMessage(firstPass(job,folder,moves));continue}
    const {n,item,out,indices}=job;
    const body=readBody(folder,item.r);
    assert.equal(hash(body),item.r.body,'Retry bytes changed');
    for(const i of indices){
      const row=out.observations[i],event=out.parserEvents.find(x=>x.url===row.url);
      assert(expired(row)&&event?.attempts===1);
      const again=observe(row.url,row.at,{...item.r,body,finalUrl:row.url});
      out.observations[i]=again;
      event.attempts=2;
      event.final=again.reason||again.outcome;
    }
    parentPort.postMessage({n,out});
  }
}
async function workers(blocks,g,folder,retry,save){
  await Promise.all(blocks.filter(b=>b.length).map(block=>new Promise((resolve,reject)=>{
    const waiting=new Set(block.map(x=>x.n));
    const worker=new Worker(__filename,{workerData:{mode:'inspect-sealed',block,retry,moves:g.locations,folder}});
    worker.on('message',({n,out})=>{
      if(!waiting.delete(n))return reject(Error('Unexpected document'));
      try{save(n,out)}catch(err){reject(err)}
    });
    worker.once('error',reject);
    worker.once('exit',code=>code===0&&!waiting.size?resolve():reject(Error('Inspection worker did not finish')));
  })));
}
function allocation(input,g){
  const list=jobs(input,g),blocks=Array.from({length:3},()=>({cost:0,items:[]}));
  const local=[];
  list.forEach((item,n)=>{
    const cost=item.r.size && item.r.status===200 ? item.urls.filter(needsParser).length : 0;
    if(!cost){local.push({n,item});return}
    const slot=blocks.reduce((a,b)=>a.cost<=b.cost?a:b);
    slot.items.push({n,item});slot.cost+=cost;
  });
  return {blocks,local};
}
// Preserve the original full allocation. A resume never reallocates completed
// work or expands a worker's budget by shrinking its input list.
async function inspectDocuments(input,g,folder,done,save){
  const {blocks,local}=allocation(input,g);
  const pending=({item})=>!done.has(item.r.url);
  for(const entry of local.filter(pending)){
    const {n,out}=firstPass(entry,folder,g.locations);
    save(n,out);
  }
  await workers(blocks.map(b=>b.items.filter(pending)),g,folder,false,save);
}
async function finishDocuments(input,g,folder,results,retry){
  const {blocks}=allocation(input,g);
  const entries=jobs(input,g);
  assert.equal(results.length,entries.length);
  for(const [n,{r,urls}]of entries.entries()){
    const row=results[n];
    assert.deepEqual(Object.keys(row).sort(),['deferrals','observations','parserEvents']);
    assert.deepEqual([...row.observations,...row.deferrals].map(x=>x.url),urls);
    assert.deepEqual(row.parserEvents,row.observations.filter(expired).map(x=>
      ({url:x.url,at:x.at,body:r.body,first:x.reason,attempts:1,final:x.reason})));
  }
  if(retry){
    const selected=blocks.map(({items,cost})=>{
      let remaining=Math.min(2,Math.max(0,8-cost));
      const tasks=[];
      for(const {n,item}of items){
        const out=results[n],indices=[];
        out.observations.forEach((x,i)=>{
          if(remaining>0 && expired(x)){indices.push(i);remaining--}
        });
        if(indices.length)tasks.push({n,item,out,indices});
      }
      return tasks;
    });
    await workers(selected,g,folder,true,(n,out)=>{results[n]=out});
  }
  return {...merge(results),parserEvents:results.flatMap(x=>x.parserEvents)};
}
async function inspectAll(input,g,folder){
  const started=performance.now(),results=new Array(input.length);
  await inspectDocuments(input,g,folder,new Set(),(n,row)=>{results[n]=row});
  return finishDocuments(input,g,folder,results,performance.now()-started<35000);
}
// Only the verified checkpoint supplies these inputs. Do not collect, reparse,
// reseal or assign evidence IDs at handoff. Evaluate the current clock and the
// pinned decision chain again, including every redirect and deferral.
function reassess(g,rows,observations,deferrals,now){
  const groups=jobs(rows,g);
  const seen=observations[Symbol.iterator](),wait=deferrals[Symbol.iterator]();
  for(const {r,urls}of groups)for(const url of urls){
    const paused=r.error==='provider-deferred';
    const x=(paused?wait:seen).next().value;
    assert(x && x.url===url && x.at===r.at,'Clock input does not match collection');
    if(paused)assert(!r.size&&!!x.indeterminate===!!r.indeterminate,'Mismatched deferral');
    else if(r.error||r.status!==200||!r.size||!r.complete||!r.contentType){
      const actual=observe(url,r.at,{...r,body:Buffer.alloc(0),finalUrl:url});
      const target=g.locations.find(m=>m.original===url)?.checked;
      if(actual.outcome==='redirect'&&[301,302,307,308].includes(r.status)&&target&&target===r.verifiedTarget)
        actual.verifiedTarget=target;
      assert.deepEqual(x,actual,'Mismatched transport outcome');
    }else{
      assert(['received','denied','incomplete','invalid'].includes(x.outcome),'Unexpected parser outcome');
      if(x.digest || x.outcome==='received')assert.equal(x.digest,r.body,'Mismatched body identity');
    }
  }
  assert(seen.next().done && wait.next().done,'Unexpected observation');
  return evaluate(g,{observations,deferrals},now);
}
// Bind exact evidence without editing the historical routing IDs. A
// review may compare these receipts, but cannot confer acceptance here.
function bindings(g,input,batch,plan){
  const captures=new Map(input.map(r=>[r.url,r]));
  const observed=new Map(batch.observations.map(r=>[r.url,r]));
  const deferred=new Map(batch.deferrals.map(r=>[r.url,r.at]));
  const assigned=new Map(g.claims.map(c=>[c.key,c]));
  const routes=new Map(g.locations.map(m=>[m.original,m.checked]));
  const bind=(url,role)=>{
    const r=captures.get(base(url)),o=observed.get(url);
    assert(r && (!!o !== deferred.has(url)));
    if(r.indeterminate===true){
      assert(!o && r.error==='provider-deferred' && !r.size);
      return {url,role,attempted:null,at:null,reservedAt:r.at,body:null,outcome:'indeterminate',result:null};
    }
    return {url,role,attempted:!!o,at:r.at,body:r.size?r.body:null,
      outcome:o?.outcome||'provider-deferred',result:o?hash(JSON.stringify(o)):null};
  };
  const byKey={};
  for(const p of [...plan.held,...plan.prepared]){
    const c=assigned.get(p.key),inputs=[];
    for(const s of c.sources){
      inputs.push(bind(s.url,'primary'));
      if(routes.has(s.url))inputs.push(bind(routes.get(s.url),'destination'));
    }
    for(const a of c.alternatives)inputs.push(bind(a.url,'limited'));
    const identity=hash(JSON.stringify([p.key,c.binding,p.id,inputs]));
    byKey[p.key]={identity,packet:p.id,binding:c.binding,inputs,credit:0};
  }
  return byKey;
}
function evaluate(g,batch,now){
  const rows=new Map(census.observations.map(x=>[x.url,x]));
  const seen=new Set();
  for(const r of batch.observations){
    assert(!seen.has(r.url) && (!rows.has(r.url)||r.at>rows.get(r.url).at),'Replay or superseded observation');
    seen.add(r.url);
    rows.set(r.url,r);
  }
  return packets(prepare(g,[...rows.values()],now,undefined,batch.deferrals));
}
async function main(){
  const data=JSON.parse(fs.readFileSync(0,'utf8'));
  const flag=process.argv[3],g=graph(),folder=process.argv[2];
  if(flag==='--inspect-documents'){
    assert.deepEqual(Object.keys(data).sort(),['done','rows']);
    const entries=jobs(data.rows,g),done=new Set(data.done);
    assert(done.size===data.done.length && entries.filter(x=>done.has(x.r.url)).length===done.size);
    await inspectDocuments(data.rows,g,folder,done,(n,out)=>{
      // Preserve Node field order inside the receipt for the existing evidence identities.
      process.stdout.write(JSON.stringify([entries[n].r.url,JSON.stringify(out)])+'\n');
    });
    return;
  }
  if(flag==='--finish-documents'){
    assert.deepEqual(Object.keys(data).sort(),['asOf','documents','retry','rows']);
    assert(stamp(data.asOf)&&Date.parse(data.asOf)<=Date.now()&&typeof data.retry==='boolean');
    const entries=jobs(data.rows,g);
    assert.equal(Object.keys(data.documents).length,entries.length);
    const results=entries.map(({r})=>JSON.parse(data.documents[r.url]));
    const batch=await finishDocuments(data.rows,g,folder,results,data.retry);
    const result=reassess(g,data.rows,batch.observations,batch.deferrals,Date.parse(data.asOf));
    console.log(JSON.stringify({...batch,packets:result,evidence:bindings(g,data.rows,batch,result)}));
    return;
  }
  if(flag==='--clock'){
    // Accept only recorded diagnostics. No caller-supplied observation or decision data.
    assert.deepEqual(Object.keys(data).sort(),['asOf','hashes','rows']);
    function stored(name){
      const file=path.join(folder,name+'.json');
      assert(fs.lstatSync(file).isFile(),'Missing recorded result');
      const raw=fs.readFileSync(file);
      assert.equal(hash(raw),data.hashes[name],'Changed input');
      return JSON.parse(raw);
    }
    const context=stored('context');
    assert(context.readOnly===true && context.reviewCredit===0 && context.publicationAllowed===false);
    assert(stamp(context.asOf) && stamp(data.asOf) && data.asOf>=context.asOf && data.rows.every(r=>r.input===context.input));
    const simulation=context.mode!=='live-read';
    assert(simulation?['retained','replay'].includes(context.mode):Date.parse(data.asOf)<=Date.now());
    const plan=reassess(g,data.rows,stored('observations'),stored('deferrals'),Date.parse(data.asOf));
    assert(!simulation||!plan.prepared.length,'Simulations cannot grant review');
    console.log(JSON.stringify({...plan,diagnosticOnly:true,simulation,sourceMode:context.mode,
      originalAsOf:context.asOf,input:context.input}));
    return;
  }
  const full=flag==='--evaluate';
  const batch=await inspectAll(full?data.rows:data,g,folder);
  if(!full)console.log(JSON.stringify(batch.observations));
  else{
    assert(stamp(data.asOf)&&Date.parse(data.asOf)<=Date.now());
    const result=evaluate(g,batch,Date.parse(data.asOf));
    console.log(JSON.stringify({...batch,packets:result,evidence:bindings(g,data.rows,batch,result)}));
  }
}
if(require.main===module && isMainThread)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={collect,evaluate,locations,bindings,inspectAll,reassess,allocation};
