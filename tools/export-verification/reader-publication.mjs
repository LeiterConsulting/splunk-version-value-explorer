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
