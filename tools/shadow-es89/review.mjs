import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const base='62a353a5c0f61e5cb5e72138f09f91685a526c5e';
const pref='https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/';
const old=pref+'8.8/splunk-enterprise-security-release-notes/splunk-enterprise-security-editions-cloud-capability-matrix';
const current=pref+'8.9/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security';
const out='es89-proof';
const clip=s=>s.replace(/\s+/g,' ').trim();
const flat=s=>clip(s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' '));
const sha=b=>createHash('sha256').update(b).digest('hex');
const run=()=>({base,commit:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT});
const rowScope=t=>/Automated Threat Analysis/i.test(t)&&/available in Enterprise Security Essentials for phishing email analysis/i.test(t)&&/up to 300 samples per day/i.test(t)&&/available on Splunk Cloud Platform/i.test(t)&&/On-premises and FedRAMP deployments are not supported/i.test(t);
const sourceChecks=(kind,s)=>kind==='rn89'?
 {ga:/8\.9\.0 was released for General Availability on December 14, 2026/i.test(flat(s)),exactRow:[...s.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].some(x=>rowScope(flat(x[0])))}:
 {editionHeadings:/Essentials \(Included in Premier\) Premier Only/i.test(flat(s)),exactHistory:[...s.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].map(x=>[...x[0].matchAll(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi)].map(y=>flat(y[0]))).some(x=>x.length===3&&/^ES 8\.5(?:\s|$)/.test(x[0])&&!/Attack Analyzer/i.test(x[1])&&/Attack Analyzer Integration.*phishing/i.test(x[2]))};
const specs=[{id:'matrix88',url:old,scope:'historical release boundary'},{id:'rn89',url:current,scope:'8.9 Essentials phishing limit and deployment exclusions'}].map(x=>({...x,watch:'es-editions-watch',sections:['es-editions.history','es-editions.workflows']}));
const proposedRx=/ES 8\.9\.0 notes extend phishing-email analysis to Essentials on Splunk Cloud Platform, up to 300 samples per day; this Essentials capability is not supported on premises or in FedRAMP/i;
const wrongRx=/Premier: adds native SOAR, UEBA and Automated Threat Analysis/i;
const renderPass=(row,links)=>({precise:proposedRx.test(clip(row)),historical:/ES 8\.8 comparison is for the documented Premier cloud integration/i.test(clip(row)),citation:links.includes(current),unqualified:wrongRx.test(clip(row))});
const json=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
if(process.argv[2]==='source'){
 fs.mkdirSync(out,{recursive:true});
 assert(!rowScope('Automated Threat Analysis now available to Essentials across all deployments'));
 const rows=await Promise.all(specs.map(async s=>{
  const seen={...s,startedAt:new Date().toISOString()};
  try{
   const r=await fetch(s.url,{redirect:'follow',signal:AbortSignal.timeout(18000),headers:{'user-agent':'Mozilla/5.0','accept':'text/html'}});
   const b=Buffer.from(await r.arrayBuffer()); assert(b.length<8000000);
   const checks=r.ok&&new URL(r.url).hostname==='help.splunk.com'?sourceChecks(s.id,b.toString('utf8')):{};
   fs.writeFileSync(path.join(out,s.id+'.html'),b);
   return {...seen,http:r.status,finalUrl:r.url,sha256:sha(b),observedAt:new Date().toISOString(),checks,valid:r.ok&&Object.keys(checks).length===2&&Object.values(checks).every(Boolean)};
  }catch(e){return {...seen,observedAt:new Date().toISOString(),valid:false,reason:e.name};}
 }));
 json('source.json',{...run(),rows,reviewCredit:0,publicationAllowed:false});
 console.log(JSON.stringify(rows.map(({id,http,valid,checks,observedAt})=>({id,http,valid,checks,observedAt}))));
 assert(rows.every(x=>x.valid),'Exact source unavailable or version-specific assertions failed; defer affected claim only');
}else{
 const evidence=JSON.parse(fs.readFileSync(path.join(out,'source.json')));
 for(const [k,v] of Object.entries(run()))assert.equal(evidence[k],v);
 for(const r of evidence.rows)assert(r.valid&&sha(fs.readFileSync(path.join(out,r.id+'.html')))===r.sha256);
 const ds=JSON.parse(fs.readFileSync('content/datasets/editions.json'));
 assert.equal(ds.release,'8.8'); const ata=ds.capabilities.find(x=>x.id==='ata'); assert.equal(ata.ess.v,'no');assert.equal(ata.prem.v,'yes');
 assert.equal(ds.sources.rn89ThreatAnalysis.u,current);
 const routes=JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
 const route=routes.find(x=>x.id==='editions'); assert(route);
 const {chromium}=createRequire(path.resolve('package.json'))('./tools/export-verification/node_modules/playwright');
 const browser=await chromium.launch({args:['--no-sandbox']});const p=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});
 p.setDefaultTimeout(12000);
 const results={...run(),sources:evidence.rows.map(({id,sha256,observedAt})=>({id,sha256,observedAt})),surfaces:{},reviewCredit:0,publicationAllowed:false};
 try{
  await p.goto('http://127.0.0.1:4637/?'+route.query,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof window.VersionCompassBuildSnapshot==='function'&&window.VersionCompassContent?.status!=='loading');
  const tr=p.locator('#edition-rows .edition-row[data-id="ata"]');
  await tr.waitFor({state:'visible'});
  results.surfaces.screen=renderPass(await tr.innerText(),await tr.locator('a[href]').evaluateAll(es=>es.map(a=>a.href)));
  await p.screenshot({path:out+'/screen.png'});
  const dl=p.waitForEvent('download');
  await p.locator('.report-toolbar [data-save-snapshot]').first().click();
  const f=out+'/editions.html'; await (await dl).saveAs(f);
  const cx=await browser.newContext({offline:true});const requests=[];
  await cx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():(requests.push(r.request().url()),r.abort()));
  const l=await cx.newPage();await l.goto(pathToFileURL(path.resolve(f)).href);
  const lr=l.locator('tr').filter({hasText:'Automated Threat Analysis (Splunk Attack Analyzer)'}).first();
  results.surfaces.offline={...renderPass(await lr.innerText(),await l.locator('a[href]').evaluateAll(es=>es.map(a=>a.href))),network:requests.length};
  await cx.close();
  const pdf=out+'/editions.pdf';await p.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
  const txt=execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'});
  const links=execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).split(/\r?\n/).map(l=>l.match(/https?:\/\/\S+/)?.[0]).filter(Boolean);
  let t=clip(txt); const i=t.indexOf('ES 8.8 comparison is for the documented Premier cloud integration');
  results.surfaces.pdf=renderPass(i<0?'':t.slice(i,i+540),links);
  results.oldSummaryAbsent=!wrongRx.test(t)&&!wrongRx.test(clip(await p.locator('body').innerText()));
  results.files=Object.fromEntries([f,pdf,out+'/screen.png'].map(x=>[x,sha(fs.readFileSync(x))]));
  assert(results.oldSummaryAbsent);
  assert.deepEqual(Object.keys(results.surfaces),['screen','offline','pdf']);
  assert(Object.values(results.surfaces).every(x=>x.precise&&x.historical&&x.citation&&!x.unqualified&&(x.network??0)===0),'Reader assertion failed');
 }catch(e){results.failure=e.message.slice(0,450);throw e;}
 finally{results.observedAt=new Date().toISOString();json('reader.json',results);console.log(JSON.stringify(results));await browser.close();}
}