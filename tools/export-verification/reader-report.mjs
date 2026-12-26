import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {requireReaderPublication} from './reader-publication.mjs';
import {checkReaderSurface} from './reader-checks.mjs';
import {validatePauseShape,verifyPause} from './owner-pause.mjs';
import {configureAdvisorRoute} from './advisor.mjs';

// Check the document response before the browser can follow a host redirect.
export async function gotoReaderPage(page,url) {
  const documentUrl = new URL(url);
  documentUrl.hash = '';
  await page.route(target => target.href === documentUrl.href,async route => {
    const response = await route.fetch({maxRedirects:0}).catch(() => null);
    if (!response) return route.abort();
    try {
      if (response.status() !== 200) return await route.abort();
      await route.fulfill({response});
    } finally { await response.dispose(); }
  },{times:1});
  await page.goto(url,{waitUntil:'domcontentloaded'});
}

export async function checkReaderReport(browser, host, route, proofs, directory, manifest) {
  // A route may cite a specific product table in addition to its registered source.
  // Verify the same public references on screen and in both downloaded formats.
  const citations = proofs.flatMap(proof => {
    const extra = proof.additionalCitationUrls ?? [];
    assert(Array.isArray(extra) && extra.every(url => route.sourceReadback?.urls?.includes(url)),
      'Additional citations must be documented on the selected route');
    return [proof,...extra.map(sourceUrl => ({...proof,sourceUrl}))];
  });
  const context = await browser.newContext({acceptDownloads:true});
  const offline = await browser.newContext({offline:true});
  try {
    const page = await context.newPage();
    await gotoReaderPage(page,host+'/?'+route.query);
    const readerPublication = await requireReaderPublication(page,manifest,{requireSnapshot:true});
    const pause = proofs.length === 1 ? proofs[0].pause : null;
    if (pause) {
      assert(new URL(host).hostname === '127.0.0.1' || new URL(host).hostname === 'localhost',
        'A candidate pause cannot replace independent live evidence');
      validatePauseShape(proofs[0],pause);
    }
    const outcome = await configureAdvisorRoute(page,route,{allowOverduePause:!!pause});
    const paused = outcome === 'needs_review' && pause ? await verifyPause(page,pause) : null;
    const checkPause = async (target, offline = false) => {
      const locator = target.locator((offline ? 'section.report-section ' : '#advisor-result > ') + '.advisor-result[data-outcome="needs_review"]');
      const text = (await locator.innerText()).replace(/\s+/g,' ');
      for(const expected of Object.values(paused)) assert(text.includes(expected),'Paused brief missing: '+expected);
      assert(!text.includes('What the assessed documentation establishes'),'A paused brief must not recommend a path');
      assert.equal(await locator.locator('[data-advisor-guide], .advisor-citation').count(),0,'A paused brief must not offer a route or stale citation');
    };
    if (paused) await checkPause(page);
    else await checkReaderSurface(page,citations);
    const downloadPromise = page.waitForEvent('download');
    await page.locator('.report-toolbar [data-save-snapshot]').click();
    const download = await downloadPromise;
    const html = path.join(directory, route.id + '.html');
    await download.saveAs(html);
    const reopened = await offline.newPage();
    await reopened.goto(pathToFileURL(html).href);
    if (paused) await checkPause(reopened,true);
    else await checkReaderSurface(reopened,citations,true);
    const pdf = path.join(directory, route.id + '.pdf');
    await page.bringToFront();
    await page.emulateMedia({media:'print'});
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.pdf({path:pdf,printBackground:true,preferCSSPageSize:true});
    const compact = text => text.replace(/\s+/g,'').toLowerCase();
    const text = compact(execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'}));
    const urls = execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).split('\n')
      .map(line => line.trim().split(/\s+/)[2]);
    if (paused) {
      for (const expected of Object.values(paused)) assert(text.includes(compact(expected)),'Printed pause missing: '+expected);
      assert(!text.includes(compact('What the assessed documentation establishes')),'Printed pause must not state a recommendation');
    }
    for (const proof of paused ? [] : citations) {
      assert(text.includes(compact(proof.reportAnswer || proof.answer)),'Printed answer missing for ' + proof.capabilityId + ' on ' + route.id + ': ' + (proof.reportAnswer || proof.answer));
      assert(urls.includes(proof.sourceUrl),'Printed citation missing for ' + proof.capabilityId + ' on ' + route.id + ': ' + proof.sourceUrl);
    }
    const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const pauseEvidence = paused ? {
      scopeOutcome:pause.overdue ? 'overdue-deferral' : 'verified-pause',
      sourceReviewCredit:false, receipt:pause.receipt,
      ...(pause.overdue ? {followUpReviewBy:pause.expires} : {})
    } : {};
    return {checkedAt:new Date().toISOString(), readerPublication, htmlSha256:sha256(html), pdfSha256:sha256(pdf), ...pauseEvidence};
  } finally {
    await context.close();
    await offline.close();
  }
}
