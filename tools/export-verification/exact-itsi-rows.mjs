// Expected values from the scope-limited ITSI approval of Dec 20, 2026.
// Reassess on changes. Never derive them from the displayed comparison.
import assert from 'node:assert/strict';
const url = 'https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/about-splunk-ai-assistant/about-splunk-ai-assistant';
const floors = [['ITSI version','5.0.0'],['SAIA app version','2.2.0'],['Splunk MCP Server version','1.2.1']];
const compact = s => s.replace(/\s+/g,'').toLowerCase();

export async function checkRows(page,offline=false) {
  const root = offline ? 'section.report-section' : '#advisor-result';
  const rows = page.locator(root+' .advisor-result[data-outcome="no_change"] tbody tr');
  assert.equal(await rows.count(),3,'Expected three ITSI minimum comparisons');
  for (const [label,floor] of floors) {
    const row = rows.filter({has:page.getByRole('rowheader',{name:label,exact:true})});
    assert.equal(await row.count(),1,label+' row');
    const cells = row.locator('td');
    assert.equal(await cells.count(),3);
    assert(await cells.evaluateAll(nodes => nodes.every(cell =>
      cell.checkVisibility({visibilityProperty:true,opacityProperty:true}) && cell.getClientRects().length)));
    assert.equal(await cells.nth(0).innerText(),floor,label+' reported input');
    const minimum = cells.nth(1);
    assert.equal((await minimum.innerText()).split('\n')[0].trim(),floor,label+' minimum');
    assert.equal(await cells.nth(2).innerText(),'Meets this minimum only',label+' comparison');
    const cite = minimum.locator('a.advisor-citation');
    assert.equal(await cite.count(),1);
    assert(await cite.isVisible());
    const href = await cite.getAttribute('href');
    if (offline) {
      assert.equal(href,'#advisor-source-aiSaiaAbout240');
      assert.equal(await page.locator(href+' a').getAttribute('href'),url);
    } else assert.equal(href,url);
  }
}

export function checkPrintedRows(text,urls) {
  assert(urls.includes(url),'Missing ITSI 2.4.0 citation');
  for (const [label,floor] of floors) {
    const parts=compact(text).split(compact(label+floor+floor+'['));
    assert.equal(parts.length,2,label+' minimum in PDF');
    assert(/^\d+\]saia2\.4\.0anditsitsisubagentmeetsthisminimumonly/.test(parts[1]),label+' comparison in PDF');
  }
}
