'use strict';
// This adapter never follows links or contacts a server. Its input is a bounded
// response from a registered collector, not a GitHub Issue or a reader's browser.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {stamp,site}=require('./source-health.cjs');
const {execFileSync}=require('node:child_process');
const archive='https://www.splunk.com/en_us/download/previous-releases.html';
const requirements=require('../section-expectations.json');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function needsParser(url){return url===archive||!!requirements[url]||!!new URL(url).hash}
function inspect(url,body,at) {
  // Pass only registered document bytes to a local parser. Never execute the page.
  const raw=execFileSync('python3',['-I','-B',require.resolve('../section-reader.py'),url,at],
    {input:body,timeout:5000,maxBuffer:65536,stdio:['pipe','pipe','ignore']});
  const proof=JSON.parse(raw);
  assert(proof.accepted===false && proof.credit===0 && typeof proof.kind==='string');
  return proof;
}
function observe(url,at,response,previous) {
  site(url);
  assert(stamp(at));
  const result=outcome=>({url,at,outcome});
  if(response?.error)return result(response.error==='timeout'?'timeout':'unreachable');
  if(!response || !Number.isInteger(response.status))return result('invalid');
  const {status,body,contentType,finalUrl}=response;
  if(status>=300&&status<400 || finalUrl && finalUrl!==url)return result('redirect');
  if(status===429)return result('rate-limited');
  if([401,403].includes(status))return result('denied');
  if(status===404||status===410)return result('unverified');
  if(status===206)return result('incomplete');
  if(status!==200)return result('unreachable');
  if(!Buffer.isBuffer(body)||!body.length||body.length>8*1024*1024||response.complete!==true)return result('incomplete');
  if(!/^(?:text\/html|application\/xhtml\+xml)(?:\s*;\s*charset="?utf-8"?)?$/i.test(contentType||''))return result('invalid');
  let html;
  try{html=new TextDecoder('utf-8',{fatal:true}).decode(body);}catch{return result('invalid');}
  if(/access denied|checking your browser|<title[^>]*>[^<]*(?:not found|sign in|captcha)/i.test(html))return result('denied');
  // Archive labels are evidence for two independent historical identities.
  // No generic article fallback, even if this template later gains a main tag.
  if (url===archive) {
    if (finalUrl!==url) return result('incomplete');
    try {
      const id=digest(body);
      const packages=JSON.parse(execFileSync('python3',['-I','-B',require.resolve('../enterprise-archive.py')],
        {input:body,timeout:4000,maxBuffer:16384,stdio:['pipe','pipe','ignore']}));
      const any=packages.some(p=>p.eligibleForReview);
      return {...result(!any?'incomplete':!previous?'received':previous===id?'matched':'changed'),
        digest:id,packages};
    } catch(error) { return error?.code==='ETIMEDOUT'?{...result('incomplete'),reason:'archive-check-timeout'}:result('incomplete'); }
  }
  const rule=requirements[url];
  if(!/<\/html\s*>/i.test(html))return result('incomplete');
  if(rule?.type==='download')return {...result('incomplete'),reason:'product-page-only'};
  if(rule||new URL(url).hash){
    try {
      const proof=inspect(url,body,at);
      if(rule?.type==='issue'){
        assert(proof.kind==='issue template' && !proof.complete);
        return {...result('incomplete'),reason:proof.conflict?'release-conflict':
          proof.itemized?'partial-issue-rows':'missing-issue-rows',proof};
      }
      if(rule?.type==='section'){
        assert(proof.sections.length);
        // A quote card cannot substantiate the requested SOAR pricing model.
        // Section evidence remains inspectable on the incomplete result.
        if(rule.uses.some(([,id])=>id==='pricing'))return {...result('incomplete'),reason:'partial-pricing',proof};
      }else assert(proof.kind==='named heading');
      const id=digest(body);
      return {...result(!previous?'received':previous===id?'matched':'changed'),digest:id,proof};
    }catch(error){
      // A local parser deadline is not evidence of a missing section.
      return {...result('incomplete'),reason:error?.code==='ETIMEDOUT'?'section-check-timeout':'section-unproven'};
    }
  }
  // A generic result is only a document retrieval. Discard inert content
  // before checking for an empty shell. Named sections use the strict reader.
  const doc=html.replace(/<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ');
  const areas=doc.matchAll(/<(article|main)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi);
  if(![...areas].some(([,tag,attrs,text])=>
    !/\bhidden\b|display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.replace(/aria-hidden=["']false["']/gi,'')) &&
    text.replace(/<[^>]*>|&nbsp;/gi,' ').trim()))return result('incomplete');
  const id=digest(body);
  return {...result(!previous?'received':previous===id?'matched':'changed'),digest:id};
}
// Transport and parsing failures are per document. A failed diagnostic sink
// cannot convert a successful check into a failure or interrupt other work.
async function bounded(fn,ms) {
  const controller=new AbortController();
  let handle;
  try {
    return await Promise.race([Promise.resolve().then(()=>fn(controller.signal)),new Promise((_,reject)=>{
      handle=setTimeout(()=>{controller.abort();reject(Object.assign(new Error('Timed out'),{name:'TimeoutError'}));},ms);
    })]);
  }finally{clearTimeout(handle);}
}
async function collect(g,urls,at,read,record=()=>{},timeout=10000) {
  const approved=new Set(g.claims.flatMap(c=>[...c.sources,...c.alternatives].map(s=>s.url)));
  assert(urls.every(url=>approved.has(url)) && stamp(at) && Number.isInteger(timeout) && timeout>0 && timeout<=30000);
  const outcomes=[], diagnostics=[];
  for(const url of new Set(urls)){
    let row;
    try {
      const {response,previous}=await bounded(signal=>read(url,signal),timeout);
      row=observe(url,at,response,previous);
    } catch (error) {
      row=observe(url,at,{error:['TimeoutError','AbortError'].includes(error?.name)?'timeout':'unreachable'});
    }
    outcomes.push(row);
    try {await bounded(signal=>record({...row},signal),timeout);} catch {diagnostics.push({url,kind:'recording-failure'});}
  }
  return {outcomes,diagnostics,complete:!diagnostics.length};
}
// A human triager selects the exact affected claim. No issue prose is copied,
// fetched, displayed, treated as a broken verdict, or granted editorial standing.
function triage(g,input) {
  const c=g.claims.find(c=>c.key===input.key);
  const s=c?.sources.find(s=>s.id===input.sourceId&&s.url===input.original);
  assert(s && Number.isSafeInteger(input.issue) && input.issue>0,'Unknown citation or issue');
  const ticket={issue:input.issue,key:c.key,binding:c.binding,sourceId:s.id,owner:c.owner,
    reviewers:c.reviewers,status:'pending-independent-review',accepted:false};
  if(input.alternative!==undefined){
    const url=input.alternative;
    assert(typeof url==='string'&&url.length<=1600&&url!==s.url&&g.hosts.includes(site(url)),'Not an approved public provider');
    const target=new URL(url);
    assert(!target.search && target.pathname!=='/' && !/%(?:0[ad]|5c)/i.test(url),'Require a public section URL without parameters');
    ticket.candidate=url;
    ticket.requiresPolicyChange=!c.alternatives.some(a=>a.sourceId===s.id&&a.url===url);
  }
  return ticket;
}
module.exports={observe,collect,triage,needsParser};
