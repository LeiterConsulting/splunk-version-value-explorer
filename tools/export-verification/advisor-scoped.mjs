// Reviewed RC2 fixture. These pins cover the original use records,
// rendered decision (screen and print), dates, section history and limits.
// A different clock, reader, scope or reason needs a new independent review.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import fixtureAsOf from './advisor-fixture-date.cjs';

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const json=name=>JSON.parse(read(name));
// Pin the complete revision descriptor, including reader digest, script and
// health bindings. A browser must match the exact build being verified.
const reviewedReaders=new Map([
  ['vc-b6fbbac9b26d521f','4f4360b0f56c84b60309fcfe70828f3ab00c944cddfb0061a27fd7903c61e52c'],
  ['vc-3fc8a3acc594d716','b45dc3deaf142b576295b6f52f0a27b657ad1a82985dd0d664f126d3a6a2ed84'],
  // Stage 2 can reproduce the same held decisions only. All goal, evidence,
  // clock, output and no-handoff checks below are shared with prior readers.
  ['vc-6f84011e7abaa141','067c5f39b5b54b47e531b329b9a1275efb71744d52d93339a8ad104c546f037a'],
  // Only this complete descriptor can exercise the same 14 held Advisor cases.
  ['vc-9e3ecf632b98e10f','5fad1fa410b56d15a5d55f5c6071ce80a67452183ee0ca8ed93925074d5bb9fe'],
  // Milestone B exercises the original held decisions at the original clock.
  ['vc-3cfc5c0f81503fa5','b9f9e6a445eabd1841ff0101db50ea8bf10f35dd71230e53b6a2b557efd7b16c']
]);
function checkedReader(){
  const bytes=readFileSync(new URL('../../dist/content-revision.js',import.meta.url));
  const match=/^window\.VersionCompassRevision = (\{.*\});\s*$/.exec(bytes.toString('utf8'));
  assert(match,'Unexpected Advisor revision descriptor');
  const reader=JSON.parse(match[1]),manifest=json('dist/content-manifest.json');
  assert.equal(digest(reader),reviewedReaders.get(reader.id),'Unexpected Advisor reader');
  if(reader.id==='vc-3cfc5c0f81503fa5'){
    assert.equal(createHash('sha256').update(bytes).digest('hex'),
      'e122cfe8034a924f1b7291ea0fee24f7447d91ac3a18689ad675fd9b949cbb89','Changed Advisor descriptor bytes');
    assert.equal(fixtureAsOf,'2026-11-24T18:00:00.000Z','Changed Advisor fixture clock');
    for(const [name,integrity] of Object.entries(reader.scripts)){
      const script=readFileSync(new URL('../../dist/'+name,import.meta.url));
      assert.equal('sha256-'+createHash('sha256').update(script).digest('base64'),integrity,'Changed Advisor reader script: '+name);
    }
  }
  for(const [key,value] of Object.entries(reader.pin))
    assert.equal(manifest[key],value,'Advisor manifest mismatch: '+key);
  return JSON.stringify(reader);
}
const scopes={
  'agent-mode':{urls:12,due:'2026-12-04',next:'Model Runtime and administrator enablement still need confirmation.',
    uses:'85528d03c49bc75c995c2f6394cf4ff805b57067ff2ad523e8ac6b211cd20cdc',
    'source-hold':'ee10ec142b23a67676f82fa8dc831fa788fd05c93db5c0132acbde0809182d72'},
  'soc-workflow':{urls:12,due:'2026-12-04',next:'Do not rely on the lower minimum alone.',
    uses:'d3bfb1079661c71ea1e3923eab257a639e4d96c4bac5debc71fc2b4a7fd5898d',
    'source-hold':'ff4081dc703c8376c7e2d872671fddbd3ee380bdf1fe175fa4de99d8eda04052'},
  'itsi-versions':{urls:5,due:'2026-12-05',next:'A listed base-assistant service region cannot establish ITSI subagent availability.',
    uses:'8129a3a34b39e9a43e08d1a423a0dfbe57893a57ffce249747023a3d03707536',
    'source-hold':'fb35987d76731a0f7544c6706dd26af0faf42187bff0c929ebae05e6e0ce28d5',
    overdue:'f3f6d064ee203bf5341bb850f8ea034e3a3aac005700dd179775d0b7ba9d077a',
    changed:'c96cf832bfb7984a87d6a391b1b4b37b7fb031efa2ad7f35acc6eb45c896012d'}
};
const absence='No current recommendation is available for this decision.';

export async function checkAdvisorScreen(page,goal,reason='source-hold',input={}){
  const pin=scopes[goal];
  assert(pin?.[reason],'Unexpected Advisor hold or goal');
  const now=reason==='overdue'?'2026-12-06T12:00:00.000Z':fixtureAsOf;
  const due=reason==='changed'?null:pin.due;
  const evidence=await page.evaluate(({goal,input,expected})=>{
    const reader=window.VersionCompassRevision,content=window.VersionCompassContent;
    const {contentDelivery,contentRevision}=document.documentElement.dataset;
    if(JSON.stringify(reader)!==expected||content?.loaded!==true||content.status!=='bundled'||
      contentDelivery!=='bundled'||contentRevision!==reader.pin.revision||
      content.revision!==reader.pin.revision||content.engineRevision!==reader.pin.engineRevision)
      throw Error('Unexpected Advisor reader');
    const a=window.VersionCompassAdvisor,scope='advisor.'+goal;
    const uses=Object.entries(window.VersionCompassSources.health.entries)
      .flatMap(([url,e])=>e.usage.filter(u=>u.scope===scope).map(u=>({url,u,check:e.check})));
    const state={goal};
    for(const field of document.querySelectorAll('#advisor-context-fields input,#advisor-context-fields select'))
      state[field.id.replace(/^advisor-/,'')]=field.value;
    for(const [key,value] of Object.entries(input))if(document.getElementById('advisor-'+key)?.value!==value)throw Error('Advisor fixture input changed: '+key);
    if(new URL(location.href).searchParams.get('goal')!==goal)throw Error('Wrong Advisor goal');
    const r=a.evaluate(state);
    if(r.status!=='needs_review'||r.review.ok!==false||r.authorization!=='not_established'||r.handoff||r.record||
      ['checks','established','sources','history','missingFacts','conflicts'].some(k=>r[k].length!==0)||
      sessionStorage.getItem('versioncompass-advisor-handoff-v1')!==null||document.querySelector('[data-advisor-guide],.advisor-guide-context'))
      throw Error('Advisor factual answer or private handoff leaked');
    return {uses,html:[a.resultHTML(r),a.resultHTML(r,true),a.reviewHTML(r),a.sources(r)],profile:a.profile(r),
      created:r.createdAt,reason:r.review.status,due:r.review.due,holds:r.trail?.holds||[],docs:r.trail?.docs||[],
      title:r.title,summary:r.summary,actions:r.actions};
  },{goal,input,expected:checkedReader()});
  const {uses,html,profile,docs,holds,created,title,summary,actions}=evidence;
  assert.equal(created,now);assert.equal(evidence.reason,reason);assert.equal(evidence.due,due);
  assert.equal(digest(uses),pin.uses,'Changed Advisor source uses for '+goal);
  assert.equal(digest(html),pin[reason],'Changed Advisor decision, dates or scoped source history for '+goal);
  assert.equal(docs.length,due?pin.urls:0);
  const urls=docs.map(d=>d.url).sort();
  assert.deepEqual(urls,due?[...new Set(uses.map(u=>u.url))].sort():[]);
  if(due){
    assert(summary.includes(due));assert(holds.includes('Independent verification required'));
    if(goal==='soc-workflow')assert(holds.includes('Conflicting evidence needs review'));
  }else assert.deepEqual(holds,[]);
  assert.deepEqual(actions.map(x=>x.title),['Verify before acting','Request a scoped evidence review']);
  assert(actions[0].detail.includes(pin.next));
  const pause={html,profile,urls,receipt:{goal,created,reason,due,urls:urls.length,usesDigest:pin.uses,
    decisionDigest:pin[reason],syntheticMutation:reason==='changed',recommendation:false,handoff:false},
    required:[title,summary,absence,created,...actions.flatMap(x=>[x.title,x.detail]),...holds,
      ...docs.flatMap(doc=>[doc.url,...doc.history.flatMap(h=>[h.section,'Source checked '+h.checked,'Section assessed '+h.reviewed]),
        ...doc.health.flatMap(h=>[h.section,'Review due '+h.reviewBy])])]};
  pause.pdfText=await inspectDom(page,pause,false);
  return pause;
}

async function inspectDom(page,{html,profile,receipt},saved){
  return page.evaluate(({html:[screen,print,review,sources],profile,saved,goal})=>{
    // Eight SOC links acquire the reader's reconciliation marker on insertion.
    // The source order and URLs above are pinned. Require the marker in both copies.
    if(goal==='soc-workflow'){
      const tmp=document.createElement('div');tmp.innerHTML=sources;
      const links=tmp.querySelectorAll('.advisor-source-entry a');
      for(const i of [0,1,2,3,4,9,10,11])links[i].insertAdjacentHTML('beforeend','<span class="vc-review-label"> · Needs reconciliation</span>');
      sources=tmp.innerHTML;
    }
    const compare=(selector,expected,inner=false)=>{
      const list=document.querySelectorAll(selector),tmp=document.createElement('div');
      tmp.innerHTML=expected;
      if(list.length!==1||(inner?list[0].innerHTML:list[0].outerHTML)!==tmp.innerHTML)
        throw Error('Advisor mismatch in '+selector);
    };
    if(!saved){
      compare('#advisor-result',screen,true);
      compare('#advisor-review',review,true);
      compare('#advisor-source-list',sources,true);
    }
    const root=document.querySelector('.advisor-report');
    if(!root||root.querySelector('[data-advisor-guide],.advisor-guide-context,.advisor-citation,table,.advisor-result a,button')||
      /UNASSESSED_|Reported versions against documented minimums/.test(root.textContent))throw Error('Unsafe Advisor report');
    compare('.advisor-report .advisor-profile-summary',profile);
    compare('.advisor-report .advisor-result',print);
    const lead=[...root.querySelectorAll('.advisor-section-lead')].find(x=>x.querySelector('h2')?.textContent==='Evidence dates and review scope');
    const tmp=document.createElement('div');
    tmp.innerHTML='<div class="advisor-section-lead"><h2>Evidence dates and review scope</h2>'+review+'</div>'+sources;
    if(!lead||lead.parentElement.innerHTML!==tmp.innerHTML)throw Error('Advisor evidence dates, links or sections changed');
    // Compare all decision and evidence text, including ordered-list labels,
    // rather than allowing extra claims between independently required phrases.
    tmp.innerHTML=profile+print+tmp.innerHTML;
    for(const ol of tmp.querySelectorAll('ol'))[...ol.children].forEach((li,i)=>li.prepend((i+1)+'.'));
    return tmp.textContent;
  },{html,profile,saved,goal:receipt.goal});
}

export async function checkAdvisorSaved(page,pause){
  if(pause===undefined)return;
  assert.equal(await inspectDom(page,pause,true),pause.pdfText);
}

export function checkAdvisorPdf(pdf,pause){
  if(pause===undefined)return;
  const extract=(tool,...args)=>execFileSync(tool,args,{encoding:'utf8'});
  checkAdvisorPdfContent(extract('pdftotext','-raw',pdf,'-'),extract('pdfinfo','-url',pdf),pause);
}

export function checkAdvisorPdfContent(raw,urlTable,pause){
  // Poppler emits the printed footer first on each page, with the number
  // on the same or the preceding line. Never remove a match in the body.
  const pages=raw.split('\f');
  assert.equal(pages.pop(),'','Missing Advisor PDF page terminator');
  const body=pages.map((page,i)=>{
    const footer=/^(\d+)(?: |\r?\n)Version Compass · Independent public-source report\r?\n/.exec(page);
    assert.equal(footer?.[1],String(i+1),'Invalid Advisor PDF footer on page '+(i+1));
    return page.slice(footer[0].length);
  });
  const clean=s=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
  const text=clean(body.join('\f'));
  const start=clean('this preserved brief deliberately includes them.'),end=clean('Current coverage and exclusions');
  assert.equal(text.split(start).length,2);assert.equal(text.split(end).length,2);
  assert.equal(text.slice(text.indexOf(start)+start.length,text.indexOf(end)),clean(pause.pdfText),'Advisor PDF decision or evidence mismatch');
  assert.doesNotMatch(text,/unassessed_|reportedversionsagainstdocumentedminimums|notarecommendedtarget|advisorrecommendation/);
  for(const value of pause.required)assert(text.includes(clean(value)),'Missing Advisor PDF evidence: '+value);
  const links=urlTable.trim().split('\n').slice(1).map(line=>line.trim().split(/\s+/).at(-1));
  assert.deepEqual([...new Set(links)].sort(),pause.urls,'Advisor PDF links drifted');
}

// Existing active-path fixtures run only in the model's own inventory-free
// test mode. No reader is opened, no health binding is patched, and no
// result here counts as a successful active recommendation in RC2.
export function advisorModelControls(fixtures){
  const routes=json('tools/export-verification/routes.json').filter(r=>r.id.startsWith('advisor')&&!r.invalid&&!r.exportsBlocked);
  assert.equal(routes.length,15);
  assert.deepEqual(routes.map(r=>r.id).sort(),Object.keys(fixtures).sort());
  const window={SPLUNK_DATA:{guidance:json('content/datasets/guidance.json')},VersionCompassEnvironmentData:json('content/datasets/environment.json')};
  const ctx=vm.createContext({window,URL,URLSearchParams,TextEncoder});
  for(const name of ['content-hash','ai-availability','advisor-admission','advisor-goals','advisor','advisor-report'])
    vm.runInContext(read('dist/'+name+'.js'),ctx,{filename:name+'.js'});
  const a=window.VersionCompassAdvisor,now=fixtureAsOf,outcomes={};
  let gap;
  for(const route of routes){
    const f=fixtures[route.id],goal=new URLSearchParams(route.query).get('goal');
    assert.equal(!!f.evidenceChanged,route.id==='advisor-evidence-changed');
    const req=window.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(c=>c.id==='ai-itsi-subagent').requirements;
    const original=req[0];
    if(f.evidenceChanged)req[0]='UNASSESSED_CI_CHANGE_DO_NOT_PUBLISH';
    const r=a.evaluate({goal,...f.input},{now});
    req[0]=original;
    assert.equal(r.status,f.outcome,route.id);
    outcomes[route.id]=r.status;
    const article=a.resultHTML(r);
    if(route.id==='advisor-agent-gap'){
      assert.equal(r.status,'version_gap');assert.match(article,/not a recommended target/);
      assert.match(article,/Missing facts about your environment/);assert.match(article,/Missing or limited assessed evidence/);
      assert.match(article,/data-advisor-guide/);gap=r;
    }
    if(route.id==='advisor-conflict'){
      assert.equal(r.status,'conflicting');assert.match(article,/Cloud ES minimum differs/);assert.match(article,/8\.7/);
    }
    if(route.id==='advisor-prerequisites'){assert.equal(r.status,'no_change');assert.match(article,/regional rollout/);}
    if(f.evidenceChanged){assert.equal(r.review.status,'changed');assert(!article.includes('UNASSESSED_'));}
  }
  const migrated={goal:'itsi-versions',itsiVersion:'5.0',saiaVersion:'2.2',mcpVersion:'1.2.1'};
  const incomplete=a.evaluate(migrated,{now});
  assert.equal(incomplete.status,'needs_facts');assert.match(incomplete.missingFacts[0].text,/exact SAIA app version/);
  assert.equal(a.evaluate({...migrated,saiaVersion:'2.2.0'},{now}).status,'no_change');
  // The receiver reconstructs both original and current decisions. Keep
  // this second context separate so the model remains inventory free.
  const reader='historical-control-only',receiver={VersionCompassAdvisor:a,VersionCompassContent:{loaded:true},VersionCompassRevision:{id:reader}};
  // A minimal DOM records the warning copy independently from the real
  // reader's blocked handoff. There is no usable ticket in any browser.
  const words=[],element=()=>({addEventListener(){},append(...items){words.push(...items.map(x=>x.textContent));},
    setAttribute(){},querySelector(){return {};},before(){},replaceChildren(...items){this.append(...items);}});
  const document={createElement:element,getElementById:element,addEventListener(){}};
  Object.assign(receiver,{addEventListener(){},setTimeout(){},VersionCompassPage:{
    getSelection:()=>({product:'platform',platform:'enterprise'}),getLinkContext:()=>({needsConfirmation:true})}});
  vm.runInNewContext(read('dist/advisor-handoff.js'),{window:receiver,document,AbortController,
    Date:class extends Date {static now(){return Date.parse(now);}}});
  const note={...gap.handoff,reader,reviewDue:gap.review.due},valid=receiver.VersionCompassAdvisorNote.valid;
  assert.equal(note.reportedVersion,'9.4');assert(valid(note,Date.parse(now)));
  assert(!valid({...note,reportedVersion:['9.4']},Date.parse(now)));assert(!valid(note,Date.parse(note.expiresAt)));
  receiver.VersionCompassAdvisorNote.show(note);
  const copy=words.join(' ');
  assert.match(copy,/Enterprise 9\.4/);assert.match(copy,/not an Advisor recommendation/);
  assert.match(copy,/also requires a supported Cloud Connect pairing/);
  return {synthetic:true,releaseEvidence:false,fixtureAsOf:now,outcomes,privateNoteValidation:true};
}
