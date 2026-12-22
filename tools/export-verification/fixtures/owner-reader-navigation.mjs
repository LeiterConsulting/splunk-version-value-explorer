import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire,registerHooks} from 'node:module';

const require = createRequire(import.meta.url);
const manifest = require('../../../content/publication.json');
const {apex,www} = require('../../../worker/public-host-routing.cjs');
const scenario = process.env.VC_FIXTURE_NAVIGATION;
const navigations = new Map();
const manifests = new Map();
const privateProbe = 'synthetic-secret-url-and-scheduler-value';
const cleanupFixture = scenario?.startsWith('cleanup-');
const cleanupEvents = [];
let launches = 0;
if (scenario === 'cleanup-both-host-resources') {
  const originalRemove = fs.rmSync;
  fs.rmSync = (file,options) => {
    originalRemove(file,options);
    if (String(file).includes('/versioncompass-owner-')) {
      cleanupEvents.push('temporary-reports');
      throw Error(privateProbe);
    }
  };
}

globalThis.fetch = async (target,options) => {
  assert([apex,www].some(origin => target === origin+'/api/content/manifest'));
  assert.equal(options.redirect,'error');
  const count = (manifests.get(target) ?? 0) + 1;
  manifests.set(target,count);
  if (target.startsWith(apex+'/') && scenario === 'manifest-http') return new Response(privateProbe,{status:403});
  if (target.startsWith(apex+'/') && (scenario === 'manifest-offset' ||
      ['manifest-drift','cleanup-manifest'].includes(scenario) && count === 2)) {
    return Response.json({...manifest,revision:'content-beef',digest:'f'.repeat(64),privateProbe});
  }
  return Response.json(manifest);
};

globalThis.ownerNavigationFixture = {
  async launch(options) {
    assert.deepEqual(options,{headless:true});
    const launch = ++launches;
    let connected = true;
    return {
      isConnected: () => connected,
      version: () => scenario === 'privacy' ? privateProbe : '156.0.8078.79',
      close: async () => {
        if (cleanupFixture) cleanupEvents.push('browser');
        if (['cleanup-host','cleanup-manifest','cleanup-both-host-resources'].includes(scenario) ||
            scenario === 'cleanup-next-origin' && launch === 1) throw Error(privateProbe);
      },
      newContext: async options => {
        if (scenario === 'cleanup-setup' && options.offline) throw Error(privateProbe);
        return {close: async () => {
          if (cleanupFixture) cleanupEvents.push(options.offline ? 'offline-context' : 'reader-context');
          if (!options.offline && ['cleanup-route','cleanup-screen','cleanup-html','cleanup-pdf','cleanup-proxy'].includes(scenario)) {
            if (scenario === 'cleanup-screen') connected = false;
            throw Error(privateProbe);
          }
        },newPage: async () => {
        let matcher,intercept;
        const listeners = new Map();
        return {
          on: (name,handler) => { listeners.set(name,handler); },
          route: async (match,handler,options) => {
            assert.equal(options.times,1);
            matcher = match;
            intercept = handler;
          },
          goto: async href => {
            const url = new URL(href);
            if (cleanupFixture && options.offline) {
              assert.equal(url.protocol,'file:');
              cleanupEvents.push('reopened-html');
              return;
            }
            url.hash = '';
            assert([apex,www].includes(url.origin) && matcher(url));
            const count = (navigations.get(url.origin) ?? 0) + 1;
            navigations.set(url.origin,count);
            if (scenario === 'disconnect' && url.origin === apex) connected = false;
            const browserAbort = () => Error('page.goto: net::ERR_FAILED at '+href);
            if (!connected || scenario === 'generic-abort' || scenario === 'mixed' && url.origin === apex && count === 3) throw browserAbort();
            let aborted = false;
            await intercept({
              fetch: async options => {
                assert.deepEqual(options,{maxRedirects:0});
                if (scenario === 'proxy' || ['cleanup-next-origin','cleanup-proxy'].includes(scenario) && url.origin === apex) {
                  throw Error('route.fetch: net::ERR_TUNNEL_CONNECTION_FAILED at '+href);
                }
                if (scenario === 'mixed' && url.origin === apex && count === 2) throw Error('route.fetch: unknown failure');
                const status = scenario === 'mixed' && url.origin === apex && count === 1 ? 302 : 200;
                return {status: () => status,dispose: async () => {}};
              },
              abort: async () => { aborted = true; },
              fulfill: async ({response}) => { assert.equal(response.status(),200); },
            });
            if (aborted) throw browserAbort();
            if (scenario === 'privacy') {
              const failed = (url,type,errorText) => listeners.get('requestfailed')({
                url:() => url,resourceType:() => type,failure:() => ({errorText}),
              });
              failed(url.origin+'/reader.js?token='+privateProbe,'script','net::ERR_NAME_NOT_RESOLVED');
              failed(url.origin+'/data?token='+privateProbe,'fetch','ERR_'+privateProbe.toUpperCase().replaceAll('-','_'));
              failed('https://example.invalid/script?secret='+privateProbe,'script','net::ERR_CONNECTION_RESET');
              listeners.get('response')({url:() => url.origin+'/api/content/bundle?secret='+privateProbe,status:() => 503});
            }
          },
          waitForFunction: async (_inspect,requireSnapshot,{timeout}) => {
            assert.equal(requireSnapshot,true);
            assert.equal(timeout,15000);
            if (scenario === 'privacy') throw Object.assign(Error(privateProbe),{name:'TimeoutError'});
            const observed = scenario === 'screen' || cleanupFixture && !['cleanup-next-origin','cleanup-proxy'].includes(scenario) ? {...manifest,status:'bundled',loaded:true,
              contentRevision:manifest.revision,contentDelivery:'bundled'} : {status:'bundled-fallback'};
            return {jsonValue:async () => observed,dispose:async () => {}};
          },
          evaluate: async (_fn, input) => {
            if (!cleanupFixture) throw Error(privateProbe);
            if (options.offline && !input) return 'Dataset '+manifest.revision+' · Rules '+manifest.engineRevision+' · Delivery bundled.';
            if (input?.proof) {
              cleanupEvents.push(input.offline ? 'html' : 'screen');
              const blocked = scenario === (input.offline ? 'cleanup-html' : 'cleanup-screen');
              return {answer:!blocked,citation:true};
            }
            return true;
          },
          locator: () => ({click: async () => { assert(cleanupFixture); }}),
          waitForEvent: async event => {
            assert.equal(event,'download');
            return {saveAs: async file => fs.writeFileSync(file,'synthetic HTML')};
          },
          bringToFront: async () => {},
          emulateMedia: async () => {},
          pdf: async ({path}) => {
            cleanupEvents.push('pdf');
            fs.writeFileSync(path,'synthetic PDF');
          },
        };
      }}; },
    };
  },
};

registerHooks({resolve(specifier,context,nextResolve) {
  if (specifier !== 'playwright') return nextResolve(specifier,context);
  return {url:'data:text/javascript,export const chromium = globalThis.ownerNavigationFixture;',shortCircuit:true};
}});

process.on('exit',() => {
  // Independently count navigation attempts, including attempts the CLI does not report.
  console.error(JSON.stringify({...Object.fromEntries(navigations),...(cleanupFixture ? {cleanupEvents} : {})}));
});
