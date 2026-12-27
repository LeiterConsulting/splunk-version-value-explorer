import assert from 'node:assert/strict';
import {checkReaderSurface} from './reader-checks.mjs';
const soarReadOnlyRecords = new Map([
 ['soar', 'broker870245'],
 ['soar-cloud', 'broker870245'],
 ['soar-cloud-88', 'export88']
]);
export const soarReadOnlyRecord = route => soarReadOnlyRecords.get(route.id);
export const esMaintenanceRoute = route => ['es-88-controlled-availability-enterprise','es-88-controlled-availability-cloud','es-88-exact-matrix-host'].includes(route.id);

export async function prepareReadOnlyTools(context,route){
 if(!route.id.startsWith('exact-')&&!soarReadOnlyRecord(route)&&!esMaintenanceRoute(route)&&!route.id.startsWith('forwarder-cloud-107')&&!route.id.startsWith('cloud-107-aws-israel')&&!['uf-security-notice','hf-hybrid','forwarder-windows-2012-r2','cloud','cloud-107','cloud-104-patch','cloud-105-patch','es-hybrid-moderate','itsi-fedramp-moderate'].includes(route.id))return;
 await context.addInitScript(()=>{window.__reportTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(tool,options){window.__reportTools[tool.name]=tool;options.signal.addEventListener('abort',()=>delete window.__reportTools[tool.name]);}}});});
}
export async function verifyExact(page,route,theme,afterReload){
 if(!route.id.startsWith('exact-'))return;
 assert(await page.locator('#exact-title').isVisible());
 if(route.invalid){assert(await page.locator('#exact-warning').isVisible());assert(await page.locator('#exact-content').isHidden());assert.equal(await page.locator('.exact-report').count(),0);return;}
 const result=await page.evaluate(()=>{const a=window.VersionCompassExactReleases,d=window.SPLUNK_DATA.guidance,s=a.read(location.search,d.exactReleases).state;return a.compare(d.exactReleases,d.sources,a.input(s));});
 assert.equal(result.path.status,'unknown');assert.equal(result.path.events.length,0);
 const text=await page.locator('#exact-results').innerText();
 for(const r of result.rows){assert(text.includes(r.title));assert(text.includes(r.from.status));assert(text.includes(r.to.status));}
 for(const c of result.to.rows.flatMap(r=>r.claims))for(const source of c.assessment.src){const url=await page.evaluate(id=>window.SPLUNK_DATA.guidance.sources[id].url,source);assert(await page.locator('#exact-results a').filter({hasText:await page.evaluate(id=>window.SPLUNK_DATA.guidance.sources[id].title,source)}).count());assert(await page.locator('#exact-results a[href="'+url+'"]').count());}
 if(route.id==='exact-conflict')assert(text.includes('conflicting'));
 if(route.id==='exact-backport')assert.equal(result.rows.find(r=>r.entity==='CVE-2026-76288').to.status,'fixed');
 if(route.id==='exact-cross-line')assert.equal(result.rows.find(r=>r.entity==='CVE-2026-76288').to.status,'affected');
 if(route.id==='exact-uf')assert.equal(result.rows.find(r=>r.entity==='uf-useack').to.status,'fixed');
 if(route.id==='exact-enterprise-kv-defaults'||route.id==='exact-enterprise-kv-106-match'){
   const rows=result.rows.filter(r=>['kvstore-default-type','kvstore-startup-migration'].includes(r.entity));
   assert.equal(rows.length,2);
   const cross=route.id==='exact-enterprise-kv-defaults';
   assert(rows.every(r=>r.net===(cross?'different assessed state':'same assessed state')));
   assert.equal(result.from.release.version,cross?'10.4.4':'10.6.0.5');
   assert.equal(result.to.release.version,cross?'10.6.2.5':'10.6.1.1');
   if(cross){
     const summary=await page.locator('#exact-decision').innerText();
     assert(summary.includes('Operator-managed deployments are excluded')&&summary.includes('more than 50% free disk'));
   }
 }
 if(route.id==='exact-uf-106-default'){
   assert.equal(result.from.release.component,'universal-forwarder');
   assert.equal(result.to.release.component,'universal-forwarder');
   assert.equal(result.from.release.version,'10.6.0.5');
   assert.equal(result.to.release.version,'10.6.1.1');
   assert.equal(result.rows.find(r=>r.entity==='uf-useack-default').net,'same assessed state');
   const sourceUrl=await page.evaluate(()=>window.SPLUNK_DATA.guidance.sources.uf106FamilyAck.url);
   await checkReaderSurface(page,[{region:'#exact-results',answer:'Exact patch behavior and a direct upgrade path have not been verified.',sourceUrl,capabilityId:'exact.uf106-useack-default',routeId:route.id}]);
 }
 if(route.id==='exact-stale')assert(text.includes('stale'));
 const documentation=await page.locator('#exact-documentation').innerText();
 if(result.to.release.component==='universal-forwarder'||[result.from.release.branch,result.to.release.branch].every(b=>b==='enterprise-10.4'))assert(!documentation.includes('9.4.8 / enterprise'),'Documentation correction escaped component or branch scope');
 if(route.id==='exact-docs')assert(documentation.includes('9.4.8 / enterprise'));
 await page.emulateMedia({media:'print'});
 const contrast=await page.evaluate(()=>{
   const rgb=s=>s.match(/[\d.]+/g)?.slice(0,3).map(Number);
   const luminance=c=>c.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
   return [...document.querySelectorAll('.exact-report h1,.exact-report h2,.exact-report h3,.exact-report h4,.exact-report a')].flatMap(el=>{
     let node=el,bg;while(node){const color=getComputedStyle(node).backgroundColor;if(!['rgba(0, 0, 0, 0)','transparent'].includes(color)){bg=rgb(color);break;}node=node.parentElement;}
     const fg=rgb(getComputedStyle(el).color),a=luminance(fg),b=luminance(bg||[255,255,255]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
     return ratio<4.5?[{text:el.textContent.slice(0,60),ratio}]:[];
   });
 });
 await page.emulateMedia({media:null});assert.deepEqual(contrast,[],'Exact-release PDF has low-contrast headings or citations');
 await page.waitForFunction(()=>window.__reportTools?.versioncompass_compare_exact_releases);
 const agent=await page.evaluate(()=>{const a=window.VersionCompassExactReleases,d=window.SPLUNK_DATA.guidance,s=a.read(location.search,d.exactReleases).state,t=window.__reportTools.versioncompass_compare_exact_releases;return {readOnly:t.annotations.readOnlyHint,report:t.execute(a.input(s)),bad:t.execute({...a.input(s),write:true})};});
 assert.equal(agent.readOnly,true);assert.equal(agent.report.ok,true);assert.deepEqual(agent.report.report,result);assert.equal(agent.bad.ok,false);
 assert.equal(await page.locator('[data-destination="exact-releases"]').getAttribute('aria-current'),'page');
 const before=page.url();await page.reload();await afterReload();await page.waitForFunction(()=>typeof window.VersionCompassBuildSnapshot==='function'&&window.__reportTools?.versioncompass_compare_exact_releases);assert.equal(page.url(),before);
 assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('theme-cisco')),theme==='cisco');
}
