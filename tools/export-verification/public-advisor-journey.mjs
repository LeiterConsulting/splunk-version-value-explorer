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
    const page=await browser.newPage(); const errors=[]; const clientErrors=[]; page.on('pageerror',e=>clientErrors.push(err(e)));
    page.on('requestfailed',r=>{if(r.isNavigationRequest())errors.push(r.failure()?.errorText);});
    await Promise.all([
      bounded(url).then(r=>{x.http={status:r.status,finalUrl:r.url};return r.body?.cancel();}).catch(e=>{x.httpError=err(e);}),
      (async()=>{try{
       const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:14000});
       x.browser={status:r?.status(),finalUrl:page.url()};
       const goalCard=page.locator('[data-advisor-goal="'+goal+'"]');
       await goalCard.waitFor({state:'visible',timeout:15000});
       x.browser.goalHydrated=true;
       if(await goalCard.getAttribute('aria-pressed')!=='true')await goalCard.click();
       const build=page.getByRole('button',{name:'Build decision brief',exact:true});
       await build.click({timeout:7000}); x.browser.buildClicked=true;
       const result=page.locator('#advisor-result');
       await result.locator('.advisor-brief-section').first().waitFor({state:'visible',timeout:7000});
       x.browser.advisorRendered=true;
       const main=(await result.innerText()).replace(/\s+/g,' ').trim();
       const expected=goal==='agent-mode'?'Model Runtime and administrator enablement still need confirmation.':'A listed base-assistant service region cannot establish ITSI subagent availability.';
       const target=goal==='agent-mode'?'/model-runtime-in-splunk-ai-assistant':'/install-splunk-ai-assistant-for-splunk-cloud-customers';
       x.reader={literalAnswer:main.includes(expected),sourceLink:(await result.locator('a[href]').evaluateAll(links=>links.map(l=>l.href))).some(u=>u.startsWith('https://help.splunk.com/')&&u.endsWith(target)),pauseNotice:/temporarily paused|decision is paused|review needed|needs review|is paused/i.test(main),summary:main.slice(0,520)};
       x.reader.evidenceDate=(await page.locator('#advisor-review').innerText()).replace(/\s+/g,' ').trim().slice(0,420);
      }catch(e){x.browserError=err(e);}finally{x.navigationErrors=errors; x.clientErrors=clientErrors;}})()]);
    await page.close();
  }
 }
}finally{await browser.close();fs.mkdirSync('journey-proof',{recursive:true});fs.writeFileSync('journey-proof/status.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output));}
