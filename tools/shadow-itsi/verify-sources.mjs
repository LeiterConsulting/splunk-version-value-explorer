import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
const base='62a353a5c0f61e5cb5e72138f09f91685a526c5e';
const approved=JSON.parse(fs.readFileSync('content/advisor-admission.json'));
const data=JSON.parse(fs.readFileSync('content/datasets/guidance.json'));
const required=['aiSaiaAbout','aiSaiaInstall','aiSaiaAbout240'];
const actual=approved.goals['itsi-versions'].filter(s=>s.startsWith('source-')).map(s=>s.slice(7));
if(JSON.stringify(actual)!==JSON.stringify(required))throw Error('Exact ITSI pins changed');
if(execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim()!==base)throw Error('Wrong base');
const report={schemaVersion:1,owner:'diagnostic only',base,commit:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,surface:'advisor.itsi-versions',claim:'ai-itsi-subagent',reviewCredit:0,publicationAllowed:false,startedAt:new Date().toISOString(),rows:[]};
const out='itsi-source-proof';fs.mkdirSync(out);
const flatten=s=>s.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/\s+/g,' ').trim();
const versionBlock=s=>{const mark='Splunk AI Assistant ITSI subagent';const match=s.toLowerCase().indexOf('customers of both splunk itsi');const i=s.toLowerCase().lastIndexOf(mark.toLowerCase(),match);return i<0||match<0?'':s.slice(i,match+1400);};
await Promise.all(required.map(async id=>{
 const exact=data.sources[id].url;const checked={id,exact,startedAt:new Date().toISOString()};report.rows.push(checked);
 try {
  const r=await fetch(exact,{signal:AbortSignal.timeout(18000),headers:{accept:'text/html','user-agent':'Mozilla/5.0'}});
  checked.http=r.status; checked.finalUrl=r.url;
  if(!r.ok||new URL(r.url).origin!==new URL(exact).origin||new URL(r.url).pathname!==new URL(exact).pathname){checked.disposition='deferred exact source';await r.body?.cancel();return;}
  if(!r.headers.get('content-type')?.includes('text/html'))throw Error('Unexpected content type');
  const bytes=Buffer.from(await r.arrayBuffer()); if(bytes.length>4000000)throw Error('Source size above bound');
  checked.sha256=sha(bytes);checked.bytes=bytes.length;fs.writeFileSync(out+'/'+id+'.html',bytes);
  const s=flatten(bytes.toString('utf8'));
  if(id==='aiSaiaInstall'){
   checked.assertions={baseRegionTable:/Splunk AI Assistant is available on AWS and Azure commercial stacks in the following regions/i.test(s),fedrampRestriction:/FedRAMP version of the assistant does not include the Agent Mode feature/i.test(s),subagentSpecificRegionNotAsserted:true};
  } else{
   const t=versionBlock(s);
   checked.assertions={itsiFloor:/ITSI version 5\.0\.0 and higher/i.test(t),mcpFloor:/Splunk MCP Server version 1\.2\.1 and higher/i.test(t),assistantFloor:/version 2\.2\.0 or higher of Splunk AI Assistant/i.test(t),baseRegionsSeparate:/Supported regions.{0,320}Splunk AI Assistant is available on AWS and Azure commercial stacks/i.test(s)};
  }
  checked.disposition=Object.values(checked.assertions).every(Boolean)?'scope checks passed':'semantic checks require review';
 }catch(e){checked.disposition='deferred';checked.reason=(e.cause?.code??e.name+': '+e.message).slice(0,200);}
 finally{checked.observedAt=new Date().toISOString();}
}));
report.completedAt=new Date().toISOString();
report.allScopedInputs=report.rows.length===3&&report.rows.every(r=>r.disposition==='scope checks passed');
fs.writeFileSync(out+'/receipt.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
if(!report.allScopedInputs)process.exitCode=1;
