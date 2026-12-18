import assert from 'node:assert/strict';

const edition = 'editions-88-investigation-aggregation';
const group = 'Essentials (also in Premier)';
const feature = 'Investigation Aggregation';
const history = 'Edition release history · ES 8.8';
const premier = 'Premier column';
const normalize = value => value.replace(/\s+/g, ' ').trim();

function checkVisible(locator, message) {
  return locator.waitFor({state: 'visible', timeout: 5000}).catch(error => {
    throw new Error(message, {cause: error});
  });
}

export async function assertScopedScreen(page, route) {
  if (route.id === 'cloud-107') {
    const card = page.locator('#technical-content .technical-item').filter({
      has: page.locator('h4').filter({hasText: /^Cloud app Python runtime/})
    });
    const panel = page.locator('#technical-panel');
    const summary = panel.locator('summary');
    const wasOpen = await panel.evaluate(element => element.open);
    if (!wasOpen) await summary.click();
    try {
      const value = card.locator('.technical-transition > div:last-child strong');
      await checkVisible(value, 'Cloud 10.7 runtime target state not visible');
      const text = normalize(await value.innerText());
      for (const phrase of route.sourceReadback.phrases) assert(text.includes(phrase), 'Cloud runtime row missing: ' + phrase);
      await checkVisible(card.locator('a[href="' + route.sourceReadback.urls[0] + '"]').first(), 'Cloud runtime citation not visible');
    } finally {
      if (!wasOpen) await summary.click();
    }
  } else if (route.id === edition) {
    const timeline = page.locator('#edition-timeline');
    await checkVisible(timeline.getByRole('heading', {name: 'ES 8.8 · edition highlights', exact: true}), 'ES 8.8 history not visible');
    const card = timeline.locator('article').filter({has: page.getByRole('heading', {name: group, exact: true})});
    await checkVisible(card.getByText(feature, {exact: true}), 'ES 8.8 Essentials does not list Investigation Aggregation');
    const sources = page.locator('details.edition-provenance');
    const summary = sources.locator('summary');
    const wasOpen = await sources.evaluate(element => element.open);
    if (!wasOpen) await summary.click();
    try {
      await checkVisible(sources.locator('a[href="' + route.sourceReadback.urls[0] + '"]'), 'ES 8.8 matrix citation not visible');
    } finally {
      if (!wasOpen) await summary.click();
    }
  }
}

export async function assertScopedOffline(page, route) {
  if (route.id !== edition) return;
  const section = page.locator('#edition-report-history');
  await checkVisible(section.getByRole('heading', {name: history, exact: true}), 'Saved HTML has wrong edition history');
  const essentials = section.locator('h3').filter({hasText: group}).locator('xpath=following-sibling::*[1][self::ul]');
  await checkVisible(essentials.getByText(feature, {exact: true}), 'Saved HTML lost the Essentials feature assignment');
}

export function assertScopedPdf(rawText, route) {
  if (route.id !== edition) return;
  const lines = rawText.split(/[\n\f]/).map(normalize).filter(Boolean);
  const start = lines.indexOf(history);
  assert(start >= 0 && lines.lastIndexOf(history) === start, 'PDF must contain one exact ES 8.8 history heading');
  const essentials = lines.findIndex((line, i) => i > start && line === group);
  const end = lines.findIndex((line, i) => i > essentials && line === premier);
  assert(essentials > start && end > essentials, 'PDF lost ES 8.8 edition group boundaries');
  assert(lines.slice(essentials + 1, end).some(line => line.replace(/^•\s*/, '') === feature),
    'PDF lost the Essentials feature assignment');
}
