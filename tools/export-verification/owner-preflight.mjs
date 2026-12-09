import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const timeout = 10_000;
const marker = 'VersionCompass owner browser preflight';
const startedAt = new Date().toISOString();
let stage = 'linux';
let browser, directory;
try {
  assert(process.platform === 'linux', 'Run the owner preflight on Linux');
  stage = 'load-playwright';
  const {chromium} = await import('playwright');
  stage = 'launch-chromium-headless-shell';
  browser = await chromium.launch({headless:true, timeout});
  const version = browser.version();
  stage = 'save-html';
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-owner-preflight-'));
  const html = path.join(directory, 'test.html');
  const pdf = path.join(directory, 'test.pdf');
  const page = await browser.newPage();
  await page.setContent('<!doctype html><meta charset="utf-8"><p>' + marker + '</p>', {timeout});
  fs.writeFileSync(html, await page.content());
  stage = 'reopen-offline-html';
  const offline = await browser.newContext({offline:true});
  const reopened = await offline.newPage();
  await reopened.goto(pathToFileURL(html).href, {timeout});
  assert.equal(await reopened.locator('p').innerText({timeout}), marker);
  stage = 'print-pdf';
  await reopened.pdf({path:pdf, timeout});
  stage = 'extract-pdf-text';
  assert(execFileSync('pdftotext', ['-raw', pdf, '-'], {encoding:'utf8',timeout}).includes(marker),
    'Printed PDF does not contain the visible test marker');
  console.log(JSON.stringify({status:'passed',proof:'diagnostic-only',startedAt,
    completedAt:new Date().toISOString(),chromiumVersion:version,offlineHtml:true,pdfText:true}));
} catch (error) {
  console.log(JSON.stringify({status:'failed',proof:'diagnostic-only',startedAt,
    completedAt:new Date().toISOString(),stage,error:error.message.split('\n')[0]}));
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (directory) fs.rmSync(directory,{recursive:true,force:true});
}
