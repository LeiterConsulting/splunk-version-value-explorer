'use strict';
// Local record identity is independent of retrieval and assessment. An edited
// issue must not renew, inherit or retire a decision about another issue.
const assert = require('node:assert/strict');

const fields = {
  'enterprise-fixed': ['doc53', '10.6.2', '10.6.2 forwarding fix'],
  'enterprise-known': ['doc55', '10.6.2', '10.6.2 Windows Python SSL'],
  'es-fixed': ['doc28', '8.8.0', 'Review the listed ES 8.8.0 fixes'],
  'es-known': ['doc29', '8.8.0', 'Check the ES 8.8.0 known-issues list'],
  'soar-fixed': ['doc77', '8.8.0', 'cmp88-watchdog-stall', 'fixed88'],
  'soar-known': ['doc78', '8.8.0', 'cmp88-cluster-rabbitmq', 'known88'],
};
const tracks = {
  enterprise: ['platform','/enterprise','10.6','technicalChanges'],
  es: ['products','/productTracks/es','8.8','requirements'],
  soar: ['soar','/releases'],
};

function one(list,why) {
  assert.equal(list.length,1,'Expected one '+why);
  return list[0];
}

// Structural corruption is a candidate integrity failure. An incomplete or
// missing upstream observation never changes this local inventory.
function issueBindings(rules,hash) {
  const families=new Map(),pending=new Set(Object.keys(fields));
  for(const [url,rule] of Object.entries(rules)){
    if(rule.type!=='issue')continue;
    const {id,release,headings,widgets}=rule.expected;
    assert(pending.delete(id),'Missing or ambiguous local issue selector '+id);
    const [sourceId,version,selector,sourceKey]=fields[id];
    const [key,source,section]=one(rule.uses,'assignment for '+id);
    const [scope,family,part]=key.split('/');
    const product=id.split('-')[0];
    assert.equal(scope,'release-guide.'+product);
    assert.equal(family,scope);
    assert(part&&source===sourceId&&release===version&&headings.length&&widgets.length,'Invalid issue contract '+id);
    if(!families.has(scope))families.set(scope,[]);
    families.get(scope).push({id,key,source,section,product,selector,sourceKey,url,rule});
  }
  assert.equal(pending.size,0,'Missing issue contract');
  const unbound=new Set(Object.keys(fields));
  function project(scope,f,model,body){
    const issues=new Map();
    let shared=body;
    for(const target of families.get(scope)||[]){
      const {id,key,product,selector,sourceKey,url,rule}=target;
      const [dataset,path,release,list]=tracks[product];
      assert(f.dataset===dataset&&f.pointer===path&&f.id===scope,'Unexpected claim location '+id);
      let record,metadata;
      if(product==='soar'){
        record=one(model.records.filter(x=>x.id===selector||x.src.includes(sourceKey)),id);
        assert.equal(record.id,selector);
        assert.deepEqual(record.src,[sourceKey]);
        assert.equal(record.release,rule.expected.release);
        assert.deepEqual(record.deployments,['cmp']);
        metadata=model.sources[sourceKey];
        assert.equal(metadata.url,url,'Issue document mismatch '+id);
        assert.deepEqual(Object.keys(model.sources).filter(k=>model.sources[k].url===url),[sourceKey]);
      }else{
        if(shared===body)shared=structuredClone(body);
        const rows=body.releasesData[release][list];
        const name=x=>list==='requirements'?x[0]:x.component;
        const source=x=>list==='requirements'?x[3]:x.source;
        record=one(rows.filter(x=>source(x)===url||name(x)===selector),id);
        assert(name(record)===selector&&source(record)===url,'Issue record mismatch '+id);
        // Keep release context, ordering and the exact row slot in the common
        // payload. Only the contents of a uniquely identified row are split out.
        shared.releasesData[release][list][rows.indexOf(record)]={issueSlot:id};
      }
      issues.set(key,{...target,record,identity:{
        schema:'issue-record-v1',id,record:hash(record),contract:hash(rule),
        ...(metadata?{sourceKey,metadata:hash(metadata)}:{})
      }});
    }
    const common=hash(shared);
    return (key,sources)=>{
      const item=issues.get(key);
      if(!item)return {payload:common};
      assert(unbound.delete(item.id),'Repeated issue assignment '+item.id);
      assert.deepEqual(sources,[{id:item.source,url:item.url,section:item.section}],'Stale issue assignment '+item.id);
      return {payload:hash({releases:common,record:item.record}),issue:item.identity};
    };
  }
  return {project,complete:()=>assert.equal(unbound.size,0,'Incomplete issue bindings')};
}
module.exports={issueBindings};
