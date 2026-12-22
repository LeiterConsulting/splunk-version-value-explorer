// A redirect to a generic landing page is not an issue table.
// Scope each read to the registered version, heading and widget.
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {newIssueContext,inspectArticle,releaseTargets} from '../export-verification/splunk-issue-tables.mjs';
const {chromium}=createRequire(new URL('../export-verification/package.json',import.meta.url))('playwright');
const identifiers={
 'enterprise-fixed':['SPL-312665','SPL-312663','SPL-312664'],
 'enterprise-known':['SPL-313522'],
 'soar-known':['PSAAS-37235'],
 'soar-fixed':['PSAAS-36070','PSAAS-36084']
};
const targets=releaseTargets(), rows=[];
const browser=await chromium.launch();
async function worker(){
 while(targets.length){
  const target=targets.shift(), r={...target,started:new Date().toISOString(),read:false};
  const context=await newIssueContext(browser);
  try{
   const p=await context.newPage();
   const a=await inspectArticle(p,target,{waitMs:7000});
   r.articleStatus=a.articleHttpStatus;r.widgetStatus=a.transport.map(t=>t.httpStatus??null);
   r.registeredWidget=a.widgets?.some(w=>w.key===target.widget)??false;
   r.introductionConflict=!!a.introductionVersions?.some(v=>v!==target.release);
   if(a.status==='rows-read' && a.articleHttpStatus===200 && a.url===target.url &&
       a.tables?.length && !a.problems?.length && a.tables.every(t=>t.rows.length) &&
       a.tablesSha256===createHash('sha256').update(JSON.stringify(a.tables)).digest('hex')){
    const ids=new Set(a.tables.flatMap(t=>t.rows.flatMap(row=>String(row[1]).split(',').map(k=>k.trim()))));
    r.expectedRowsPresent=identifiers[target.id].every(k=>ids.has(k));
    r.read=true;r.hash=a.tablesSha256;r.rowCount=a.tables.reduce((n,t)=>n+t.rows.length,0);
   }
  }catch{r.problem='incomplete-article-read'}
  finally{await context.close()}
  r.completed=new Date().toISOString();rows.push(r);
 }
}
try{await Promise.all([worker(),worker()]);}finally{await browser.close()}
writeFileSync(process.argv[2],JSON.stringify(rows,null,2),{flag:'wx'});
