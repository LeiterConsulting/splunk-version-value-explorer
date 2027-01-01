/* Public ES editions route; preserve the original preview URL as an alias. */
(async function () {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  // Consume at the next navigation even if the intended guide fails to load.
  // The public route alone controls which scripts are requested.
  const handoffEntry=params.get('product')==='platform'&&params.get('platform')==='enterprise'&&
    (!params.has('theme')||params.get('theme')==='cisco')&&!window.location.hash&&
    [...params.keys()].every(k=>['product','platform','theme'].includes(k)&&params.getAll(k).length===1);
  const handoffKey='versioncompass-advisor-handoff-v1';
  let note;
  try{
    const raw=window.sessionStorage?.getItem(handoffKey);
    if(raw!==null&&raw!==undefined){
      window.sessionStorage.removeItem(handoffKey);
      if(handoffEntry&&raw.length<=1024)note=JSON.parse(raw);
    }
  }catch{note=null;}
  const revision=window.VersionCompassRevision;
  const pinned=!!(document.currentScript || window.VersionCompassContent || revision);
  function fail() {
    const error=document.createElement('p'); error.setAttribute('role','alert');
    error.textContent='This view could not load a complete version. Please reload the page.';
    document.querySelector('main').replaceChildren(error);
  }
  if (pinned && (!revision?.scripts || !/^vc-[0-9a-f]{16}$/.test(revision.id))) return fail();
  // Plan once. Only dependencies common to both delivery modes may be
  // fetched before content verification. Execution waits for the selected
  // revision, the user's latest product choice and all script pins.
  const views = params.getAll('view');
  const product = params.get('product');
  function sectionForSelection() {
    const destination=window.VersionCompassNavigation?.selectedView?.(params);
    if(destination && destination!=='release-guide')return destination;
    // Standalone reader fixtures do not install the navigation controller.
    if (views.includes('es-editions') || params.getAll('preview').includes('es-editions')) return 'es-editions';
    for (const name of ['exact-releases','advisor','ai-availability','splunk-11']) if (views.includes(name)) return name;
    if (!views.length && ['soar','forwarders'].includes(product)) return product;
    return views.length===1 && views[0]==='about' ? 'about' : 'comparison';
  }
  const section = sectionForSelection();
  // The browser first jumps into the empty comparison. Correct the heading
  // after rendering, without changing focus, history or disclosure state.
  function pendingTechnicalLink() {
    const source = params.get('product') ?? 'platform';
    const platform = params.get('platform') ?? 'enterprise';
    const supported = section === 'comparison' ||
      (['soar', 'forwarders'].includes(section) && section === source);
    if (!supported || window.location.hash !== '#technical-title' ||
        params.getAll('product').length > 1 ||
        !['from','to'].every(key => params.getAll(key).length === 1 && params.get(key)) ||
        window.performance?.getEntriesByType?.('navigation')?.[0]?.type !== 'navigate') return;
    // Trust the rendered reader's own admission checks. An invalid URL can
    // still have a default selection, or a hidden heading from an earlier view.
    function ready(title) {
      if (!window.VersionCompassContent?.loaded || document.hidden ||
          window.location.hash !== '#technical-title' ||
          !title?.getClientRects().length || title.closest('[hidden],[inert]') ||
          !title.closest('#results') ||
          !['copy-link','print-report'].every(id => document.getElementById(id)?.disabled === false) ||
          (document.activeElement !== document.body && document.activeElement !== title)) return false;
      // Forwarders clears the report and disables both actions when blocked.
      // It does not expose the comparison page's selection API.
      if (section === 'forwarders') return title.closest('.forwarder-technical-section') !== null;
      const selection = window.VersionCompassPage?.getSelection();
      const link = window.VersionCompassPage?.getLinkContext();
      return selection?.product === source && link?.needsConfirmation === false &&
        (section === 'soar' || (link.hasRoute && !selection.environmentErrors?.length &&
          selection.platform === platform));
    }
    const stop = new AbortController();
    const cancel = () => stop.abort();
    const options = { capture: true, passive: true, signal: stop.signal };
    for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart', 'hashchange', 'popstate', 'pagehide']) {
      window.addEventListener(type, cancel, options);
    }
    // Assistive activation need not produce a key or pointer event first.
    for (const type of ['click', 'input', 'change', 'visibilitychange']) {
      document.addEventListener(type, cancel, options);
    }
    return {
      cancel,
      async settle() {
        if (stop.signal.aborted) return;
        const css = document.querySelector('link[rel="stylesheet"][href="perspectives.css"]');
        if (css && !css.sheet) {
          await new Promise(resolve => {
            const timer = setTimeout(() => { cancel(); resolve(); }, 1500);
            const done = () => { clearTimeout(timer); resolve(); };
            stop.signal.addEventListener('abort', done, { once: true });
            css.addEventListener('load', done, options);
            css.addEventListener('error', cancel, options);
          });
        }
        if (stop.signal.aborted) return;
        await document.fonts.ready;
        if (stop.signal.aborted) return;
        const latest = performance.now() + 4800;
        let end, y, last, quiet, samples;
        do {
          await new Promise(resolve => requestAnimationFrame(resolve));
          if (stop.signal.aborted) return;
          // Start the motion budget at the first observed frame. A suspended
          // callback proves neither scrolling nor rest. Never jump indefinitely late.
          const now = performance.now();
          end ??= Math.min(latest, now + 2400);
          if (now >= end) return cancel();
          if (last === undefined || now - last > 250 || window.scrollY !== y) {
            quiet = now;
            samples = 0;
          }
          y = window.scrollY;
          last = now;
          samples++;
        } while (samples < 3 || last - quiet < 100);
        if (stop.signal.aborted) return;
        const title = document.getElementById('technical-title');
        const panel = document.getElementById('technical-panel');
        if (!panel || panel.open || !ready(title)) return cancel();
        function reveal() {
          title.scrollIntoView({block:'start', behavior:'instant'});
          // Reveal the matching tab without focusing it or opening the panel.
          const nav = document.querySelector('.report-navigator');
          const tab = nav?.querySelector('button[data-target="technical-title"]');
          if (tab) {
            const bar = nav.getBoundingClientRect(), button = tab.getBoundingClientRect();
            if (button.right > bar.right || button.left < bar.left) {
              nav.scrollBy({left: button.left + button.width / 2 - bar.left - bar.width / 2, behavior:'instant'});
            }
          }
        }
        reveal();
        // A width change reflows the sections above the requested heading.
        // Follow only the untouched arrival, never a reader who moved on.
        const url = location.href, route = JSON.stringify(window.VersionCompassPage?.getSelection());
        const nav = document.querySelector('.report-navigator');
        if (!nav) return cancel();
        let width = innerWidth, yAtRest = scrollY, tabOffset = nav.scrollLeft, generation = 0;
        const moved = () => scrollY !== yAtRest || nav.scrollLeft !== tabOffset;
        function rememberPosition() {
          yAtRest = scrollY;
          tabOffset = nav.scrollLeft;
        }
        document.addEventListener('focusin', cancel, options);
        panel.addEventListener('toggle', cancel, options);
        window.addEventListener('scroll', () => {
          if (innerWidth === width && moved()) cancel();
        }, options);
        window.addEventListener('resize', () => {
          if (innerWidth === width) return;
          // A narrower or shorter document can clamp either scroll offset.
          // Yield to any further movement, including during the queued frames.
          width = innerWidth;
          rememberPosition();
          // Wait for both bar heights after the last width change. A frame
          // scheduled at an intermediate breakpoint can still see the old masthead.
          const request = ++generation;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (stop.signal.aborted || request !== generation || width !== innerWidth) return;
            if (moved() || location.href !== url || !ready(title) || panel.open ||
                JSON.stringify(window.VersionCompassPage?.getSelection()) !== route) return cancel();
            reveal();
            rememberPosition();
          }));
        }, options);
      }
    };
  }
  const technicalLink = pendingTechnicalLink();

  const plans = {
    'es-editions': ['content-revision.js','source-register.js','evidence.js','report-tools.js','decision-support.js','environment-data.js','environment.js','perspectives.js','editions-data.js','editions.js','navigation.js'],
    'exact-releases': ['content-revision.js','source-register.js','report-tools.js','data.js','guidance-data.js','exact-releases.js','exact-releases-view.js','exact-releases-ui.js','exact-releases-webmcp.js','navigation.js'],
    'advisor': ['content-revision.js','source-register.js','report-tools.js','environment-data.js','data.js','guidance-data.js','ai-availability.js','advisor-admission.js','advisor-goals.js','advisor.js','advisor-report.js','advisor-ui.js','navigation.js'],
    'ai-availability': ['content-revision.js','source-register.js','report-tools.js','environment-data.js','data.js','guidance-data.js','ai-availability.js','ai-availability-ui.js','navigation.js'],
    'splunk-11': ['content-revision.js','source-register.js','report-tools.js','data.js','guidance-data.js','prep11.js','prep11-ui.js','navigation.js'],
    'soar': ['content-revision.js','source-register.js','evidence.js','report-tools.js','environment-data.js','environment.js','data.js','product-data.js','guidance-data.js','comparison.js','guidance.js','soar-data.js','soar.js','soar-ui.js','webmcp.js','navigation.js'],
    'forwarders': ['content-revision.js','source-register.js','evidence.js','report-tools.js','data.js','product-data.js','comparison.js','environment-data.js','forwarders-data.js','forwarders.js','forwarders-ui.js','navigation.js'],
    'about': ['source-register.js','maintenance-status.js','daily-reviews.js','about.js','navigation.js'],
    comparison: ['content-revision.js','source-register.js','evidence.js','report-tools.js','decision-support.js','environment-data.js','environment.js','perspectives.js','data.js','product-data.js','guidance-data.js','comparison.js','guidance.js','release-print.js','app.js','soar-data.js','soar.js','webmcp.js','advisor-handoff.js','navigation.js']
  };
  const adapters = new Set(['data.js','product-data.js','guidance-data.js','environment-data.js','editions-data.js','forwarders-data.js','soar-data.js']);
  const files = plans[section].filter(f=>!revision||f!=='content-revision.js');
  // Every real reader needs the evidence controls. Only the comparison
  // and SOAR engines consume the route brief. Load each through the same
  // integrity, retry and refusal path before any dependent code runs.
  if (pinned) {
    const shared = ['answer-core.js'];
    if (section === 'comparison' || section === 'soar') shared.push('route-brief.js');
    files.splice(files.indexOf('source-register.js') + 1, 0, ...shared);
  }
  const common = files.filter(f=>!adapters.has(f));
  const valid = list=>!pinned || list.every(f=>/^sha256-[A-Za-z0-9+/]{43}=$/.test(revision.scripts[f]));
  const canHint = pinned && document.createElement('link').relList?.supports?.('preload');
  const hinted = new Set();
  function resource(el,attr,file) {
    if (pinned) el.integrity=revision.scripts[file];
    el[attr]=pinned ? file+'?vc='+revision.id : file;
  }
  function preload(list) {
    if (!canHint || !valid(list)) return;
    for (const file of list) {
      if (hinted.has(file)) continue;
      const hint=document.createElement('link');
      hint.rel='preload'; hint.as='script'; resource(hint,'href',file);
      document.head.appendChild(hint);
      hinted.add(file);
    }
  }
  let pendingProduct = null;
  const initialControls = window.VersionCompassContent ? [...document.querySelectorAll('input[name="product"]')] : [];
  const rememberProduct = event => { pendingProduct = event.target.value; };
  initialControls.forEach(input => input.addEventListener('change', rememberProduct));
  if (window.VersionCompassContent) {
    const request = window.VersionCompassContent.load();
    if (valid(files)) preload(common);
    await request;
  } else if (revision) window.VersionCompassContent = { status:'bundled-fallback', loaded:false };
  const current = window.VersionCompassContent;
  if (current) {
    const fallback = current.status === 'bundled-fallback';
    const message = fallback ? 'Static fallback. The published dataset could not be confirmed. Check the cited sources before using this guidance.' : '';
    window.VersionCompassDelivery = Object.freeze({
      message, delivery:current.status, contentRevision:window.VersionCompassRevision?.id || null,
      datasetRevision:current.loaded ? current.revision : null, engineRevision:current.loaded ? current.engineRevision : null
    });
    const notice=document.getElementById?.('vc-delivery-warning');
    if (notice && message) { notice.textContent=message; notice.hidden=false; }
  }
  initialControls.forEach(input => input.removeEventListener?.('change', rememberProduct));
  if (pendingProduct && pendingProduct !== (params.get('product') || 'platform')) {
    window.location.href = window.VersionCompassTheme?.href('?product=' + pendingProduct) || '?product=' + pendingProduct;
    return;
  }
  const queue = current?.loaded ? common : files;
  if (!valid(queue)) { technicalLink?.cancel(); return fail(); }
  preload(queue);
  // Reuse the same evidence model for this entry point. Failure of an
  // optional dependency may suppress the note, never the comparison.
  const handoffFiles=handoffEntry&&pinned&&current?.loaded?
    ['ai-availability.js','advisor-admission.js','advisor-goals.js','advisor.js']:[];
  if(handoffFiles.length){
    const css=document.createElement('link');
    css.rel='stylesheet';css.href='advisor.css';document.head.appendChild(css);
    preload(handoffFiles);
  }
  function load(files,optional=false) {
    function next() {
      if (!files.length) {
        if(optional){
          const value=note;
          note=null;
          if(value)window.VersionCompassAdvisorNote?.show(value);
        }else{
          window.VersionCompassAnswers?.mount();
          if (technicalLink) technicalLink.settle().catch(technicalLink.cancel);
          if(handoffFiles.length&&valid(handoffFiles))load(handoffFiles,true);
          else note=null;
        }
        return;
      }
      const file=files.shift();
      function append(direct) {
        const script=document.createElement('script');
        resource(script,'src',file);
        // WebKit can keep a rejected preload across a reload despite no-store.
        // Try the same pinned bytes once without the preload URL. Do not
        // advance the queue or change versions unless integrity succeeds.
        if (direct) script.src+='&direct=1';
        script.onload=next;
        script.onerror=!direct && hinted.has(file) ? ()=>append(true) : optional ? ()=>{note=null;} : () => { technicalLink?.cancel(); fail(); };
        document.body.appendChild(script);
      }
      append(false);
    }
    next();
  }
  if (section==='es-editions') {
    document.body.classList.add('editions-preview');
    document.querySelector('main').innerHTML = '<section class="hero"><p class="dek" role="status">Loading ES editions comparison…</p></section>';
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'editions.css'; document.head.appendChild(css);
  }
  if (section==='exact-releases') {
    document.querySelector('main').innerHTML='<section class="hero"><p role="status">Loading exact release pilot.</p></section>';
    for(const file of ['editions.css','exact-releases.css']){const css=document.createElement('link');css.rel='stylesheet';css.href=file;document.head.appendChild(css);}
  }
  if (section==='advisor') {
    document.querySelector('main').innerHTML='<section class="hero"><p role="status">Loading Advisor.</p></section>';
    for(const file of ['editions.css','perspectives.css','ai-availability.css','advisor.css']){const css=document.createElement('link');css.rel='stylesheet';css.href=file;document.head.appendChild(css);}
  }
  if (section==='ai-availability') {
    document.querySelector('main').innerHTML='<section class="hero"><p role="status">Loading AI Availability…</p></section>';
    for(const file of ['editions.css','perspectives.css','ai-availability.css']){const css=document.createElement('link');css.rel='stylesheet';css.href=file;document.head.appendChild(css);}
  }
  if (section==='splunk-11') {
    document.querySelector('main').innerHTML='<section class="hero"><p role="status">Loading Splunk 11.x preparation…</p></section>';
    for(const file of ['editions.css','perspectives.css','prep11.css']){const css=document.createElement('link');css.rel='stylesheet';css.href=file;document.head.appendChild(css);}
  }
  if (section==='soar') {
    document.querySelector('main').innerHTML=document.querySelector('.product-switcher').outerHTML+'<p role="status" class="soar-loading">Loading SOAR comparison…</p>';
  }
  if (section==='comparison') document.querySelectorAll('input[name="product"]').forEach(input => {
    if (!['soar','forwarders'].includes(input.value)) return;
    input.addEventListener('change', event => {
      event.stopImmediatePropagation();
      window.location.href = window.VersionCompassTheme?.href('?product='+input.value) || '?product='+input.value;
    });
  });
  load(queue);
}());
