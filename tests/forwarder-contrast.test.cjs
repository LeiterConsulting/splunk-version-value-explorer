'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {check,applies}=require('../scripts/lib/forwarder-contrast.cjs');
const routes=require('../tools/export-verification/routes.json');
const route=routes.find(r=>r.id==='hf-inherited-runtime');
const reader={reader:'synthetic-reader'};
const id=route.id+'-cisco';
const surface='rgb(17, 30, 51)', white='rgb(255, 255, 255)';
function sample(ink='rgb(237, 244, 255)', fill=surface) {
  return {ink,fill,visible:true};
}
function viewport(width,height) {
  const cards=['Splunk Enterprise receiver 10.6','Authorization','OS and architecture']
    .map(title=>({title,surface,heading:sample(),guidance:sample(),status:sample('rgb(38, 81, 57)','rgb(231, 239, 234)')}));
  Object.assign(cards[0],{source:sample('rgb(139, 198, 255)'),context:sample('rgb(177, 195, 222)'),
    health:sample('rgb(255, 218, 145)','rgb(74, 52, 23)')});
  return {theme:'cisco',width,height,cards};
}
function receipt() {
  return {id,forwarderContrast:{caseId:id,reader:reader.reader,desktop:viewport(1440,1000),narrow:viewport(390,844)}};
}
test('All eight valid Forwarder scenarios require measurements and other cases cannot borrow them',()=>{
  const valid=routes.filter(applies);
  assert.equal(valid.length,8);
  for(const r of routes){
    const entry={id:r.id+'-cisco'};
    if(valid.includes(r)) assert.throws(()=>check(entry,r,reader));
    else {
      check(entry,r,reader);
      assert.throws(()=>check(receipt(),r,reader));
    }
  }
});
test('Forwarder compatibility rejects the inherited pale-on-white Cisco regression at both widths',()=>{
  check(receipt(),route,reader);
  for(const view of ['desktop','narrow']){
    const c=receipt(),card=c.forwarderContrast[view].cards[0];
    card.surface=white;
    for(const role of ['heading','guidance','source','context']) card[role].fill=white;
    assert.throws(()=>check(c,route,reader),/Low Forwarder contrast/);
    for(const role of ['heading','guidance','source','context','health','status']){
      for(const mutate of [s=>delete s[role],s=>{s[role].visible=false;},
        s=>{s[role].ink=s[role].fill;},s=>{s[role].fill='rgba(255, 255, 255, 0.8)';}]){
        const bad=receipt();
        mutate(bad.forwarderContrast[view].cards[0]);
        assert.throws(()=>check(bad,route,reader),undefined,role);
      }
    }
  }
});
test('Forwarder measurements bind the case, card, reader, theme and viewport',()=>{
  for(const mutate of [
    x=>{x.caseId='uf-cisco';},x=>{x.reader='different';},x=>{x.desktop.theme='default';},
    x=>{x.narrow=x.desktop;},x=>{x.desktop.cards.pop();},x=>{x.narrow.cards.reverse();},
    x=>{x.desktop.cards[0].health=x.narrow.cards[0].health=null;},
    x=>{x.narrow.cards[0].health=null;},x=>{x.narrow.cards[1].guidance.ink='rgb(500, 0, 0)';}
  ]){
    const c=receipt();
    mutate(c.forwarderContrast);
    assert.throws(()=>check(c,route,reader));
  }
});
