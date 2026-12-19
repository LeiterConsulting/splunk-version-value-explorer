import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('./tools/export-verification/node_modules/playwright');
const src=JSON.parse(fs.readFileSync('captured/receipt.json'));
assert.equal(src.run,'50460609690');
const row=src.rows.find(x=>x.key==='es-pricing-models');
assert(row.http===200 && row.checks.es_workload_available);
assert.equal(createHash('sha256').update(fs.readFileSync('captured/bytes/es-pricing-models')).digest('hex'),row.sha256);
const phrase=/\bnames ES for workload and ingest pricing\b/i;
const citation='https://www.splunk.com/en_us/products/pricing/pricing-models.html';
const normalize=x=>x.replace(/\s+/g,' ').trim();
function exact(text,url) {return phrase.test(normalize(text)) && url===citation;}
assert(!exact('names ES for ingest pricing',citation));
assert(!exact('names ES for workload and ingest pricing','https://www.splunk.com/en_us/products/pricing.html'));
const browser=await chromium.launch({args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}); page.setDefaultTimeout(10000);
 await page.goto('http://127.0.0.1:4637/?view=es-editions');
 await page.waitForFunction(()=>typeof window.VersionCompassBuildSnapshot==='function'&&window.VersionCompassContent?.status!=='loading');
 const h=page.getByRole('heading',{name:'Where does activity-based ES pricing apply?',exact:true});
 assert.equal(await h.count(),1);
 const hit=h.locator('xpath=following-sibling::p').filter({hasText:phrase});
 assert.equal(await hit.count(),1);
 const summaries=hit.locator('xpath=ancestor::details/summary');
 for(const s of await summaries.all()) if(await s.evaluate(e=>!e.parentElement.open)) await s.click();
 assert(await h.isVisible()&&await hit.isVisible(),'claim not visible');
 const txt=normalize(await hit.innerText());
 const cite=await hit.locator('a').evaluateAll(links=>links.map(a=>{
  const u=a.getAttribute('href');
  if(u.startsWith('#'))return document.getElementById(u.slice(1))?.querySelector('a[href^="https:"]')?.href || u;
  return a.href;
 }));
 assert(cite.some(u=>exact(txt,u)),'exact citation is not attached to the statement');
 const observedAt=new Date().toISOString();fs.mkdirSync('scoped-reader-output');
 const result={claim:txt,claimSource:citation,observedAt,sourceRun:src.run,sourceHash:row.sha256,
  sourceObservedAt:row.observedAt,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,
  commit:process.env.GITHUB_SHA,nativePdfRebuilt:false,offlineHtmlRebuilt:false,wrongCitationAndWrongTextRejected:true,reviewCredit:0,publicationAllowed:false};
 console.log(JSON.stringify(result));fs.writeFileSync('scoped-reader-output/receipt.json',JSON.stringify(result,null,2));
 const frame=hit.locator('xpath=..');
 await frame.screenshot({path:'scoped-reader-output/es-pricing-screen.png',timeout:12000});
} finally {await browser.close();}
