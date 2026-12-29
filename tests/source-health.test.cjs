'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {graph,prepare,hash,validatePair,trusted}=require('../scripts/lib/source-health.cjs');
const {collect,observe,triage}=require('../scripts/lib/source-observation.cjs');
const census=require('../content/source-health/observations.json');
const g=graph(), by=(scope,part)=>g.claims.find(c=>c.scope===scope&&c.part===part);
const enterprise=part=>by('release-guide.enterprise',part);
const pkg=enterprise('10.6.2.5 package identity'), other=enterprise('10.6.1.1 package identity');
const notes=enterprise('Release notes'), path=enterprise('Upgrade path');
const es=by('release-guide.es','Customer-managed pairing');
const t0=Date.parse('2026-12-22T15:00:00Z'), now=t0+3600000;
const t=n=>new Date(t0+n*1000).toISOString().replace('.000Z','Z');
const urls=[...new Set(g.claims.flatMap(c=>c.sources.map(s=>s.url)))];
const atHelp=url=>new URL(url).hostname==='help.splunk.com';
function pair(c,s=c.sources[0],verdict='approve',n=0) {
  const header={key:c.key,binding:c.binding,sourceId:s.sourceId||s.id,url:s.url,section:s.section,verdict,
    reason:'Synthetic assessment of this exact section',documentDigest:hash(s.url),assessed:true,http:verdict==='broken'?404:200};
  const owner={...header,role:c.owner,person:'fixture-owner',observedAt:t(n),at:t(n+2),evidence:hash([c.key,s.url,n,'first'])};
  return {owner,audit:{...header,role:c.reviewers[0],person:'fixture-reviewer',observedAt:t(n+3),at:t(n+5),
    agreesWith:hash(owner),evidence:hash([c.key,s.url,n,'second'])}};
}
const row=(url,outcome='timeout',n=60)=>({url,outcome,at:t(n)});
const one=(c,pairs,rows=[],time=now)=>prepare(g,rows,time,pairs).assignments.find(x=>x.key===c.key);
const entry=(c,...args)=>one(c,...args).states[0];
test('registry coverage, holds and historical observations give no approval',()=>{
  assert.deepEqual([g.scopes,g.families,g.references.length,g.claims.length],[42,77,149,101]);
  const plan=prepare(g,census.observations);
  assert.equal(census.observations.filter(r=>r.outcome==='unverified').length,38);
  assert.equal(plan.assignments.filter(x=>x.states.some(s=>s.confirmedBroken)).length,0);
  assert.equal(plan.assignments.filter(x=>x.action==='hold-conflict').length,2);
  assert.equal(plan.prepared.length,0);
  assert.deepEqual(trusted(),[]);
  assert.equal(plan.reviewCredit,0);assert.equal(plan.publicationAllowed,false);
  assert.equal(plan.assignments.find(x=>x.scope==='advisor.soc-workflow').states.filter(x=>x.state==='conflict').length,2);
});
test('one failed upgrade page preserves reviewed release notes in the same release',()=>{
  const plan=prepare(g,[row(path.sources[0].url)],now,[...notes.sources.map(s=>pair(notes,s)),pair(path)]);
  assert.deepEqual(plan.prepared,[notes.key]);
  assert.equal(plan.scopes.find(x=>x.scope===notes.scope).ready,false);
  assert.equal(one(path,[pair(path)],[row(path.sources[0].url)]).action,'withhold-recommendation');
  assert.equal(one(notes,[pair(notes)]).ready,false,'One section cannot qualify the second source');
  for(const source of notes.sources)
    assert.equal(one(notes,notes.sources.map(s=>pair(notes,s)),[row(source.url)]).action,'historical-only');
});
test('complete help provider failure leaves exactly the independent claims',()=>{
  const decisions=g.claims.flatMap(c=>c.sources.map(s=>pair(c,s,'restored')));
  const out=urls.filter(atHelp).map(url=>row(url,'unreachable'));
  const expected=g.claims.filter(c=>c.sources.every(s=>!atHelp(s.url))).map(c=>c.key);
  const nominal=prepare(g,[],now,decisions);
  assert.equal(nominal.prepared.length,100);
  assert.deepEqual(nominal.assignments.filter(x=>!x.ready).map(x=>x.scope),['release-guide.universal-forwarder']);
  const outage=prepare(g,out,now,decisions);
  assert.equal(expected.length,13);
  assert.deepEqual(outage.prepared,expected);
  assert.equal(outage.publicationAllowed,false);
  assert.deepEqual(prepare(g,urls.map(url=>row(url)),now,decisions).prepared,[]);
});
test('retrieval, digest comparison and successful retry cannot resolve a conflict or supersede a withdrawal',()=>{
  const s=path.sources[0], received={...row(s.url,'matched'),digest:hash(s.url)};
  for(const [verdict,action] of [['conflict','hold-conflict'],['obsolete','withdraw']]){
    const p=pair(path,s,verdict);
    assert.equal(one(path,[p],[received]).action,action);
    assert.throws(()=>one(path,[p,pair(path,s,'approve',200)]));
    assert.equal(one(path,[p,pair(path,s,'restored',200)],[received]).ready,true);
  }
  assert.equal(one(es,[pair(es)]).ready,false);
  assert.equal(one(es,[pair(es,es.sources[0],'restored')]).ready,true);
  assert.equal(one(path,[],[received]).ready,false);
  assert.equal(one(path,[pair(path)],[{...received,digest:hash('new text')}]).ready,false);
});
test('broken requires two missing-link observations and recovery needs independent review',()=>{
  const s=pkg.sources[0], broken=pair(pkg,s,'broken');
  const wrong=structuredClone(broken);wrong.audit.http=403;
  assert.throws(()=>validatePair(wrong,g));
  const returned={...row(s.url,'received'),digest:hash(s.url)};
  assert.equal(entry(pkg,[broken],[returned]).state,'broken');
  assert.equal(entry(pkg,[broken,pair(pkg,s,'restored',200)],[returned]).state,'approved');
  assert.equal(entry(pkg,[],[row(s.url,'unverified')]).confirmedBroken,false);
});
test('exact reviewed archive can recover one build, never adjacent builds or contrary evidence',()=>{
  const a=pkg.alternatives[0], s=pkg.sources[0], broken=pair(pkg,s,'broken'), alt=pair(pkg,a,'approve',100);
  const archive={...row(a.url,'received',100),digest:hash(a.url),packages:[
    {version:'10.6.2.5',build:'b07ce3b48d58',digest:hash(a.url),matched:6,conflictingBuild:false,eligibleForReview:true,accepted:false,reviewCredit:0}
  ]};
  const outage=[row(s.url),archive];
  assert.equal(entry(pkg,[broken],[row(s.url),{...row(a.url,'received'),digest:hash(a.url)}]).state,'broken');
  assert.equal(entry(pkg,[broken,alt],outage).state,'alternative');
  assert.equal(entry(pkg,[broken,alt],outage).confirmedBroken,true);
  assert.equal(one(other,[broken,alt],outage).ready,false);
  assert.equal(one(pkg,[broken,alt],[row(s.url),row(a.url,'denied',300)]).ready,false);
  assert.equal(one(pkg,[broken,alt,pair(pkg,a,'reject',200)],outage).ready,false);
  assert.equal(one(pkg,[broken,alt],outage,now+86400000).ready,false);
  for(const verdict of ['conflict','obsolete','reject'])assert.equal(one(pkg,[pair(pkg,s,verdict),alt],outage).ready,false);
  assert.equal(one(pkg,[pair(pkg),alt],[archive,{...row(s.url,'received'),digest:hash('different')}]).ready,false);
  assert.equal(entry(pkg,[broken,alt,pair(pkg,s,'restored',200)],outage).state,'approved');
});
test('reject self-review, mismatched scope, reused evidence, attestations without assessment and superseded bindings',()=>{
  for(const mutation of [{person:'FIXTURE-OWNER'},{key:other.key},{role:pkg.owner},{section:'all'},{assessed:false},
    {url:'https://example.com/'},{agreesWith:hash('another')},{evidence:pair(pkg).owner.evidence},{at:t(1)}]){
    const p=pair(pkg);Object.assign(p.audit,mutation);assert.throws(()=>validatePair(p,g));
  }
  const old=pair(pkg);old.owner.binding=hash('prior');
  const p=prepare(g,[],now,[old,...notes.sources.map(s=>pair(notes,s))]);
  assert.deepEqual(p.prepared,[notes.key]);assert.equal(p.quarantined.length,1);
  assert.throws(()=>prepare(g,[],now,[pair(notes),pair(notes)]));
  assert.throws(()=>prepare(g,[row(urls[0],'timeout',4000)],now,[]));
  assert.throws(()=>prepare(g,[{...row(urls[0]),outcome:'broken'}],now,[]));
});
test('redacted transport categories, never a broken verdict from an HTTP code',()=>{
  const u=urls[0], body=Buffer.from('<html><main>version</main></html>');
  const ok={status:200,complete:true,contentType:'text/html; charset=utf-8',body};
  const original=observe(u,t(0),ok);
  assert.equal(original.outcome,'received');assert.equal(observe(u,t(0),ok,original.digest).outcome,'matched');
  assert.equal(observe(u,t(0),ok,hash('stale')).outcome,'changed');
  for(const [change,outcome] of [[{status:403},'denied'],[{status:410},'unverified'],[{status:404},'unverified'],
    [{status:429},'rate-limited'],[{status:503},'unreachable'],[{status:302},'redirect'],[{finalUrl:'https://invalid.example/'},'redirect'],
    [{body:Buffer.from('shell')},'incomplete'],[{complete:false},'incomplete'],[{body:Buffer.from([255])},'invalid'],
    [{body:Buffer.from('<title>Sign in</title>')},'denied'],[{contentType:'application/json'},'invalid']]){
    assert.deepEqual(observe(u,t(0),{...ok,...change,details:'private'},original.digest),{url:u,at:t(0),outcome});
  }
});
test('hung collector, provider failure and broken diagnostic sink do not suppress later outcomes',async()=>{
  const responses=await collect(g,[...urls.slice(0,3),urls[0]],t(0),async u=>{
    if(u===urls[0])return new Promise(()=>{});
    if(u===urls[1])throw Error('private error');
    return {response:{status:200,body:Buffer.from('<html><main>Public</main></html>'),complete:true,contentType:'text/html'}};
  },()=>{throw Error('private error');},15);
  assert.deepEqual(responses.outcomes.map(x=>x.outcome),['timeout','unreachable','received']);
  assert.equal(responses.diagnostics.length,3);assert.equal(responses.complete,false);
  assert(!JSON.stringify(responses).includes('private'));
  await assert.rejects(collect(g,['https://example.com/'],t(0),()=>{}));
});
test('community reports and suggestions stay inert, scoped and private',()=>{
  const input={key:pkg.key,sourceId:'doc94',original:pkg.sources[0].url,issue:56,body:'private'};
  const ticket=triage(g,{...input,alternative:pkg.alternatives[0].url});
  assert.equal(ticket.accepted,false);assert.equal(ticket.requiresPolicyChange,false);
  assert(!JSON.stringify(triage(g,input)).includes('private'));
  for(const alternative of ['https://www.splunk.com@other.example/a','http://www.splunk.com/a','https://www.splunk.com/a?token=secret','file:///etc/hosts',input.original])
    assert.throws(()=>triage(g,{...input,alternative}));
  assert.equal(one(pkg,[]).ready,false);
});
test('public links use only the known public citation and never include page state',()=>{
  const window={location:{href:'private-sentinel'}};
  vm.runInNewContext(fs.readFileSync('dist/source-register.js','utf8'),{window});
  const h=window.VersionCompassHealth;
  assert.equal(h.links('https://unknown.example/'),'');
  for(const s of window.VersionCompassSources.sources){
    const html=h.links(s.url);
    assert.equal((html.match(/referrerpolicy="no-referrer"/g)||[]).length,2);
    assert(!html.includes('private-sentinel'));
    for(const [,href] of html.matchAll(/href="([^"]+)"/g)){
      const u=new URL(href.replaceAll('&amp;','&'));
      assert.equal(u.origin+u.pathname,'https://github.com/LeiterConsulting/splunk-version-value-explorer/issues/new');
      assert.deepEqual([...u.searchParams.keys()],['title','body']);
      assert(u.searchParams.get('body').includes(s.url+'\n'));
    }
  }
  assert.equal(h.describe(pkg.sources[0].url).flags.includes('alternative'),false);
  assert(h.decision(es.scope,es.part).length);
});
test('a failed claim never changes an independent review packet or resets a deadline',()=>{
  const {packets}=require('../scripts/lib/source-health.cjs');
  const pairs=[...notes.sources.map(s=>pair(notes,s)),pair(path)];
  const before=packets(prepare(g,[],now,pairs)), after=packets(prepare(g,[row(path.sources[0].url)],now+1,pairs));
  assert.equal(after.prepared.length,1);
  assert.deepEqual(before.prepared.find(p=>p.key===notes.key),after.prepared[0]);
  assert.equal(after.prepared[0].evidence[0].accepted.observedAt,t(0));
  assert.equal(after.held.length,100);
  const expired=packets(prepare(g,[],t0+86400000,pairs));
  assert.equal(expired.prepared.length,0);
  assert.equal(after.reviewCredit,0);
});
test('a reviewed alternative expires on screen, while conflict and recovery stay scoped',()=>{
  const url=pkg.sources[0].url, candidate=pkg.alternatives[0], alternate=candidate.url;
  const window={VersionCompassSources:{sources:[{url,title:'test'}],health:{entries:{
    [url]:{check:{at:t(0),outcome:'unverified'},usage:[
      {label:pkg.part,scope:pkg.scope,risk:'reference',candidates:[],approved:{url:alternate,alternative:true,at:t(10),expires:now+1,section:candidate.section}},
      {label:other.part,scope:other.scope,risk:'reference',candidates:[],finding:'obsolete'}]}
  }}}};
  vm.runInNewContext(fs.readFileSync('client/source-health.js','utf8'),{window});
  const h=window.VersionCompassHealth;
  assert.equal(h.decision(pkg.scope,pkg.part,[url],now).length,0);
  assert(h.decision(other.scope,other.part,[url],now).includes('Advice withdrawn pending correction'));
  assert(h.describe(url,now).flags.includes('alternative'));
  assert(!h.describe(url,now+1).flags.includes('alternative'));
  assert(h.decision(pkg.scope,pkg.part,[url],now+1).includes('Historical evidence only'));
});

test('a missed or missing deadline holds the unobserved decision without moving its verification date',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync('dist/source-register.js','utf8'),{window});
  const h=window.VersionCompassHealth, rca=by('ai.observability-capabilities','ai-observability-rca');
  assert.equal(rca.reviewBy,'2026-12-08');
  assert.equal(h.describe(rca.sources[0].url).check,undefined);
  assert(h.describe(rca.sources[0].url).flags.includes('expired'));
  assert(h.decision(rca.scope,rca.family).includes('Independent verification required'));
  const restored=rca.sources.map(s=>pair(rca,s,'restored'));
  assert.equal(one(rca,restored).ready,true);
  const retained=one(rca,restored).originalReviewBy;
  assert.equal(retained,rca.reviewBy);
  const undated=g.claims.find(c=>c.reviewBy===null);
  assert(h.decision(undated.scope,undated.part).length);
});

test('confirmation and automated diagnostics have different explanations',()=>{
  const url=pkg.sources[0].url;
  const usage=[{broken:true,candidates:[]}];
  const window={VersionCompassSources:{sources:[{url}],health:{entries:{[url]:{usage,check:{outcome:'unverified',at:t(0)}}}}}};
  vm.runInNewContext(fs.readFileSync('client/source-health.js','utf8'),{window});
  const h=window.VersionCompassHealth;
  const text=h.detail(h.describe(url));
  assert.match(text,/Independent review confirmed/);
  assert.doesNotMatch(text,/may still work/);
  usage[0].broken=false;
  assert.match(h.detail(h.describe(url)),/may still work/);
});

test('SOAR watchdog retains its original evidence date without promising a fixed build',()=>{
 const c=by('release-guide.soar','On-premises 8.8 fixed issues');
 const d=JSON.parse(fs.readFileSync('content/datasets/soar.json','utf8'));
 const record=d.records.find(x=>x.id==='cmp88-watchdog-stall');
 assert.equal(record.verified,'2026-11-24');
 assert.equal(record.status,'Historical evidence only');
 assert.match(record.detail,/Do not treat either version as a verified fix/);
 assert.equal(c.payload,hash({releases:hash(d.releases),record}));
 assert.equal(one(c,[],[row(c.sources[0].url,'incomplete')]).action,'hold-conflict');
});
