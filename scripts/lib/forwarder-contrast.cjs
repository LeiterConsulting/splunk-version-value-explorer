'use strict';
// Recompute contrast from raw, opaque colors rather than accepting a pass flag.
const assert = require('node:assert/strict');
const enterprise = v => 'Splunk Enterprise receiver ' + v;
const cloud = v => 'Splunk Cloud stack ' + v;
const os = 'OS and architecture';
const authorization = 'Authorization';
const single = receiver => [receiver, authorization, os];
const hybrid = version => [enterprise('10.6'), cloud(version), authorization, 'Two destination routing', os];
const scenarios = new Map([
  ['uf-security-notice', single(enterprise('10.4'))],
  ['uf', single(enterprise('10.6'))],
  ['hf-hybrid', hybrid('10.6')],
  ['hf-inherited-runtime', single(enterprise('10.6'))],
  ['forwarder-cloud-107', hybrid('10.7')],
  ['forwarder-cloud-107-intermediate', single(cloud('10.7'))],
  ['forwarder-windows-2012-r2', single(cloud('10.7'))],
  ['uf-receiver-93', single(enterprise('9.3'))]
]);
const sizes = {desktop:[1440,1000], narrow:[390,844]};
function applies(route) {
  const forwarder = new URLSearchParams(route.query).get('product') === 'forwarders';
  const expected = scenarios.has(route.id);
  // A new valid route needs its own expected cards, including unsourced cards.
  assert.equal(forwarder && !route.invalid && !route.exportsBlocked, expected,
    'Unrecognized Forwarder coverage: '+route.id);
  return expected;
}
function shape(item, keys) {
  assert(item && typeof item === 'object' && !Array.isArray(item),'Missing Forwarder measurement');
  assert.deepEqual(Object.keys(item).sort(),keys.split(' ').sort());
}
function luminance(rgb) {
  assert(typeof rgb === 'string' && /^rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)$/.test(rgb),
    'Expected opaque RGB for Forwarder measurement');
  const channels = rgb.match(/\d+/g).map(n => {
    const s=Number(n)/255;
    assert(s<=1);
    return s<=0.04045 ? s/12.92 : ((s+0.055)/1.055)**2.4;
  });
  return 0.2126*channels[0]+0.7152*channels[1]+0.0722*channels[2];
}
function measure(sample, label, surface) {
  shape(sample,'ink fill visible');
  assert.equal(sample.visible,true,'Hidden Forwarder text: '+label);
  if (surface) assert.equal(sample.fill,surface,'Unexpected Forwarder text background: '+label);
  const a=luminance(sample.ink), b=luminance(sample.fill);
  const contrast=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
  assert(contrast>=4.5,'Low Forwarder contrast: '+label+' '+sample.ink+' on '+sample.fill+' ('+contrast.toFixed(3)+':1)');
}
function checkView(data, route, theme, view) {
  assert(scenarios.has(route.id) && ['default','cisco'].includes(theme) && Object.hasOwn(sizes,view));
  shape(data,'width height theme cards');
  assert.deepEqual([data.width,data.height,data.theme],[...sizes[view],theme]);
  const expected=scenarios.get(route.id);
  assert(Array.isArray(data.cards) && data.cards.length===expected.length,'Wrong Forwarder card count');
  for (const [i,title] of expected.entries()) {
    const card=data.cards[i];
    const sourced=title!==authorization && (title!==os || route.id==='forwarder-windows-2012-r2');
    shape(card,'title surface heading guidance status'+(sourced?' source context health':''));
    assert.equal(card.title,title);
    const prefix=[route.id,theme,view,title].join(' / ')+' / ';
    luminance(card.surface);
    for (const role of ['heading','guidance','status']) {
      measure(card[role],prefix+role,role==='status'?null:card.surface);
    }
    if (sourced) {
      for (const role of ['source','context']) measure(card[role],prefix+role,card.surface);
      assert.equal(card.health!==null,title!=='Two destination routing','Unexpected Forwarder health coverage');
      if (card.health!==null) measure(card.health,prefix+'health');
    }
  }
}
function check(entry,route,reader) {
  if (!applies(route)) {
    assert(!Object.hasOwn(entry,'forwarderContrast'));
    return;
  }
  const contrast=entry.forwarderContrast;
  shape(contrast,'caseId reader desktop narrow');
  assert.equal(contrast.caseId,entry.id);
  assert.equal(contrast.reader,reader.reader);
  const theme=entry.id.slice(route.id.length+1);
  assert.equal(entry.id,route.id+'-'+theme);
  for (const view of Object.keys(sizes)) checkView(contrast[view],route,theme,view);
  assert.deepEqual(contrast.desktop.cards.map(c=>!!c.health),contrast.narrow.cards.map(c=>!!c.health));
}
module.exports={applies,checkView,check};
