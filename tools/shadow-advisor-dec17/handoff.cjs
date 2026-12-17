'use strict';
const fs=require('node:fs'), path=require('node:path'), {createHash,randomUUID}=require('node:crypto');
const roles=['processor','audit','publisher-check'];
const owners=['release','es','fedramp'];
const hex=/^[0-9a-f]{64}$/;
const instant=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/;
const isTime=x=>typeof x==='string'&&instant.test(x)&&Number.isFinite(Date.parse(x));
const sha=b=>createHash('sha256').update(b).digest('hex');
const insist=(yes,msg)=>{if(!yes)throw Error(msg);};
const timeOrder=(a,b)=>{const n=s=>s.replace(/(?:\.(\d+))?Z$/,(_,f='')=>'.'+f.padEnd(9,'0')+'Z');return n(a).localeCompare(n(b));};
const day=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const run=x=>/^[0-9a-f-]{36}$/.test(x);
function offer(o){
  insist(o?.version===1&&owners.includes(o.owner)&&day(o.day)&&run(o.run)&&isTime(o.startedAt)&&hex.test(o.checkpoint),'invalid offer');
  return {version:1,day:o.day,owner:o.owner,run:o.run,startedAt:o.startedAt,checkpoint:o.checkpoint};
}
const id=o=>sha(JSON.stringify(offer(o)));
function once(dir,name,record,equivalent=(old)=>JSON.stringify(old)+'\n'===JSON.stringify(record)+'\n'){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const target=path.join(dir,name),data=JSON.stringify(record)+'\n', temp=path.join(dir,'.'+randomUUID());
  try{
    const fd=fs.openSync(temp,'wx',0o600);
    try{fs.writeFileSync(fd,data);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    try{fs.linkSync(temp,target);}catch(e){if(e.code!=='EEXIST')throw e;insist(equivalent(JSON.parse(fs.readFileSync(target,'utf8'))),'conflicting handoff');return false;}
    const d=fs.openSync(dir,'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}
    return true;
  }finally{fs.rmSync(temp,{force:true});}
}
function record(dir,input,bytes){
  const o=offer(input);insist(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=14*1024*1024&&sha(bytes)===o.checkpoint,'checkpoint mismatch');
  const digest=id(o);
  once(dir,'offer-'+digest+'.json',o);
  return digest;
}
function ack(dir,input,role,bytes,acknowledgedAt){
  insist(isTime(acknowledgedAt),'invalid acknowledgment clock');
  insist(roles.includes(role),'unknown consumer');
  const o=offer(input), digest=id(o);
  insist(Buffer.isBuffer(bytes)&&bytes.length<=14*1024*1024&&sha(bytes)===o.checkpoint,'checkpoint mismatch');
  const saved=JSON.parse(fs.readFileSync(path.join(dir,'offer-'+digest+'.json'),'utf8'));
  insist(id(saved)===digest,'offer changed');
  insist(timeOrder(acknowledgedAt,o.startedAt)>=0,'acknowledgment predates attempt');
  return once(dir,'ack-'+digest+'-'+role+'.json',{version:1,id:digest,role,checkpoint:o.checkpoint,acknowledgedAt}, old=>old.version===1&&old.id===digest&&old.role===role&&old.checkpoint===o.checkpoint&&isTime(old.acknowledgedAt));
}
function status(dir,inputs,now,cutoff){
  insist(isTime(now)&&isTime(cutoff),'invalid clock');
  return inputs.map(input=>{
    const o=offer(input), digest=id(o), pending=[];
    for(const role of roles){
      const f=path.join(dir,'ack-'+digest+'-'+role+'.json');
      let a;try{a=JSON.parse(fs.readFileSync(f,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
      if(a)insist(a.version===1&&a.id===digest&&a.role===role&&a.checkpoint===o.checkpoint&&isTime(a.acknowledgedAt)&&timeOrder(a.acknowledgedAt,o.startedAt)>=0,'invalid acknowledgment');
      if(!a||timeOrder(a.acknowledgedAt,now)>0||timeOrder(a.acknowledgedAt,cutoff)>0)pending.push(role);
    }
    return {owner:o.owner,digest,pending,status:pending.length?(timeOrder(now,cutoff)<0?'pending':'deferred'):'handoff-complete',publicationAllowed:false};
  });
}
module.exports={record,ack,status,sha};
