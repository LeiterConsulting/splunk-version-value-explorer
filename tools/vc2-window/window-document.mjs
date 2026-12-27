// One public document in an isolated, script-free context. No profile or redirect.
import {createRequire} from 'node:module';
const {webkit}=createRequire(new URL('../export-verification/package.json',import.meta.url))('playwright');
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {addresses,index}=JSON.parse(readFileSync(0,'utf8'));
assert.equal(createHash('sha256').update(JSON.stringify(addresses)).digest('hex'),
  '7f71819ea285b0378c684831f3172d4edc48f335d54b4c6854bb40ceb5b76fd6');
assert(Number.isInteger(index));
const url=addresses[index];
assert(new URL(url).origin==='https://help.splunk.com'||url==='https://www.splunk.com/en_us/download/previous-releases.html');
const browser=await webkit.launch({timeout:8000});
try {
  const context=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'});
  const res=await context.request.get(url,{timeout:12000,maxRedirects:0,maxRetries:0});
  assert.equal(res.url(),url);
  const h=res.headers(),info={status:res.status(),contentType:(h['content-type']||'').slice(0,100),complete:false};
  if(h['retry-after']) info.retryAfter=h['retry-after'].slice(0,65);
  if(index===28 && h.location && [301,302,307,308].includes(info.status)){
    try{if(new URL(h.location,url).href===addresses[101])info.verifiedTarget=addresses[101]}catch{}
  }
  let body=Buffer.alloc(0);
  if(info.status===200 && /^text\/html\b/i.test(info.contentType) && Number(h['content-length']||0)<=8388608){
    const raw=await res.body();
    if(raw.length>0&&raw.length<=8388608){body=raw;info.complete=true}
  }
  process.stdout.write(JSON.stringify(info)+'\n');
  process.stdout.write(body);
} finally {await browser.close()}
