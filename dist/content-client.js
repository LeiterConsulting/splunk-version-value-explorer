/* Load one pinned, validated content revision; legacy adapters provide a bounded fallback. */
(function () {
  'use strict';
  const globals = ['SPLUNK_DATA', 'VersionCompassEnvironmentData', 'VersionCompassEditions', 'VersionCompassForwarderData', 'VersionCompassSOARData'];
  function safe(value) {
    if (!value || typeof value !== 'object') return true;
    for (const key of Object.keys(value)) {
      if (key === '__proto__' || key === 'prototype' || key === 'constructor' || !safe(value[key])) return false;
    }
    return true;
  }
  async function digest(value) {
    const text = JSON.stringify(value);
    if (!globalThis.crypto?.subtle) return window.VersionCompassHash(text);
    const bytes = new TextEncoder().encode(text);
    const result = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(result)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  // A page has one content generation. Concurrent and repeat calls share the same result.
  let pending;
  window.VersionCompassContent = { status: 'loading', loaded:false, revision: null, engineRevision:null,
    load() { return pending ||= load.call(this); } };
  async function load() {
    const pin = window.VersionCompassRevision?.pin;
    const exact = m => m && pin && pin.schemaVersion===1 && /^content-[a-f0-9]{24}$/.test(pin.revision)
      && /^engine-[a-f0-9]{20}$/.test(pin.engineRevision) && /^[a-f0-9]{64}$/.test(pin.digest)
      && Number.isInteger(pin.recordCount) && pin.recordCount>0
      && ['schemaVersion','revision','engineRevision','digest','recordCount'].every(k=>m[k]===pin[k]);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const manifestResponse = await fetch('content-manifest.json', { cache: 'no-store', signal: controller.signal });
      if (!manifestResponse.ok) throw Error('Publication manifest unavailable');
      const expected = await manifestResponse.json();
      if (!exact(expected)) throw Error('Manifest belongs to a different build');
      const readerType = 'application/vnd.versioncompass.reader.v1+json';
      const readerDigest = window.VersionCompassRevision.readerDigest;
      const pinned = typeof readerDigest === 'string' && /^[a-f0-9]{64}$/.test(readerDigest);
      const response = await fetch('/api/content/bundle?revision=' + encodeURIComponent(expected.revision), {
        cache: 'no-store', signal: controller.signal, ...(pinned ? { headers: { Accept: readerType } } : {})
      });
      if (!response.ok) throw Error('Published content unavailable');
      const bundle = await response.json(), m = bundle.manifest;
      const storage = response.headers?.get('X-VersionCompass-Storage');
      if (!exact(m) || Object.keys(bundle.globals||{}).length!==globals.length ||
          globals.some(k => !bundle.globals?.[k]) || !safe(bundle.globals)) throw Error('Published content mismatch');
      if (response.headers?.get('Content-Type')?.split(';')[0].trim().toLowerCase() === readerType) {
        if (!pinned || storage !== 'bundled' || response.headers.get('X-VersionCompass-Content') !== m.revision ||
            response.headers.get('X-VersionCompass-Engine') !== m.engineRevision ||
            Object.keys(bundle).length !== 2 || !safe(m) || await digest(bundle) !== readerDigest)
          throw Error('Reader representation mismatch');
      } else {
        // Older servers and independently stored revisions must prove the full catalog.
        if (bundle.catalog?.schemaVersion !== 1 || !Array.isArray(bundle.catalog.records) ||
            bundle.catalog.records.length !== m.recordCount || !safe(bundle.catalog) ||
            await digest({ schemaVersion: 1, globals: bundle.globals, catalog: bundle.catalog }) !== m.digest)
          throw Error('Published catalog mismatch');
      }
      // Atomic assignment after complete validation. Never mix API and adapter datasets.
      const delivery = storage === 'bundled' ? 'bundled' : storage === 'd1' ? 'database' : 'unreported';
      for (const key of globals) window[key] = bundle.globals[key];
      this.status = delivery; this.revision = m.revision; this.engineRevision = m.engineRevision;
      this.loaded = true;
      document.documentElement.dataset.contentDelivery = delivery;
      document.documentElement.dataset.contentRevision = m.revision;
      return true;
    } catch {
      this.status = 'bundled-fallback'; this.loaded = false;
      this.revision = null; this.engineRevision = null;
      delete document.documentElement.dataset.contentRevision;
      document.documentElement.dataset.contentDelivery = 'bundled-fallback';
      return false;
    } finally { clearTimeout(timeout); }
  }
}());
