import assert from 'node:assert/strict';
import fs from 'node:fs';

// Independent of the writer. Compare the original report and the reopened document,
// resolving each short reference back to the particular entry it replaced.
export function sourceFacts(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const facts={};
  for(const link of doc.querySelectorAll('.claim-evidence > .evidence-context > ul > li > a:first-child[href]')){
    let href=link.getAttribute('href');
    if(href.startsWith('#'))href=doc.getElementById(href.slice(1))?.querySelector(':scope > a[href]')?.getAttribute('href');
    if(!href||Object.hasOwn(facts,href))continue;
    const d=window.VersionCompassAnswers?.sourceDetail?.(href)??window.VersionCompassHealth?.describe?.(href);
    if(d&&!d.unavailable)facts[href]={coverage:d.coverage,hold:!!d.holds.length,gap:!!d.dateGap,conflict:d.flags.includes('conflict')};
  }
  return facts;
}

export function compareReport({html,url,revision,facts}) {
  const ensure=(test,reason)=>{if(!test)throw Error('Saved HTML: '+reason)};
  const select=(root,q)=>Array.from(root.querySelectorAll(q));
  const raw=new DOMParser().parseFromString(html,'text/html').body;
  raw.querySelectorAll('script,iframe,object,embed,form,button,input,select,link,style,.technical-summary-action,.technical-summary-icon').forEach(n=>n.remove());
  const saved=document.body.cloneNode(true);
  const header=saved.firstElementChild;
  ensure(header?.matches('aside')&&header.querySelector('strong')?.textContent==='Preserved report snapshot'&&header.textContent.includes(' · '+revision),'identity');
  ensure(!saved.querySelector('[hidden],[inert],details:not([open]),[style]:not(col)'),'hidden content');
  const target=new URL(url),view=target.searchParams.get('view');
  if(view==='advisor'){
    const params=new URLSearchParams({view});
    for(const key of ['goal','theme'])if(target.searchParams.has(key))params.set(key,target.searchParams.get(key));
    target.search=params.toString();target.hash='';
  }else{
    if(target.searchParams.has('q'))target.searchParams.delete('q');
    if(!['#path-title','#approach-title','#value-title','#technical-title','#breaking-title','#readiness-title','#source-title','#compatibility-title'].includes(target.hash)||view!==null)target.hash='';
  }
  const back=header.querySelector('a');
  ensure(header.querySelectorAll('a').length===1&&back.getAttribute('href')===target.href&&back.textContent==='Open current guidance for these selections','selection backlink');
  // The report body can have a second backlink, with the product parameter
  // moved to preserve the fragment as an external link in a printed PDF.
  for(const link of select(saved,'.report-online a')){
    const u=new URL(link.getAttribute('href'),url),want=new URL(target);
    want.searchParams.sort();u.searchParams.sort();
    ensure(u.href===want.href,'embedded backlink');
  }
  header.remove();
  const refs=select(saved,'li.paper-use');
  const appendix=saved.querySelector('.paper-sources');
  const ids=new Map();
  for(const node of select(saved,'[id]'))ids.set(node.id,(ids.get(node.id)||0)+1);
  for(const a of select(saved,'a[href^="#"]'))ensure(ids.get(a.getAttribute('href').slice(1))===1,'missing or ambiguous local citation');
  const claims=select(raw,'.claim-evidence > .evidence-context');
  const kept=select(saved,'.claim-evidence > .evidence-context');
  ensure(claims.length===kept.length,'claim count');
  const total=select(saved,'.paper-label').length;
  if(refs.length) {
    ensure(appendix && saved.querySelectorAll('.paper-sources').length===1,'missing appendix');
    ensure(appendix.children.length===3&&appendix.firstElementChild?.textContent==='Source details by reference'&&
      appendix.children[1].textContent==='Each S number identifies one source entry, including the supporting section, recorded date and any limits. Identical entries appear once. Review dates apply only to the recorded scope.'&&
      appendix.children[2].matches('ul.paper-list'),'appendix guidance');
    const entries=select(appendix,'.paper-list > li');
    ensure(entries.length===total,'reference inventory');
    const used=new Set();
    for(const use of refs){
      const pointer=use.querySelector(':scope > a.paper-pointer');
      const label=pointer?.textContent;
      ensure(/^S[1-9]\d*$/.test(label) && pointer.getAttribute('href')==='#paper-source-'+label.slice(1),'reference label');
      const item=entries[Number(label.slice(1))-1]?.cloneNode(true),marker=item?.firstChild;
      ensure(marker?.matches?.('strong.paper-label')&&marker.id===pointer.hash.slice(1)&&marker.textContent===label&&marker.nextSibling?.textContent===' · ','reference target');
      marker.nextSibling.remove();marker.remove();
      const link=item.firstElementChild;
      ensure(link?.matches('a[href]')&&pointer.getAttribute('aria-label')===label+' · '+link.textContent,'source name');
      ensure(use.closest('.claim-evidence > .evidence-context'),'misplaced source use');
      let href=link.getAttribute('href');
      if(href.startsWith('#'))href=raw.querySelector(href+' > a[href]')?.getAttribute('href');
      const d=facts?.[href];
      ensure(d&&['outside','unassigned','assigned'].includes(d.coverage),'source status');
      const cues=[link.textContent,item.querySelector(':scope > .technical-source-role')?.textContent,
        ...select(item,'.health-badge').map(n=>n.textContent),
        d.coverage==='outside'&&'Outside check plan',d.coverage==='unassigned'&&'No assigned review',
        d.hold&&'Scoped hold',d.gap&&'Review date unknown',
        item.textContent.includes('Separate source history')&&'Separate source history',d.conflict&&'Needs reconciliation'];
      const notes=select(item,'.health-note,:scope > p').filter(n=>/A separate SOC workflow|does not verify this selection/.test(n.textContent));
      ensure(use.firstChild===pointer&&pointer.nextSibling?.nodeType===3&&pointer.nextSibling.textContent.trim()==='· '+[...new Set(cues.filter(Boolean))].join(' · '),'source risk cues');
      ensure(use.textContent.trim()===(label+' · '+[...new Set(cues.filter(Boolean))].join(' · ')+notes.map(n=>n.textContent).join('')).trim()&&use.children.length===1+notes.length,'source qualifications');
      used.add(label);use.replaceWith(item);
    }
    ensure(used.size===entries.length,'orphan reference');appendix.remove();
  } else ensure(!appendix&&!total,'unexpected appendix');
  // The one permissible shared note is exact and applies to every duplicate.
  const note='Source review dates apply only to the recorded scope. A reviewed document does not verify every claim that cites it.';
  const intro=saved.querySelector('.report-disclaimer + p');
  if(intro?.textContent===note+' Follow an S number for the full entry. Return with your browser’s Back button.'){
    const removed=select(raw,'.claim-evidence > .evidence-context > p.evidence-note').filter(n=>n.textContent===note&&!n.children.length);
    ensure(refs.length&&removed.length>1,'unsubstantiated shared note');
    intro.remove();for(const n of removed)n.remove();
  }
  // Only a verbatim repetition of the same card's heading and detail may be elided.
  let duplicates=0;
  for(const [i,node]of claims.entries()){
    const card=node.closest('.benefit-card'),label=node.firstChild;
    if(!card||label?.outerHTML!=='<strong>Claim:</strong>'||kept[i].firstChild?.textContent==='Claim:')continue;
    const copy=label.nextSibling,br=copy?.nextSibling;
    const title=card.querySelector(':scope > h3'),body=card.querySelector(':scope > p.detail');
    ensure(title&&body&&copy?.nodeType===3&&copy.textContent===' '+title.textContent+': '+body.textContent&&br?.nodeName==='BR'&&br.nextSibling?.textContent==='Applies to:','claim is not duplicated');
    label.remove();copy.remove();br.remove();duplicates++;
  }
  function semantic(root){
    // Compare the ordered words within each text node. Preserve boundaries between
    // words, section tags and links. Ignore spacing that the screen CSS supplies.
    const result=[];
    const walk=(n)=>{
      if(n.nodeType===3){const t=n.textContent.replace(/\s+/g,' ').trim();if(t)result.push(t);return}
      if(n.nodeType!==1)return;
      const wrapper=n.matches('div.snapshot-table')&&n.childElementCount===1&&n.firstElementChild.matches('table');
      const attrs=['id','scope','rowspan','colspan','aria-labelledby','aria-label','alt'].map(k=>n.getAttribute(k));
      if(n.matches('a[href]'))attrs.push(new URL(n.getAttribute('href'),url).href);
      if(!wrapper)result.push([n.tagName,...attrs]);
      for(const child of n.childNodes)walk(child);
      if(!wrapper)result.push('/'+n.tagName);
    };
    walk(root);return result.map(x=>JSON.stringify(x));
  }
  const a=semantic(raw),b=semantic(saved);
  for(let i=0;i<Math.max(a.length,b.length);i++)ensure(a[i]===b[i],'content or citation differs at '+i+' of '+a.length+' ('+b.length+' saved)');
  return {units:a.length,claims:claims.length,uses:refs.length,entries:total,duplicates};
}

// A historical comparison must link back to the exact two releases and
// cutoff. Derive this from the test route, then verify the visible controls
// and the application hook independently. Never trust a downloaded URL.
export function exactSnapshotTarget({route,theme,location,started,loaded,controls,hook}){
  assert(route.id.startsWith('exact-') && !route.invalid && !route.exportsBlocked);
  assert(['default','cisco'].includes(theme));
  const input=new URL('http://127.0.0.1:4173/?'+route.query);
  const params=input.searchParams;
  for(const key of params.keys()){
    assert(['view','component','from','to','asOf'].includes(key));
    assert.equal(params.getAll(key).length,1);
  }
  assert.equal(params.get('view'),'exact-releases');
  if(theme==='cisco')params.set('theme',theme);
  assert.equal(location,input.href,'Exact route moved');
  const day=t=>new Date(t).toISOString().slice(0,10);
  assert(Number.isFinite(started)&&started<=loaded&&loaded-started<86400000);
  if(!params.has('asOf'))assert.equal(day(started),day(loaded),'Date changed during selection');
  const selection={component:params.get('component')??'enterprise',
    from:params.get('from'),to:params.get('to'),asOf:params.get('asOf')??day(loaded)};
  assert(['enterprise','universal-forwarder'].includes(selection.component));
  for(const v of [selection.from,selection.to])assert.match(v,/^\d+(?:\.\d+){2,3}$/);
  assert.equal(day(selection.asOf),selection.asOf);
  assert.deepEqual(controls,selection,'Exact report controls differ');
  const link=new URL(input.origin+'/?'+new URLSearchParams({view:'exact-releases',...selection}));
  if(theme==='cisco')link.searchParams.set('theme',theme);
  link.hash=input.hash;
  assert.equal(hook,link.href,'Exact report did not pin the approved selection');
  // Both independent semantic checks and the writer apply fragment privacy.
  return link.href;
}

export async function checkSnapshot(page,reopened,expected,filename,exact){
  const raw=fs.readFileSync(filename,'utf8');
  const stamps=[...raw.matchAll(/<br>Captured ([\dT:.Z-]+) · (vc-[a-f0-9]{16})<br>/g)];
  assert.equal(stamps.length,1,'Saved HTML timestamp');
  const [,stamp,reader]=stamps[0];
  assert.equal(new Date(stamp).toISOString(),stamp);
  assert.equal(reader,expected.revision);
  const url=exact ? exactSnapshotTarget({...exact,location:page.url(),...await page.evaluate(()=>({
    controls:Object.fromEntries(['component','from','to','date'].map(k=>
      [k==='date'?'asOf':k,document.getElementById('exact-'+k).value])),
    hook:window.VersionCompassSnapshotUrl()
  }))}) : page.url();
  // Byte check for transport, including status labels and the privacy-filtered backlink.
  const rebuilt=await page.evaluate(({html,url,stamp})=>window.VersionCompassReports.snapshotDocument(html,url,stamp),{html:expected.html,url,stamp});
  assert(raw===rebuilt,'Saved HTML differs from the selected snapshot');
  const facts=await page.evaluate(sourceFacts,expected.html);
  return reopened.evaluate(compareReport,{html:expected.html,url,revision:reader,facts});
}
