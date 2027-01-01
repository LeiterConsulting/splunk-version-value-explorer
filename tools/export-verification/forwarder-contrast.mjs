import assert from 'node:assert/strict';
import contrast from '../../scripts/lib/forwarder-contrast.cjs';

// Measure in place. Scrolling to each card would disturb shared anchors and focus.
export async function checkForwarderContrast(page,route,theme,entry,view) {
  if (!contrast.applies(route)) return;
  const result=await page.evaluate(async()=>{
    await document.fonts.ready;
    const one=(parent,selector)=>{
      const found=parent.querySelectorAll(selector);
      if(found.length!==1) throw Error('Expected one Forwarder element: '+selector);
      return found[0];
    };
    const grid=one(document,'.forwarder-compatibility .forwarder-facts');
    const cards=[...grid.querySelectorAll(':scope > article.forwarder-fact')].map(card=>{
      const box=card.getBoundingClientRect();
      function sample(el) {
        const style=getComputedStyle(el);
        // Only transparent ancestors over a solid surface, or opaque badges,
        // are supported. A blended background needs a different measurement.
        let fill;
        for(let node=el;node;node=node.parentElement){
          const css=getComputedStyle(node);
          if(css.opacity!=='1' || css.filter!=='none' || css.mixBlendMode!=='normal')
            throw Error('Ambiguous Forwarder opacity or blending');
          if(!fill){
            if(css.backgroundImage!=='none') throw Error('Ambiguous Forwarder background');
            if(css.backgroundColor!=='rgba(0, 0, 0, 0)') fill=css.backgroundColor;
          }
        }
        if(!fill || style.webkitTextFillColor!==style.color)
          throw Error('Ambiguous Forwarder foreground or fill');
        const range=document.createRange();
        range.selectNodeContents(el);
        const lines=[...range.getClientRects()].filter(r=>r.width>0 && r.height>0);
        const visible=!!el.textContent.trim() && el.checkVisibility({visibilityProperty:true,opacityProperty:true}) &&
          lines.length>0 && lines.every(r=>r.left>=box.left-1 && r.right<=box.right+1 &&
            r.top>=box.top-1 && r.bottom<=box.bottom+1 && r.left>=-1 && r.right<=innerWidth+1);
        return {ink:style.color,fill,visible};
      }
      const heading=one(card,':scope > div:first-child > h3');
      const row={title:heading.textContent.trim(),surface:getComputedStyle(card).backgroundColor,
        heading:sample(heading),guidance:sample(one(card,':scope > p')),
        status:sample(one(card,':scope > div:first-child > .forwarder-status'))};
      const refs=card.querySelectorAll(':scope > .claim-evidence');
      if(refs.length){
        const evidence=one(card,':scope > .claim-evidence');
        row.source=sample(one(evidence,':scope > a.claim-source[href]'));
        row.context=sample(one(evidence,':scope > button.evidence-trigger[data-evidence-trigger]:enabled'));
        const badge=':scope > .health-indicator';
        row.health=evidence.querySelector(badge)?sample(one(evidence,badge)):null;
      }
      return row;
    });
    return {reader:window.VersionCompassRevision.id,data:{width:innerWidth,height:innerHeight,
      theme:document.documentElement.classList.contains('theme-cisco')?'cisco':'default',cards}};
  });
  contrast.checkView(result.data,route,theme,view);
  if(view==='desktop'){
    assert(!Object.hasOwn(entry,'forwarderContrast'));
    entry.forwarderContrast={caseId:entry.id,reader:result.reader,desktop:result.data};
  } else {
    assert.equal(entry.forwarderContrast.reader,result.reader);
    assert(!Object.hasOwn(entry.forwarderContrast,'narrow'));
    entry.forwarderContrast.narrow=result.data;
    contrast.check(entry,route,{reader:result.reader});
  }
}
