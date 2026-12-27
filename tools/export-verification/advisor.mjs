import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {checkAdvisorScreen,advisorModelControls} from './advisor-scoped.mjs';
import fixtureAsOf from './advisor-fixture-date.cjs';
const advisorFixtures=JSON.parse(fs.readFileSync(new URL('./advisor-fixtures.json',import.meta.url),'utf8'));

// Fixture time exercises assessed briefs without extending production review dates.
export function setAdvisorFixtureTime(page){
  return page.clock.setFixedTime(new Date(fixtureAsOf));
}

export async function configureAdvisorRoute(page,route,{allowOverduePause=false,verifyScopedPause=false}={}){
  if(!route.id.startsWith('advisor')||route.invalid||route.exportsBlocked)return;
  const fixture=advisorFixtures.cases[route.id];
  assert(fixture,'Missing Advisor export fixture: '+route.id);
  for(const [field,value]of Object.entries(fixture.input)){const control=page.locator('#advisor-'+field);if((await control.evaluate(el=>el.tagName))==='SELECT')await control.selectOption(value);else await control.fill(value);}
  if(fixture.evidenceChanged)await page.locator('#advisor-build').waitFor();
  if(fixture.evidenceChanged)await page.evaluate(()=>{window.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(row=>row.id==='ai-itsi-subagent').requirements[0]='UNASSESSED_CI_CHANGE_DO_NOT_PUBLISH';});
  await page.locator('#advisor-build').click();
  const observed=await page.locator('#advisor-result .advisor-result').getAttribute('data-outcome');
  const goal=new URLSearchParams(route.query).get('goal');
  if(verifyScopedPause){
    assert.equal(observed,'needs_review');
    assert.equal(!!fixture.evidenceChanged,route.id==='advisor-evidence-changed');
    return checkAdvisorScreen(page,goal,fixture.evidenceChanged?'changed':'source-hold',fixture.input);
  }
  if(allowOverduePause && observed==='needs_review' && fixture.outcome!=='needs_review'){
    const {status,due,day}=await page.evaluate(goal=>window.VersionCompassAdvisor.review(goal),goal);
    assert.equal(status,'overdue');assert(due&&due<day);
    return 'needs_review';
  }
  assert.equal(observed,fixture.outcome);
  return 'active';
}

export async function verifyAdvisor(browser,output,base='http://127.0.0.1:4173'){
  fs.mkdirSync(output,{recursive:true});const receipt={outcome:'passed',fixtureAsOf,modelControls:advisorModelControls(advisorFixtures.cases),cases:[]};
  for(const theme of ['default','cisco'])for(const width of [390,768,1220]){
    const id=theme+'-'+width,context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],requests=[];
    page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push({url:request.url(),navigation:request.isNavigationRequest()}));
    if(base.includes('127.0.0.1'))await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__advisorCopiedLink=text;}}});});
    const themed=route=>base+route+(theme==='cisco'?(route.includes('?')?'&':'?')+'theme=cisco':'');
    const result=()=>page.locator('#advisor-result .advisor-result');
    async function choose(goal){await page.locator('[data-advisor-goal="'+goal+'"]').click();}
    async function build(){await page.locator('#advisor-build').click();await result().waitFor();}
    async function fit(){const bounds=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert(bounds.scroll<=bounds.width+2,'Page overflow: '+JSON.stringify(bounds));}
    try{
      await setAdvisorFixtureTime(page);
      await page.goto(themed('/'));await page.locator('.report-toolbar').waitFor();
      if(width<=760)await page.locator('.global-menu-toggle').click();
      await page.locator('[data-destination="advisor"]').click();await page.locator('#advisor-decisions').waitFor();await page.locator('.report-toolbar').waitFor();
      assert.equal(await page.locator('[data-advisor-goal]').count(),3);
      assert.equal(await result().count(),0);assert(await page.locator('#print-report').isDisabled());assert(await page.locator('[data-save-snapshot]').isDisabled());
      assert.match(await page.locator('#advisor-brief-status').innerText(),/Choose a covered decision/);
      await fit();await page.screenshot({path:path.join(output,id+'-landing.png'),fullPage:true});
      const first=page.locator('[data-advisor-goal="agent-mode"]');await first.focus();await page.keyboard.press('Enter');
      assert.equal(await first.getAttribute('aria-pressed'),'true');
      for(const [field,value]of [['deployment','enterprise'],['compliance','commercial']])await page.locator('#advisor-'+field).selectOption(value);
      await page.locator('#advisor-platformVersion').fill('9.4');await build();
      const agent=await checkAdvisorScreen(page,'agent-mode','source-hold',{platformVersion:'9.4'});
      await page.locator('#copy-link').click();const copied=await page.evaluate(()=>window.__advisorCopiedLink);assert.equal(new URL(copied).searchParams.get('platformVersion'),null);assert.equal(new URL(copied).searchParams.get('goal'),'agent-mode');assert(!copied.includes('9.4'));
      await page.locator('#advisor-save').click();assert.match(await page.locator('#advisor-profile-status').innerText(),/saved/);
      const downloadPromise=page.waitForEvent('download');await page.locator('[data-save-snapshot]').click();const download=await downloadPromise;await download.saveAs(path.join(output,id+'-brief.html'));
      const html=fs.readFileSync(path.join(output,id+'-brief.html'),'utf8');assert(html.includes('9.4')&&html.includes('Self-reported context')&&html.replace(/<[^>]*>/g,'').includes('Source checked '+await page.evaluate(()=>window.VersionCompassAIAvailability.source('aiSaiaCloudConnected240').checked)));assert(!/<script\b/i.test(html));
      await page.screenshot({path:path.join(output,id+'-gap.png')});
      await page.locator('#advisor-platformVersion').fill('10.4');assert(await page.locator('#print-report').isDisabled());assert(await page.locator('[data-save-snapshot]').isDisabled());assert.equal(await result().count(),0);
      await choose('itsi-versions');assert.equal(await page.locator('#advisor-context-fields input').count(),3);assert.equal(await page.locator('#advisor-region').count(),0);
      for(const [field,value]of [['itsiVersion','5.0.0'],['saiaVersion','2.2.0'],['mcpVersion','1.2.1']])await page.locator('#advisor-'+field).fill(value);
      await build();const itsi=await checkAdvisorScreen(page,'itsi-versions');
      await choose('soc-workflow');for(const [field,value]of [['deployment','cloud'],['compliance','commercial'],['edition','premier']])await page.locator('#advisor-'+field).selectOption(value);
      await page.locator('#advisor-platformVersion').fill('10.4');await page.locator('#advisor-esVersion').fill('8.8');await page.locator('#advisor-access').selectOption('yes');await build();
      const soc=await checkAdvisorScreen(page,'soc-workflow');
      await page.locator('.report-navigator button[data-target="advisor-results"]').click();
      const offset=await page.evaluate(()=>({top:document.getElementById('advisor-results').getBoundingClientRect().top,edge:document.querySelector('.report-navigator').getBoundingClientRect().bottom}));assert(offset.top>=offset.edge-2,'Brief hidden under sticky chrome');
      await fit();await page.screenshot({path:path.join(output,id+'-conflict.png'),fullPage:true});
      await page.goBack();assert.equal(new URL(page.url()).searchParams.get('goal'),'itsi-versions');assert.equal(await result().count(),0);await page.goForward();assert.equal(new URL(page.url()).searchParams.get('goal'),'soc-workflow');
      await page.locator('#advisor-load').click();assert.equal(await page.locator('#advisor-platformVersion').inputValue(),'9.4');assert.equal(await result().count(),0);
      await build();await checkAdvisorScreen(page,'agent-mode','source-hold',{platformVersion:'9.4'});
      // A held brief must not offer or initiate a handoff. Navigate independently
      // to check the receiving guide without pretending one was performed.
      const requestStart=requests.length;
      await page.goto(themed('/?product=platform&platform=enterprise'));await page.locator('.report-toolbar').waitFor();
      const handoffRequest=requests.slice(requestStart).find(row=>row.navigation);assert(handoffRequest);assert.equal(new URL(handoffRequest.url).searchParams.get('from'),null);assert.equal(new URL(handoffRequest.url).searchParams.get('to'),null);assert.equal(new URL(handoffRequest.url).searchParams.get('platformVersion'),null);
      assert.equal(await page.locator('.advisor-guide-context').count(),0);
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('versioncompass-advisor-handoff-v1')),null);
      await page.reload();assert.equal(await page.locator('.advisor-guide-context').count(),0);
      if(width===390){
        await page.evaluate(()=>{const now=Date.now();sessionStorage.setItem('versioncompass-advisor-handoff-v1',JSON.stringify({schemaVersion:1,goal:'agent-mode',reportedVersion:['9.4'],releaseLine:'9.4',documentedMinimum:'10.1.x+',createdAt:new Date(now).toISOString(),expiresAt:new Date(now+600000).toISOString()}));});await page.reload();await page.locator('.report-toolbar').waitFor();assert.equal(await page.locator('.advisor-guide-context').count(),0);
        await page.evaluate(()=>{const now=Date.now();sessionStorage.setItem('versioncompass-advisor-handoff-v1',JSON.stringify({schemaVersion:1,goal:'agent-mode',reportedVersion:'9.4',releaseLine:'9.4',documentedMinimum:'10.1.x+',createdAt:new Date(now-601000).toISOString(),expiresAt:new Date(now-1000).toISOString()}));});await page.reload();await page.locator('.report-toolbar').waitFor();assert.equal(await page.locator('.advisor-guide-context').count(),0);
      }
      for(const goal of ['itsi-assistant','ingest-pressure','stay']){await page.goto(themed('/?view=advisor&goal='+goal));await page.locator('#advisor-legacy').waitFor();assert.equal(await result().count(),0);assert(await page.locator('#print-report').isDisabled());}
      if(width===390){await page.evaluate(()=>localStorage.setItem('versioncompass-advisor-profile-v1',JSON.stringify({schemaVersion:1,profile:{goal:'itsi-assistant',itsiVersion:'5.0',saiaVersion:'2.2',mcpVersion:'1.2.1'}})));await page.goto(themed('/?view=advisor'));await page.locator('.advisor-resume').click();await page.locator('#advisor-legacy').waitFor();assert.equal(await result().count(),0);await page.locator('[data-advisor-replacement]').click();await build();await checkAdvisorScreen(page,'itsi-versions','source-hold',{itsiVersion:'5.0',saiaVersion:'2.2',mcpVersion:'1.2.1'});}
      await page.goto(themed('/?view=advisor&goal=itsi-versions'));await page.locator('#advisor-build').waitFor();
      const reviewDue=await page.evaluate(()=>window.VersionCompassAdvisor.review('itsi-versions').due);
      assert.match(reviewDue,/^\d{4}-\d{2}-\d{2}$/);
      await page.clock.setFixedTime(new Date(Date.parse(reviewDue+'T12:00:00Z')+86400000));
      await build();
      assert.equal(await result().getAttribute('data-outcome'),'needs_review');
      assert.match(await result().innerText(),/recorded evidence is overdue/);
      const overdue=await checkAdvisorScreen(page,'itsi-versions','overdue');
      await setAdvisorFixtureTime(page);
      await page.evaluate(()=>{window.SPLUNK_DATA.guidance.aiAvailability.capabilities.find(row=>row.id==='ai-itsi-subagent').requirements[0]='UNASSESSED_BROWSER_CHANGE';});
      await build();
      assert.equal(await result().getAttribute('data-outcome'),'needs_review');
      assert(!(await result().innerText()).includes('UNASSESSED_BROWSER_CHANGE'));
      const changed=await checkAdvisorScreen(page,'itsi-versions','changed');
      await page.locator('#advisor-clear').click();assert.equal(await page.evaluate(()=>localStorage.getItem('versioncompass-advisor-profile-v1')),null);
      assert(!requests.some(row=>/[?&](?:platformVersion|itsiVersion|saiaVersion|mcpVersion|cloudConnectVersion|profile)=/.test(row.url)),'Private context appeared in a request URL');assert.deepEqual(errors,[]);
      receipt.cases.push({id,passed:true,invitation:true,keyboard:true,privacy:true,handoffBlocked:true,scopedPauses:[agent,itsi,soc,overdue,changed].map(p=>p.receipt),handoffMalformedExpired:width===390,legacyProfileMigration:width===390,localProfiles:true,history:true,legacy:true,snapshot:true,conflictHeld:true,evidenceChangeFailClosed:true,overdueEvidenceFailClosed:true,stickyOffsets:true});
    }catch(error){await page.screenshot({path:path.join(output,id+'-failure.png'),fullPage:true});console.error(JSON.stringify({id,url:page.url(),errors}));throw error;}finally{await context.close();}
  }
  fs.writeFileSync(path.join(output,'advisor.json'),JSON.stringify(receipt,null,2)+'\n');return receipt;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const browser=await chromium.launch();try{console.log(JSON.stringify(await verifyAdvisor(browser,path.resolve(process.argv[3]||'advisor-artifacts'),process.argv[2])));}finally{await browser.close();}}
