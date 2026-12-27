// A single registered HTML document. No browser profile, navigation, redirects,
// JavaScript, embedded assets, installer links, retries or persisted cookies.
import { webkit } from 'playwright';
const url = 'https://www.splunk.com/en_us/download/previous-releases.html';
const browser = await webkit.launch({ timeout: 8000 });
try {
  const context = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  const res = await context.request.get(url, {timeout: 12000, maxRedirects: 0, maxRetries: 0});
  const status = res.status(), contentType = (res.headers()['content-type'] || '').slice(0,100);
  const body = status === 200 && res.url() === url && /^text\/html\b/i.test(contentType)
    && Number(res.headers()['content-length'] || 0) <= 8388608 ? await res.body() : Buffer.alloc(0);
  if (body.length > 8388608) throw Error('oversize');
  process.stdout.write(JSON.stringify({status, contentType, complete: body.length > 0}) + '\n');
  process.stdout.write(body);
} finally {
  await browser.close();
}
