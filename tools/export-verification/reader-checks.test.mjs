import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {checkReaderSurface} from './reader-checks.mjs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {checkReaderReport,gotoReaderPage,verifyReportIdentity} from './reader-report.mjs';

test('reader checks require the quoted text in its visible region and a usable citation', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const proof = {capabilityId:'fixture',routeId:'fixture',region:'#answer',answer:'The verified example is visible.',
      sourceUrl:'https://help.splunk.com/example'};
    await page.setContent('<main><details><summary>Decision</summary><div id="answer">The verified example is visible.<p hidden>Hidden visitor answer.</p></div></details><p id="unrelated">A different answer.</p><a href="https://help.splunk.com/example">Official documentation</a></main>');
    await checkReaderSurface(page,[proof]);
    assert.equal(await page.locator('details').getAttribute('open'),null);
    for (const change of [{region:'#unrelated'},{answer:'Hidden visitor answer.'},{sourceUrl:'https://help.splunk.com/missing'}]) {
      await assert.rejects(checkReaderSurface(page,[{...proof,...change}]));
    }
  } finally {await browser.close();}
});

test('additional report citations must belong to the selected route', async () => {
  const route = {id:'guide',sourceReadback:{urls:['https://help.splunk.com/editions']}};
  const proof = {additionalCitationUrls:['https://help.splunk.com/unrelated']};
  await assert.rejects(checkReaderReport(null,'',route,[proof],''),/documented on the selected route/);
});

test('reader navigation stops at the first redirect, including a bookmarked fragment', async () => {
  let destinationHits=0;
  const server=createServer((request,response)=>{
    if (request.url.startsWith('/saved?')) {
      response.writeHead(307,{Location:'/destination'}).end();
    } else if (request.url === '/destination') {
      destinationHits++;
      response.writeHead(200,{'Content-Type':'text/html'}).end('<h1>Destination</h1>');
    } else response.writeHead(404).end();
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage(), origin='http://127.0.0.1:'+server.address().port;
    await assert.rejects(gotoReaderPage(page,origin+'/saved?q=one%2Ftwo&q=three#section'));
    assert.equal(destinationHits,0);
    const direct=await browser.newPage();
    await gotoReaderPage(direct,origin+'/destination#section');
    assert.equal(await direct.locator('h1').innerText(),'Destination');
    assert.equal(destinationHits,1);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
});

test('both exports require a single complete publication matching the screen',()=>{
  const loaded={revision:'content-abc',engineRevision:'engine-cafe',delivery:'bundled'};
  const marker='Dataset content-abc · Rules engine-cafe · Delivery bundled.';
  verifyReportIdentity('Report '+marker+' More text',loaded);
  verifyReportIdentity(marker.replace('content-','content-\n'),loaded);
  for(const text of ['',marker+marker,marker.replace('abc','123'),marker.replace('cafe','beef'),
      marker.replace('bundled','bundled-fallback'),marker.replace('bundled','database')]){
    assert.throws(()=>verifyReportIdentity(text,loaded),/publication differs/);
  }
});
