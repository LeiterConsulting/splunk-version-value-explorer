import {focus} from './focus.mjs';
// Inert offline extraction only. Do not execute page scripts or fetch subresources.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const ROOT=process.argv[2],deps=path.resolve(process.argv[3]);
const {chromium}=createRequire(path.join(deps,'package.json'))('playwright');
const read=p=>readFileSync(path.join(ROOT,p));
const initial=process.argv[4]==='initial';
const x=JSON.parse(read(initial?'initial.json':'collection.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const browser=await chromium.launch();
const out=path.join(ROOT,'texts');
mkdirSync(out,{mode:0o700});
const entries=initial?[]:JSON.parse(read('initial-index.json')).entries;
if(!initial)assert.equal(sha(read('initial-index.json')),x.recovery.initialIndexSha256);
try{
 const page=await browser.newPage({offline:true,serviceWorkers:'block'});
 await page.route('**/*',r=>r.abort());
 for(const r of x.rows.slice(initial?0:x.recovery.preserved)){
  if(r.state!=='received')continue;
  const body=read('bodies/'+r.sha256);assert.equal(sha(body),r.sha256);
  const e=await page.evaluate(html=>{
   const doc=new DOMParser().parseFromString(html,'text/html');
   for(const elem of doc.querySelectorAll('script,style,nav,button,noscript,header,footer,svg,template,form,iframe,aside'))elem.remove();
   const main=doc.querySelector('article')||doc.querySelector('#mt-content-container')||doc.querySelector('main')||doc.body;
   function clean(t){return t.replace(/[\s\u00a0]+/g,' ').trim().normalize('NFC')}
   const iconTables=[...main.querySelectorAll('table')].filter(t=>
    clean(t.rows[0]?.cells[3]?.textContent||'')==='FedRAMP Moderate' &&
    clean(t.rows[0]?.cells[4]?.textContent||'')==='FedRAMP High');
   const symbols=iconTables.length===1?[...iconTables[0].rows].slice(1).map(row=>
    [...row.cells].map(c=>[clean(c.textContent),[...c.querySelectorAll('[class]')].flatMap(e=>[...e.classList].filter(k=>k.startsWith('icon-')))])):null;
   const widgets=[...main.querySelectorAll('p.rna')].map(x=>[...x.classList].find(c=>c.startsWith('JIRA:'))).filter(Boolean);
   const tables=[...main.querySelectorAll('table')].map(t=>[...t.rows].map(row=>[...row.cells].map(c=>clean(c.textContent))));
   for(const e of main.querySelectorAll('tr'))e.replaceWith('\n'+[...e.cells].map(c=>clean(c.textContent)).join(' | ')+'\n');
   for(const e of main.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,br,div,pre,dl,dt,dd,section')){e.before('\n');e.after('\n')}
   const lines=main.textContent.split(/[\r\n]+/).map(clean).filter(Boolean);
   return {container:main.tagName,widgets,tables,lines,symbols};
  },body.toString('utf8'));
  const plain=e.lines.join('\n')+'\n';
  writeFileSync(path.join(out,r.i+'.txt'),plain,{mode:0o600,flag:'wx'});
  let focusHash=null;
  try{focusHash=focus(r.i,plain,body,e.symbols)}catch{ /* unknown article shape stays held */ }
  entries.push({focusHash,i:r.i,url:r.url,finalUrl:r.finalUrl,sha256:r.sha256,checkedAt:r.observedAt,container:e.container,chars:plain.length,lines:e.lines.length,widgets:e.widgets,tables:e.tables.length,textHash:sha(plain)});
 }
}finally{await browser.close()}
writeFileSync(path.join(ROOT,initial?'initial-index.json':'index.json'),JSON.stringify({run:x.id,entries},null,2),{flag:'wx'});
console.log('Extracted',entries.length,'short',entries.filter(e=>e.chars<280).map(e=>e.i));
