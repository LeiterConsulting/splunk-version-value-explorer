import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {requireReaderPublication} from './reader-publication.mjs';
import {checkReaderReport} from './reader-report.mjs';
const require=createRequire(import.meta.url), manifest=require('../../content/publication.json');
const origin='http://127.0.0.1:4173';

test('same code path rejects a real bundled fallback even when legacy answer and citation survive',async()=>{
 assert.ok(fs.existsSync('dist/server/index.js'),'Run npm run build before the bundled Worker test');
 let browser;
 const output=fs.mkdtempSync(path.join(os.tmpdir(),'vc-reader-pub-'));
 const server=spawn(process.execPath,['scripts/preview.cjs'],{stdio:['ignore','pipe','inherit']});
 try {
  await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('preview startup timeout')),10000);
   server.once('error',error=>{clearTimeout(t);reject(error);});
   server.once('exit',code=>{clearTimeout(t);reject(Error('preview exited '+code));});
   server.stdout.on('data',v=>{if(v.includes('Static preview ready')){clearTimeout(t);resolve();}});
  });
  browser=await chromium.launch();
  const route=require('./routes.json').find(r=>r.id==='enterprise');
  const url=origin+'/?'+route.query;
  const proofs=[{capabilityId:'release-guide.enterprise',routeId:route.id,region:'#technical-content',
    answer:route.sourceReadback.phrases[0],sourceUrl:route.sourceReadback.urls[0]}];
  // CI's existing report matrix already renders these exports. The optional
  // single-route probe exercises the full owner path when testing this change.
  if (process.env.VC_CHECK_BOUND_READER_EXPORTS === '1') {
   const good=await checkReaderReport(browser,origin,route,proofs,output,manifest);
   assert.equal(good.readerPublication.revision,manifest.revision);
   assert.match(good.htmlSha256,/^[a-f0-9]{64}$/);
   assert.match(good.pdfSha256,/^[a-f0-9]{64}$/);
  }
  const outside=await fetch(origin+'/api/content/manifest');
  assert(outside.ok);
  assert.equal((await outside.json()).revision,manifest.revision);
  const page=await browser.newPage();
  await page.route('**/api/content/bundle?*',r=>r.fulfill({status:503,body:'fixture unavailable'}));
  await page.goto(url);
  // The old gate accepted this state; the page still exposes the legacy report.
  await page.waitForFunction(()=>window.VersionCompassContent?.status!=='loading'&&typeof window.VersionCompassBuildSnapshot==='function');
  await page.locator('#technical-panel').evaluate(el=>el.open=true);
  assert((await page.locator('#technical-content').innerText()).includes(proofs[0].answer));
  assert(await page.locator('a[href="'+proofs[0].sourceUrl+'"]').count());
  await assert.rejects(requireReaderPublication(page,manifest,{requireSnapshot:true}),/rendered fallback content/);
  await page.close();
  const wrong=await browser.newPage();
  await wrong.goto(url);
  assert.deepEqual(await requireReaderPublication(wrong,manifest),
    {delivery:'bundled',revision:manifest.revision,engineRevision:manifest.engineRevision});
  await assert.rejects(requireReaderPublication(wrong,{...manifest,revision:'content-bad'}),/identity differs/);
  await assert.rejects(requireReaderPublication(wrong,{...manifest,engineRevision:'engine-bad'}),/identity differs/);
  await wrong.close();
  const about=await browser.newPage();
  await about.goto(origin+'/?view=about');
  assert.equal((await requireReaderPublication(about,manifest)).revision,manifest.revision);
  await about.close();
 } finally {try{await browser?.close();}finally{server.kill();fs.rmSync(output,{force:true,recursive:true});}}
});

test('loading, missing identity and mismatched delivery markers cannot yield proof',async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage();
  await assert.rejects(requireReaderPublication(p,null),/identity is required/);
  await p.evaluate(()=>{window.VersionCompassContent={status:'loading'};window.VersionCompassBuildSnapshot=()=>{};});
  await assert.rejects(requireReaderPublication(p,manifest,{timeout:80}),{name:'TimeoutError'});
  await p.evaluate(m=>{window.VersionCompassContent={...m,status:'bundled',loaded:true};
    Object.assign(document.documentElement.dataset,{contentDelivery:'database',contentRevision:m.revision});},manifest);
  await assert.rejects(requireReaderPublication(p,manifest),/did not load a verified publication/);
 }finally{await b.close();}
});
