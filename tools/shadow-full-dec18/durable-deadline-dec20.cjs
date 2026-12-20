'use strict';
const fs=require('node:fs'),a=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {setTimeout:wait}=require('node:timers/promises');
const {inspect}=require('./checkpoint.cjs');
const sha=data=>createHash('sha256').update(data).digest('hex'), json=JSON.stringify;
const iso=(ms=Date.now())=>new Date(ms).toISOString(), body=Buffer.from('controlled workflow-only signal, not product evidence');
const write=(p,o)=>fs.writeFileSync('state/'+p,json(o),{flag:'wx'});
const read=p=>JSON.parse(fs.readFileSync('state/'+p,'utf8'));
const urls=['ready','before-cutoff','after-cutoff','never'].map(s=>'https://fixture.invalid/'+s);
const row=i=>({url:urls[i],observedAt:iso(),status:'received',digest:sha(body)});
const exact=o=>sha(json(o));
const states=o=>o.dispositions.map(s=>s.state);
function seal(name,checkpoint) {write(name,checkpoint);write(name+'.notice',{checkpointDigest:exact(checkpoint),attempt:checkpoint.attempt});}
function readDecision({plan,attempt,cutoff},name,noticeName=name) {
  const notice=read(noticeName+'.notice');
  a.deepEqual(notice.attempt,attempt);
  const o=inspect({plan,attempt,cutoff,checkpoint:read(name),checkpointDigest:notice.checkpointDigest,observedAt:iso(),readBody:()=>body});
  a.equal(o.reviewCredit,0);a.equal(o.publicationAllowed,false);
  return o;
}
async function run(mode) {
  if(mode==='pending') {
    fs.mkdirSync('state');
    const startedAt=iso(),cutoff=iso(Date.parse(startedAt)+155000);
    const attempt={base:'62a353a5c0f61e5cb5e72138f09f91685a526c5e',runId:process.env.GITHUB_RUN_ID,runAttempt:process.env.GITHUB_RUN_ATTEMPT,commit:process.env.GITHUB_SHA,startedAt};
    const b={schema:2,basis:{commit:attempt.base},publicationAllowed:false,reviewCredit:0,sections:urls.map(scope=>({scope,owner:'fixture'})),fetches:urls.map(url=>({url,consumers:[{scope:url}]}))};
    const plan={...b,planDigest:exact(b)};
    write('settings',{plan,attempt,cutoff});
    seal('initial',{schema:1,attempt,planDigest:plan.planDigest,rows:[row(0)]});
    const d=readDecision({plan,attempt,cutoff},'initial');
    a.deepEqual(states(d),['collected','pending','pending','pending']);
    write('pending.json',d);console.log(json({mode,cutoff,observed:d.observedAt}));
  } else {
    const settings=read('settings'),{attempt,cutoff}=settings;
    a.equal(attempt.commit,process.env.GITHUB_SHA);
    a.equal(attempt.runId,process.env.GITHUB_RUN_ID);
    a.equal(attempt.runAttempt,process.env.GITHUB_RUN_ATTEMPT);
    if(mode==='arrival') {
      a(Date.now()<Date.parse(cutoff),'queued past cutoff; record failure, no claim');
      const initial=read('initial'),before=readDecision(settings,'initial');
      a.deepEqual(states(before),['collected','pending','pending','pending']);
      const next={...initial,rows:[...initial.rows,row(1)]};seal('before',next);
      const after=readDecision(settings,'before');
      a.deepEqual(states(after),['collected','collected','pending','pending']);
      write('arrival.json',after);console.log(json({mode,cutoff,observed:after.observedAt}));
    } else {
      a.equal(mode,'adjudicate');
      const p=read('pending.json'), accepted=read('arrival.json'), cp=read('before');
      a.deepEqual(p.attempt,attempt);a.deepEqual(accepted.attempt,attempt);
      a(p.observedAt<accepted.observedAt&&accepted.observedAt<cutoff);
      a.deepEqual(readDecision(settings,'before').dispositions.slice(0,2),accepted.dispositions.slice(0,2));
      const delay=Math.max(0,Date.parse(cutoff)-Date.now()+75);
      if(delay)await wait(delay); // fixture only; no production dispatcher
      seal('late',{...cp,rows:[...cp.rows,row(2)]});
      const d=readDecision(settings,'late');
      a.deepEqual(states(d),['collected','collected','deferred','deferred']);
      a.equal(d.dispositions[2].gaps[0].reason,'after-cutoff');
      a.equal(d.dispositions[3].gaps[0].reason,'not-yet-retrieved');
      a.deepEqual(readDecision(settings,'late').dispositions,d.dispositions);
      a.throws(()=>readDecision(settings,'late','before'),/checkpoint digest/);
      write('result.json',{...d,fixture:true,phaseTimes:[p.observedAt,accepted.observedAt,d.observedAt],qualifyingCycle:false,externalWrites:0});
      console.log(json({mode,cutoff,phaseTimes:[p.observedAt,accepted.observedAt,d.observedAt],publicationAllowed:false}));
    }
  }
}
run(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
