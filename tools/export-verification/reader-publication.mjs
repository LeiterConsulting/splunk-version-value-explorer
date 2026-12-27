// Healthy content API and a browser's fallback rendering are different observations.
import assert from 'node:assert/strict';

export async function requireReaderPublication(page, manifest, {timeout = 15000, requireSnapshot = false} = {}) {
  assert(/^content-[a-f0-9]+$/.test(manifest?.revision || '') &&
    /^engine-[a-f0-9]+$/.test(manifest?.engineRevision || ''), 'Expected reader publication identity is required');
  const handle = await page.waitForFunction(requireSnapshot => {
    const content = window.VersionCompassContent;
    if (content?.status === 'bundled-fallback') return {status:content.status};
    if (!content?.status || content.status === 'loading' ||
      requireSnapshot && typeof window.VersionCompassBuildSnapshot !== 'function') return false;
    const {status,loaded,revision,engineRevision} = content;
    const {contentDelivery,contentRevision} = document.documentElement.dataset;
    return {status,loaded:loaded===true,revision,engineRevision,contentDelivery,contentRevision};
  },requireSnapshot,{timeout});
  let observed;
  try { observed = await handle.jsonValue(); }
  finally { await handle.dispose(); }
  assert.notEqual(observed.status,'bundled-fallback','Reader rendered fallback content; cannot verify publication');
  assert(['bundled','database'].includes(observed.status) && observed.loaded &&
    observed.contentDelivery === observed.status,'Reader did not load a verified publication');
  assert(observed.revision === manifest.revision && observed.contentRevision === manifest.revision &&
    observed.engineRevision === manifest.engineRevision,'Reader publication identity differs from the checked manifest');
  return {delivery:observed.status,revision:observed.revision,engineRevision:observed.engineRevision};
}

// Dedicated export preview only. Keep active readers and static snapshots separate.
// Observe request outcomes passively. Never retain URLs, input, response content,
// header values or browser error text in the transport diagnostic.
export function watchExportReader(page, expected, origin) {
  const mime = 'application/vnd.versioncompass.reader.v1+json';
  const keys = new Map([['/content-client.js','client'],['/content-manifest.json','manifest'],['/api/content/bundle','bundle']]);
  const requests = new WeakMap();
  let current, failed = false;
  function request(req) {
    if (req.frame() !== page.mainFrame()) return;
    const url = new URL(req.url());
    if (req.isNavigationRequest()) {
      if (current && !current.proof) failed = true;
      current = {start:performance.now(), valid:url.origin === origin, seen:{}};
    }
    const key = keys.get(url.pathname);
    if (!key || !current) return;
    if (current.seen[key] || url.origin !== origin || req.method() !== 'GET') current.valid = false;
    const row = current.seen[key] = {startMs:Math.round(performance.now()-current.start),status:0,result:'pending'};
    requests.set(req,{row,doc:current});
    if (key === 'bundle') {
      current.requested = req.headers().accept === mime && url.search === '?revision='+expected.revision;
    }
  }
  function response(res) {
    const item = requests.get(res.request());
    if (!item) return;
    const {row,doc}=item;
    row.status = res.status();
    row.result = 'headers';
    row.headersMs = Math.round(performance.now()-doc.start);
    if (row !== doc.seen.bundle) return;
    const h=res.headers();
    doc.compact = h['content-type']?.split(';')[0].trim().toLowerCase() === mime &&
      h['x-versioncompass-storage'] === 'bundled' && h['x-versioncompass-content'] === expected.revision &&
      h['x-versioncompass-engine'] === expected.engineRevision && h['cache-control'] === 'no-store' &&
      h.vary?.toLowerCase() === 'accept';
  }
  function end(req,result) {
    const item=requests.get(req);
    if (!item) return;
    item.row.result=result;
    item.row.endMs=Math.round(performance.now()-item.doc.start);
  }
  const handlers = {request,response,requestfinished:r=>end(r,'finished'),requestfailed:r=>end(r,'failed')};
  for (const [type,fn] of Object.entries(handlers)) page.on(type,fn);
  function diagnostic() {
    const seen = current?.seen || {};
    const problem = ['client','manifest','bundle'].find(k=>!seen[k] || seen[k].status !== 200 || seen[k].result !== 'finished');
    return {stage:problem || (current.requested && current.compact ? 'reader' : 'representation'),
      requested:!!current?.requested,compact:!!current?.compact,requests:structuredClone(seen)};
  }
  async function verify({requireSnapshot=true,timeout=15000}={}) {
    const doc = current;
    try {
      assert(doc && doc.valid && !failed,'Missing or skipped reader navigation');
      const proof = await requireReaderPublication(page,expected,{requireSnapshot,timeout});
      assert.equal(proof.delivery,'bundled','Unexpected preview delivery');
      const observed = await page.evaluate(() => window.VersionCompassRevision?.id);
      assert(observed === expected.reader,'Wrong reader build');
      const resources = ['client','manifest','bundle'];
      // Some browser connections dispatch requestfinished just after the
      // content marker. A response header alone never proves completion.
      const pending = () => resources.some(k=>doc.seen[k]?.result==='headers');
      const deadline = performance.now()+Math.min(timeout,500);
      while (pending() && performance.now()<deadline) await new Promise(resolve=>setTimeout(resolve,10));
      assert(doc === current && doc.valid && !failed && doc.requested && doc.compact &&
        resources.every(k=>doc.seen[k]?.status===200 && doc.seen[k].result==='finished'),
        'Missing or inconsistent compact response');
      return {...proof,reader:observed,representation:'compact'};
    } catch(error) {
      failed = true;
      throw error;
    }
  }
  return {
    diagnostic,
    async capture(caseId,step,options) {
      if (!current || current.proof) {
        failed=true;
        throw Error('Each publication observation requires a new page load');
      }
      const doc=current;
      doc.proof=Object.freeze({caseId,step,...await verify(options)});
      return doc.proof;
    },
    async confirm(options) {
      assert(current?.proof && !failed,'Report lacks a primary publication observation');
      const {caseId,step,...proof}=current.proof;
      assert.deepEqual(await verify(options),proof,'Delivery changed during export');
    },
    dispose() { for (const [type,fn] of Object.entries(handlers)) page.off(type,fn); }
  };
}
