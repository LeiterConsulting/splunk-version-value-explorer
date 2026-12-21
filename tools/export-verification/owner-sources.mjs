// Record the exact source transport available to this runner. Owners assess the cited passages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {sourceResolution} from './owner-source-evidence.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {itsiEditorialScope} from './owner-itsi-scope.mjs';
const require = createRequire(import.meta.url);
const {dayOf} = require('../../scripts/lib/reader-review.cjs');

function sourceIdentity(url) {
  const parsed = new URL(url);
  return parsed.origin + decodeURI(parsed.pathname).replace(/\/+$/,'');
}
async function retrieve(url, allowedHosts, fetchPage, trace, exact) {
  const signal = AbortSignal.timeout(20000);
  let target = new URL(url);
  for (let redirect = 0; redirect <= 5; redirect++) {
    assert(target.protocol === 'https:' && !target.username && !target.password && allowedHosts.includes(target.hostname), 'Outside registered public source hosts');
    trace.urls.push(target.href);
    const response = await fetchPage(target,{redirect:'manual',signal,headers:{'User-Agent':'VersionCompass public documentation review'}});
    if ([301,302,303,307,308].includes(response.status)) {
      trace.redirected = true;
      await response.body?.cancel();
      if (exact) return {http:response.status, finalUrl:target.href, status:'blocked', reason:'Exact review source redirected'};
      assert(response.headers.has('location'), 'Redirect without a destination');
      target = new URL(response.headers.get('location'),target);
      continue;
    }
    const record = {http:response.status, finalUrl:target.href, contentType:response.headers.get('content-type')};
    if (!response.ok) { await response.body?.cancel(); return {...record,status:'blocked',reason:'HTTP '+response.status}; }
    const hash = createHash('sha256');
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      assert(size <= 16 * 1024 * 1024,'Source exceeds 16 MiB inspection limit');
      hash.update(chunk); chunks.push(chunk);
    }
    const body = Buffer.concat(chunks).toString('utf8');
    const title = (body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim();
    const blocked = !size || /site unavailable|access denied|just a moment|page not found|request rejected|attention required/i.test(title);
    return {...record,status:blocked ? 'blocked' : 'received',bytes:size,sha256:hash.digest('hex'),title};
  }
  throw Error('Too many source redirects');
}
export async function collectOwnerSources(registry, watchId, handoff, scope, fetchPage = fetch) {
  const sections = registry.capabilities.filter(cap => cap.mandatory && cap.primaryOwner === watchId);
  assert(sections.length, 'Choose a registered primary owner');
  const byUrl = new Map();
  const exactUrls = new Set();
  function register(url, reference) {
    if (!byUrl.has(url)) byUrl.set(url, []);
    byUrl.get(url).push(reference);
  }
  for (const cap of sections) for (const source of cap.sources) {
    register(source.url,{capabilityId:cap.id,sourceId:source.id,section:source.section});
    if (source.exactReview) exactUrls.add(source.url);
  }
  for (const {url,...reference} of scope?.sources ?? []) {
    if (!byUrl.get(url)?.some(row => isDeepStrictEqual(row,reference))) register(url,reference);
  }
  const required = new Set(scope?.sources.map(source => sourceIdentity(source.url)));
  const queue = [...byUrl.keys()];
  const sources = [];
  async function consume() {
    for (let url; (url=queue.shift());) {
      let record;
      const trace = {urls:[],redirected:false};
      const exact = exactUrls.has(url);
      try { record = await retrieve(url,registry.publicSourceHosts,fetchPage,trace,exact); }
      catch (error) { record = {status:'blocked',reason:error.message}; }
      const row = {url,...record,checkedAt:new Date().toISOString(),requiredBy:byUrl.get(url)};
      row.resolution = sourceResolution(row,scope || exact ? null : handoff,dayOf(row.checkedAt));
      if (scope) {
        // A failed redirect has unresolved overlap. A redirect of a selected
        // source cannot stand in for its exact source URL and reviewed section.
        let requiredForCandidate = required.has(sourceIdentity(url));
        let ambiguous = false;
        try {
          requiredForCandidate ||= trace.urls.some(url => required.has(sourceIdentity(url)));
          ambiguous = trace.redirected && (requiredForCandidate ? row.finalUrl !== url : row.status !== 'received');
        } catch { ambiguous = true; }
        Object.assign(row,{attemptedUrls:trace.urls,requiredForCandidate,ambiguous,sourceReviewCredit:0});
      }
      sources.push(row);
    }
  }
  await Promise.all([consume(),consume(),consume()]);
  sources.sort((a,b) => a.url.localeCompare(b.url));
  const blocked = sources.some(source => scope ?
    source.ambiguous || (source.requiredForCandidate && source.status !== 'received') :
    source.resolution.method === 'unresolved');
  return {watchId,checkedAt:new Date().toISOString(),sources,blocked,
    ...(scope ? {sourceScope:scope.capabilityId,sourceReviewCredit:0} : {}),
    qualification:'Direct HTTP results and independently source-bound owner assessments are recorded separately.'};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [watchId,handoffFile] = process.argv.slice(2);
  const registry = require('../../content/automation-coverage.json');
  const handoff = handoffFile ? JSON.parse(fs.readFileSync(handoffFile,'utf8')) : null;
  const head = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  if (handoff) {
    assert(handoff.watchId === watchId && handoff.head === head && Array.isArray(handoff.assessedSources),
      'Use the source-bound handoff from this owner and exact checkout');
  }
  const scope = itsiEditorialScope(watchId,handoff?.base,head);
  assert(isDeepStrictEqual(scope,handoff?.itsiScope ?? null), 'ITSI source scope differs from the checked-out candidate');
  const report = await collectOwnerSources(registry,watchId,handoff,scope);
  console.log(JSON.stringify(report,null,2));
  if (report.blocked) process.exitCode = 2;
}
