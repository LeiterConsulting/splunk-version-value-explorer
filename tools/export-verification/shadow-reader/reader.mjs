import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {chromium} from '../node_modules/playwright/index.mjs';
const output=path.resolve('shadow-reader-results');
fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const mode=process.argv[2];
const reviewDay=JSON.parse(fs.readFileSync(new URL('./manifest.json',import.meta.url),'utf8')).reviewedAt.slice(0,10);
const dateLabels=['ITSI minimums reviewed '+reviewDay,'does not update the older citation records','Checked for this ITSI brief: '+reviewDay,'Earlier citation record: source checked 2026-11-21'];
const dates=(body)=>{body=body.replace(/\s+/g,' ');for(const label of dateLabels)assert(body.includes(label),label);};
assert(['baseline','scoped'].includes(mode));
const port=4173, prefix='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/preview.cjs','--port',String(port)],{stdio:['ignore','pipe','pipe']});
const receipt={mode,observedAt:new Date().toISOString(),assertions:[],publicationAllowed:false,nativeReviewCredit:0};
const sameText=async (text,where)=>{
  const body=text.replace(/\s+/g,' ');
  for(const part of ['5.0.0','2.2.0','1.2.1','regional rollout is not established','do not establish a supported complete app/Platform pairing'])assert(body.includes(part),where+' missing '+part);
  receipt.assertions.push(where);
};
try {
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Preview startup timeout')),20000);
    server.once('exit',c=>reject(Error('Preview exited '+c)));
    server.stderr.on('data',b=>process.stderr.write(b));
    server.stdout.on('data',b=>{if(String(b).includes('Static preview ready')){clearTimeout(timeout);resolve();}});
  });
  const context=await browser.newContext({viewport:{width:1220,height:900},acceptDownloads:true});
  await context.route('**/*',r=>r.request().url().startsWith(prefix+'/')?r.continue():r.abort());
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const result=()=>page.locator('#advisor-result .advisor-result');
  const choose=async goal=>{
    await page.locator('[data-advisor-goal="'+goal+'"]').click();
    await page.locator('#advisor-build').click();
    await result().waitFor();
    return result().getAttribute('data-outcome');
  };
  await page.goto(prefix+'/?view=advisor&goal=itsi-versions');
  await page.locator('#advisor-decisions').waitFor();
  await page.locator('[data-advisor-goal="itsi-versions"]').click();
  for(const [field,value] of [['itsiVersion','5.0.0'],['saiaVersion','2.2.0'],['mcpVersion','1.2.1']]) await page.locator('#advisor-'+field).fill(value);
  await page.locator('#advisor-build').click();
  await result().waitFor();
  assert.equal(await result().getAttribute('data-outcome'),mode==='scoped'?'no_change':'needs_review');
  receipt.assertions.push('ITSI '+(mode==='scoped'?'scoped candidate renders at actual time':'unmodified baseline refuses expired current evidence'));
  if(mode==='scoped'){
    await sameText(await result().innerText(),'screen');
    await page.locator('.advisor-source-details summary').click();
    dates(await page.locator('#advisor-sources').innerText());
    const save=page.waitForEvent('download');
    await page.locator('[data-save-snapshot]').click();
    const html=path.join(output,'itsi.html');
    await (await save).saveAs(html);
    assert(!/<script\b/i.test(fs.readFileSync(html,'utf8')));
    const offline=await browser.newContext({offline:true});
    const reopened=await offline.newPage(),unexpected=[];
    reopened.on('request',r=>{if(/^https?:/i.test(r.url()))unexpected.push(r.url());});
    await reopened.goto(pathToFileURL(html).href);
    await sameText(await reopened.locator('body').innerText(),'offline saved HTML');
    dates(await reopened.locator('body').innerText());
    assert.deepEqual(unexpected,[]);
    await offline.close();
    const pdf=path.join(output,'itsi.pdf');
    await page.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
    const pdfText=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
    await sameText(pdfText,'native PDF');
    // Poppler may interleave the three stamp columns; their exact association is checked in both HTML views.
    for(const label of dateLabels.slice(1))assert(pdfText.replace(/\s+/g,' ').includes(label),label);
    assert(pdfText.includes('ITSI minimums reviewed'));
    receipt.assertions.push('Scoped and original dates clearly distinguished in all three reader formats');
  }
  for(const goal of ['agent-mode','soc-workflow'])assert.equal(await choose(goal),'needs_review');
  receipt.assertions.push('Agent Mode and SOC remain paused');
  assert.deepEqual(errors,[]);
} finally {
  fs.writeFileSync(path.join(output,mode+'-receipt.json'),JSON.stringify(receipt,null,2));
  console.log(JSON.stringify(receipt));
  server.kill();await browser.close();
}
