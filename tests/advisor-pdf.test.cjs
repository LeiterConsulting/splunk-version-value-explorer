const test = require('node:test');
const assert = require('node:assert/strict');

const verifier = import('../tools/export-verification/advisor-scoped.mjs');
const footer = 'Version Compass · Independent public-source report';
const url = 'https://example.org/record';
const links = 'Page Type URL\n1 Annotation ' + url + '\n';
const warning = 'No current recommendation is available for this decision.';
const evidence = 'Independent verification required. Source checked 2026-11-21. ' + url;
const pause = {pdfText: warning + evidence, required: [warning, evidence, 'Decision brief'], urls: [url]};

function report(separator) {
  return '1' + separator + footer + '\nDecision brief\n' +
    'This preserved brief deliberately includes them.\n' + warning + '\n\f' +
    '2' + separator + footer + '\n' + evidence + '\nCurrent coverage and exclusions\n\f';
}

test('Advisor accepts both numbered Poppler footer layouts only at page starts', async () => {
  const {checkAdvisorPdfContent: check} = await verifier;
  for (const separator of [' ', '\n']) {
    const raw = report(separator);
    check(raw, links, pause);
    check(raw.replaceAll('\n', '\r\n'), links, pause);
    for (const bad of [
      raw.replace('\f2', '\f1'), raw.replace('\f2', '\f02'), raw.replace('\f2', '\f3'),
      raw.replace('\f2', '\f'), raw.replace('\f2', '\f\n2'), raw.replace(footer, footer + ' extra'),
      raw.replace('\f', '\f\f'), raw.slice(0, -1)
    ]) assert.throws(() => check(bad, links, pause), /Invalid Advisor PDF footer|page terminator/);
  }
  for (const invalid of ['  ', '\t', '\n\n']) {
    assert.throws(() => check(report(invalid), links, pause), /Invalid Advisor PDF footer/);
  }
});

test('Advisor preserves body text, qualifications, evidence dates and embedded links', async () => {
  const {checkAdvisorPdfContent: check} = await verifier;
  for (const separator of [' ', '\n']) {
    const raw = report(separator);
    for (const bad of [
      raw.replace(warning, ''), raw.replace(warning, 'Recommended.'),
      raw.replace('2026-11-21', '2026-11-22'), raw.replace(url, url + '/other'),
      raw.replace(evidence, 'Supported.\n' + evidence),
      raw.replace(evidence, '2' + separator + footer + '\n' + evidence)
    ]) assert.throws(() => check(bad, links, pause), /decision or evidence mismatch/);
    assert.throws(() => check(raw.replace('Decision brief', ''), links, pause), /Missing Advisor PDF evidence/);
    assert.throws(() => check(raw.replace('Decision brief', 'Decision brief Advisor recommendation'), links, pause),
      /advisorrecommendation/);
    for (const bad of ['Page Type URL\n', links.replace(url, url + '/other'), links + '2 Annotation ' + url + '/extra\n']) {
      assert.throws(() => check(raw, bad, pause), /Advisor PDF links drifted/);
    }
  }
});
