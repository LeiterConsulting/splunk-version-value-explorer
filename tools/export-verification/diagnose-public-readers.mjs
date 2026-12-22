// Operator diagnostic only. A separate, clean input checkout supplies reviewed
// expectations. Never emit a release binding or an owner execution receipt.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {checkReaderReport,gotoReaderPage} from './reader-report.mjs';
import {checkOverduePublicReport} from './public-overdue-reader.mjs';
import {requireReaderPublication} from './reader-publication.mjs';
const require=createRequire(import.meta.url);
const {inventory,dayOf}=require('../../scripts/lib/reader-review.cjs');
const {publicReaderDeferrals}=require('../../scripts/lib/public-reader-deferrals.cjs');
const {apex}=require('../../scripts/lib/public-host-evidence.cjs');
const stamp=()=>new Date().toISOString();
const hash=b=>createHash('sha256').update(b).digest('hex');

function source(root,sha) {
  assert(/^[0-9a-f]{40}$/.test(sha),'Full independent Git input required');
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1'},maxBuffer:32*1024*1024});
  assert.equal(git('rev-parse','HEAD').trim(),sha);
  assert.equal(git('status','--porcelain').trim(),'','Clean source checkout required');
  const readBytes=file=>Buffer.from(git('show',sha+':'+file),'utf8');
  const list=dir=>git('ls-tree','--name-only','-z',sha+':'+dir).split('\0').filter(Boolean);
  const inputs={readBytes,list};
  const selected=inventory(root,inputs);
  const at=stamp();
  const plans=publicReaderDeferrals(selected,at,inputs);
  const manifest=JSON.parse(readBytes('content/publication.json'));
  const routes=JSON.parse(readBytes('tools/export-verification/routes.json'));
  const expected=[...new Set(selected.proofs.map(x=>x.routeId))];
  assert(expected.length && selected.sections.length);
  const code=expected.map(id=>{
    const route=routes.find(r=>r.id===id);
    const proofs=selected.proofs.filter(x=>x.routeId===id);
    assert(route && proofs.length && !proofs.some(p=>p.pause));
    return {route,proofs,plan:plans.get(id)};
  });
  return {sha,at,selected,code,manifest,probeFiles:['content-revision.js','maintenance-status.js'].map(name=>({name,hash:hash(readBytes('dist/'+name))}))};
}
export function classify(code,host,manifest) {
  const checks=host.checks;
  const bad=()=>({state:'unverified',affirmative:0,paused:0});
  if (host.reobservations?.some(x=>x.recovered!==true) || !code.length || !host.about || !host.stable || host.issues.length || checks.length!==code.length) return bad();
  let paused=0;
  const bound=p=>p?.delivery==='bundled' && p.revision===manifest.revision && p.engineRevision===manifest.engineRevision;
  if (!bound(host.about)) return bad();
  for(const {route,plan} of code){
    const matches=checks.filter(c=>c.routeId===route.id);
    if(matches.length!==1) return bad();
    const [c]=matches;
    if(!bound(c.readerPublication)||![c.htmlSha256,c.pdfSha256].every(x=>/^[a-f0-9]{64}$/.test(x)) ||
      c.screen!=='passed'||c.offlineHtml!=='passed'||c.pdf!=='passed')return bad();
    if(plan){
      if(c.status!=='deferred'||c.scopeOutcome!=='overdue-deferral'||c.sourceReviewCredit!==false||
        JSON.stringify(c.deferral)!==JSON.stringify(plan.deferral))return bad();
      paused++;
    } else if(c.status!=='passed'||c.scopeOutcome!==undefined||c.sourceReviewCredit!==undefined) return bad();
  }
  return {state:paused?'displayed-with-deferrals':'displayed',affirmative:code.length-paused,paused};
}
// Never replay a failed assertion, redirect, blocked response, publication
// failure or cleanup failure. Only an initial navigation timeout can be
// re-observed in a fresh context. Keep the unsuccessful observation visible.
export async function observeNavigation(host,id,bind,read,delay=()=>new Promise(done=>setTimeout(done,1500))) {
  try { return await read(); }
  catch(e) {
    const d=e.diagnostic;
    if (d?.stage!=='browser-navigation'||d.code!=='BROWSER_TIMEOUT'||d.scope!=='route'||
      e.cleanupFailures || host.reobservations.length>=2 || host.reobservations.some(x=>x.id===id)) throw e;
    const record={id,observed:stamp(),stage:d.stage,code:d.code,recovered:false};
    host.reobservations.push(record);
    await delay();
    await bind();
    const proof=await read();
    record.recovered=true;
    record.completed=stamp();
    return proof;
  }
}
async function main([root,sha,...extra]) {
  assert(root && sha && !extra.length,'Usage: diagnose-public-readers.mjs CLEAN_SOURCE EXPECTED_SHA');
  const {at,selected,code,manifest,probeFiles}=source(path.resolve(root),sha);
  const report={type:'public-reader-diagnostic',publicationTarget:apex,hostingChecks:'out-of-scope',input:sha,started:at,ownerDate:selected.date,diagnosticDay:dayOf(at),
    routeCount:code.length,questions:selected.proofs.length,sections:selected.sections.length,hosts:[],
    reviewCredit:0,releaseBinding:null,publicationAllowed:false,deliveryVerified:false};
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'vc-display-'));
  const browser=await chromium.launch();
  try {
    {
      const origin=apex;
      const host={origin,checks:[],reobservations:[],issues:[],stable:false,observedFiles:[]};
      report.hosts.push(host);
      const get=async file=>{
        const res=await fetch(origin+'/'+file,{redirect:'error',signal:AbortSignal.timeout(15000)});
        assert.equal(res.status,200);
        return Buffer.from(await res.arrayBuffer());
      };
      const bind=async()=>assert.deepEqual(JSON.parse(await get('api/content/manifest')),manifest);
      try{
        await bind();
        for(const file of probeFiles){
          const actual=hash(await get(file.name));
          host.observedFiles.push({...file,actual,matches:actual===file.hash});
        }
        host.about=await observeNavigation(host,'about',bind,async()=>{
          const page=await browser.newPage();
          try{
            await gotoReaderPage(page,origin+'/?view=about');
            const about=await requireReaderPublication(page,manifest);
            const details=page.locator('#daily-section-reviews');
            await details.locator('summary').click();
            assert((await details.locator('summary').innerText()).includes(selected.date),'Review date differs');
            assert.equal(await details.locator('li').count(),selected.sections.length);
            return about;
          }finally{await page.close();}
        });
        for(const {route,proofs,plan} of code){
          let decision={stage:'start'};
          const c={routeId:route.id,expectations:proofs.map(x=>x.proofId),status:'failed'};
          host.checks.push(c);
          try{
            const proof=await observeNavigation(host,route.id,bind,async()=>{
              decision={stage:'start'};
              if(plan) return checkOverduePublicReport(browser,origin,route,plan,directory,manifest);
              try {
                const ok=await checkReaderReport(browser,origin,route,proofs,directory,manifest,decision);
                return {...ok,status:'passed',screen:'passed',offlineHtml:'passed',pdf:'passed'};
              } catch(e){
                if(decision.cleanupFailures) e.cleanupFailures=decision.cleanupFailures;
                throw e;
              }
            });
            Object.assign(c,proof);
          }catch(e){
            c.error={cleanupFailures:e.cleanupFailures,sameOriginFailures:decision.sameOriginFailures,stage:e.diagnostic?.stage||decision.stage,code:e.diagnostic?.code||e.name,message:e.message.slice(0,240)};
            if(e.diagnostic?.scope==='origin') break;
          }
        }
        await bind();
        for(const file of host.observedFiles) assert.equal(hash(await get(file.name)),file.actual,'Public files changed during observation');
        host.stable=dayOf(stamp())===report.diagnosticDay && stamp().slice(0,10)===at.slice(0,10);
      }catch(e){host.issues.push({name:e.name,message:e.message.slice(0,200),detail:e.diagnostic?.code ||e.cause?.code});}
      host.render=classify(code,host,manifest);
      host.sampledFilesMatch=host.observedFiles.length===probeFiles.length&&host.observedFiles.every(x=>x.matches);
      if(host.render.state==='unverified'||!host.sampledFilesMatch)process.exitCode=1;
    }
  }finally{await browser.close();fs.rmSync(directory,{recursive:true,force:true});}
  report.completed=stamp();
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
