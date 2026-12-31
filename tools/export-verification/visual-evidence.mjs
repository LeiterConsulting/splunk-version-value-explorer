import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Compare painted text, not just overflow or a nonempty PNG. A toolbar alone
// is not evidence that the decision being tested made it into the viewport.
export async function checkAdvisorPixels(page, bytes, frame) {
  const counts = await page.evaluate(async ({data,frame}) => {
    const png = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([png], {type:'image/png'}));
    try {
      if (bitmap.width !== frame.width || bitmap.height !== frame.height)
        throw Error('Unexpected Advisor image size');
      const canvas = new OffscreenCanvas(bitmap.width,bitmap.height);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap,0,0);
      return frame.lines.map(({x,y,w,h,rgb}) => {
        const pixels = ctx.getImageData(x,y,w,h).data;
        let ink=0, background=0, edges=0;
        for (let i=0; i<pixels.length; i+=4) {
          if (pixels[i+3]!==255) continue;
          const delta = Math.max(...rgb.map((v,j)=>Math.abs(pixels[i+j]-v)));
          if (delta<=32) ink++;
          if (delta>=80) background++;
          if ((i/4)%w && Math.abs(pixels[i+1]-pixels[i-3])>=45) edges++;
        }
        return {ink,background,edges};
      });
    } finally { bitmap.close(); }
  }, {data:bytes.toString('base64'),frame});
  assert(counts.length && counts.every(c=>c.ink>=12 && c.background>=12 && c.edges>=12),
    'Advisor heading missing from captured pixels: '+frame.selector);
  return counts;
}

export async function captureAdvisor(page, route, file) {
  const built = !route.invalid && !route.exportsBlocked;
  const selector = built ? '#advisor-brief-title' : route.invalid ? '#advisor-warning h2' :
    route.id==='advisor-overview' ? '#advisor-title' : '#advisor-legacy h3';
  if (built) {
    assert.equal(await page.locator('#advisor-result .advisor-result').getAttribute('data-outcome'),'needs_review');
    assert.equal(await page.locator(selector).innerText(),'Paused decision brief');
  }
  // Building a brief starts a smooth scroll. Resizing and expanding disclosures
  // can move its destination thousands of pixels. Anchor only the test camera.
  const frame = await page.locator(selector).evaluate(async (el,selector) => {
    await document.fonts.ready;
    el.scrollIntoView({behavior:'instant',block:'center'});
    const range = document.createRange();
    range.selectNodeContents(el);
    function geometry() {
      const lines = [...range.getClientRects()].map(r=>{
        const x=Math.floor(r.left), y=Math.floor(r.top);
        const rgb=getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(Number);
        return {x,y,w:Math.ceil(r.right)-x,h:Math.ceil(r.bottom)-y,rgb};
      });
      return {selector,width:innerWidth,height:innerHeight,scrollY,lines};
    }
    let last,stable=0;
    for (let i=0;i<60;i++) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const current=geometry(), key=JSON.stringify(current);
      stable=key===last ? stable+1 : 0;
      last=key;
      if (stable<3) continue;
      if (!el.innerText.trim() || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
          !current.lines.length || !current.lines.every(({x,y,w,h})=>w>0 && h>0 &&
            x>=0 && y>=0 && x+w<=innerWidth && y+h<=innerHeight &&
            el.contains(document.elementFromPoint(x+w/2,y+h/2))))
        throw Error('Advisor heading obscured or outside viewport: '+selector);
      return current;
    }
    throw Error('Advisor frame did not settle: '+selector);
  }, selector, {timeout:5000});
  // Keep the original, including a failed frame. Never replace or retry it.
  await page.screenshot({path:file,scale:'css'});
  const counts=await checkAdvisorPixels(page,readFileSync(file),frame);
  assert.equal(await page.evaluate(()=>scrollY),frame.scrollY,'Advisor moved during capture');
  return {selector,lines:counts.length,painted:true};
}
