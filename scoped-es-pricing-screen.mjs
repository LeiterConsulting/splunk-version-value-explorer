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
 await h.waitFor({state:'visible'});
 const observation=await h.evaluate(heading=>{
  const norm=t=>t.replace(/\s+/g,' ').trim();
  const claim=/\bnames ES for workload and ingest pricing\b/i;
  const extract=e=>Array.from(e.querySelectorAll('a[href]')).map(a=>{
    const u=a.getAttribute('href');
    if(u.startsWith('#'))return document.getElementById(u.slice(1))?.querySelector('a[href^="https:"]')?.href||u;
    return a.href;
  });
  let node=heading, selected=null;
  for(let i=0;i<5&&node;i++,node=node.parentElement){
    const text=norm(node.innerText);
    if(text.length>4500)break;
    selected=node;
    if(claim.test(text))break;
  }
  const text=norm(selected?.innerText||'');
  const matching=Array.from(selected?.querySelectorAll('p,li,dd')||[]).find(e=>claim.test(norm(e.innerText))&&e.checkVisibility({visibilityProperty:true}));
  const quote=matching?norm(matching.innerText):null;
  return {heading:heading.innerText,quote,citedURLs:matching?extract(matching):[],scopedVisibleText:text.slice(0,2500),descendantLinks:selected?extract(selected).slice(0,22):[]};
 });
 const count=observation.citedURLs.filter(u=>exact(observation.quote??'',u)).length;
 const observedAt=new Date().toISOString();fs.mkdirSync('scoped-reader-output');
 const result={...observation,matched:count>0,heldReason:count===0?'Exact visible claim and attached citation not jointly established':null,claimSource:citation,observedAt,sourceRun:src.run,sourceHash:row.sha256,
  sourceObservedAt:row.observedAt,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,
  commit:process.env.GITHUB_SHA,nativePdfRebuilt:false,offlineHtmlRebuilt:false,wrongCitationAndWrongTextRejected:true,reviewCredit:0,publicationAllowed:false};
 console.log(JSON.stringify(result));fs.writeFileSync('scoped-reader-output/receipt.json',JSON.stringify(result,null,2));
 await h.scrollIntoViewIfNeeded();
 await page.screenshot({path:'scoped-reader-output/es-pricing-screen.png',timeout:12000});
} finally {await browser.close();}
