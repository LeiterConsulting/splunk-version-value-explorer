import fs from 'node:fs'; import { chromium } from './node_modules/playwright/index.mjs';
const origins=['https://versioncompass.com','https://www.versioncompass.com'];
const expected={revision:'content-26ae937cc5cd599b27e24759',digest:'7f34a43c5f3de5e1f04628dc0d9b76b9d06cfe233ac3d1e804b9f7de5dcd1603'};
const output={observedAt:new Date().toISOString(),run:process.env.GITHUB_RUN_ID,commit:process.env.GITHUB_SHA,diagnosticOnly:true,publicationAllowed:false,reviewCredit:0,origins:[]};
const bounded=async (url,opts={})=>fetch(url,{signal:AbortSignal.timeout(10000),...opts});
const err=e=>(e.cause?.code||e.message).split('\n')[0].slice(0,250);
const browser=await chromium.launch();
try{
 for(const origin of origins){
  const row={origin,manifest:{},routes:[]}; output.origins.push(row);
  try{
    const r=await bounded(origin+'/content-manifest.json'); const body=r.ok?await r.json():{};
    row.manifest={http:r.status,finalUrl:r.url,revision:body.revision,digest:body.digest??body.sha256,keys:Object.keys(body)};
    row.manifest.matchesRevision=body.revision===expected.revision;
    row.manifest.matchesDigest=Object.values(body).includes(expected.digest);
  }catch(e){row.manifest.error=err(e);}
  for(const goal of ['agent-mode','itsi-versions']){
    const url=origin+'/?view=advisor&goal='+goal; const x={goal}; row.routes.push(x);
    const page=await browser.newPage(); const errors=[];
    page.on('requestfailed',r=>{if(r.isNavigationRequest())errors.push(r.failure()?.errorText);});
    await Promise.all([
      bounded(url).then(r=>{x.http={status:r.status,finalUrl:r.url};return r.body?.cancel();}).catch(e=>{x.httpError=err(e);}),
      (async()=>{try{
       const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:14000});
       x.browser={status:r?.status(),finalUrl:page.url()};
       const section=page.locator('.advisor-brief-section').first();
       try{await section.waitFor({state:'visible', timeout:5000});x.browser.advisorRendered=true;}catch{x.browser.advisorRendered=false;}
      }catch(e){x.browserError=err(e);}finally{x.navigationErrors=errors;}})()]);
    await page.close();
  }
 }
}finally{await browser.close();fs.mkdirSync('transport-proof',{recursive:true});fs.writeFileSync('transport-proof/status.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output));}
