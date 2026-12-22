import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import hostEvidence from '../../scripts/lib/public-host-evidence.cjs';
import { configureAdvisorRoute } from './advisor.mjs';
import { verifyPause } from './owner-pause.mjs';
import { requireReaderPublication } from './reader-publication.mjs';
import { gotoReaderPage } from './reader-report.mjs';

const { fullHosts, redirectStatusAt } = hostEvidence;
const normalize = value => value.replace(/\s+/g,' ').trim().toLowerCase();
const dateText = ({sourceChecks,claimAssessments}) =>
  'Recorded source checks ' + sourceChecks.join(', ') + ' Recorded claim / section assessments ' + claimAssessments.join(', ');
const noSources = 'No factual capability path is offered while this decision needs reassessment.';

function pausedText(brief) {
  const [gap] = brief.missingEvidence;
  return normalize([
    'Evidence review needed', brief.title, brief.summary, 'What this brief covers', brief.goal.question,
    'Boundary:', brief.goal.exclusions,
    'Missing facts about your environment', 'User facts were not assessed while this decision is paused.',
    'Missing or limited assessed evidence', gap.text, gap.impact,
    'What to verify or do next', ...brief.actions.flatMap(action => [action.title, action.detail]),
    'Self-reported context only. This brief does not establish complete compatibility, entitlement, tenant availability, health, compliance or customer authorization.',
  ].join(' '));
}

// Poppler can put Chromium's margin box number beside the running
// header or on its own line. Only strip a known header at the top of
// a page. An unexpected number or a header in the body remains evidence.
export function pausedPdfText(raw) {
  const title='Version Compass · Independent public-source report';
  return normalize(raw.split('\f').flatMap((page,index)=>{
    const lines=page.replace(/^\s+/,'').split(/\r?\n/);
    const n=String(index+1);
    if (lines[0]===n && lines[1]===title) lines.splice(0,2);
    else if (lines[0]===title || lines[0]===n+' '+title) lines.shift();
    return lines.map(line=>line.replace(/^1\. (?=Verify before acting$)|^2\. (?=Request a scoped evidence review$)/,''));
  }).join(' '));
}

export function assertPausedBrief(raw,brief) {
  const printed=pausedPdfText(raw);
  const marker='evidence review needed', limit='evidence dates and review scope';
  const start=printed.indexOf(marker),end=printed.indexOf(limit,start);
  assert(start>=0 && end>start && printed.indexOf(marker,start+1)<0 &&
    printed.slice(start,end).trim()===pausedText(brief),'PDF changed the paused brief');
  return printed;
}

export async function checkOverduePublicReport(browser, host, route, plan, directory, manifest) {
  const { deferral, brief } = plan;
  assert(fullHosts(redirectStatusAt(Date.now())).includes(host), 'Wrong public reader host');
  assert(route.id === deferral.routeId && route.query === 'view=advisor&goal=' + deferral.goal,
    'Wrong scoped public reader route');
  assert(brief.review.status === 'overdue' && brief.review.due === deferral.reviewDue, 'Missing overdue review');
  const context = await browser.newContext({acceptDownloads:true});
  const offline = await browser.newContext({offline:true, javaScriptEnabled:false});
  try {
    const page = await context.newPage();
    await gotoReaderPage(page, host + '/?' + route.query);
    const readerPublication = await requireReaderPublication(page, manifest, {requireSnapshot:true});
    assert.equal(readerPublication.delivery,'bundled','Selected Sites package must serve bundled content');
    assert.equal(await configureAdvisorRoute(page,route,{allowOverduePause:true}),'needs_review');
    assert.equal(page.url(),host + '/?' + route.query,'Reader navigated away from the selected public route');
    const pause = await verifyPause(page,{goal:deferral.goal,next:brief.actions[0].detail});
    assert.equal(pause.due,'Advisor’s review was due by ' + deferral.reviewDue + ' (UTC date).');
    const expected = pausedText(brief);
    const dates = normalize(dateText(deferral));
    const checkDisplay = async (target, articleSelector, evidenceSelector) => {
      const article = target.locator(articleSelector);
      assert.equal(await article.getAttribute('data-outcome'),'needs_review');
      assert.equal(normalize(await article.innerText()),expected,'Unexpected substantive text in paused brief');
      assert.equal(await article.locator('a, [data-advisor-guide], table').count(),0,'Paused brief contains a factual action or citation');
      const evidence = target.locator(evidenceSelector);
      const stamps = await evidence.locator('.advisor-review-stamps > p').allInnerTexts();
      assert.equal(stamps.length,3,'Paused brief lost an evidence date');
      assert.equal(normalize(stamps.slice(1).join(' ')),dates,'Paused brief changed the recorded evidence dates');
      assert(normalize(await evidence.innerText()).includes(normalize(noSources)), 'Paused brief lost its source boundary');
      assert.equal(await target.locator('.advisor-source-entry, .advisor-citation').count(),0,'Paused brief contains a source assertion');
    };
    await page.locator('#advisor-sources details > summary').click();
    await checkDisplay(page,'#advisor-result > .advisor-result','#advisor-sources');

    const download = page.waitForEvent('download');
    await page.locator('.report-toolbar [data-save-snapshot]').click();
    const html = path.join(directory, route.id + '.html');
    await (await download).saveAs(html);
    const reopened = await offline.newPage();
    await reopened.goto(pathToFileURL(html).href);
    await checkDisplay(reopened,'.report-section > .advisor-result','.advisor-report');
    assert(normalize(await reopened.locator('body').innerText()).includes(normalize(
      'Dataset ' + manifest.revision + ' · Rules ' + manifest.engineRevision + ' · Delivery bundled'
    )), 'Saved pause belongs to a different package');

    const pdf = path.join(directory, route.id + '.pdf');
    await page.bringToFront();
    await page.emulateMedia({media:'print'});
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.pdf({path:pdf,printBackground:true,preferCSSPageSize:true});
    const printed = assertPausedBrief(execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'}),brief);
    assert(printed.includes(dates) && printed.includes(normalize(noSources)) &&
      printed.includes(normalize('Dataset ' + manifest.revision + ' · Rules ' + manifest.engineRevision + ' · Delivery bundled')),
    'PDF lost the selected package, evidence dates or source boundary');
    assert(!execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).split(/\r?\n/).some(line => /^\s*\d+\s/.test(line)),
      'PDF pause contains a citation or action link');
    const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    return { status:'deferred', scopeOutcome:'overdue-deferral', sourceReviewCredit:false,
      host, deferral, readerPublication, checkedAt:new Date().toISOString(),
      screen:'passed', offlineHtml:'passed', pdf:'passed', htmlSha256:sha(html), pdfSha256:sha(pdf) };
  } finally {
    await context.close();
    await offline.close();
  }
}
