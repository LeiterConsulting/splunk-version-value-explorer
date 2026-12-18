import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {assertScopedScreen,assertScopedOffline,assertScopedPdf} from './tools/export-verification/scoped-source-readback.mjs';
const {chromium} = createRequire(import.meta.url)('./tools/export-verification/node_modules/playwright');
const routes=JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
fs.mkdirSync('scoped-reader-output',{recursive:true});
const receipt=[], failures=[];
const browser=await chromium.launch({args:['--no-sandbox']});
try {
  for(const id of ['cloud-107','editions-88-investigation-aggregation','ai-high','cloud-fedramp-high']){
    const route=routes.find(r=>r.id===id);
    const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});
    page.setDefaultTimeout(8000);
    let offline,stage='screen';
    try {
    await page.goto('http://127.0.0.1:4637/?'+route.query);
    await page.waitForFunction(()=>typeof window.VersionCompassBuildSnapshot==='function' && window.VersionCompassContent?.status!=='loading');
    await assertScopedScreen(page,route);
    const disclosure=id==='cloud-fedramp-high'?page.locator('details.perspective-full').filter({has:page.locator('.env-record').filter({hasText:route.sourceReadback.phrases.at(-1)})}):null;
    const wasOpen=disclosure?await disclosure.evaluate(e=>e.open):false;
    if(disclosure&&!wasOpen) await disclosure.locator('summary').click();
    if(id==='ai-high' || id==='cloud-fedramp-high') {
      for (const phrase of route.sourceReadback.phrases.filter(x=>x.startsWith('The SAIA 2.4.0'))) {
        const hit=page.getByText(phrase,{exact:false});
        const visible=await hit.evaluateAll(elements=>elements.some(e=>e.checkVisibility({visibilityProperty:true})));
        assert(visible,'FedRAMP claim is not visible: '+id);
      }
    }
    if(disclosure&&!wasOpen) await disclosure.locator('summary').click();
    stage='offline-html';
    const pending=page.waitForEvent('download');
    await page.locator('.report-toolbar [data-save-snapshot]').first().click();
    const html=process.cwd()+'/scoped-reader-output/'+id+'.html';
    await (await pending).saveAs(html);
    offline=await browser.newContext({offline:true});
    const requests=[];
    await offline.route('**/*', r=>r.request().url().startsWith('file:')?r.continue():(requests.push(r.request().url()),r.abort()));
    const reopened=await offline.newPage();
    await reopened.goto(pathToFileURL(html).href);
    await assertScopedOffline(reopened,route);
    const offlineText=(await reopened.locator('body').textContent()).replace(/\s+/g,' ');
    const urls=await reopened.locator('a[href]').evaluateAll(links=>links.map(link=>link.href));
    for(const phrase of route.sourceReadback.phrases) assert(offlineText.includes(phrase),phrase);
    for(const url of route.sourceReadback.urls) assert(urls.includes(url),url);
    assert.deepEqual(requests,[]);
    stage='native-pdf';
    const pdf='scoped-reader-output/'+id+'.pdf'; await page.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
    const raw=execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'});
    assertScopedPdf(raw,route);
    const pdfText=raw.replace(/\s+/g,' ');
    const pdfLinks=execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'});
    for(const phrase of route.sourceReadback.phrases) assert(pdfText.includes(phrase),phrase);
    for(const url of route.sourceReadback.urls) assert(pdfLinks.split(/\r?\n/).some(line=>line.endsWith(' '+url)),url);
    if(id.startsWith('editions')) {
      const misplaced=raw.replace(/^(.*Investigation Aggregation.*)$/gm,line=>/^\s*•?\s*Investigation Aggregation\s*$/.test(line)?'Other capability':line)
        .replace('Premier column','Premier column\nInvestigation Aggregation');
      assert.throws(()=>assertScopedPdf(misplaced,route),/lost the Essentials feature assignment/);
      await reopened.locator('#edition-report-history li').filter({hasText:/^Investigation Aggregation$/}).evaluate(el=> {
        const heading=[...el.closest('section').querySelectorAll('h3')].find(x=>x.textContent.trim()==='Premier column');
        heading.nextElementSibling.append(el);
      });
      await assert.rejects(()=>assertScopedOffline(reopened,route),/lost the Essentials feature assignment/);
    }
    const result={id,screen:true,offline:true,pdf:true,wrongEditionRejected:id.startsWith('editions'),observedAt:new Date().toISOString()};
    result.files=Object.fromEntries([html,pdf].map(p=>[p.split('/').at(-1),createHash('sha256').update(fs.readFileSync(p)).digest('hex')]));
    receipt.push(result);
    console.log(JSON.stringify(result));
    } catch(error) {
      failures.push({id,stage,observedAt:new Date().toISOString()});
      console.error(id+' held at '+stage+': '+error.message);
    } finally {
      if(offline) await offline.close();
      await page.close();
    }
  }
} finally {await browser.close();}

fs.writeFileSync('scoped-reader-output/receipt.json', JSON.stringify({schemaVersion:1,mode:'shadow',reviewCredit:0,publicationAllowed:false,commit:process.env.GITHUB_SHA??null,runId:process.env.GITHUB_RUN_ID??null,attempt:process.env.GITHUB_RUN_ATTEMPT??null,cases:receipt,failures},null,2)+'\n');
