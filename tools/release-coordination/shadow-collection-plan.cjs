'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {coversRoute} = require('../../scripts/lib/reader-review.cjs');
const owners = ['version-release-watch','es-editions-watch','csp-fedramp-watch'];
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
function plan(registry,questions,routes,advisor) {
  const caps = new Map();
  const sources = new Map();
  const extra = new Map();
  const validateUrl = raw => {
    const url = new URL(raw);
    assert(url.protocol === 'https:' && !url.username && !url.password &&
      !url.port && registry.publicSourceHosts.includes(url.hostname), 'Unsupported source URL');
    // Preserve path, query, and fragment as supplied in each claim binding.
    // Only the fragment is not a part of transport; don't normalize query params.
    return raw.split('#',1)[0];
  };
  for(const c of registry.capabilities.filter(x=>x.mandatory)) {
    assert(owners.includes(c.primaryOwner), 'Unmapped primary owner: '+c.id);
    assert(!caps.has(c.id), 'Duplicate capability: '+c.id);
    const sourceIds = new Map();
    for(const s of c.sources) {
      assert(!sourceIds.has(s.id) && s.section, 'Invalid source binding: '+c.id);
      const key = validateUrl(s.url);
      sourceIds.set(s.id,s.url);
      if(!sources.has(key)) sources.set(key,[]);
      sources.get(key).push({scope:c.id,owner:c.primaryOwner,sourceId:s.id,url:s.url,section:s.section});
    }
    const claims = new Set();
    for(const f of c.claimFamilies) {
      assert(!claims.has(f.id) && f.sourceIds.length && f.sourceIds.every(s=>sourceIds.has(s)),
        'Invalid claim source map: '+c.id);
      claims.add(f.id);
    }
    assert(claims.size && sourceIds.size,'Empty scope: '+c.id);
    caps.set(c.id,{cap:c,sourceIds,checks:[]});
  }
  // Advisor's admission pins are additional collection requirements. They do
  // not become owner claim evidence or relax the registered publisher gate.
  const admissionDependencies=[];
  if(advisor){
    const goalByScope={'advisor.agent-mode':'agent-mode','advisor.itsi-versions':'itsi-versions','advisor.soc-workflow':'soc-workflow'};
    for(const [scope,goal] of Object.entries(goalByScope)){
      const row=caps.get(scope), pins=advisor.pins[goal];
      assert(row&&Array.isArray(pins)&&pins.length,'Missing Advisor source pins: '+scope);
      assert(new Set(pins).size===pins.length,'Duplicate Advisor pin: '+scope);
      for(const pin of pins.filter(id=>id.startsWith('source-'))){
        const sourceId=pin.slice(7), source=advisor.sources[sourceId];
        assert(typeof source?.url==='string'&&source.section,'Missing approved source: '+pin);
        const url=source.url; validateUrl(url);
        if(row.sourceIds.has(sourceId)){
          assert.equal(row.sourceIds.get(sourceId),url,'Registry/admission URL mismatch: '+pin);
          continue;
        }
        admissionDependencies.push({scope,owner:row.cap.primaryOwner,url,sourceId,pin});
      }
    }
  }
  const knownRoutes = new Map(routes.map(r=>[r.id,r]));
  const questionIds = new Set();
  for(const q of questions) {
    const row = caps.get(q.capabilityId);
    assert(row,'Unmapped reader question: '+q.capabilityId);
    assert(coversRoute(row.cap,knownRoutes.get(q.routeId)),'Wrong reader route: '+q.capabilityId);
    assert(q.claimIds.length && new Set(q.claimIds).size === q.claimIds.length && q.claimIds.every(id=>
      row.cap.claimFamilies.some(f=>f.id===id && f.sourceIds.includes(q.sourceId))),
      'Wrong reader claim/source: '+q.capabilityId);
    const id = digest([q.capabilityId,q.routeId,q.region,q.sourceId,[...q.claimIds].sort(),q.question]);
    assert(!questionIds.has(id),'Duplicate reader question: '+q.capabilityId);
    questionIds.add(id);
    const supplemental = [...new Set(q.additionalCitationUrls ?? [])].sort(cmp);
    row.checks.push({id,route:q.routeId,sourceId:q.sourceId,claimIds:q.claimIds,supplemental});
    for(const url of supplemental) {
      validateUrl(url);
      if([...row.sourceIds.values()].includes(url)) continue;
      const key = JSON.stringify([q.capabilityId,url]);
      if(!extra.has(key)) extra.set(key,{scope:q.capabilityId,owner:row.cap.primaryOwner,url,checkIds:[]});
      extra.get(key).checkIds.push(id);
    }
  }
  const sections = [...caps.values()].map(({cap,sourceIds,checks})=>{
    assert(checks.length,'Missing reader question: '+cap.id);
    return {scope:cap.id,owner:cap.primaryOwner,sourceIds:[...sourceIds.keys()].sort(cmp),
      claimIds:cap.claimFamilies.map(f=>f.id).sort(cmp),checks:checks.sort((a,b)=>cmp(a.id,b.id))};
  }).sort((a,b)=>cmp(a.scope,b.scope));
  assert(owners.every(o=>sections.some(s=>s.owner===o)),'Empty daily owner');
  const supplementalOnly = [...extra.keys()].sort(cmp).map(k=>({...extra.get(k),checkIds:extra.get(k).checkIds.sort(cmp)}));
  // Collect reader citations in the same attempt, without promoting them to
  // registered primary sources or crediting their presence as semantic review.
  const supplements = new Map();
  for (const row of supplementalOnly) {
    const key = validateUrl(row.url);
    if (!supplements.has(key)) supplements.set(key,[]);
    supplements.get(key).push(row);
  }
  const fetches = [...new Set([...sources.keys(),...supplements.keys(),...admissionDependencies.map(r=>validateUrl(r.url))])].sort(cmp).map(url=>({
    url,consumers:(sources.get(url) ?? []).sort((a,b)=>cmp(a.scope,b.scope)||cmp(a.sourceId,b.sourceId)),
    supplementalConsumers:supplements.get(url) ?? [],
    admissionConsumers:admissionDependencies.filter(r=>validateUrl(r.url)===url)
  }));
  return {schema:2,registryVersion:registry.registryVersion,sections,fetches,supplementalOnly,admissionDependencies,
    reviewCredit:0,publicationAllowed:false};
}
function planAtCommit(expected) {
  assert(/^[a-f0-9]{40}$/.test(expected ?? ''),'Pass the independently verified input commit');
  const paths=['content/automation-coverage.json','tools/export-verification/owner-questions.json',
    'tools/export-verification/routes.json','content/advisor-admission.json','content/datasets/guidance.json'];
  const raws=paths.map(file=>execFileSync('git',['show',`${expected}:${file}`],{maxBuffer:8*1024*1024}));
  const [registry,questions,routes,admission,guidance]=raws.map(x=>JSON.parse(x));
  const out=plan(registry,questions,routes,{pins:admission.goals,sources:guidance.sources});
  const basis={commit:expected,files:paths.map((path,i)=>({path,sha256:
    createHash('sha256').update(raws[i]).digest('hex')}))};
  const seal={basis, ...out};
  return {...seal,planDigest:digest(seal)};
}
if (require.main === module) console.log(JSON.stringify(planAtCommit(process.argv[2]),null,2));
module.exports = {plan,planAtCommit};
