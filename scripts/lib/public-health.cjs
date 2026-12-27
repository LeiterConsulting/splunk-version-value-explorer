'use strict';
// Only public source metadata, scoped review outcomes and dates reach the browser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {graph,prepare,trusted}=require('./source-health.cjs');
const day=86400000;
function project(sources) {
  const g=graph(), pairs=trusted();
  const {origin,observations}=JSON.parse(fs.readFileSync('content/source-health/observations.json'));
  assert(/^https:\/\/github\.com\/LeiterConsulting\/splunk-version-value-explorer\/actions\/runs\/\d+$/.test(origin));
  const time=Math.max(...observations.map(x=>Date.parse(x.at)),...pairs.map(x=>Date.parse(x.audit.at)));
  assert(Number.isFinite(time)&&time<=Date.now(),'Missing or future observations');
  const plan=prepare(g,observations,time,pairs);
  const byURL=new Map(sources.map(r=>[r.url,{usage:[]}]));
  for(const [i,row] of plan.assignments.entries()){
    const c=g.claims[i];
    for (const s of row.states) {
      const out=byURL.get(s.url);
      assert(out,'Source absent from register '+s.id);
      const use={scope:c.scope,reviewBy:c.reviewBy,label:c.part===c.family?c.title:c.part,family:c.family,section:s.section,risk:c.risk};
      if(s.accepted){
        const d=s.accepted;
        use.approved={url:d.url,at:d.at,section:d.section,alternative:d.alternative,
          expires:Math.min(Date.parse(d.observedAt)+day*c.windows.sourceCheckDays,Date.parse(d.ownerAt)+day*c.windows.claimAssessmentDays)};
      }
      if(s.confirmedBroken) use.broken=true;
      if(['conflict','obsolete','changed','rejected'].includes(s.state)) use.finding=s.state;
      if(s.note) use.note=s.note;
      use.candidates=c.alternatives.filter(a=>a.sourceId===s.id).map(a=>({
        section:a.section, verdict:s.alternatives.find(d=>d.url===a.url)?.verdict||'pending'
      }));
      out.usage.push(use);
    }
  }
  const alternatives=new Set(g.claims.flatMap(c=>c.alternatives.map(a=>a.url)));
  for(const x of observations){
    const moved=g.locations.find(m=>m.checked===x.url);
    const row=byURL.get(moved?.original||x.url);
    if (!row && alternatives.has(x.url))continue;
    assert(row,'Unmapped source check');
    if(row.check && row.check.at>=x.at)continue;
    // Never apply the destination response to the original link as a broken-link verdict.
    row.check={at:x.at,outcome:x.outcome,redirectTarget:!!moved};
  }
  return {origin,checked:[...byURL.values()].filter(x=>x.check).length,asOf:plan.asOf,entries:Object.fromEntries([...byURL].filter(([,v])=>v.usage.length||v.check)),
    questions:require('./reader-questions.cjs').questions(sources,g)};
}
module.exports={project};
