/* Dedicated application CI, independent of the managed interactive browser. */
import fs from 'node:fs';
import {checkForwarderContrast} from './forwarder-contrast.mjs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { checkAdvisorSaved, checkAdvisorPdf } from './advisor-scoped.mjs';
import { citedQuestions, rejectWithdrawn } from './qualified-questions.mjs';
import { checkSnapshot } from './snapshot-check.mjs';
import { chromium } from 'playwright';
import { watchExportReader } from './reader-publication.mjs';
import { checkReaderSurface } from './reader-checks.mjs';
import { checkEnterpriseView, requireEnterprisePdf, checkEnterprisePdf } from './enterprise-104.mjs';
import { verifyNavigation } from './navigation.mjs';
import { technicalRoutes, verifyTechnicalLink, verifyAdditionalTechnicalLinks, settledCloud } from './technical-links.mjs';
import { verifyRippleScroll } from './ripple-scroll.mjs';
import { verifyAdvisor, configureAdvisorRoute, setAdvisorFixtureTime } from './advisor.mjs';
import { captureAdvisor } from './visual-evidence.mjs';
import { prepareReadOnlyTools, soarReadOnlyRecord, esMaintenanceRoute, verifyExact } from './exact-releases.mjs';
import { verifyPrep11Oversized } from './prep11-print.mjs';
import { verifyAdvisorOversized } from './advisor-print.mjs';
const require = createRequire(import.meta.url), { hash, verify, verifyLocal, reviewedInputs, exportReader, assertDelivery, assertCloudExecution } = require('../../scripts/export-evidence.cjs');
if (process.env.SITES_MANAGED_LINUX_CONTAINER === '1') throw Error('Run export verification in dedicated application CI, not managed Sites preview.');
const root = process.cwd(), output = path.resolve('export-artifacts');
const hosted = process.env.GITHUB_ACTIONS === 'true';
if (hosted !== Boolean(process.env.GITHUB_RUN_ID)) throw Error('Inconsistent run identity');
const {proofs,editorial,expected:target} = reviewedInputs(root);
const stage=require('../../scripts/lib/stage1-review.cjs');
const successor=require('../../scripts/lib/stage2-review.cjs');
const qualified=require('../../scripts/lib/qualified-review.cjs');
const milestone=require('../../scripts/lib/milestone-b-review.cjs');
const diagnostic=editorial.decision===milestone.guidance;
const reader = exportReader(root);
assert.equal(reader.reader,'vc-05e8a856683ddb8f');
assert(editorial.header?.linksTechnical && editorial.header.technicalRecord &&
  editorial.header.cloudLocal && editorial.header.cloudDraft && !editorial.header.technicalDraft,
  'Missing Technical reader checks');
{
  const worker='dist/server/index.js';
  assert(fs.lstatSync(worker).isFile()&&fs.realpathSync(worker)===path.join(fs.realpathSync(root),worker));
  assert.equal(hash(fs.readFileSync(worker)),editorial.header.worker);
}
const executionGate=require('../../scripts/lib/links-technical.cjs');
if(!hosted)require('../../scripts/lib/technical-local.cjs').local(process.env);
const verification=diagnostic && hosted ? executionGate.current(root) : null;
if(hosted&&editorial.header?.cloudLocal)assertCloudExecution(editorial.header,verification);
if(diagnostic&&!verification)milestone.requireDiagnostic(editorial,!hosted);
if(editorial.decision===qualified.guidance)qualified.requireCurrent(editorial);
if(editorial.decision===successor.guidance)successor.requireCurrent(editorial);
if(editorial.decision===stage.guidance)stage.requireCurrent(editorial);
fs.mkdirSync(output);
const receipt = { schemaVersion: verification ? verification.schema : hosted ? 1 : diagnostic ? milestone.schema : 'local-rc2-v1',
  ...(verification ? {verification} : {}), outcome: 'failed', target, editorial, publicationAllowed:false,
  commit: execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim(),
  tree: execFileSync('git', ['rev-parse', 'HEAD^{tree}'], {encoding:'utf8'}).trim(),
  runId: process.env.GITHUB_RUN_ID || null, startedAt: new Date().toISOString(), cases: [], artifacts: [] };
const server = spawn(process.execPath, ['scripts/preview.cjs', '--port', '4173'], { stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = ''; server.stdout.on('data', b => serverLog += b); server.stderr.on('data', b => serverLog += b);
let browser;
const relative = file => path.relative(output, file);
const normalize = s => s.replace(/\s+/g, ' ').trim();
const esSelfManagedOnly = /five additional minutes per GB|at least 24 hours before the upgrade|runs in the background|reduce the mc_incidents/i;
const marketplaceCases = {'es-hybrid-moderate':'es-fr-m-offering','itsi-fedramp-moderate':'itsi-fr-m-offering'};
const marketplaceScope = 'reports no certified services attested in the package JSON';
const cloudPatchCases = {
  'cloud-105-patch': { build: '10.5.2605.17', claimDate: '2026-11-13', details: ['SPL-313132','SPL-320054','one High and one Medium'] },
  'cloud-104-patch': { build: '10.4.2604.18', claimDate: '2026-11-12' },
  'cloud': { build: '10.6.2.4', claimDate: '2026-11-13', details: ['SPL-320966','SPL-320991','two High and one Medium'] },
  'cloud-107': { build: '10.7.0.6', claimDate: '2026-11-13', details: ['SPL-320989','SPL-320210','three Medium'] }
};
function paginationFailures(content,pairs) {
  const script='import sys,json\nsys.path.insert(0,"tools/export-verification")\nfrom pagination import inspect\ndata=json.load(sys.stdin)\nfailures=[]\nfor pair in data["pairs"]:\n try:\n  inspect(data["content"],[pair])\n except AssertionError:\n  failures.append(pair)\nprint(json.dumps(failures))\n';
  return JSON.parse(execFileSync('python3',['-B','-c',script],{input:JSON.stringify({content,pairs}),encoding:'utf8'}));
}
async function checkLayout(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return { width, scroll: document.documentElement.scrollWidth,
      overflow: [...document.querySelectorAll('h1,h2,h3,h4,p,button,select')].filter(el => {
        const r = el.getBoundingClientRect(), style = getComputedStyle(el);
        if (!el.checkVisibility({visibilityProperty:true,opacityProperty:true})) return false;
        // An intentional horizontally scrollable tab strip may have offscreen
        // buttons without overflowing the page. Check its container, not each tab.
        for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
          const css = getComputedStyle(parent);
          if (['auto','scroll'].includes(css.overflowX) && parent.scrollWidth > parent.clientWidth) return false;
        }
        return r.width && r.height && style.visibility !== 'hidden' && (r.right > width + 3 || r.left < -3);
      }).slice(0, 10).map(el => ({ tag: el.tagName, text: el.textContent.slice(0, 100) })) };
  });
}
async function productLabelFit(page) {
  return page.evaluate(() => [...document.querySelectorAll('.product-options label > span')]
    .filter(card => card.checkVisibility({visibilityProperty:true,opacityProperty:true}))
    .flatMap(card => {
      const box=card.getBoundingClientRect(), css=getComputedStyle(card);
      const left=box.left+parseFloat(css.paddingLeft)+parseFloat(css.borderLeftWidth);
      const right=box.right-parseFloat(css.paddingRight)-parseFloat(css.borderRightWidth);
      return [...card.querySelectorAll('strong,small')].flatMap(label => {
        const range=document.createRange();range.selectNodeContents(label);
        const rects=[...range.getClientRects()];
        return rects.some(r=>r.left<left-1||r.right>right+1)||label.scrollWidth>label.clientWidth+1
          ? [{text:label.textContent,left,right,rects:rects.map(r=>({left:r.left,right:r.right}))}] : [];
      });
    }));
}
async function replayLegacyProductLabel(page) {
  const css = '.product-options strong,.product-options small{min-width:auto!important;max-width:none!important;overflow-wrap:normal!important}.product-options strong{white-space:normal!important}.product-options small{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}';
  async function legacyViolations() {
    const legacy = await page.addStyleTag({content:css});
    try { return await productLabelFit(page); }
    finally { await legacy.evaluate(el=>el.remove()); }
  }
  let mode = 'actual-tile-width', violations = await legacyViolations();
  if (!violations.length) {
    // Fonts can make the old subtitle fit at this viewport. Keep the actual
    // text and padding, and reproduce the same defect at a bounded tile width.
    mode = 'bounded-tile-width';
    const narrow = await page.addStyleTag({content:'.product-options label:has(input[value="es"]) > span{inline-size:6rem!important}'});
    try {
      assert.equal((await productLabelFit(page)).length,0,'Current label wraps inside the bounded tile');
      violations = await legacyViolations();
      assert(violations.some(({text})=>text==='Enterprise Security'),'Bounded legacy ES label did not cross its padded tile');
    } finally { await narrow.evaluate(el=>el.remove()); }
  }
  assert(violations.length>0,'Legacy label fixture did not reproduce the actual padded-tile defect');
  assert.equal((await productLabelFit(page)).length,0,'Label layout did not recover after fixture');
  return {outcome:'reproduced',mode,violations};
}
async function keyboardReach(page, locator) {
  // Exercise actual browser Tab navigation, rather than DOM focus simulation.
  // Comparison reports can legitimately contain more than 180 cited links.
  // Bound the journey to the rendered focus order so a finite, reachable
  // action passes while a focus trap or missing action still fails.
  // Native disclosure summaries are real stops. Count the first summary
  // per details element exactly once, without changing the legacy budget.
  const selector = 'a[href],button,input,select,textarea,[tabindex]' +
    (diagnostic ? ',details > summary:first-of-type' : '');
  const focusable = await page.evaluate(selector => [...document.querySelectorAll(selector)]
    .filter(el => !el.disabled && el.tabIndex >= 0 && el.checkVisibility({visibilityProperty:true,opacityProperty:true})).length,selector);
  const limit = Math.max(180, focusable + 2);
  for (let tabs = 0; tabs < limit; tabs++) {
    if (await locator.evaluate(el => el === document.activeElement)) return tabs;
    await page.keyboard.press('Tab');
  }
  throw Error(`Report action is unreachable with Tab after ${limit} rendered focus steps`);
}
async function visibleDecisionLabels(page) {
  return page.evaluate(() => [...document.querySelectorAll('.decision-details>summary .decision-expand-label,.decision-details>summary .decision-collapse-label')]
    .filter(el => el.checkVisibility({visibilityProperty:true,opacityProperty:true}))
    .map(el => el.textContent.trim()));
}
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Export server did not start: ' + serverLog)), 15000);
    server.once('error', reject); server.once('exit', code => reject(Error('Export server exited ' + code + ': ' + serverLog)));
    server.stdout.on('data', () => { if (serverLog.includes('Static preview ready')) { clearTimeout(timer); resolve(); } });
  });
  browser = await chromium.launch();
  receipt.navigation = await verifyNavigation(browser,path.join(output,'navigation'));
  receipt.rippleScroll = await verifyRippleScroll(browser,path.join(output,'ripple-scroll'));
  receipt.advisor = await verifyAdvisor(browser,path.join(output,'advisor'));
  const routes = JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
  const sharedLinks = new Set(technicalRoutes(routes));
  // Also check the Technical destinations that do not start with that fragment.
  await verifyAdditionalTechnicalLinks(browser,'http://127.0.0.1:4173',reader,routes);
  for (const route of routes) for (const theme of ['default', 'cisco']) {
    const id = route.id + '-' + theme, directory = path.join(output, id); fs.mkdirSync(directory);
    const entry = { id, outcome: 'failed', publications: [] };
    let observer; receipt.cases.push(entry);
    const context = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
    await prepareReadOnlyTools(context,route);
    try {
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
    if (route.id.startsWith('advisor')) await setAdvisorFixtureTime(page);
    // Restrict application CI to its own local Worker; no external source or customer requests.
    await context.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
    const routeUrl = new URL('http://127.0.0.1:4173/?' + route.query);
    if (theme === 'cisco') routeUrl.searchParams.set('theme','cisco');
    const url = routeUrl.href;
    observer = watchExportReader(page,reader,routeUrl.origin);
    async function settled(step) {
      entry.publications.push(await observer.capture(id,step));
      await page.evaluate(() => document.fonts.ready);
    }
    if(route.id==='ai-overview') {
      await page.goto('http://127.0.0.1:4173/'+(theme==='cisco'?'?theme=cisco':'')); await settled('home');
      await page.locator('.explore-trigger').click(); await page.locator('.site-nav a').filter({hasText:'AI Availability'}).click(); await settled('menu');
      assert.equal(new URL(page.url()).searchParams.has('perspective'),false,'Release perspective leaked into AI navigation');
      assert(await page.locator('#ai-selection').isVisible(),'Main-page AI navigation did not load a usable view');
      entry.mainNavigation={passed:true};
    }
    const exact=route.id.startsWith('exact-') ? {route,theme,started:Date.now()} : null;
    await page.goto(url); await settled('selection');
    // Measure the actual landing before an interaction can scroll it into view.
    if (editorial.header?.technicalRecord && ['cloud-107','cloud-108-service-table','observability-october','observability-november'].includes(route.id)) {
      assert.equal(routeUrl.hash,'#technical-title');
      entry.technicalLanding=await page.evaluate(async()=>{
        const until=performance.now()+5000;
        let frames=0,last=null;
        const box = selector => {
          const el=document.querySelector(selector);
          if (!el) return;
          const r=el.getBoundingClientRect();
          const center=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          if (!(r.height>0 && r.width>0 && el.contains(center))) return;
          return r;
        };
        while(performance.now()<until){
          await new Promise(resolve=>requestAnimationFrame(resolve));
          const bar=document.querySelector('.report-navigator')?.getBoundingClientRect();
          const button=box('.report-navigator button[aria-current="location"][data-target="technical-title"]');
          const label=box('#technical-kicker'), title=box('#technical-title');
          if (location.hash!=='#technical-title'||!bar||!button||!label||!title||
              button.left<bar.left||button.right>bar.right||label.top<bar.bottom||
              title.top<label.top||title.bottom>innerHeight) {
            last=null;frames=0;continue;
          }
          const snap={bar:bar.bottom,label:label.top,title:title.top,bottom:title.bottom,height:innerHeight,
            activeVisible:true,hash:location.hash};
          const sample=JSON.stringify(snap);
          frames=sample===last?frames+1:1;
          last=sample;
          if(frames>=8)return {...snap,frames};
        }
        throw Error('The Technical label, active tab and title did not settle together in view');
      });
      if (editorial.header?.cloudLocal) {
        assert.equal(reader.reader,'vc-05e8a856683ddb8f');
        const {landing,checkLanding}=await import('./cloud-technical.mjs');
        const measure=async view=>{
          await view.locator('.report-navigator button[data-target="technical-title"]').waitFor();
          await view.evaluate(()=>document.fonts.ready);
          const before=view.url();
          const state=await settledCloud(view,landing);
          checkLanding(state);
          assert.equal(view.url(),before);
          assert.equal(await view.evaluate(()=>document.documentElement.classList.contains('theme-cisco')),theme==='cisco');
          assert((await view.locator('#technical-intro').innerText()).startsWith(
            route.id.startsWith('cloud-')?'Splunk manages the underlying service.':'SaaS milestones are separated'));
          assert(await view.evaluate(()=>['#technical-kicker','#technical-title','#technical-intro'].every(
            s=>document.querySelector(s).checkVisibility({opacityProperty:true,visibilityProperty:true}))));
          return state;
        };
        const desktop=await measure(page);
        // A desktop resize cannot prove a narrow first load. Verify a separate
        // compact response without moving focus, clicking or scrolling either page.
        const narrow=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:false});
        let watch;
        try {
          const mobile=await narrow.newPage(), faults=[];
          watch=watchExportReader(mobile,reader,routeUrl.origin);
          mobile.on('pageerror',()=>faults.push('page error'));
          await narrow.route('**/*',r=>{
            if(new URL(r.request().url()).origin===routeUrl.origin && r.request().method()==='GET')return r.continue();
            faults.push('unexpected request');
            return r.abort();
          });
          await mobile.goto(url);
          const phonePublication=await watch.capture(id,'direct-phone');
          const phone=await measure(mobile);
          await watch.confirm();
          assert.deepEqual(faults,[]);
          entry.cloudLanding={caseId:id,desktop,phone,phonePublication};
        } finally {
          watch?.dispose();
          await narrow.close();
        }
      }
    }
    if (sharedLinks.has(route))
      entry.technicalLink=await verifyTechnicalLink(browser,routeUrl.origin,reader,route,theme);
    const advisorPause = await configureAdvisorRoute(page,route,{verifyScopedPause:true});
    if(advisorPause?.receipt)entry.advisorPause=advisorPause.receipt;
    const routeProofs = proofs.filter(proof => proof.routeId === route.id);
    const citations=citedQuestions(routeProofs);
    await checkReaderSurface(page, citations);
    await checkEnterpriseView(page, route);
    if(routeProofs.some(p=>p.forbid?.length))rejectWithdrawn(await page.locator('main').textContent(),routeProofs);
    await verifyExact(page,route,theme,()=>settled('reload'));
    if(exact)exact.loaded=Date.now();
    if(route.id==='forwarder-invalid-enterprise-107'){
      assert.equal(new URL(page.url()).searchParams.get('receiver'),'10.7');
      assert(await page.locator('#forwarder-warnings').isVisible());
      assert(await page.locator('#results').isHidden());
      assert(await page.evaluate(()=>{try{window.VersionCompassBuildSnapshot();return false;}catch{return true;}}));
      entry.selectionRecovery={passed:true,originalInputRetained:true,noSubstituteReport:true};
    }
    if (['uf-security-notice','hf-hybrid'].includes(route.id)) {
      await page.waitForFunction(() => window.__reportTools?.compare_forwarder_routes);
      const checked = await page.evaluate(() => {
        const tool = window.__reportTools.compare_forwarder_routes, url = location.href;
        const state = window.VersionCompassForwarders.read(location.search).state;
        const {reports:[report],sources} = tool.execute({routes:[state]});
        return {notice:report.risks.find(r=>r.source==='novemberAdvance'), url:sources.novemberAdvance.url, stable:location.href===url, readOnly:tool.annotations.readOnlyHint};
      });
      assert(checked.notice && checked.stable && checked.readOnly);
      assert(checked.url.endsWith('/SVD-2026-1101'));
      assert((await page.locator('.forwarder-actions').textContent()).includes(checked.notice.detail));
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    if(route.id.startsWith('forwarder-cloud-107')){
      await page.waitForFunction(()=>window.__reportTools?.compare_forwarder_routes);
      const result=await page.evaluate(()=>{
        const tool=window.__reportTools.compare_forwarder_routes;
        const state=window.VersionCompassForwarders.read(location.search).state, url=location.href;
        const {reports:[report],sources}=tool.execute({routes:[state]});
        const claim=report.claims.find(item=>item.source==='cloud107');
        return {claim,section:sources.cloud107.section,stable:location.href===url,readOnly:tool.annotations.readOnlyHint};
      });
      assert(result.stable&&result.readOnly&&result.claim,'Missing stable Cloud 10.7 read-only report');
      assert.equal(result.claim.status,route.id.endsWith('intermediate')?'not_established':'conditional');
      assert.match(result.section,/direct connection/);
      assert((await page.locator('.forwarder-compatibility').textContent()).includes(result.claim.detail),'Cloud 10.7 screen and tool disagree');
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    if(route.id==='forwarder-windows-2012-r2'){
      await page.waitForFunction(()=>window.__reportTools?.compare_forwarder_routes);
      const result=await page.evaluate(()=>{
        const tool=window.__reportTools.compare_forwarder_routes;
        const url=location.href, selection=window.VersionCompassForwarders.read(location.search).state;
        const {reports:[report]}=tool.execute({routes:[selection]});
        return {os:report.os,stable:location.href===url,readOnly:tool.annotations.readOnlyHint};
      });
      assert(result.stable&&result.readOnly);
      assert.equal(result.os.status,'unavailable');
      assert.equal(result.os.source,'os106');
      assert(await page.locator('.forwarder-compatibility .forwarder-fact').filter({hasText:'OS and architecture'}).locator('.status-unavailable').isVisible());
      assert((await page.locator('.forwarder-compatibility').textContent()).includes(result.os.detail));
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    const israelRoute=route.id.startsWith('cloud-107-aws-israel');
    const israelMatched=route.id==='cloud-107-aws-israel';
    const israelText=israelMatched?'new Victoria stacks':'No supporting record is established for this combination';
    if(israelRoute){
      await page.waitForFunction(()=>window.__reportTools?.versioncompass_get_current_report);
      const result=await page.evaluate(()=>{
        const tool=window.__reportTools.versioncompass_get_current_report, url=location.href;
        const environment=tool.execute({}).report?.environment;
        return {ids:environment?.records.map(row=>row.id),readOnly:tool.annotations.readOnlyHint,stable:location.href===url};
      });
      assert(result.readOnly&&result.stable,'Cloud Environment read-only report must preserve the link');
      assert.deepEqual(result.ids,israelMatched?['victoria-aws-israel']:[]);
      assert((await page.locator(israelMatched?'.env-record':'.env-selection + p + p').first().textContent()).includes(israelText));
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    const marketplaceRecord=marketplaceCases[route.id];
    if(marketplaceRecord){
      await page.waitForFunction(()=>window.__reportTools?.versioncompass_get_current_report);
      const result=await page.evaluate(id=>{
        const tool=window.__reportTools.versioncompass_get_current_report, url=location.href;
        const record=tool.execute({}).report?.environment?.records.find(row=>row.id===id);
        return {record,readOnly:tool.annotations.readOnlyHint,stable:location.href===url};
      },marketplaceRecord);
      assert(result.readOnly&&result.stable&&result.record,'Missing scoped read-only Marketplace record');
      assert.equal(result.record.authorization,'not_established');
      assert(result.record.detail.includes(marketplaceScope));
      const card=page.locator('.env-record').filter({hasText:result.record.feature});
      assert((await card.first().textContent()).includes(result.record.detail));
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    const cloudPatch=cloudPatchCases[route.id];
    if(cloudPatch){
      const {build,claimDate}=cloudPatch;
      await page.waitForFunction(()=>window.__reportTools?.versioncompass_get_current_report);
      const result=await page.evaluate(version=>{
        const {versioncompass_get_current_report:current,versioncompass_compare_routes:compare}=window.__reportTools;
        const {product,platform,from,to}=window.VersionCompassPage.getSelection(), url=location.href;
        const component='Cloud '+version+' maintenance patch';
        return {readOnly:current.annotations.readOnlyHint&&compare.annotations.readOnlyHint,
          current:current.execute({}).report?.technicalChanges.find(row=>row.component===component),
          explicit:compare.execute({routes:[{product,platform,from,to}]}).reports?.[0]?.technicalChanges.find(row=>row.component===component),
          stable:location.href===url};
      },build);
      assert(result.readOnly&&result.stable&&result.current,'Missing read-only Cloud maintenance row');
      assert.deepEqual(result.explicit,result.current);
      assert.equal(result.current.source.endsWith('#'+build+'-0'),true);
      assert.equal(result.current.verified,claimDate);
      const card=page.locator('#technical-content .technical-item').filter({has:page.locator('h4').filter({hasText:result.current.component})});
      const context=await card.locator('.evidence-context').textContent();
      assert(context.includes('Claim last verified: '+result.current.verified),'Screen evidence lost the canonical claim date');
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    if(esMaintenanceRoute(route)){
      await page.waitForFunction(()=>window.__reportTools?.versioncompass_get_current_report);
      const result=await page.evaluate(()=>{
        const {versioncompass_get_current_report:current,versioncompass_compare_routes:compare}=window.__reportTools;
        const {product,platform,host,from,to}=window.VersionCompassPage.getSelection(), url=location.href;
        const component='ES 8.8 Mission Control migration window';
        const get=report=>report?.technicalChanges.find(item=>item.component===component);
        return {current:get(current.execute({}).report),explicit:get(compare.execute({routes:[{product,platform,host,from,to}]}).reports?.[0]),
          readOnly:current.annotations.readOnlyHint&&compare.annotations.readOnlyHint,stable:location.href===url};
      });
      assert(result.readOnly&&result.stable&&result.current,'Missing read-only ES upgrade timing');
      assert.deepEqual(result.explicit,result.current);
      const managed = new URLSearchParams(route.query).get('platform') === 'cloud';
      // This correction is awaiting independent review. Never inherit the previous claim date.
      assert.equal(result.current.verified, undefined);
      assert.equal(result.current.source, 'https://help.splunk.com/en/splunk-enterprise-security-8/install/8.8/upgrading/upgrade-splunk-enterprise-security');
      assert.equal(result.current.supportingSource, 'https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/limitations');
      assert.match(result.current.to, /On a self-managed search head/);
      if (managed) {
        assert.match(result.current.action, /retention requirements with Splunk Support/);
        assert.match(result.current.implication, /does not predict a managed Cloud maintenance window/);
        assert.doesNotMatch(JSON.stringify(result.current), esSelfManagedOnly);
      } else {
        assert.match(result.current.action, /at least 24 hours before the upgrade/);
        assert.match(result.current.action, /reduce the mc_incidents collection size/);
        assert.match(result.current.implication, /For on-premises planning only, Splunk estimates about five additional minutes per GB/);
      }
      const card=page.locator('#technical-content .technical-item').filter({has:page.locator('h4').filter({hasText:result.current.component})});
      assert((await card.textContent()).includes(result.current.implication));
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    const recordId=soarReadOnlyRecord(route);
    if(recordId){
      await page.waitForFunction(()=>window.__reportTools?.versioncompass_get_current_report);
      const toolResult=await page.evaluate(id=>{
        const {versioncompass_get_current_report:current,versioncompass_compare_routes:compare}=window.__reportTools;
        const selection=window.VersionCompassPage.getSelection(), url=location.href;
        const selected=current.execute({}), explicit=compare.execute({routes:[selection]});
        return {readOnly:current.annotations.readOnlyHint&&compare.annotations.readOnlyHint,
          selected:selected.report?.technical.find(row=>row.id===id),
          explicit:explicit.reports?.[0]?.technical.find(row=>row.id===id), stable:location.href===url};
      },recordId);
      assert(toolResult.readOnly&&toolResult.stable&&toolResult.selected,'SOAR read-only report unavailable or changed the URL: '+recordId);
      assert.deepEqual(toolResult.explicit,toolResult.selected);
      assert((await page.locator('#soar-'+recordId).textContent()).includes(toolResult.selected.detail),'SOAR tool and page disagree: '+recordId);
      entry.readOnlyReport={passed:true,browserHarness:true,stableSelection:true};
    }
    if(routeUrl.hash) {
      assert.equal(new URL(page.url()).hash,routeUrl.hash,'Shared section anchor was discarded: '+id);
      assert(await page.locator(routeUrl.hash).count()>0,'Shared section anchor has no target: '+id);
      entry.sharedAnchor={passed:true,hash:routeUrl.hash};
    }
    if(route.id.startsWith('ai-')) {
      assert(await page.locator('#ai-title').isVisible());
      assert.equal(await page.locator('.site-nav a[aria-current="page"]').getAttribute('href'),theme==='cisco'?'/?view=ai-availability&theme=cisco':'/?view=ai-availability');
      if(route.invalid){
        assert(await page.locator('#ai-warning').isVisible());assert(await page.locator('#ai-content').isHidden());
        assert.equal(await page.locator('main>.ai-report').count(),0);
        assert.equal(await page.evaluate(()=>location.search),new URL(url).search);
      }else{
        const prior=await page.locator('#ai-search').inputValue();
        await page.locator('#ai-search').fill('NO_MATCH_SYNTHETIC_CI_QUERY');
        assert.equal(await page.locator('#ai-cards .ai-card').count(),0);
        await page.locator('#ai-search').fill(prior);
        assert(await page.locator('#ai-cards .ai-card').count()>0);
        if(route.id==='ai-compare')assert(await page.locator('#ai-comparison .ai-matrix').isVisible());
        if(route.id==='ai-itsi')assert((await page.locator('#ai-cards').innerText()).includes('MCP Server 1.2.1+'));
        const provider=await page.locator('#ai-provider').inputValue(),region=await page.locator('#ai-region').inputValue();
        if(region==='all'){
          await page.locator('#ai-provider').selectOption('aws');await page.locator('#ai-region').selectOption('us-east-1');
          await page.locator('#ai-provider').selectOption('azure');
          assert.equal(await page.locator('#ai-region').inputValue(),'all');assert((await page.locator('#ai-context-feedback').innerText()).includes('cleared'));
          await page.locator('#ai-provider').selectOption(provider);
        }
      }
    }
    if(route.id.startsWith('prep11')) {
      assert(await page.locator('#prep11-title').isVisible());
      assert.equal(await page.locator('.site-nav a[aria-current="page"]').getAttribute('href'),theme==='cisco'?'/?view=splunk-11&theme=cisco':'/?view=splunk-11');
      if(route.invalid) {
        assert(await page.locator('#prep11-warning').isVisible());
        assert(await page.locator('#prep11-content').isHidden());
        assert.equal(await page.locator('main>.prep11-report').count(),0);
        assert.equal(await page.evaluate(()=>location.search),new URL(url).search);
      } else {
        assert((await page.locator('#prep11-title').innerText()).includes('Prep for Splunk 11.x'));
        assert.equal(await page.locator('.prep11-question-grid .prep11-question').count(),6);
        const prior=await page.locator('#prep11-update-type').inputValue();
        await page.locator('#prep11-update-type').selectOption('announcement');
        assert((await page.locator('#prep11-update-list').innerText()).includes('No version-specific 11.x announcement'));
        await page.locator('#prep11-update-type').selectOption(prior);
        if(route.id==='prep11-shared')assert.equal(await page.locator('#prep11-count').innerText(),'1 of 5 preparation areas');
      }
    }
    const exposureUpgrade = ['es-88-controlled-availability-enterprise','es-88-controlled-availability-cloud'].includes(route.id);
    if (exposureUpgrade) {
      assert((await page.locator('#route-takeaway').textContent()).includes('Exposure Analytics for assets and users'), 'ES upgrade takeaway omits Exposure Analytics');
    }
    const currentEs88Editions = route.id === 'editions' &&
      await page.evaluate(() => window.VersionCompassEditions.release === '8.8');
    const qualifiedEditions=route.id==='editions' && (diagnostic || editorial.decision===qualified.guidance);
    let setup;
    if(qualifiedEditions){
      assert(currentEs88Editions,'Qualified Editions requires ES 8.8');
      const note=page.locator('#note-cloud-connect');
      assert(await note.isVisible());
      setup=qualified.editionsCheck(await note.locator('details > p').textContent(),
        await note.locator('a[href]').evaluateAll(links=>links.map(a=>a.href)));
    }
    if (currentEs88Editions) {
      const exposure = page.locator('.edition-highlights article').filter({hasText:'Exposure Analytics in Essentials and Premier'});
      const spotlight = await exposure.innerText();
      for (const phrase of ['Entity posture','Entity profile','Entity actions','Entity analysis']) assert(spotlight.includes(phrase), 'Edition spotlight omits '+phrase);
      assert(await exposure.locator('a[href*="/8.8/splunk-enterprise-security-release-notes/"]').count() > 0);
      assert((await page.locator('#edition-decision-summary').textContent()).includes('Exposure Analytics in Essentials and Premier'));
      await page.locator('#edition-filter').selectOption('changed');
      assert(await page.locator('[data-id="exposure"]').isVisible());
      await page.locator('#edition-filter').selectOption('all');
    }
    if(route.id==='editions'){
      const taxii=page.locator('#edition-conflicts .edition-conflict').filter({hasText:'Which TAXII protocol versions are supported?'});
      assert(await taxii.isVisible());
      assert((await taxii.textContent()).includes('The duplicate version leaves the current exact protocol list uncertain.'));
    }
    if(route.id.startsWith('editions-') && route.invalid) {
      assert(await page.getByRole('heading',{name:'Choose the intended history release',exact:true}).isVisible());
      assert.equal(await page.evaluate(()=>location.search),new URL(url).search);
      assert.equal(await page.locator('main>.edition-report').count(),0);
      assert(await page.locator('#edition-copy').isDisabled());
      assert(await page.locator('#edition-recover-open').isDisabled());
      assert(await page.evaluate(()=>{try{window.VersionCompassBuildSnapshot();return false;}catch(error){return /selection/.test(error.message);}}));
      entry.selectionRecovery={passed:true,originalInputRetained:true,noSubstituteReport:true};
      const contrast=await page.evaluate(()=>[...document.querySelectorAll('.edition-hero .edition-caution,.edition-hero .edition-qualification')].map(el=>{
        const css=getComputedStyle(el),rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),lum=values=>values.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),a=lum(rgb(css.color)),b=lum(rgb(css.backgroundColor));return{ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),foreground:css.color,background:css.backgroundColor};
      }));
      assert(contrast.length===2&&contrast.every(c=>c.ratio>=4.5),'Recovery warning/original-link text must be readable: '+JSON.stringify(contrast));
      entry.selectionRecovery.contrast=contrast;
      if(route.id==='editions-history-environment-recovery') {
        await page.locator('#edition-recover-history').selectOption('8.7');
        await page.locator('#edition-recover-open').click();await settled('recovery');
        const preserved=await page.evaluate(()=>{const p=new URLSearchParams(location.search);return{providers:p.getAll('csp'),region:p.get('region'),compliance:p.get('compliance'),release:p.get('release')};});
        assert.deepEqual(preserved,{providers:['aws','azure'],region:'us-gov-east-1',compliance:'fr-h',release:'8.7'});
        assert(await page.evaluate(()=>{try{window.VersionCompassBuildSnapshot();return false;}catch(error){return /environment/.test(error.message);}}));
        entry.selectionRecovery.ambiguousEnvironmentRetained=true;
      }
    }
    const print = page.locator('#print-report, #edition-print').first();
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('theme-cisco')), theme === 'cisco');
    await checkForwarderContrast(page,route,theme,entry,'desktop');
    entry.screen = relative(path.join(directory, 'desktop.png'));
    if (route.id.startsWith('advisor')) {
      entry.advisorFrames = {desktop:await captureAdvisor(page,route,path.join(output,entry.screen))};
    } else await page.screenshot({path:path.join(output,entry.screen)});
    await page.setViewportSize({width:390,height:844});
    // Check the expanded content too, then restore the user's disclosure state.
    const disclosureState = await page.evaluate(() => [...document.querySelectorAll('main details')].filter(d=>!d.closest('#release-report,.edition-report')).map(d=>{const open=d.open;d.open=true;return open;}));
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    const labelFailures=await productLabelFit(page);
    assert.equal(labelFailures.length,0,'Product label escapes padded tile '+id+': '+JSON.stringify(labelFailures));
    entry.productLabels={passed:true,check:'All visible product title/subtitle text fits inside its padded tile; no hidden overflow.'};
    const decisionLabels=await visibleDecisionLabels(page);
    if(decisionLabels.length) {
      assert.deepEqual(decisionLabels,['Hide details'],'Expanded decision summary must expose exactly one state label: '+id);
      entry.decisionSummaryLabel={passed:true,visible:decisionLabels};
      if(route.id==='enterprise') {
        const legacyDecision=await page.addStyleTag({content:'.decision-details>summary .decision-expand-label,.decision-details>summary .decision-collapse-label{display:inline!important}'});
        const before=await visibleDecisionLabels(page);
        await legacyDecision.evaluate(el=>el.remove());
        assert.deepEqual(before,['Expand details','Hide details'],'Legacy decision-label fixture did not reproduce the adjacent-label defect');
        assert.deepEqual(await visibleDecisionLabels(page),['Hide details'],'Decision labels did not recover after legacy fixture');
        entry.decisionSummaryLabel.legacyReplay={outcome:'reproduced',visible:before};
      }
    }
    if(route.id==='enterprise-102-security-notice') {
      entry.productLabels.legacyReplay=await replayLegacyProductLabel(page);
    }
    await checkForwarderContrast(page,route,theme,entry,'narrow');
    const narrow = await checkLayout(page);
    await checkEnterpriseView(page, route);
    if(narrow.scroll > narrow.width + 3 || narrow.overflow.length) {
      const outside = await page.evaluate(()=>[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,classes:el.className,text:el.textContent.slice(0,120),right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width,scroll:el.scrollWidth,client:el.clientWidth,visible:el.checkVisibility({visibilityProperty:true,opacityProperty:true}),overflow:getComputedStyle(el).overflowX})).filter(el=>el.width&&(el.right>document.documentElement.clientWidth+3||el.scroll>el.client+3)).slice(0,80));
      fs.writeFileSync(path.join(directory,'narrow-overflow.json'),JSON.stringify(outside,null,2));
      await page.screenshot({path:path.join(directory,'narrow-overflow.png'),fullPage:true});
      console.error('Overflow elements '+id+': '+JSON.stringify(outside));
    }
    fs.writeFileSync(path.join(directory,'narrow-layout.json'),JSON.stringify(narrow,null,2));
    if (entry.advisorFrames) entry.advisorFrames.narrow = await captureAdvisor(page,route,path.join(directory,'narrow.png'));
    else await page.screenshot({path:path.join(directory,'narrow.png')});
    assert(narrow.scroll <= narrow.width + 3 && !narrow.overflow.length, 'Narrow overflow ' + id + ': ' + JSON.stringify(narrow));
    entry.narrow = {passed:true,viewport:{width:390,height:844},file:relative(path.join(directory,'narrow.png'))};
    await page.evaluate(states=>[...document.querySelectorAll('main details')].filter(d=>!d.closest('#release-report,.edition-report')).forEach((d,i)=>{d.open=states[i];}),disclosureState);
    await page.setViewportSize({width:1440,height:1000});
    if (route.invalid || route.exportsBlocked) {
      assert(await print.isDisabled(), 'Invalid route must block print');
      assert(await page.locator('.header-actions [data-save-snapshot], .header-report-actions [data-save-snapshot], .site-header [data-save-snapshot]').first().isDisabled(), 'Invalid route must block saved HTML');
      entry.exportsBlocked = true;
    } else {
      assert(!await print.isDisabled(), 'Unexpected blocked route: ' + id);
      const baseline = await page.evaluate(() => ({ url: location.href, details: [...document.querySelectorAll('main details')].filter(d=>!d.closest('#release-report,.edition-report')).map(d=>[d.id,d.open]) }));
      const expected = await page.evaluate(() => {
        const html = window.VersionCompassBuildSnapshot(), doc = new DOMParser().parseFromString(html,'text/html');
        doc.querySelectorAll('script,iframe,object,embed,form,button,input,select,link,style,.technical-summary-action,.technical-summary-icon').forEach(el=>el.remove());
        // Tooltip prose is hidden in print; verify the heading and its explicit
        // printable annotation separately instead of demanding both copies.
        const headings = [...doc.querySelectorAll('h1,h2,h3')].map(h => {
          const title = h.cloneNode(true); title.querySelectorAll('.content-change').forEach(el=>el.remove());
          return title.textContent.trim();
        }).filter(Boolean);
        const printAnnotations = [...doc.querySelectorAll('.content-change-print')].map(el=>el.textContent.trim()).filter(Boolean);
        const paginationPairs=[], prep=doc.querySelector('.prep11-report'),advisor=doc.querySelector('.advisor-report');
        const occurrences=new WeakMap(),normalize=value=>value.replace(/\s+/g,'').toLowerCase();
        const pair=(heading,following)=>{
          if(!heading||!following)throw Error('Missing pagination fragment');
          // Bind the DOM occurrence; repeated titles in the source register
          // must never rescue an earlier split heading or citation.
          if(!occurrences.has(heading)) {
            const range=doc.createRange();range.selectNodeContents(doc.body);range.setEndBefore(heading);
            const before=normalize(range.toString()),needle=normalize(heading.textContent);
            if(!needle)throw Error('Empty pagination heading');
            let offset=0,count=1,found;
            while((found=before.indexOf(needle,offset))!==-1){count++;offset=found+needle.length;}
            occurrences.set(heading,count);
          }
          paginationPairs.push({heading:heading.textContent.trim(),following:following.textContent.trim(),headingOccurrence:occurrences.get(heading)});
        };
        let paginationCoverage;
        if(prep) {
          const data=window.VersionCompassPrep11.data(), records=[...prep.querySelectorAll('.prep11-record')], questions=[...prep.querySelectorAll('.prep11-question')], sources=[...prep.querySelectorAll('.prep11-sources li')];
          if(records.length!==data.baseline.length+data.announcements.length+(data.contextUpdates||[]).length||questions.length!==data.questions.length||sources.length!==data.sourceIds.length)throw Error('Prep11 pagination coverage is missing canonical records');
          for(const card of [...records,...questions]) {
            const title=card.querySelector('h3'),label=card.querySelector('.prep11-label');
            if(label)pair(label,title);
            for(const paragraph of card.querySelectorAll('p'))if(paragraph!==label)pair(title,paragraph);
          }
          for(const source of sources) {
            const group=source.querySelector(':scope > .prep11-source-entry');
            if(!group)throw Error('Prep11 citation has no block containment group');
            pair(group.querySelector('strong'),group.querySelector('a'));
            pair(group.querySelector('strong'),group.querySelector('p'));
          }
          const sections=[...prep.querySelectorAll('.report-section')];
          for(const section of sections) {
            const lead=section.querySelector(':scope > .prep11-section-lead'),title=lead?.querySelector('h2');
            if(!title)throw Error('Prep11 section heading has no containment lead');
            const following=[...lead.querySelectorAll('h3,p,li')];
            if(!following.length)throw Error('Prep11 section heading has no following content');
            for(const fragment of following)pair(title,fragment);
          }
          paginationCoverage={records:records.length,questions:questions.length,sources:sources.length,sections:sections.length,pairs:paginationPairs.length};
        }
        let advisorPaginationCoverage;
        if(advisor) {
          const leads=[...advisor.querySelectorAll('.advisor-section-lead')],briefs=[...advisor.querySelectorAll('.advisor-brief-section')],sources=[...advisor.querySelectorAll('.advisor-source-list li')];
          if(leads.length!==4)throw Error('Advisor report lost a section containment lead');
          for(const lead of leads) {
            const title=lead.querySelector('h2');
            for(const fragment of lead.querySelectorAll('p,li'))pair(title,fragment);
          }
          for(const brief of briefs) {
            const title=brief.querySelector('h3'),first=brief.querySelector('p,li strong');
            pair(title,first);
            const table=brief.querySelector('table');
            if(table){
              const label=brief.querySelector('.advisor-table-caption');
              if(!label||doc.getElementById(table.getAttribute('aria-labelledby'))!==label)throw Error('Advisor printed table lost its accessible label');
              pair(title,label);pair(title,table.querySelector('tbody th'));
            }
          }
          for(const item of advisor.querySelectorAll('.advisor-result li')) {
            const title=item.querySelector('strong,h4');
            if(title)for(const paragraph of item.querySelectorAll('p'))pair(title,paragraph);
          }
          for(const source of sources) {
            const group=source.querySelector(':scope > .advisor-source-entry');
            if(!group)throw Error('Advisor source lost block containment');
            const title=group.querySelector('h3');pair(title,group.querySelector('a'));
            for(const paragraph of group.querySelectorAll('p'))pair(title,paragraph);
          }
          advisorPaginationCoverage={sections:leads.length,briefs:briefs.length,sources:sources.length,pairs:paginationPairs.length};
        }
        return { html, text: doc.body.textContent, headings, printAnnotations, revision: window.VersionCompassRevision.id,
          ...(prep?{paginationPairs,paginationKind:'prep11-containment',paginationCoverage}:{}),
          ...(advisor?{paginationPairs,paginationKind:'advisor-containment',advisorPaginationCoverage}:{}) };
      });
      if(cloudPatch){
        const {build,claimDate}=cloudPatch;
        for(const text of ['Cloud '+build+' maintenance patch','selected-stack rollout','preliminary'])
          assert(normalize(expected.text).includes(text),'Missing scoped Cloud maintenance export evidence');
        expected.requiredText=['Claim last verified: '+claimDate];
        if(cloudPatch.details) expected.requiredText.push(...cloudPatch.details,'customer-managed Enterprise or Forwarder package applicability remain unestablished');
        if(build==='10.4.2604.18') expected.requiredText.push('SPL-314840','SPL-316497','SPL-316559','customer-managed Enterprise or Forwarder package applicability unestablished');
      }
      if(israelRoute) {
        expected.requiredText=['Israel (Tel Aviv)',israelText];
        if(israelMatched) expected.requiredText.push('Victoria Experience > AWS > Middle East (Israel)','AWS Israel addition for relevant Cloud 10.7 versions','Service endpoints > Israel (Tel Aviv) and il-central-1');
      }
      if(route.id==='cloud-107-fedramp-high') {
        for(const qualification of ['Cloud 10.7 Service Details lists Edge Processor for FedRAMP High','Cloud 10.7 Service Details lists Ingest Processor for FedRAMP High','The 10.6 table lists Moderate only','Essentials tier']) assert(normalize(expected.text).includes(qualification), 'High processor qualification missing: '+qualification);
        const s3 = [
          'The 10.7 regional service table also excludes High and DoD IL5 in both AWS GovCloud regions.',
          'The April 8 change log adds High and DoD IL5 in both AWS GovCloud regions for relevant 10.3 versions.'
        ];
        for (const claim of s3) assert(normalize(expected.text).includes(claim), 'Missing versioned S3 conflict: '+claim);
        expected.requiredText = (expected.requiredText || []).concat(s3, [
          'Splunk’s 10.6 compatibility matrix lists FedRAMP High as unsupported on Victoria.',
          'The compliance guidance on the same page includes Victoria.'
        ]);
      }
      if(marketplaceRecord) expected.requiredText=[marketplaceScope,'Current named component scope remains unresolved'];
      if(route.id==='observability-agent-gcp') {
        expected.requiredText=['The Database Monitoring row lists us2 and says None for Google Cloud regions.','The realm table maps us2 to Google Cloud Oregon.'];
        for(const phrase of expected.requiredText) assert(normalize(expected.text).includes(phrase),'Missing Database Monitoring regional conflict: '+phrase);
      }
      if(route.id==='soar-cloud-fedramp-moderate') {
        for(const qualification of ['November 6 Moderate Marketplace list named SOAR','Certified Services displayed N/A',marketplaceScope,'native-data migration limits']) assert(normalize(expected.text).includes(qualification), 'Moderate SOAR qualification missing: '+qualification);
      }
      if(route.id==='soar-cloud-88') {
        for(const qualification of ['SOAR Export 8.8.0 functionality-tested combinations','CIM 8.5.0-1681','for upgrade listing purposes']) assert(normalize(expected.text).includes(qualification), 'SOAR Export qualification missing: '+qualification);
      }
      if(['soar','soar-cloud','soar-legacy-cloud'].includes(route.id)){
        for(const qualification of ['Automation Broker 8.7.0.245 distribution','October 9, 2026 through Docker Hub only','no tested compatibility matrix or security remediation claim']) assert(normalize(expected.text).includes(qualification), 'SOAR Broker qualification missing: '+qualification);
      }
      if(route.id==='forwarder-windows-2012-r2') assert(normalize(expected.text).includes('The Splunk 10.6 Windows package matrix omits Windows Server 2012 R2.'),'Windows target-package qualification missing from export');
      if (route.id === 'editions' || route.id === 'ai-es-premier-triage-note') {
        assert(normalize(expected.text).includes('the Response agent cannot rerun or process findings added after it has already processed the investigation'), 'The exact ES 8.8 Response limitation is missing from export');
      }
      if(route.id==='editions'){
        expected.requiredText=qualifiedEditions ? [...setup.required] : ['standalone agentic SOC setup link returned 404 on November 17','publisher-indexed text'];
        if (currentEs88Editions) expected.requiredText.push('Exposure Analytics in Essentials and Premier','Entity actions automate configured follow-up');
        for(const phrase of expected.requiredText) assert(normalize(expected.text).includes(phrase),'Missing ES Editions report text: '+phrase);
        for(const text of ['Which TAXII protocol versions are supported?','The duplicate version leaves the current exact protocol list uncertain.','TIM Cloud TAXII2 sources','same page names TAXII 1.0 and 1.1'])assert(normalize(expected.text).includes(text),'Missing scoped TAXII report evidence');
        expected.paginationPairs=[{heading:'Which TAXII protocol versions are supported?',following:'Decision affected: Native TAXII feed protocol versions',headingOccurrence:1}];
      }
      if (['uf-security-notice', 'hf-hybrid'].includes(route.id)) {
        expected.requiredText=['SVD-2026-1101','10.6.1, 10.4.5, 10.2.9, 10.0.12 and 9.4.17','CVE-level applicability, component exposure, and receiver compatibility require separate evidence.'];
        if(route.id==='uf-security-notice')expected.requiredText.push('Enterprise 10.4.6 (build 9074c80013a8)','Enterprise 10.4.4 remains the October 21 advisory-specific fixed floor.');
        const notice = page.locator('.forwarder-actions').getByText('November 18 advisory advance notice', {exact:false}).first();
        assert(await notice.isVisible(), 'Missing advance notice on the selected Forwarder page');
      }
      if(route.id==='hf-hybrid') assert(normalize(expected.text).includes('disabling it may break scheduled dashboard exports'),'Heavy Forwarder mitigation qualification missing');
      if(esMaintenanceRoute(route)) {
        const managed = new URLSearchParams(route.query).get('platform') === 'cloud';
        expected.requiredText=['ES 8.8 Mission Control migration window','On a self-managed search head, if Platform 10.6 or later is already installed','on-premises search-head upgrade guide','Splunk coordinates managed Cloud upgrades.',
          ...(managed ? ['does not predict a managed Cloud maintenance window','retention requirements with Splunk Support']
            : ['five additional minutes per GB','after ES 8.8, the guide says this migration runs in the background','at least 24 hours before the upgrade','reduce the mc_incidents collection size'])];
        if (managed) assert.doesNotMatch(normalize(expected.text), esSelfManagedOnly);
        for(const phrase of expected.requiredText) assert(normalize(expected.text).includes(phrase),'Missing ES upgrade timing qualification: '+phrase);
      }
      if (exposureUpgrade) {
        (expected.requiredText ??= []).push('Exposure Analytics for assets and users','Entity profile rules and Entity actions');
      }
      if(route.id==='enterprise') expected.requiredText=['Splunk lists Enterprise 10.4.6 (build 9074c80013a8) in its download catalog as checked December 8, 2026.','Version 10.4.4 remains the October 21 advisory-specific floor.'];
      if(route.id==='enterprise') expected.paginationPairs=[{heading:'Recommended action',following:'Match the exact package identifier to its release'}];
      if(route.id==='observability-october') expected.paginationPairs=[
        {heading:'Kubernetes persistent-volume metric defaults',following:'Chart 0.162.1 does not explicitly enable these five metrics'},
        {heading:'Kubernetes histogram bucket merging',following:'Earlier chart pipelines do not add transform/limit_histogram_buckets'}
      ];
      const tlsGuideSelector = 'a[href$="/configure-tls-protocol-version-support-for-secure-connections-between-splunk-platform-instances"]';
      if(route.id==='hf-inherited-runtime') {
        expected.paginationPairs=[{heading:'Embedded Node.js runtime · 10.2',following:'Apps that assume Node.js is supplied by the platform will no longer run.'}];
        expected.requiredText=['The versioned 10.6 TLS configuration guide still documents the earlier switch.','Validate TLS 1.2 or 1.3','Configuration guide'];
        assert.equal(await page.locator('.forwarder-technical '+tlsGuideSelector).count(),1);
      }
      if(route.id==='soar-cloud-86-export-fips') expected.paginationPairs=[{heading:'Requirements and integrations',following:'Automation runtime'}];
      if (route.sourceReadback) {
        (expected.requiredText ??= []).push(...route.sourceReadback.phrases);
        expected.readerSourceUrls = qualifiedEditions ? [...new Set([...route.sourceReadback.urls,...setup.sources])] : route.sourceReadback.urls;
        for (const phrase of route.sourceReadback.phrases) {
          assert(normalize(expected.text).includes(normalize(phrase)), 'Rendered report missing ' + phrase);
        }
      }
      if (routeProofs.length) {
        (expected.requiredText ??= []).push(...routeProofs.map(proof => proof.reportAnswer || proof.answer));
        expected.readerSourceUrls = [...new Set([...(expected.readerSourceUrls || []), ...citations.map(proof => proof.sourceUrl)])];
        entry.readerChecks = routeProofs.map(({capabilityId, proofId, receipt, checkedAt}) => ({capabilityId, proofId, receipt, checkedAt}));
      }
      requireEnterprisePdf(route, expected);
      const printTabs = await keyboardReach(page, print);
      const save = page.locator('.report-toolbar [data-save-snapshot]').first();
      const saveTabs = await keyboardReach(page, save);
      entry.keyboard = { passed: true, printTabs, saveTabs, downloadActivation: 'Enter' };
      const downloadPromise = page.waitForEvent('download');
      await page.keyboard.press('Enter');
      const download = await downloadPromise, htmlFile = path.join(directory, 'report.html');
      assert.equal(await download.failure(), null); await download.saveAs(htmlFile);
      // Independent context, real downloaded bytes, no live assets or API available.
      const offline = await browser.newContext({offline:true,viewport:{width:1440,height:1000}}), reopened = await offline.newPage();
      const requests = []; await offline.route('**/*', r => {
        if (r.request().url().startsWith('file:')) return r.continue();
        requests.push(r.request().url()); return r.abort();
      });
      await reopened.goto(pathToFileURL(htmlFile).href);
      await checkReaderSurface(reopened, citations, true);
      await checkEnterpriseView(reopened, route, true);
      await checkAdvisorSaved(reopened,advisorPause);
      const reopenedText = normalize(await reopened.locator('body').textContent());
      rejectWithdrawn(reopenedText,routeProofs);
      if (esMaintenanceRoute(route) && new URLSearchParams(route.query).get('platform') === 'cloud') assert.doesNotMatch(reopenedText, esSelfManagedOnly);
      if (route.sourceReadback) {
        const links = await reopened.locator('a[href]').evaluateAll(anchors => anchors.map(anchor => anchor.href));
        if(qualifiedEditions)qualified.editionsCheck(reopenedText,links);
        for (const url of route.sourceReadback.urls) assert(links.includes(url), 'Downloaded report missing ' + url);
      }
      entry.snapshotComparison=await checkSnapshot(page,reopened,expected,htmlFile,exact);
      assert.equal(await reopened.locator('script,iframe,object,embed').count(), 0);
      if(route.id==='hf-inherited-runtime') assert.equal(await reopened.locator('.forwarder-technical '+tlsGuideSelector).count(),1);
      const citationFailures=await reopened.evaluate(()=>[...document.querySelectorAll('a[href^="#ai-ref-"]')].filter(a=>a.textContent.trim()==='[0]'||!document.getElementById(a.getAttribute('href').slice(1))).map(a=>({label:a.textContent,href:a.getAttribute('href')})));
      assert.deepEqual(citationFailures,[], 'Downloaded AI report has an unnumbered or missing source target');
      assert.equal(requests.length, 0, 'Offline HTML attempted network requests');
      await reopened.screenshot({path:path.join(directory,'html-reopened.png')});
      entry.html = {file:relative(htmlFile),offlineReopened:true,complete:true,networkRequestsBlocked:true};
      await offline.close();
      fs.writeFileSync(path.join(directory,'expected.json'),JSON.stringify(expected));
      // page.pdf invokes Chromium's native beforeprint/afterprint and the production print CSS.
      const pdf = path.join(directory,'report.pdf');
      await page.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
      const inspected = JSON.parse(execFileSync('python3',['tools/export-verification/inspect-pdf.py',pdf,directory,path.join(directory,'expected.json')],{encoding:'utf8'}));
      checkAdvisorPdf(pdf,advisorPause);
      const printed = fs.readFileSync(path.join(directory,'content.txt'),'utf8');
      rejectWithdrawn(printed,routeProofs);
      if(qualifiedEditions){
        // inspect-pdf.py also requires every readerSourceUrl in actual PDF annotations.
        const links=execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).trim().split(/\r?\n/).map(line=>line.trim().split(/\s+/).at(-1));
        qualified.editionsCheck(printed,links);
      }
      checkEnterprisePdf(route,printed);
      entry.pdf = {...inspected,file:relative(pdf),inspection:relative(path.join(directory,'inspection.json')),pages:inspected.pages.map(p=>({...p,file:relative(p.file)}))};
      if(expected.paginationCoverage)entry.prep11PaginationCoverage={...expected.paginationCoverage,passed:true};
      if(expected.advisorPaginationCoverage)entry.advisorPaginationCoverage={...expected.advisorPaginationCoverage,passed:true};
      if(expected.paginationPairs) {
        // Prep11's negative is a controlled Chromium fragmentation fixture with
        // containment disabled. It is not a new Safari capture or a WebKit pass.
        const prep11=expected.paginationKind==='prep11-containment',advisor=expected.paginationKind==='advisor-containment';
        const legacy=await page.addStyleTag({content:'.soar-view #release-report .soar-target-requirements{display:contents!important;break-inside:auto!important}.forwarders-view #release-report .forwarder-technical{break-inside:auto!important}.forwarders-view #release-report .forwarder-technical h4{break-after:auto!important}.release-report .technical-item-head,.release-report .technical-item h4,.release-report .technical-explanation strong{break-after:auto!important;page-break-after:auto!important}.release-report .technical-explanation p{break-inside:auto!important;page-break-inside:auto!important}'+(prep11?'.prep11-report .prep11-record,.prep11-report .prep11-question,.prep11-report .prep11-sources li{break-inside:auto!important;page-break-inside:auto!important}.prep11-report .prep11-record-lead,.prep11-report .prep11-question-lead,.prep11-report .prep11-source-entry{display:contents!important;break-inside:auto!important;page-break-inside:auto!important}.prep11-report .prep11-label,.prep11-report h3{break-after:auto!important;page-break-after:auto!important}':'')});
        const advisorLegacy=advisor?await page.addStyleTag({content:'.advisor-report .advisor-section-lead,.advisor-report .advisor-source-entry{display:contents!important}.advisor-report .advisor-section-lead,.advisor-report .advisor-brief-section,.advisor-report .advisor-result li,.advisor-report .advisor-source-entry{break-inside:auto!important;page-break-inside:auto!important}.advisor-report .advisor-table-scroll{display:block!important}'}):null;
        const priorPdf=path.join(directory,'pre-repair.pdf');
        await page.pdf({path:priorPdf,format:'A4',printBackground:true,preferCSSPageSize:true});
        let priorText=execFileSync('pdftotext',['-raw',priorPdf,'-'],{encoding:'utf8'});
        let failures=paginationFailures(priorText,expected.paginationPairs);
        let replayMode='prior-css-native-layout';
        if(prep11)replayMode='controlled-no-containment-native-layout';
        if(advisor)replayMode='controlled-no-advisor-containment-native-layout';
        if(!failures.length) {
          // Release-note and source-register growth can move the same card away
          // from a natural page boundary. Keep the negative fixture executable:
          // place the exact following prose on the next native Chromium page,
          // then prove that the normal candidate PDF above keeps the pair intact.
          const pair=expected.paginationPairs[0], escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
          const boundaryPage=await context.newPage();
          await boundaryPage.setContent(`<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font:14px system-ui}h4{margin:0}.following{break-before:page;page-break-before:always}</style><h4>${escape(pair.heading)}</h4><p class="following">${escape(pair.following)}</p>`);
          await boundaryPage.pdf({path:priorPdf,format:'A4',printBackground:true,preferCSSPageSize:true});
          await boundaryPage.close();
          priorText=execFileSync('pdftotext',['-raw',priorPdf,'-'],{encoding:'utf8'});
          failures=paginationFailures(priorText,expected.paginationPairs);
          replayMode='forced-native-page-boundary';
        }
        await legacy.evaluate(el=>el.remove());
        if(advisorLegacy)await advisorLegacy.evaluate(el=>el.remove());
        fs.writeFileSync(path.join(directory,'pre-repair.txt'),priorText);
        assert(failures.length>0,'Pre-repair native PDF did not reproduce the orphan heading: '+id);
        entry.paginationRegression={passed:true,replayMode,
          ...(prep11?{negativeNativePdf:relative(priorPdf),qualification:'Controlled Chromium negative fixture; the retained Safari text is tested separately. Native Safari candidate capture remains unverified.'}:{oldNativePdf:relative(priorPdf)}),
          reproduced:failures,corrected:inspected.pagination};
      }
      const restored = await page.evaluate(() => ({url:location.href,details:[...document.querySelectorAll('main details')].filter(d=>!d.closest('#release-report,.edition-report')).map(d=>[d.id,d.open])}));
      assert.deepEqual(restored,baseline,'Print/export changed the selected report or disclosure state');
      if(route.id==='prep11')entry.prep11Oversized=await verifyPrep11Oversized(page,context,path.join(directory,'oversized'),theme,expected.revision,output);
      if(route.id==='advisor-agent-known')entry.advisorOversized=await verifyAdvisorOversized(page,context,path.join(directory,'oversized'),theme,expected.revision,output);
    }
    assert.equal(errors.length,0,'Browser errors: '+errors.join('; '));
    await observer.confirm();
    assertDelivery(entry,route,reader);
    entry.outcome='passed'; console.log('Export verification passed: '+id);
    } catch (error) {
      entry.transport = observer?.diagnostic();
      entry.error=error.stack; console.error(id+': '+error.stack); process.exitCode=1;
    } finally { observer?.dispose(); await context.close(); }
  }
  receipt.outcome=receipt.cases.every(c=>c.outcome==='passed')?'passed':'failed';
  if (receipt.outcome==='passed' && !hosted) receipt.outcome='local-passed';
} catch (error) { receipt.error = error.stack; console.error(error.stack); process.exitCode=1; }
finally {
  await browser?.close(); server.kill(); fs.writeFileSync(path.join(output,'server.log'),serverLog);
  const collect = dir => fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?collect(path.join(dir,e.name)):[path.join(dir,e.name)]);
  receipt.artifacts=collect(output).filter(f=>!f.endsWith('/evidence.json')).map(file=>({file:relative(file),sha256:hash(fs.readFileSync(file))}));
  receipt.completedAt=new Date().toISOString(); fs.writeFileSync(path.join(output,'evidence.json'),JSON.stringify(receipt,null,2)+'\n');
  if (receipt.outcome!=='failed') {
    if (verification) require('../../scripts/export-evidence.cjs').verifyFollowup(output);
    else if (hosted) verify(output); else {
      verifyLocal(output);
      if(diagnostic)require('../../scripts/lib/milestone-b-cloud.cjs').frames(receipt,output);
    }
    console.log('Verified '+receipt.cases.length+' rendered export cases ('+(hosted?'CI':diagnostic?'local diagnostic only':'local only')+'): '+receipt.target.fingerprint);
  }
}
