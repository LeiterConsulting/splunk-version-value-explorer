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

// Only a classified proxy connection failure in the document fetch is shared.
// Chromium's generic abort and the document's HTTP status say nothing about other routes.
const originTransportCodes = new Set(['ERR_PROXY_CONNECTION_FAILED','ERR_TUNNEL_CONNECTION_FAILED']);
const observedBrowserCodes = new Set([...originTransportCodes,'ERR_FAILED','ERR_ABORTED','ERR_NAME_NOT_RESOLVED',
  'ERR_CONNECTION_REFUSED','ERR_CONNECTION_RESET','ERR_CONNECTION_CLOSED','ERR_CONNECTION_TIMED_OUT',
  'ERR_TIMED_OUT','ERR_INTERNET_DISCONNECTED','ERR_CERT_AUTHORITY_INVALID','ERR_CERT_COMMON_NAME_INVALID',
  'ERR_CERT_DATE_INVALID','ERR_SSL_PROTOCOL_ERROR']);

export const readerOptions = {
  documentFetch:{maxRedirects:0}, navigation:{waitUntil:'domcontentloaded'}, publication:{requireSnapshot:true,timeout:15000},
  readerContext:{acceptDownloads:true}, reopenContext:{offline:true},
};

function navigationCode(error, operation, fallback) {
  if (observedBrowserCodes.has(error?.code)) return error.code;
  const prefix = operation + ': ';
  const message = error?.message ?? '';
  const code = message.startsWith(prefix) && /^(?:net::)?(ERR_[A-Z0-9_]+)\b/.exec(message.slice(prefix.length))?.[1];
  return observedBrowserCodes.has(code) ? code : fallback;
}

function observeReaderNetwork(page,origin,decision) {
  page.on('requestfailed',request => {
    const type = request.resourceType();
    if (!['document','script','stylesheet','fetch','xhr'].includes(type) || new URL(request.url()).origin !== origin) return;
    const code = request.failure()?.errorText?.replace(/^net::/,'');
    const bucket = type + ':' + (observedBrowserCodes.has(code) ? code : 'UNKNOWN');
    const failures = decision.sameOriginFailures ??= {};
    failures[bucket] = (failures[bucket] ?? 0) + 1;
  });
  page.on('response',response => {
    const url = new URL(response.url());
    if (url.origin === origin && url.pathname === '/api/content/bundle') decision.bundleHttpStatus = response.status();
  });
}

export class ReaderNavigationError extends Error {
  constructor(stage,code,httpStatus) {
    super(`Reader navigation failed at ${stage} (${httpStatus ?? code})`);
    this.diagnostic = {stage,code,scope:stage === 'document-fetch' && originTransportCodes.has(code) ? 'origin' : 'route',
      ...(httpStatus === undefined ? {} : {httpStatus})};
  }
}

// Check the document response before the browser can follow a host redirect.
export async function gotoReaderPage(page,url) {
  const documentUrl = new URL(url);
  documentUrl.hash = '';
  let failure;
  await page.route(target => target.href === documentUrl.href,async route => {
    let response;
    try { response = await route.fetch(readerOptions.documentFetch); }
    catch (error) {
      failure = new ReaderNavigationError('document-fetch',navigationCode(error,'route.fetch','FETCH_ERROR'));
      return route.abort();
    }
    try {
      const httpStatus = response.status();
      if (httpStatus !== 200) {
        failure = new ReaderNavigationError('document-response','HTTP_STATUS',httpStatus);
        return await route.abort();
      }
      await route.fulfill({response});
    } finally { await response.dispose(); }
  },{times:1});
  try { await page.goto(url,readerOptions.navigation); }
  catch (error) {
    throw failure ?? new ReaderNavigationError('browser-navigation',navigationCode(error,'page.goto','NAVIGATION_ERROR'));
  }
  if (failure) throw failure;
}

export async function checkReaderReport(browser, host, route, proofs, directory, manifest, decision) {
  const mark = stage => { if (decision) decision.stage = stage; };
  // A route may cite a specific product table in addition to its registered source.
  // Verify the same public references on screen and in both downloaded formats.
  const citations = proofs.flatMap(proof => {
    const extra = proof.additionalCitationUrls ?? [];
    assert(Array.isArray(extra) && extra.every(url => route.sourceReadback?.urls?.includes(url)),
      'Additional citations must be documented on the selected route');
    return [proof,...extra.map(sourceUrl => ({...proof,sourceUrl}))];
  });
  mark('browser-context');
  let context,offline,readerFailed = false;
  try {
    context = await browser.newContext(readerOptions.readerContext);
    offline = await browser.newContext(readerOptions.reopenContext);
    const page = await context.newPage();
    if (decision) observeReaderNetwork(page,host,decision);
    mark('browser-navigation');
    await gotoReaderPage(page,host+'/?'+route.query);
    mark('reader-publication');
    const readerPublication = await requireReaderPublication(page,manifest,readerOptions.publication);
    mark('screen');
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
    mark('offline-html');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('.report-toolbar [data-save-snapshot]').click();
    const download = await downloadPromise;
    const html = path.join(directory, route.id + '.html');
    await download.saveAs(html);
    const reopened = await offline.newPage();
    await reopened.goto(pathToFileURL(html).href);
    if (paused) await checkPause(reopened,true);
    else await checkReaderSurface(reopened,citations,true);
    mark('native-pdf');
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
    return {checkedAt:new Date().toISOString(), readerPublication, htmlSha256:sha256(html), pdfSha256:sha256(pdf),
      ...(paused ? {scopeOutcome:'verified-pause',sourceReviewCredit:false,receipt:pause.receipt} : {})};
  } catch (error) {
    readerFailed = true;
    throw error;
  } finally {
    const cleanupFailures = [];
    for (const [resource,opened] of [['reader-context',context],['offline-context',offline]]) {
      try { await opened?.close(); }
      catch { cleanupFailures.push(resource); }
    }
    if (cleanupFailures.length) {
      if (decision) decision.cleanupFailures = cleanupFailures;
      // Keep an earlier reader failure and hold completed proofs if cleanup alone failed.
      if (!readerFailed) {
        mark('reader-cleanup');
        throw Error('Could not close reader contexts');
      }
    }
  }
}
