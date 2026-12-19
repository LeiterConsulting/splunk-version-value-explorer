import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {chromium} = createRequire(import.meta.url)('./tools/export-verification/node_modules/playwright');
const routes=JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
const src=JSON.parse(fs.readFileSync('captured/receipt.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const compact=t=>t.replace(/\s+/g,' ').trim();
const list=[
 {id:'editions',key:'es-pricing-models',label:/workload (?:pricing|based)|(?:workload|compute) based pricing/i,source:/splunk\.com\/en_us\/products\/pricing(?:\.html|\/pricing-models\.html)/i,strict:/splunk\.com\/en_us\/products\/pricing\/pricing-models\.html/i},
 {id:'cloud-fedramp-moderate',key:'csp-market-moderate',label:/FedRAMP Moderate/i,source:/F1607197917/i,strict:/F1607197917/i},
 {id:'cloud-fedramp-high',key:'csp-market-high',label:/FedRAMP High/i,source:/FR2314156865/i,strict:/FR2314156865/i}
];
assert.equal(src.run,'50460609690');assert.equal(src.attempt,'1');assert.equal(src.publicationAllowed,false);
const out='scoped-reader-output';fs.mkdirSync(out);
const results=[], browser=await chromium.launch({args:['--no-sandbox']});
try{
 for(const spec of list){
  const source=src.rows.find(x=>x.key===spec.key);
  assert(source?.http===200 && Object.values(source.checks).every(Boolean));
  assert.equal(sha(fs.readFileSync('captured/bytes/'+spec.key)),source.sha256);
  const route=routes.find(x=>x.id===spec.id);
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(11000);
  const report={id:spec.id,source:{key:spec.key,sha256:source.sha256,observedAt:source.observedAt},surfaces:{},failures:[]};
  let phase='screen', offline;
  const surface=(t,links)=>{
    t=compact(t);
    return {claimText:spec.label.test(t),sourceCitation:links.some(x=>spec.source.test(x)),exactSourceCitation:links.some(x=>spec.strict.test(x))};
  };
  try{
   await page.goto('http://127.0.0.1:4637/?'+route.query,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.VersionCompassBuildSnapshot==='function'&&window.VersionCompassContent?.status!=='loading');
   assert.equal(new URL(page.url()).searchParams.get(spec.id==='editions'?'view':'compliance'),spec.id==='editions'?'es-editions':spec.id.endsWith('moderate')?'fr-m':'fr-h');
   // Open the report's details via native interaction for data visible on demand.
   const details=page.locator('details.perspective-full summary:visible');
   for(const summary of await details.all()) if(await summary.evaluate(e=>!e.parentElement.open)) await summary.click();
   report.surfaces.screen=surface(await page.locator('body').innerText(),await page.locator('a[href]:visible').evaluateAll(els=>els.map(x=>x.href)));
   phase='offline';
   const downloading=page.waitForEvent('download');
   await page.locator('.report-toolbar [data-save-snapshot]').first().click();
   const html=out+'/'+spec.id+'.html';await (await downloading).saveAs(html);
   offline=await browser.newContext({offline:true});
   const net=[];
   await offline.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():(net.push(r.request().url()),r.abort()));
   const local=await offline.newPage();
   await local.goto(pathToFileURL(html).href);
   report.surfaces.offline=surface(await local.locator('body').textContent(),await local.locator('a[href]').evaluateAll(els=>els.map(x=>x.href)));
   assert.deepEqual(net,[]);
   report.surfaces.offline.networkRequests=net.length;
   phase='pdf';
   const pdf=out+'/'+spec.id+'.pdf';
   await page.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
   const txt=execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'});
   const links=execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).split(/\r?\n/).map(l=>l.match(/https?:\/\/\S+/)?.[0]).filter(Boolean);
   report.surfaces.pdf=surface(txt,links);
   report.files=Object.fromEntries([html,pdf].map(p=>[p,sha(fs.readFileSync(p))]));
  }catch(e){report.failures.push({phase,reason:e.message.slice(0,420)});}
  finally{if(offline) await offline.close();await page.close();}
  report.observedAt=new Date().toISOString();results.push(report);console.log(JSON.stringify(report));
 }
}finally{await browser.close();}
fs.writeFileSync(out+'/receipt.json',JSON.stringify({schema:1,reader:{run:process.env.GITHUB_RUN_ID,commit:process.env.GITHUB_SHA,attempt:process.env.GITHUB_RUN_ATTEMPT},originalRun:src.run,results,reviewCredit:0,publicationAllowed:false},null,2));
assert(results.length===3&&results.every(r=>r.failures.length===0),'technical reader failure');
