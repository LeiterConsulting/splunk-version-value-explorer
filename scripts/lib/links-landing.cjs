'use strict';
const assert=require('node:assert/strict');
// Preserve the entire #454 Cloud geometry contract, including the introduction.
function checkCloudLanding(c,reader) {
  if(!/^(?:cloud-107|cloud-108-service-table|observability-october|observability-november)-(?:default|cisco)$/.test(c.id)){
    assert(!Object.hasOwn(c,'cloudLanding'));
    return;
  }
  const shape=(v,names)=>{
    assert(v && typeof v==='object' && !Array.isArray(v));
    assert.deepEqual(Object.keys(v).sort(),names.split(' ').sort());
  };
  const x=c.cloudLanding;
  assert.equal(reader.reader,'vc-05e8a856683ddb8f');
  shape(x,'caseId desktop phone phonePublication');
  assert.equal(x.caseId,c.id);
  assert.deepEqual(x.phonePublication,{caseId:c.id,step:'direct-phone',reader:reader.reader,
    revision:reader.revision,engineRevision:reader.engineRevision,delivery:'bundled',representation:'compact'});
  for(const [s,width,height] of [[x.desktop,1440,1000],[x.phone,390,844]]){
    shape(s,'width height y edge hash label title intro active overflow open tabOffset focus frames');
    assert.deepEqual([s.width,s.height,s.hash,s.active,s.overflow,s.open,s.focus],
      [width,height,'#technical-title',true,false,false,'body']);
    assert([s.y,s.edge,s.tabOffset].every(Number.isFinite) && s.y>0 && s.edge>0 && s.edge<height && s.tabOffset>=0);
    assert(Number.isSafeInteger(s.frames) && s.frames>=8);
    for(const q of [s.label,s.title,s.intro]){
      shape(q,'top bottom lines visible');
      assert(q.visible===true && Number.isSafeInteger(q.lines) && q.lines>0);
      assert(Number.isFinite(q.top) && Number.isFinite(q.bottom) && q.top>=s.edge && q.top<q.bottom && q.bottom<=height);
    }
    assert(s.label.bottom<=s.title.top);
    if(width===390)assert(s.title.bottom<=s.intro.top);
  }
}

function shape(x,keys) {
  assert(x && typeof x==='object' && !Array.isArray(x));
  assert.deepEqual(Object.keys(x).sort(),keys.split(' ').sort());
}
function check(c,route,reader) {
  assert.deepEqual(reader,{reader:'vc-05e8a856683ddb8f',revision:'content-b8a5f5761939ca62b2fec681',engineRevision:'engine-b17a8e2f0ae13e40e243'});
  assert([route.id+'-default',route.id+'-cisco'].includes(c.id));
  checkCloudLanding(c,reader);
  if (!route.query?.endsWith('#technical-title')) {
    assert(!Object.hasOwn(c,'technicalLink'));
    return;
  }
  const link=c.technicalLink;
  shape(link,'caseId desktop phone');
  assert.equal(link.caseId,c.id);
  const label=/^(?:soar-|hf-|forwarder-)/.test(route.id) ? null : true;
  for(const [name,width,height] of [['desktop',1440,1000],['phone',390,844]]) {
    const item=link[name];
    shape(item,'publication arrival activated activation tabs');
    assert.deepEqual(item.publication,{caseId:c.id,step:'technical-'+name,...reader,delivery:'bundled',representation:'compact'});
    assert.deepEqual([item.activation,item.tabs],['Enter',1]);
    for(const [state,clicked] of [[item.arrival,false],[item.activated,true]]) {
      shape(state,'width height frames top bottom edge y tabOffset hash visible label active open focus overflow');
      assert.deepEqual([state.width,state.height,state.hash,state.visible,state.label,state.active,state.open,state.focus,state.overflow],
        [width,height,'#technical-title',true,label,true,clicked,clicked?'heading':'body',false]);
      assert(Number.isSafeInteger(state.frames)&&state.frames>=8);
      const {top,bottom,edge,y,tabOffset}=state;
      assert([top,bottom,edge,y,tabOffset].every(Number.isFinite));
      assert(0<edge&&edge<=top&&top<bottom&&bottom<=height&&y>0&&tabOffset>=0);
    }
  }
}
module.exports={check};
