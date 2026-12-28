// Independent reader contract. Keep these expectations separate from the
// published dataset so a changed claim cannot redefine its own acceptance test.
import assert from 'node:assert/strict';

const routes = new Map([
  ['legacy', ['8.2', '9.4', ['9.4']]],
  ['enterprise-102-security-notice', ['10.0', '10.2', ['10.2']]],
  ['enterprise', ['9.4', '10.6', ['10.0', '10.2', '10.4']]]
]);
const advisory = id => 'https://advisory.splunk.com/advisories/SVD-2026-' + id;
const archive = 'https://www.splunk.com/en_us/download/previous-releases.html';
const maintenance = 'Enterprise 10.4 maintenance target';
const blocker = 'Target Enterprise 10.4.4';
const detail = 'SVD-2026-1007 lists Enterprise 10.4.0 through 10.4.3 as affected and 10.4.4 as the fixed release for this branch. Review later maintenance releases separately.';
const floorCopy = [
  'SVD-2026-1007 lists Enterprise 10.4.0 through 10.4.3 as affected. Check the individual advisory conditions for your deployment.',
  'For SVD-2026-1007, review Enterprise 10.4.4 or a later applicable maintenance release. Check the remediation steps for each affected component.'
];
const packageCopy = [
  'The October 21 advisory SVD-2026-1007 covers Enterprise 10.4.0 through 10.4.3. Check its applicability to your deployment before selecting a maintenance release.',
  'Check for a newer applicable 10.4 patch, validate the exact Enterprise package, apps and receiving requirements, and complete the applicable October advisory actions. Assess Universal Forwarder updates separately in the Forwarder guide.'
];
const history = [
  ['2026-10-09', 'Enterprise 10.4.3 minimum · 10.4.4 current', 'Added the earlier security evidence while retaining 10.4.4 as the target and excluding 10.4.2.'],
  ['2026-09-30', 'Splunk Enterprise 10.4.4', 'Advanced the current maintenance target to 10.4.4 while retaining 10.4.3 as the documented minimum and continuing to exclude 10.4.2.'],
  ['2026-09-26', 'Splunk Enterprise 10.4 maintenance line', 'Added the documented 10.4.3-or-higher target because 10.4.2 can block acknowledged forwarding pipelines.']
];
const compact = text => text.normalize('NFKC').toLowerCase().replace(/\s+|\u00ad/g, '');

function contract(route) {
  if (!routes.has(route.id)) return;
  const [from, to, versions] = routes.get(route.id);
  const query = new URLSearchParams(route.query.split('#')[0]);
  assert.deepEqual(['product','platform','from','to'].map(key => query.get(key)), ['platform','enterprise',from,to]);
  const rows = [];
  for (const version of versions) {
    const group = 'Enterprise ' + version, current = version === '10.4';
    rows.push({group, title:'October 21 Enterprise security advisories', links:[advisory(1007)], related:[1006,1008,1009]});
    rows.push({group, title:group + ' October security floor', links:[advisory(1007)], related:current ? [] : [1001,1008,1009], copy:current ? floorCopy : []});
    if (current) rows.push({group, title:maintenance, links:[archive,advisory(1007)], related:[], copy:packageCopy});
  }
  return {rows, includes104:versions.includes('10.4')};
}

function checkContext(text) {
  let body = compact(text);
  for (const phrase of [...floorCopy,...packageCopy,blocker,detail])
    assert(body.includes(compact(phrase)), 'Missing Enterprise advisory context: ' + phrase);
  const parts = body.split(compact(blocker)).slice(1);
  assert(parts.every(part => part.startsWith(compact(detail))), 'Enterprise blocker lost its adjacent explanation');
  assert(body.split(compact(detail)).length >= 3, 'Missing qualified Enterprise blocker evidence');
  for (const [date,version,fact] of history) {
    const record = compact('Superseded · Historical only · ' + version + fact);
    const offset = body.indexOf(record);
    assert(offset >= 0 && body.slice(Math.max(0,offset-75),offset).includes(date), 'Missing dated, superseded Enterprise history for ' + date);
    body = body.replaceAll(record, '');
  }
  for (const stale of ['Avoid 10.4.2 for acknowledged forwarding','10.4.2 can block acknowledged forwarding pipelines','never use 10.4.2','continuing to exclude 10.4.2','retaining 10.4.4 as the target and excluding 10.4.2'])
    assert(!body.includes(compact(stale)), 'Superseded Enterprise advice outside history');
}

export async function checkEnterpriseView(page, route, saved = false) {
  const spec = contract(route);
  if (!spec) return;
  // Inspect each source in its own card. A URL elsewhere in the report is
  // insufficient. For saved HTML follow the numbered references to their URLs.
  const view = await page.evaluate(saved => {
    const all = selector => [...document.querySelectorAll(selector)].filter(el => saved || !el.closest('#release-report,.edition-report'));
    const links = (el, selector) => [...el.querySelectorAll(selector)].map(a => {
      const ref = a.getAttribute('href') || '';
      const url = saved ? (/^#release-source-\d+$/.test(ref) && document.getElementById(ref.slice(1))?.querySelector(':scope > a[href]')?.getAttribute('href')) : ref;
      return {url, label:a.textContent.trim()};
    });
    return {
      cards:all('article.technical-item').map(el => ({
        group:el.closest('.technical-group')?.querySelector('.technical-group-head h3')?.textContent,
        title:el.querySelector('h4')?.firstChild?.textContent.trim(),
        // The saved report strips decoration classes from these two wrappers.
        // Keep the direct-child constraint so the evidence appendix cannot pass.
        copy:[...el.querySelectorAll(saved ? ':scope > div:not([class]) > p' : '.technical-explanation > p')].map(p => p.textContent),
        sources:links(el, saved ? ':scope > div:not([class]) > a' : '.technical-item-foot > a'),
        related:links(el,'.technical-advisories a')
      })),
      decisions:all('.decision-list > p').map(el => ({title:el.querySelector('strong')?.textContent, text:el.textContent, sources:links(el,'a')})),
      risks:all('article.breaking-item').map(el => ({title:el.querySelector('h3')?.textContent, detail:el.querySelector('h3 + p')?.textContent, sources:links(el,'.step-links a')})),
      text:document.body.textContent
    };
  }, saved);
  const urls = list => list.map(item => item.url);
  for (const row of spec.rows) {
    const matches = view.cards.filter(card => card.group === row.group && card.title === row.title);
    const label = row.group + ' / ' + row.title;
    assert.equal(matches.length, 1, 'Missing or duplicate card: ' + label);
    const [card] = matches;
    assert.deepEqual(urls(card.sources), row.links, label);
    assert.deepEqual(urls(card.related), row.related.map(advisory), 'Missing supplementary evidence: ' + label);
    row.related.forEach((id,i) => assert(card.related[i].label.startsWith('SVD-2026-' + id), label));
    for (const phrase of row.copy || []) assert(card.copy.some(line => line.includes(phrase)), 'Missing card qualification: ' + label);
  }
  if (!spec.includes104) return;
  const decisions = view.decisions.filter(row => row.title === maintenance);
  assert.equal(decisions.length, 1, 'Missing Enterprise maintenance decision');
  assert(decisions[0].text.includes(packageCopy[1]));
  assert.deepEqual(urls(decisions[0].sources), [archive,advisory(1007)]);
  const risks = view.risks.filter(row => row.title === blocker);
  assert.equal(risks.length, 1, 'Missing Enterprise blocker');
  assert.equal(risks[0].detail, detail);
  assert.deepEqual(urls(risks[0].sources), [advisory(1007)]);
  checkContext(view.text);
}

export function requireEnterprisePdf(route, expected) {
  const spec = contract(route);
  if (!spec) return;
  const sources = spec.rows.flatMap(row => [...row.links,...row.related.map(advisory)]);
  expected.readerSourceUrls = [...new Set([...(expected.readerSourceUrls || []), ...sources])];
  if (spec.includes104) (expected.requiredText ??= []).push(...floorCopy,...packageCopy,blocker,detail);
}

export function checkEnterprisePdf(route, text) {
  const spec = contract(route);
  if (!spec) return;
  if (spec.includes104) checkContext(text);
  const body = compact(text);
  for (const id of [1001,1006,1008,1009]) {
    // A mere citation in the source directory cannot satisfy the card count.
    const count = spec.rows.filter(row => row.related.includes(id)).length;
    assert.equal(body.match(new RegExp('svd-2026-' + id + '[↗]?\\[\\d+\\]', 'g'))?.length || 0, count, 'PDF supplementary citations for SVD-2026-' + id);
  }
}
