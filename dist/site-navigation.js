/* One destination registry and disclosure controller for both public workspaces. */
(function (root) {
  'use strict';
  const destinations = Object.freeze([
    { id: 'release-guide', label: 'Release Guide', href: '/', group: 'explore', description: 'Compare versions and upgrade paths.' },
    { id: 'exact-releases', label: 'Exact Releases', href: '/?view=exact-releases', group: 'explore', badge: 'Bounded pilot', description: 'Trace assessed Enterprise 9.4/10.4 and UF release states.' },
    { id: 'es-editions', label: 'ES Editions', href: '/?view=es-editions', group: 'explore', description: 'Compare documented edition scope.' },
    { id: 'ai-availability', label: 'AI Availability', href: '/?view=ai-availability', group: 'explore', description: 'Check requirements and availability.' },
    { id: 'splunk-11', label: '11.x Prep', href: '/?view=splunk-11', group: 'explore', description: 'Review published preparation guidance.' },
    { id: 'advisor', label: 'Advisor', href: '/?view=advisor', badge: 'Work in progress', description: 'Assessed Splunk documentation for your goal' },
    { id: 'ripple', label: 'Ripple', href: '/ripple', description: 'Cisco exposure intelligence' },
    { id: 'about', label: 'About', href: '/?view=about', description: 'Project, sources and maintenance' }
  ].map(Object.freeze));
  function selected(url) {
    if (/^\/ripple(?:\/|$)/.test(url.pathname)) return 'ripple';
    return selectedView(url.searchParams);
  }
  // The active navigation and the loader must agree even for ambiguous URLs.
  // Destination-specific parsers still receive the original, unmodified query.
  function selectedView(params) {
    const views=params.getAll('view');
    if(views.includes('es-editions')||params.getAll('preview').includes('es-editions'))return 'es-editions';
    for(const key of ['exact-releases','advisor','ai-availability','splunk-11'])if(views.includes(key))return key;
    return views.length===1&&views[0]==='about'?'about':'release-guide';
  }
  function href(item, url) {
    const target = new URL(item.href, url);
    if (url.searchParams.getAll('theme').length === 1 && url.searchParams.get('theme') === 'cisco') target.searchParams.set('theme', 'cisco');
    return target.pathname + target.search + target.hash;
  }
  const api = { destinations, selected, selectedView, href };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!root.document) return;
  root.VersionCompassNavigation = api;
  const document = root.document, header = document.querySelector('.site-header');
  if (!header) return;
  const url = new URL(root.location.href), active = selected(url);
  if (url.searchParams.getAll('theme').length === 1 && url.searchParams.get('theme') === 'cisco') document.documentElement.classList.add('theme-cisco');
  const brand = header.querySelector('.brand');
  if (brand) brand.href = href({ href: active === 'ripple' ? '/ripple' : '/' }, url);
  header.classList.add('compass-masthead');
  const nav = header.querySelector('.site-nav') || header.appendChild(document.createElement('nav'));
  nav.className = 'site-nav global-navigation'; nav.id = 'global-navigation'; nav.setAttribute('aria-label', 'Main navigation');
  nav.replaceChildren();
  const explore = document.createElement('div'); explore.className = 'explore-disclosure';
  const trigger = document.createElement('button'); trigger.type = 'button'; trigger.className = 'explore-trigger';
  trigger.textContent = 'Explore'; trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', 'explore-destinations');
  if (destinations.find(item => item.id === active)?.group === 'explore') trigger.classList.add('is-current');
  const panel = document.createElement('div'); panel.id = 'explore-destinations'; panel.className = 'explore-destinations'; panel.hidden = true;
  const label = document.createElement('p'); label.className = 'nav-group-label'; label.textContent = 'Explore Version Compass'; panel.append(label);
  function link(item, detail) {
    const anchor = document.createElement('a'); anchor.href = href(item, url); anchor.dataset.siteLink = ''; anchor.dataset.destination = item.id;
    if (item.id === active) anchor.setAttribute('aria-current', 'page');
    const title = document.createElement('span'); title.textContent = item.label; anchor.append(title);
    if (item.badge) { const badge = document.createElement('small'); badge.className = 'nav-status'; badge.textContent = item.badge; anchor.append(badge); }
    if (detail) { const small = document.createElement('small'); small.textContent = item.description; anchor.append(small); }
    return anchor;
  }
  destinations.filter(item => item.group === 'explore').forEach(item => panel.append(link(item, true)));
  explore.append(trigger, panel); nav.append(explore);
  destinations.filter(item => !item.group).forEach(item => {
    if (!item.planned) { nav.append(link(item, item.id === 'ripple')); return; }
    const unavailable = document.createElement('span'); unavailable.className = 'nav-planned'; unavailable.setAttribute('aria-disabled', 'true');
    unavailable.title = item.description; unavailable.innerHTML = 'Advisor <small>Planned</small>'; nav.append(unavailable);
  });
  const menu = document.createElement('button'); menu.type = 'button'; menu.className = 'global-menu-toggle'; menu.textContent = 'Menu';
  menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-controls', nav.id); header.append(menu);
  const mobile = root.matchMedia('(max-width: 760px)');
  function closeExplore(restore) { panel.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (restore) trigger.focus(); }
  function openExplore(focus) { panel.hidden = false; trigger.setAttribute('aria-expanded', 'true'); if (focus) { const links = panel.querySelectorAll('a'); links[focus === 'last' ? links.length - 1 : 0].focus(); } }
  function closeMenu(restore) { header.classList.remove('menu-open'); menu.setAttribute('aria-expanded', 'false'); menu.textContent = 'Menu'; closeExplore(false); if (restore) menu.focus(); }
  trigger.addEventListener('click', () => panel.hidden ? openExplore() : closeExplore(false));
  trigger.addEventListener('keydown', event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); openExplore(event.key === 'ArrowUp' ? 'last' : 'first'); } });
  panel.addEventListener('keydown', event => {
    const links = [...panel.querySelectorAll('a')], index = links.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); links[event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length].focus();
    }
  });
  menu.addEventListener('click', () => { if (header.classList.contains('menu-open')) closeMenu(true); else { header.classList.add('menu-open'); menu.setAttribute('aria-expanded', 'true'); menu.textContent = 'Close'; openExplore(); trigger.focus(); } });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (mobile.matches && header.classList.contains('menu-open')) { event.preventDefault(); closeMenu(true); }
    else if (!panel.hidden) { event.preventDefault(); closeExplore(true); }
  });
  document.addEventListener('pointerdown', event => { if (!header.contains(event.target)) { closeExplore(false); if (header.classList.contains('menu-open')) closeMenu(false); } });
  document.addEventListener('focusin', event => { if (!header.contains(event.target)) { closeExplore(false); if (header.classList.contains('menu-open')) closeMenu(false); } else if (!explore.contains(event.target) && !mobile.matches) closeExplore(false); });
  mobile.addEventListener('change', () => { const focused = nav.contains(document.activeElement); closeMenu(false); if (focused && mobile.matches) menu.focus(); });
  root.addEventListener('pageshow', () => closeMenu(false));
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href]');
    if (!anchor || url.searchParams.get('theme') !== 'cisco') return;
    const target = new URL(anchor.href, root.location.href);
    if (target.origin === root.location.origin && !anchor.hasAttribute('download') && !target.hash) { target.searchParams.set('theme', 'cisco'); anchor.href = target.href; }
  });
  const measure = () => document.documentElement.style.setProperty('--compass-header-height', header.getBoundingClientRect().height + 'px');
  new ResizeObserver(measure).observe(header); measure();
}(typeof window === 'object' ? window : globalThis));

/* Screen primitives only. Decisions, deadlines and report contents remain with
   the route evaluators. No inputs, clipboard data or evidence are persisted. */
(function(root) {
  'use strict';
  const doc=root.document, registry=root.VersionCompassNavigation;
  if (!doc?.documentElement || !registry || !doc.querySelector('.compass-masthead')) return;
  const url=new URL(root.location.href), current=registry.selected(url);
  if (!['release-guide','advisor','ai-availability','splunk-11','exact-releases'].includes(current)) return;
  if (current==='release-guide' && url.searchParams.get('product')==='soar') return;
  const html=doc.documentElement, header=doc.querySelector('.compass-masthead');
  html.classList.add('vc21');
  html.dataset.workspace=url.searchParams.get('product')==='forwarders'&&current==='release-guide'?'forwarders':current;
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const brand=header.querySelector('.brand');
  brand.innerHTML='<svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="12" fill="var(--vc-forest)"/><path d="M30 9 24 24 10 30 16 16Z" fill="var(--vc-mint)"/><path d="M16 16 24 24 10 30Z" fill="white"/><circle cx="20" cy="20" r="2.5" fill="var(--vc-forest)"/></svg>Version<b>Compass</b>';
  // Add direct desktop links from the same registry. The complete disclosure
  // (including ES Editions), mobile keyboard order and strict URLs stay intact.
  const shortcuts=doc.createElement('nav');
  shortcuts.className='vc21-shortcuts';
  shortcuts.setAttribute('aria-label','Quick access');
  header.querySelector('.global-navigation').before(shortcuts);
  for(const id of ['release-guide','ai-availability','splunk-11','exact-releases']){
    const item=registry.destinations.find(d=>d.id===id);
    const link=doc.createElement('a');
    link.className='vc21-direct'; link.textContent=item.label;
    link.href=registry.href(item,url); link.title=item.description;
    if(id===current)link.setAttribute('aria-current','page');
    shortcuts.append(link);
  }
  const forward=doc.createElement('a');
  forward.href=registry.href({href:'/?product=forwarders&type=uf'},url);
  forward.className='vc21-direct';
  forward.textContent='Forwarders';
  if(html.dataset.workspace==='forwarders'){
    shortcuts.querySelector('[aria-current]')?.removeAttribute('aria-current');
    forward.setAttribute('aria-current','page');
  }
  shortcuts.lastChild.before(forward);
  const toggle=doc.createElement('button');
  toggle.type='button'; toggle.className='vc21-theme';
  toggle.title=html.classList.contains('theme-cisco')?'Switch to Compass colors':'Switch to Cisco colors';
  toggle.title+=' (reloads the page and clears unsaved inputs)';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor"/></svg>';
  // The existing route parsers own the theme parameter. Never reconstruct
  // a disallowed or ambiguous link, or send any form values to another route.
  if(url.searchParams.getAll('theme').length<=1&&(!url.searchParams.has('theme')||url.searchParams.get('theme')==='cisco')){
    toggle.addEventListener('click',()=>{
      const target=new URL(root.location.href);
      if(target.searchParams.has('theme'))target.searchParams.delete('theme');
      else target.searchParams.set('theme','cisco');
      // Only re-emit a validated return key for this same line view.
      const key=root.history.state?.vcUFReturn;
      if(html.dataset.workspace==='forwarders' && !target.hash && /^\d+(?:\.\d+){2,3}~\d+(?:\.\d+){2,3}~\d{4}-\d{2}-\d{2}$/.test(key||'')){
        target.hash='vc-uf-return='+key;
      }
      root.location.assign(target.href);
    });
    header.querySelector('.global-menu-toggle').before(toggle);
  }
  const progress=new Map();
  function checklist(title,values,key){
    if(!Array.isArray(values)||!values.length||!key)return '';
    // Keep the identity in memory only, use an opaque token in markup.
    const id=JSON.stringify([key,title,values]);
    if(!progress.has(id))progress.set(id,{token:String(progress.size),done:new Set()});
    const {token,done}=progress.get(id);
    return '<section class="vc21-list" data-vc-list="'+token+'"><div><h3>'+escape(title)+'</h3><span aria-live="polite">'+done.size+'/'+values.length+'</span></div>'+
      '<progress aria-label="Private checklist progress" max="'+values.length+'" value="'+done.size+'"></progress>'+
      values.map((v,n)=>'<label><input type="checkbox" autocomplete="off" data-vc-item="'+n+'" '+(done.has(n)?'checked':'')+'><span>'+escape(v)+'</span></label>').join('')+
      '<small>Private to this page. Checking items cannot clear a hold.</small></section>';
  }
  doc.addEventListener('change',ev=>{
    const box=ev.target.closest?.('[data-vc-list]');
    if(!box||!ev.target.matches('input[data-vc-item]'))return;
    const record=Array.from(progress.values()).find(v=>v.token===box.dataset.vcList);
    if(!record)return;
    const n=Number(ev.target.dataset.vcItem),bar=box.querySelector('progress');
    if(ev.target.checked)record.done.add(n);else record.done.delete(n);
    bar.value=record.done.size;
    box.querySelector('[aria-live]').textContent=bar.value+'/'+bar.max;
  });
  // Lines are shown in full or omitted. Never manufacture a bridge, collapse
  // unverified steps or convert a missing path into a two-point comparison.
  function route(path,hold=false,finalStep=false){
    if(!Array.isArray(path)||path.length<2||path.length>6||!path.every(x=>/^\d{1,2}\.\d{1,2}$/.test(x)))return '';
    const step=378/(path.length-1),points=path.map((v,n)=>[51+n*step,99-61*n/(path.length-1)]);
    const curve=points.map(([x,y],n)=>n?`C${x-step*.52} ${points[n-1][1]} ${x-step*.5} ${y} ${x} ${y}`:`M${x} ${y}`).join(' ');
    const nodes=points.map(([x,y],n)=>{
      const label=n===0?'Current':n===path.length-1?'Target':path.length<4?'Intermediate':'Step '+n;
      return `<g transform="translate(${x} ${y})"><circle r="17" fill="currentColor" opacity=".15"/><circle r="10" fill="var(--vc-forest)" stroke="currentColor" stroke-width="2"/><circle r="5" fill="currentColor"/><text y="-23">${escape(path[n])}</text><text y="36" class="vc21-sub">${label}</text></g>`;
    }).join('');
    const warningX=429-step/2, warningY=38+30.5/(path.length-1);
    // Receiver limitations belong to the named senders, never an inferred edge.
    const icon=hold && finalStep?'<g transform="translate('+warningX+' '+warningY+')"><rect x="-9" y="-9" width="18" height="18" rx="4" transform="rotate(45)" fill="#ffbe65"/><path d="M0-5V1M0 5v.2" stroke="#4a3008" stroke-linecap="round" stroke-width="2.5"/></g>':'';
    return `<svg class="vc21-route" role="img" viewBox="0 0 480 155" aria-label="General release lines ${path.join(' to ')}. ${hold?'Check the warning before acting.':'Confirm each step separately.'}"><path d="${curve}" fill="none" stroke="var(--vc-forest)" stroke-width="7"/><path d="${curve}" stroke="currentColor" fill="none" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>${nodes}${icon}</svg>`;
  }
  root.VC21=Object.freeze({route,checklist});
})(typeof window==='object'?window:globalThis);
