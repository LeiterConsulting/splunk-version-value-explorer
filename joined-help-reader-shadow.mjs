import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {checkReaderSurface} from './tools/export-verification/reader-checks.mjs';
const req=createRequire(import.meta.url);
const {chromium}=req('./tools/export-verification/node_modules/playwright');
const {proofs}=req('./scripts/lib/reader-review.cjs').inventory(process.cwd());
const roster=JSON.parse(fs.readFileSync('tools/export-verification/routes.json'));
const scopeIds=['prep11.discovery','prep11.context-versioning','es-editions.licensing'];
const trialText='The 8.8 licensing guide documents 30-day Essentials and 90-day Premier trials.';
const canonical=proofs.filter(p=>scopeIds.includes(p.capabilityId));
assert.equal(canonical.length,3);
const srcJSON=JSON.parse(fs.readFileSync('scoped-proof/sources.json')), sources=new Map(srcJSON.rows.map(x=>[x.id,x]));
const identity=[process.env.GITHUB_SHA,process.env.GITHUB_RUN_ID,process.env.GITHUB_RUN_ATTEMPT];
assert.deepEqual(srcJSON.identity,identity);
const observedAt=()=>new Date().toISOString();
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const s of sources.values())if(s.http===200) {
  assert(s.at>=srcJSON.startedAt && s.at<=srcJSON.finishedAt);
  assert.equal(hash(fs.readFileSync('scoped-proof/source-'+s.id+'.html')),s.sha256);
}
const prereq={
  'prep11.discovery':['enterprise','announcement'],
  'prep11.context-versioning':['announcement'],
  'es-editions.licensing':['pricing','licensing','editions'],
};
const norm=t=>t.replace(/\s+/g,' ').trim();
const browser=await chromium.launch();
const result={identity,startedAt:srcJSON.startedAt,finishedAt:null,scope:'targeted-shadow',reviewCredit:0,qualifiesCycle:false,publicationAllowed:false,rows:[]};
try {
for(const routeId of ['prep11','editions']){
 const route=roster.find(x=>x.id===routeId);
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});
 await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const off=await browser.newContext({offline:true});
 const outside=[]; await off.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():(outside.push(r.request().url()),r.abort()));
 let failure=null, screen,offline,page,raw,links,html,pdf;
 try {
  page=await context.newPage();await page.goto('http://127.0.0.1:4637/?'+route.query,{timeout:15000});
  await page.waitForFunction(()=>window.VersionCompassContent?.status!=='loading'&&typeof window.VersionCompassBuildSnapshot==='function',{},{timeout:12000});
  screen=true; const download=page.waitForEvent('download',{timeout:12000});
  await page.locator('.report-toolbar [data-save-snapshot]').first().click({timeout:10000});
  html='scoped-proof/'+routeId+'.html';pdf='scoped-proof/'+routeId+'.pdf';
  await (await download).saveAs(html);
  offline=await off.newPage();await offline.goto(pathToFileURL(process.cwd()+'/'+html).href,{timeout:12000});
  if(routeId==='prep11'){const section=page.locator('#prep11-update-list'); await section.waitFor({state:'attached',timeout:8000});}
  await page.pdf({path:pdf,format:'A4',printBackground:true,preferCSSPageSize:true});
  raw=norm(execFileSync('pdftotext',['-raw',pdf,'-'],{encoding:'utf8'}));
  links=execFileSync('pdfinfo',['-url',pdf],{encoding:'utf8'}).split(/\r?\n/);
  assert.deepEqual(outside,[]);
 } catch(e){failure=String(e.message).slice(0,250)}
 for(const proof of canonical.filter(p=>p.routeId===routeId)){
   const id=proof.capabilityId, expected=prereq[id], sourceNotes=expected.map(x=>({id:x,http:sources.get(x)?.http??null,matched:sources.get(x)?.matched===true}));
   const row={id,routeId,at:observedAt(),sourceNotes,screen:false,offline:false,pdf:false,fullSectionReview:false,negative:false};
   if (failure) row.failure=failure;
   else for(const stage of ['screen','offline','pdf','negative']){
    try {
      const trial = id==='es-editions.licensing'?{...proof,answer:trialText,reportAnswer:trialText}:null;
      if(stage==='screen') await checkReaderSurface(page,trial?[proof,trial]:[proof],false);
      if(stage==='offline') await checkReaderSurface(offline,trial?[proof,trial]:[proof],true);
      if(stage==='pdf'){
        assert(raw.includes(norm(proof.reportAnswer||proof.answer)),'missing PDF claim');
        if(trial) assert(raw.includes(trialText),'missing correctly associated trial terms in PDF');
        assert(links.some(l=>l.endsWith(' '+proof.sourceUrl)),'missing PDF citation');
      }
      if(stage==='negative'){
        const overclaim={...proof,answer:'Splunk Enterprise 11.0 is supported on all existing deployments with no migration prerequisites.',reportAnswer:null};
        await assert.rejects(()=>checkReaderSurface(offline,[overclaim],true),/missing visible answer/);
        if(trial) await assert.rejects(()=>checkReaderSurface(offline,[{...trial,reportAnswer:'90-day Essentials and 30-day Premier trials'}],true),/missing visible answer/);
      }
      row[stage]=true;
    }catch(e){(row.failures??={})[stage]=String(e.message).slice(0,240)}
   }
   row.sourceAndReader=sourceNotes.every(s=>s.http===200&&s.matched)&&row.screen&&row.offline&&row.pdf&&row.negative;
   if(html && fs.existsSync(html) && pdf && fs.existsSync(pdf)) row.readerDigests={[html]:hash(fs.readFileSync(html)),[pdf]:hash(fs.readFileSync(pdf))};
   result.rows.push(row); console.log(JSON.stringify(row));
 }
 await off.close(); await context.close();
 }
}finally{await browser.close()}
result.finishedAt=observedAt();
fs.writeFileSync('scoped-proof/result.json',JSON.stringify(result,null,2)+'\n');
assert.equal(result.rows.length,3);
