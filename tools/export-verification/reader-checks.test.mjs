import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {checkReaderSurface} from './reader-checks.mjs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {checkReaderReport,gotoReaderPage} from './reader-report.mjs';
import {checkAdvisorPixels} from './visual-evidence.mjs';
import {createRequire} from 'node:module';

test('Advisor evidence must show the heading, even when layout fits and chrome is painted', async () => {
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.setContent('<header>Advisor</header><h2 style="color:black">Paused decision brief</h2>');
    const frame=await page.locator('h2').evaluate(el=>{
      const r=document.createRange();
      r.selectNodeContents(el);
      const b=r.getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,lines:[{
        x:Math.floor(b.x),y:Math.floor(b.y),w:Math.ceil(b.width),h:Math.ceil(b.height),rgb:[0,0,0]
      }]};
    });
    const good=await page.screenshot();
    await checkAdvisorPixels(page,good,frame);
    for (const style of ['body{visibility:hidden}', 'h2{visibility:hidden}', 'h2{color:white!important}']) {
      const bytes=await page.screenshot({style});
      await assert.rejects(checkAdvisorPixels(page,bytes,frame),/heading missing from captured pixels/);
    }
    await assert.rejects(checkAdvisorPixels(page,good,{...frame,width:1440}),/image size/);
  } finally { await browser.close(); }
});

test('Cloud environment text stays light on the map without recoloring native fields', async () => {
  const load=createRequire(import.meta.url);
  const server=createServer(load('../../scripts/preview.cjs'));
  const browser=await chromium.launch();
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage();
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    for (const cisco of [false,true]) for (const width of [390,1440]) {
      await page.setViewportSize({width,height:1000});
      await page.goto(origin+'/?product=platform&platform=cloud&from=10.6&to=10.7'+(cisco?'&theme=cisco':''));
      await page.locator('.vc21-comparison #environment-controls summary').waitFor();
      for (const open of [false,true]) {
        const result=await page.evaluate(({cisco,open})=>{
          if(document.documentElement.classList.contains('theme-cisco')!==cisco) throw Error('Wrong Cloud theme');
          const panel=document.querySelector('#environment-controls');
          panel.open=open;
          const labels=panel.querySelectorAll(open?'summary,summary span,p,label,button':'summary,summary span');
          return {
            text:[...labels].map(el=>getComputedStyle(el).color),
            fields:[...panel.querySelectorAll('select')].map(el=>{
              const s=getComputedStyle(el);
              return [s.color,s.backgroundColor];
            })
          };
        },{cisco,open});
        assert.deepEqual(result.text,Array(open?9:2).fill('rgb(255, 255, 255)'));
        const palette=cisco?['rgb(237, 245, 255)','rgb(18, 33, 55)']:['rgb(24, 38, 31)','rgb(255, 255, 255)'];
        assert.deepEqual(result.fields,Array(4).fill(palette));
      }
    }
  } finally { await browser.close(); server.close(); }
});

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
