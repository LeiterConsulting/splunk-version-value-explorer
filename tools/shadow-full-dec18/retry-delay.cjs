'use strict';
const transient = new Set([408,425,429,500,502,503,504]);
const clock = x => Number.isSafeInteger(x) && x >= 0;
const imf = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;
const rfc850 = /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{2}-[A-Z][a-z]{2}-\d{2} \d{2}:\d{2}:\d{2} GMT$/;
const asc = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} (?: [1-9]|\d{2}) \d{2}:\d{2}:\d{2} \d{4}$/;

function parseRetryAfter(raw, receivedMs) {
  if (!clock(receivedMs)) return {kind:'invalid'};
  if (raw == null) return {kind:'absent'};
  if (typeof raw !== 'string') return {kind:'invalid'};
  const text = raw.trim();
  if (/^\d+$/.test(text)) {
    const t = receivedMs + Number(text)*1000;
    return clock(t) ? {kind:'seconds',targetMs:t} : {kind:'invalid'};
  }
  const utcForm = imf.test(text) || rfc850.test(text);
  if (!utcForm && !asc.test(text)) return {kind:'invalid'};
  const t=Date.parse(utcForm ? text : text+' GMT');
  return Number.isSafeInteger(t) && (!imf.test(text) || new Date(t).toUTCString()===text)
    ? {kind:'http-date',targetMs:t} : {kind:'invalid'};
}

function captureError(response, receivedMs = Date.now()) {
  return {http:response.status, receivedMs, retryAfter:response.headers.get('Retry-After')};
}

function decideRetry(error, state) {
  const {nowMs, cutoffMs, minimumBackoffMs, reserveMs, retryClaim} = state;
  if (![nowMs,cutoffMs,minimumBackoffMs,reserveMs,error?.receivedMs].every(clock)
    || error.receivedMs > nowMs || reserveMs === 0 || minimumBackoffMs === 0) return {action:'hold',reason:'invalid-timing'};
  if (retryClaim != null) return {action:'hold',reason:'dispatch-already-claimed'};
  if (!(transient.has(error.http) || (error.http == null && ['request-timeout','network-error'].includes(error.reason))))
    return {action:'hold',reason:'not-retryable'};
  const header = parseRetryAfter(error.retryAfter,error.receivedMs);
  if (header.kind === 'invalid') return {action:'hold',reason:'invalid-retry-after'};
  const notBeforeMs = Math.max(error.receivedMs+minimumBackoffMs,header.targetMs??0);
  const lastDispatchMs = cutoffMs-reserveMs;
  if (!clock(notBeforeMs) || Math.max(nowMs,notBeforeMs) >= lastDispatchMs)
    return {action:'hold',reason:'insufficient-time',notBeforeMs,lastDispatchMs};
  return {action:nowMs<notBeforeMs?'wait':'request-claim',notBeforeMs,lastDispatchMs,headerKind:header.kind};
}

// This only emits a planning decision; no network dispatch is authorized by
// request-claim until an immutable exact-attempt claim is saved and read back.
module.exports={parseRetryAfter,captureError,decideRetry};

