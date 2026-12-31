(function () {
  "use strict";

  const data = window.SPLUNK_DATA;
  const productInputs = Array.from(document.querySelectorAll('input[name="product"]'));
  const platformInputs = Array.from(document.querySelectorAll('input[name="platform"]'));
  const platformOptionLabels = Array.from(document.querySelectorAll("[data-platform-option]"));
  const journeyLegend = document.getElementById("journey-legend");
  const releaseSelectors = document.getElementById("release-selectors");
  const hostReleaseField = document.getElementById("host-release-field");
  const hostSelect = document.getElementById("host-release");
  const hostLabel = document.getElementById("host-label");
  const fromSelect = document.getElementById("from-release");
  const toSelect = document.getElementById("to-release");
  const fromLabel = document.getElementById("from-label");
  const toLabel = document.getElementById("to-label");
  const note = document.getElementById("selection-note");
  const compatibilityGate = document.getElementById("compatibility-gate");
  const pathKicker = document.getElementById("path-kicker");
  const pathIntro = document.getElementById("path-intro");
  const pathLine = document.getElementById("path-line");
  const pathCaption = document.getElementById("path-caption");
  const approachSection = document.getElementById("migration-approaches");
  const approachGrid = document.getElementById("approach-grid");
  const valueKicker = document.getElementById("value-kicker");
  const valueTitle = document.getElementById("value-title");
  const valueIntro = document.getElementById("value-intro");
  const valueBand = document.getElementById("value-band");
  const filters = document.getElementById("category-filters");
  const benefitGrid = document.getElementById("benefit-grid");
  const technicalKicker = document.getElementById("technical-kicker");
  const technicalTitle = document.getElementById("technical-title");
  const technicalIntro = document.getElementById("technical-intro");
  const technicalPanel = document.getElementById("technical-panel");
  const technicalSummaryTitle = document.getElementById("technical-summary-title");
  const technicalSummaryMeta = document.getElementById("technical-summary-meta");
  const technicalContent = document.getElementById("technical-content");
  const breakingKicker = document.getElementById("breaking-kicker");
  const breakingTitle = document.getElementById("breaking-title");
  const breakingIntro = document.getElementById("breaking-intro");
  const breakingList = document.getElementById("breaking-list");
  const readinessKicker = document.getElementById("readiness-kicker");
  const readinessTitle = document.getElementById("readiness-title");
  const readinessIntro = document.getElementById("readiness-intro");
  const readinessList = document.getElementById("readiness-list");
  const sourceTitle = document.getElementById("source-title");
  const sourceActions = document.getElementById("source-actions");
  const copyLinkButton = document.getElementById("copy-link");
  const printButton = document.getElementById("print-report");
  const shareStatus = document.getElementById("share-status");
  const printTitle = document.getElementById("print-title");
  const printSubtitle = document.getElementById("print-subtitle");
  // The generated HTML owns the static shell publication date, not engine code.
  // Capture it once so repeated renders never append another site suffix.
  const publicationSubtitle = printSubtitle.textContent + " · versioncompass.com";
  const printCompatibility = document.getElementById("print-compatibility");

  const defaults = {
    platform: {
      enterprise: { from: "9.4", to: "10.4" },
      cloud: { from: "9.3.2408", to: "10.8" },
      migration: { from: "9.4", to: "10.6" }
    },
    es: {
      enterprise: { host: "10.4", from: "7.3", to: "8.7" },
      cloud: { host: "10.6", from: "8.2", to: "8.7" }
    },
    itsi: {
      enterprise: { host: "10.4", from: "4.20", to: "5.0.2" },
      cloud: { host: "10.6", from: "4.20", to: "5.0" }
    },
    observability: {
      enterprise: { host: "9.4", from: "Nov 2024", to: "Sep 2026" },
      cloud: { host: "10.6", from: "Nov 2024", to: "Sep 2026" }
    }
  };

  const state = { product: "platform", platform: "enterprise", host: "", from: "9.4", to: "10.4", category: "All" };

  const { isCore, isMigration, isObservability, activeTrack, trackReleases, targetReleases, hostReleases, releasesBetween, shortestPath, selectedPath, enterpriseRoute, routeCondition, selectedFeatures, selectedTechnicalChanges, compatibilityAssessment, selectedRequirements, selectedBreakingChanges, baselineReadiness, selectedReadinessItems, citationScope } = window.VersionCompassComparison.create(data, state);

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char];
    });
  }

  function evidenceScope() { return [state.product,state.platform,state.from+' → '+state.to,state.host?'Host '+state.host:''].filter(Boolean).join(' · '); }

  // Generate every answer anew. Only the DOM parse and layout of identical
  // contiguous rows can be reused. The evidence dialog contains the current
  // route, which must also be correct in the immediate print and HTML reports.
  const lists = new WeakMap();
  const scopeFields = new WeakMap();
  function renderList(box, rows, scope = "") {
    const html = () => rows.join("");
    const answers = window.VersionCompassAnswers;
    if (typeof MutationObserver !== "function" || !box.insertAdjacentHTML || !answers?.reviewUrls) {
      box.innerHTML = html();
      return;
    }
    let list = lists.get(box);
    if (!list) {
      list = { rows: null };
      list.watch = new MutationObserver(() => { list.rows = null; });
      lists.set(box, list);
    }
    // The shared observer can also mark links outside the list template.
    // Invalidate those when any registration needs a different warning.
    const warnings = JSON.stringify([...answers.reviewUrls()]);
    const clean = !list.watch.takeRecords().length && warnings === list.warnings;
    list.watch.disconnect();
    const old = clean && list.rows;
    list.rows = null;
    const nodes = box.children;
    let left = 0, right = 0;
    const edits = [];
    const marker = value => "<strong>Applies to:</strong> " + escapeHtml(value) + "<br>";
    const from = marker(list.scope), to = marker(scope);
    const matches = (i, j) => {
      if (old[i] === rows[j]) return true;
      if (!scope || !list.scope || !old[i].includes(from)) return false;
      const parts = old[i].split(from);
      if (parts.join(to) !== rows[j]) return false;
      const node = nodes[i];
      let fields = scopeFields.get(node);
      if (!fields) {
        fields = [];
        for (const label of node.querySelectorAll(".evidence-context > strong")) {
          if (label.textContent === "Applies to:") fields.push(label.nextSibling);
        }
        scopeFields.set(node, fields);
      }
      if (fields.length !== parts.length - 1 ||
          fields.some(text => text?.nodeType !== 3 || text.data !== " " + list.scope)) return false;
      edits.push(...fields);
      return true;
    };
    if (old && nodes.length === old.length && box.childNodes.length === old.length) {
      const n = Math.min(old.length, rows.length);
      while (left < n && matches(left, left)) left++;
      while (left + right < n && matches(old.length - right - 1, rows.length - right - 1)) right++;
    }
    if (left || right) {
      for (const text of edits) text.data = " " + scope;
      const next = nodes[old.length - right];
      for (let i = old.length - right; i > left; i--) nodes[left].remove();
      const middle = rows.slice(left, rows.length - right).join("");
      if (middle) {
        if (next) next.insertAdjacentHTML("beforebegin", middle);
        else box.insertAdjacentHTML("beforeend", middle);
      }
    } else box.innerHTML = html();
    list.rows = rows;
    list.scope = scope;
    list.warnings = warnings;
    list.watch.observe(box, { childList: true, subtree: true, attributes: true, characterData: true });
  }

  function evidence(claim,urls,qualification='',technicalRecord=null) {
    return window.VersionCompassEvidence?.html({claim,urls,qualification,technicalRecord,selection:state,scope:evidenceScope()})||'';
  }
  // Render the same labels as the screen observer before attaching a row.
  // Otherwise the observer itself would invalidate each newly drawn list.
  function stepContext(item,kind) {
    const use=citationScope(item,kind);
    const urls=[...new Set([item.source,item.supportingSource].filter(Boolean))];
    if(!urls.length)return '<p class="step-limit">Evidence missing. Keep this step on hold.</p>';
    // This title describes an advisory floor. Keep the range and qualification
    // in the separately quoted evidence claim as well as in the blocker.
    const advisory = kind === 'breakingChanges' && state.product === 'platform' &&
      state.platform === 'enterprise' && item.release === '10.4' &&
      item.title === 'Target Enterprise 10.4.4' && item.detail.startsWith('SVD-2026-1007 ');
    const label = advisory ? item.detail : item.title;
    return window.VersionCompassEvidence?.html({claim:label+' · '+use.scope,scope:evidenceScope(),
      selection:state,urls,sourceBeside:true,qualification:use.qualification})||
      '<p class="step-limit">Source context unavailable. Confirm this step before acting.</p>';
  }
  function stepLimit(item,kind) {
    const note=citationScope(item,kind).responsibility;
    return note?'<p class="step-limit">'+escapeHtml(note)+'</p>':'';
  }
  function stepLinks(item,label,link) {
    const second=item.supportingSource&&item.supportingSource!==item.source?
      link(item.supportingSource,item.title==='Confirm Enterprise Security 8.7 edition and eligibility'?'Agent table':'Supporting source','guidance-link'):'';
    return '<div class="step-links">'+link(item.source,label,'guidance-link')+second+'</div>';
  }
  // Cite the original notice, hardening, and package documents for the seven
  // multi-advisory cards. These links add context, never a new review date.
  function relatedAdvisories(item) {
    if (state.product !== 'platform' || state.platform !== 'enterprise' ||
        !/^Enterprise (9\.4|10\.[024])$/.test(item.milestone) ||
        !item.source?.endsWith('/advisories/SVD-2026-1007')) return '';
    const overview = item.component === 'October 21 Enterprise security advisories';
    const prior = item.milestone !== 'Enterprise 10.4' &&
      item.component === item.milestone + ' October security floor';
    if (!overview && !prior) return '';
    const ids = [overview ? '1006' : '1001', '1008', '1009'];
    const links = ids.map(id => {
      const label = 'SVD-2026-' + id;
      return externalLink(new URL(label, item.source).href, label, 'source-link');
    });
    return '<p class="technical-advisories">Related advisories · ' + links.join(' · ') + '</p>';
  }
  function listLink() {
    const labelFor = window.VersionCompassAnswers?.reviewLabels?.();
    return (url, label, kind) => externalLink(url, label, kind, labelFor?.(url));
  }
  function externalLink(url, label, className, review = "") {
    if(!url)return "";
    return '<a class="' + (className || "source-link") + '" href="' + escapeHtml(url) + '" target="_blank" rel="noreferrer">' + escapeHtml(label) + ' <span aria-hidden="true">↗</span>' + review + '</a>';
  }

  function themedUrl(url) {
    const u=new URL(url,window.location.href);
    if(u.origin===new URL(window.location.href).origin)environment.append(u.searchParams,environment.enabled(state)?state.environment:{});
    const value=u.pathname+u.search+u.hash;
    return window.VersionCompassTheme ? window.VersionCompassTheme.href(value) : value;
  }

  function internalLink(url, label) {
    url = themedUrl(url);
    return '<a class="source-link" href="' + escapeHtml(url) + '">' + escapeHtml(label) + ' <span aria-hidden="true">→</span></a>';
  }

  function plural(count, singular, pluralForm) {
    return count + " " + (count === 1 ? singular : (pluralForm || singular + "s"));
  }

  function useDefaults() {
    if (!isCore() && state.platform === "migration") state.platform = "enterprise";
    const selected = defaults[state.product][state.platform];
    state.host = selected.host || "";
    state.from = selected.from;
    state.to = selected.to;
    state.category = "All";
  }

  const environment = window.VersionCompassEnvironment;
  document.getElementById("environment-controls-mount").innerHTML=environment.controls();
  window.VersionCompassPerspective?.setRenderer(renderEnvironment);
  environment.bind(state,renderAll);
  function renderEnvironment(){
    environment.fill(state);
    const box=document.getElementById('environment-overview');
    box.hidden=!environment.assess(state).active;
    box.innerHTML=box.hidden?'':'<h2>Cloud environment</h2>'+environment.body(state);
    window.VersionCompassPerspective?.describe(state);
  }
  const guidance = window.VersionCompassGuidance;
  let linkResolution = null;
  function readUrlState() {
    linkResolution = guidance.resolveUrl(window.location.search, defaults);
    Object.assign(state, linkResolution.state);
    if(!linkResolution.hasRoute && (Object.keys(state.environment||{}).length||state.environmentErrors?.length)){state.platform="cloud";useDefaults();}
  }
  function writeUrlState() {
    if ((linkResolution && linkResolution.needsConfirmation)||state.environmentErrors?.length) return;
    window.history.replaceState(null, "", themedUrl(guidance.routeUrl(state)+(window.location.hash||'')));
  }
  function clearLinkContext() { linkResolution = null; }
  function renderLinkNotice() {
    const box = document.getElementById("link-notice");
    const resolution = linkResolution;
    box.hidden = !resolution || (!resolution.errors.length && !resolution.reasons.length);
    if (box.hidden) { box.innerHTML = ""; document.getElementById("print-link-notice").innerHTML = ""; return; }
    const blocked = resolution.needsConfirmation;
    const items = resolution.errors.map(function (text) { return { text: text }; }).concat(resolution.reasons);
    box.innerHTML = '<strong>' + (blocked ? 'This report link needs your review' : 'Review this shared comparison') + '</strong><p>' + (blocked ? 'We could not restore the complete route. The controls below are proposed selections; no replacement report has been generated.' : 'Your selected releases are preserved. These details may affect how you use the report:') + '</p><ul>' + items.map(function (item) {
      return '<li>' + escapeHtml(item.text) + (item.source ? ' ' + externalLink(item.source, 'Source') : '') + (item.actionUrl ? ' ' + internalLink(item.actionUrl, item.actionLabel) : '') + '</li>';
    }).join('') + '</ul>' + (blocked ? '<button type="button" id="accept-link-selections">Use the selections below</button>' : '');
    document.getElementById("print-link-notice").innerHTML = blocked ? "" : "<strong>Shared-link context</strong><ul>" + items.map(function (item) { return "<li>" + escapeHtml(item.text) + "</li>"; }).join("") + "</ul>";
    if (blocked) document.getElementById("accept-link-selections").addEventListener("click", function () { clearLinkContext(); renderAll(); });
  }
  function renderRouteGuidance(report) {
    const box = report || document.getElementById('route-takeaway');
    const view = window.VersionCompassDecision?.mount('route-takeaway',state,window.VersionCompassComparison.create(data,state),null,report);
    const summary = view?.summary || guidance.takeaway(state);
    const point = function (item) { return escapeHtml(item.text) + ' ' + externalLink(item.source, 'Source'); };
    if (!view) box.innerHTML = '<h2 id="takeaway-title">This route at a glance</h2><div class="takeaway-grid"><div><h3>Release highlights</h3>' + (summary.highlights.length ? '<ul>' + summary.highlights.map(function (item) { return '<li>' + point(item) + '</li>'; }).join('') + '</ul>' : '<p>No curated capability milestone in this interval.</p>') + '</div><div><h3>Before moving</h3><p>' + (summary.prerequisite ? point(summary.prerequisite) : 'Review the official upgrade guidance.') + '</p></div><div><h3>Watch for</h3><p>' + point(summary.risk) + '</p></div></div><p class="guidance-note">' + escapeHtml(summary.note) + '</p>';
    if (summary.featureLimit) {
      box.insertAdjacentHTML('beforeend', '<p class="guidance-note" data-feature-limit><strong>Deployment scope</strong> ' + escapeHtml(summary.featureLimit) + (summary.featureLimitSource?' '+externalLink(summary.featureLimitSource,'Release notes'):'') + '</p>');
    }
    if (summary.coverageUpdate) {
      const u=summary.coverageUpdate;
      box.insertAdjacentHTML('beforeend', '<p class="guidance-note"><strong>Coverage update</strong> ' + escapeHtml(u.detail) + ' ' + externalLink(u.source, u.related ? '10.6 notes' : 'December notes') + (u.related ? ' '+externalLink(u.related,'10.9 notes') : '') + '</p>');
    }
    const rows = guidance.routeLifecycle(state);
    document.getElementById("lifecycle-summary").innerHTML = '<span>Support lifecycle</span>' + rows.map(function (row) { return '<span class="lifecycle-status ' + row.status + '">' + escapeHtml(row.role + ' · ' + row.label + (row.endOfSupport ? ' · ' + row.endOfSupport : '')) + '</span>'; }).join('');
    document.getElementById("lifecycle-content").innerHTML = '<p class="guidance-note">Evaluated ' + escapeHtml(rows[0].asOf) + ' (Eastern date). Policy dates verified ' + escapeHtml(data.guidance.lifecycle.reviewed) + '.</p><div class="lifecycle-grid">' + rows.map(function (row) { return '<div><h3>' + escapeHtml(row.role + ' · ' + row.release) + '</h3><p>' + escapeHtml(row.label + (row.endOfSupport ? ': ' + row.endOfSupport : '')) + '</p><p>' + escapeHtml(row.detail) + '</p>' + externalLink(row.source, 'Support guidance') + '</div>'; }).join('') + '</div>';
    return view;
  }
  function fillJourneyOptions() {
    const copy = isCore()
      ? { legend: "Journey", enterprise: "Enterprise upgrades", cloud: "Cloud releases", migration: "Enterprise → Cloud" }
      : isObservability()
        ? { legend: "Connected Splunk", enterprise: "Enterprise context", cloud: "Cloud Platform context" }
        : { legend: "Platform home", enterprise: "Splunk Enterprise", cloud: "Splunk Cloud Platform" };
    journeyLegend.textContent = copy.legend;
    platformOptionLabels.forEach(function (label) {
      const value = label.dataset.platformOption;
      label.hidden = !isCore() && value === "migration";
      if (copy[value]) label.querySelector("span").textContent = copy[value];
    });
  }

  function fillSelectors() {
    fillJourneyOptions();
    const fromReleases = isMigration() ? trackReleases() : trackReleases().slice(0, -1);
    fromSelect.innerHTML = fromReleases.map(function (release) {
      return '<option value="' + escapeHtml(release) + '">' + escapeHtml(release) + '</option>';
    }).join("");
    fromSelect.value = state.from;

    hostReleaseField.hidden = isCore();
    releaseSelectors.classList.toggle("has-host", !isCore());
    if (!isCore()) {
      const hosts = hostReleases();
      if (!hosts.includes(state.host)) state.host = hosts[hosts.length - 1];
      hostSelect.innerHTML = hosts.map(function (release) {
        const prefix = state.platform === "cloud" ? "Cloud " : "Enterprise ";
        return '<option value="' + escapeHtml(release) + '">' + escapeHtml(prefix + release) + '</option>';
      }).join("");
      hostSelect.value = state.host;
    }
    fillTargetSelector();
  }

  function fillTargetSelector() {
    const releases = targetReleases();
    if (isMigration()) {
      if (!releases.includes(state.to)) state.to = data.cloud.latest;
      toSelect.innerHTML = releases.map(function (release) {
        const latest = release === data.cloud.latest ? " · last covered here" : "";
        return '<option value="' + escapeHtml(release) + '">' + escapeHtml(release + latest) + '</option>';
      }).join("");
      toSelect.value = state.to;
      return;
    }
    const fromIndex = releases.indexOf(state.from);
    const validTargets = releases.slice(fromIndex + 1);
    if (!validTargets.includes(state.to)) state.to = validTargets[validTargets.length - 1];
    const latestValue = activeTrack().latest;
    toSelect.innerHTML = validTargets.map(function (release) {
      const latest = release === latestValue ? " · last covered here" : "";
      return '<option value="' + escapeHtml(release) + '">' + escapeHtml(release + latest) + '</option>';
    }).join("");
    toSelect.value = state.to;
  }

  function renderCompatibility() {
    const assessment = compatibilityAssessment();
    compatibilityGate.hidden = !assessment;
    if (!assessment) {
      compatibilityGate.innerHTML = "";
      printCompatibility.textContent = "";
      return;
    }
    compatibilityGate.className = "compatibility-gate " + assessment.status;
    compatibilityGate.innerHTML = '<span class="compatibility-icon" aria-hidden="true">' + escapeHtml(assessment.icon) + '</span><div class="compatibility-copy"><strong>' + escapeHtml(assessment.title) + '</strong><span>' + escapeHtml(assessment.detail) + '</span></div>' + (assessment.actionUrl ? internalLink(assessment.actionUrl, assessment.actionLabel) : externalLink(assessment.source, "Verify"));
    const citations = [...new Set([assessment.source, assessment.matrix?.source].filter(Boolean))];
    compatibilityGate.innerHTML = compatibilityGate.innerHTML.replace('</span></div>', '</span>'+evidence(assessment.title+': '+assessment.detail,citations,'Release-line guidance. Check exact builds and managed Cloud separately.')+(window.VersionCompassAnswers?.contextLink?.('pairing',state,assessment)||'')+'</div>');
    printCompatibility.innerHTML = '<strong>' + escapeHtml(assessment.title) + '</strong> ' + escapeHtml(assessment.detail);
  }

  function renderPath() {
    const path = selectedPath();
    const condition = routeCondition(path);
    const route = enterpriseRoute(path);
    const pathEvidence=document.getElementById('path-evidence');
    if(pathEvidence)pathEvidence.innerHTML=route?evidence(path.length?'Route to check · '+path.join(' → '):'No route recorded',
      [route.source,condition?.source],route.scope):'';
    if (route) {
      pathIntro.textContent = route.scope;
      const label=route.role==='context'?'Background guide':'Target upgrade table';
      pathCaption.innerHTML = (condition ? 'General table only. ' : '') + externalLink(route.source,label) +
        (condition?.source ? ' · ' + externalLink(condition.source,'KV Store instructions') : '');
    } else if (isCore() && state.platform === "cloud") {
      pathIntro.textContent = "Splunk operates the platform upgrade; these are the capability milestones between your two selections.";
      pathCaption.textContent = "Cloud features can arrive progressively and availability can vary by environment, topology, region, and entitlement. Confirm timing with your Splunk team.";
    } else if (isMigration()) {
      pathIntro.textContent = "This is a migration program—not a direct version jump. Assess first, remove blockers, prove the target, and cut over only after acceptance.";
      pathCaption.innerHTML = escapeHtml(condition.detail) + " Splunk recommends a current source platform and supported forwarders, but the exact sequence depends on your apps, data history, connectivity, compliance, and migration motion. " + externalLink(data.migration.sources.overview, "Open the guided path");
    } else if (isObservability()) {
      pathIntro.textContent = "Observability Cloud is a rolling SaaS service. The route shows dated capability milestones, while collectors and instrumentation remain separately versioned.";
      pathCaption.innerHTML = "Milestones are curated from Splunk's dated release notes; they are not a tenant build number or an exhaustive change log. " + externalLink(activeTrack().releaseOverview, "Release-note index");
    } else {
      pathIntro.textContent = "These product milestones sit on top of the selected Splunk platform context. The compatibility gate identifies whether the target pairing is listed or needs another step.";
      if (state.product === "es" && state.platform === "cloud") {
        pathCaption.innerHTML = "Confirm managed versions, access and timing with Splunk. " + externalLink(activeTrack().cloudServiceSource, "Cloud service versions");
      } else pathCaption.innerHTML = "Use the latest supported maintenance release in each line and review every intermediate upgrade note. " + externalLink(activeTrack().compatibilitySource, "Compatibility matrix");
    }

    if (isMigration()) {
      pathLine.innerHTML = path.map(function (node, index) {
        const connector = index < path.length - 1 ? '<span class="path-connector" aria-hidden="true"></span>' : "";
        return '<div class="path-node migration-node ' + node.position + '"><span class="node-label">' + escapeHtml(node.label) + '</span><strong>' + escapeHtml(node.title) + '</strong></div>' + connector;
      }).join("");
      return;
    }

    pathLine.innerHTML = path.map(function (release, index) {
      const position = index === 0 ? "start" : index === path.length - 1 ? "target" : "step";
      let label = position === "start" ? "IN PLACE" : position === "target" ? "TARGET" : "MILESTONE";
      if (position === "step" && isCore() && state.platform === "enterprise") label = "STEP UPGRADE";
      if (position === "step" && !isCore() && !isObservability()) label = "APP MILESTONE";
      if (position === "step" && isObservability()) label = "SERVICE MILESTONE";
      const connector = index < path.length - 1 ? '<span class="path-connector" aria-hidden="true"></span>' : "";
      return '<div class="path-node ' + position + '"><span class="node-label">' + escapeHtml(label) + '</span><strong>' + escapeHtml(release) + '</strong></div>' + connector;
    }).join("");
  }

  function renderApproaches() {
    approachSection.hidden = !isMigration();
    if (!isMigration()) {
      approachGrid.innerHTML = "";
      return;
    }
    approachGrid.innerHTML = data.migration.approaches.map(function (approach) {
      return '<article class="approach-card"><div class="approach-top"><h3>' + escapeHtml(approach.title) + '</h3><span>' + escapeHtml(approach.signal) + '</span></div><p>' + escapeHtml(approach.fit) + '</p><ul>' + approach.strengths.map(function (strength) { return '<li>' + escapeHtml(strength) + '</li>'; }).join("") + '</ul><div class="tradeoff"><strong>Plan for</strong> ' + escapeHtml(approach.tradeoff) + '</div></article>';
    }).join("");
  }

  function renderValue(view) {
    const features = view?.features || selectedFeatures();
    const requirements = view?.readiness || selectedReadinessItems();
    const breakingChanges = view?.risks || selectedBreakingChanges();
    const technicalChanges = view?.technical || selectedTechnicalChanges();
    const categories = Array.from(new Set(features.map(function (feature) { return feature.category; })));
    const metrics = isMigration() ? [
      [features.length, "destination advantages"],
      [data.migration.steps.length, "recommended actions"],
      [data.migration.approaches.length, "migration motions"]
    ] : [
      [features.length, "notable capabilities"],
      [categories.length, "value themes"],
      [releasesBetween().length, isObservability() ? "service milestones" : (!isCore() ? "product milestones" : state.platform === "enterprise" ? "release lines gained" : "cloud milestones")]
    ];
    valueBand.innerHTML = metrics.map(function (metric) {
      return '<div><strong>' + metric[0] + '</strong><span>' + escapeHtml(metric[1]) + '</span></div>';
    }).join("");

    const filterNames = ["All"].concat(categories);
    if (!filterNames.includes(state.category)) state.category = "All";
    filters.innerHTML = filterNames.map(function (category) {
      return '<button type="button" data-category="' + escapeHtml(category) + '" aria-pressed="' + (state.category === category) + '">' + escapeHtml(category) + '</button>';
    }).join("");

    const visible = state.category === "All" ? features : features.filter(function (feature) { return feature.category === state.category; });
    const rowLink = listLink();
    renderList(benefitGrid, visible.length ? visible.map(function (feature) {
      const category = data.categories[feature.category] || { icon: "•" };
      const milestone = feature.milestone || "Introduced in " + feature.release;
      return '<article class="benefit-card"><div class="benefit-top"><span class="benefit-icon" aria-hidden="true">' + category.icon + '</span><span>' + escapeHtml(feature.category) + '</span></div><p class="outcome">' + escapeHtml(feature.outcome) + '</p><h3>' + escapeHtml(feature.title) + (window.VersionCompassUpdates?.html('feature:'+state.product+':'+feature.title,feature)||'') + '</h3><p class="detail">' + escapeHtml(feature.detail) + '</p><div class="benefit-foot"><span>' + escapeHtml(milestone) + '</span>' + rowLink(feature.source, "Source") + (feature.supportingSource ? rowLink(feature.supportingSource, "Agent table") : '') + '</div>' + evidence(feature.title+': '+feature.detail,[feature.source,feature.supportingSource],citationScope(feature,'features').qualification) + '</article>';
    }) : ['<div class="empty-state"><span>i</span><div><h3>No curated capability milestone in this interval</h3><p>The release remains in the route for compatibility context. Open the official source for maintenance-level detail.</p></div></div>'], evidenceScope());

    filters.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        const restoreFocus = document.activeElement === button;
        state.category = button.dataset.category;
        renderValue();
        writeUrlState();
        if (restoreFocus) {
          const replacement = [...filters.querySelectorAll("button")].find(item => item.dataset.category === state.category);
          replacement?.focus({preventScroll:true});
        }
      });
    });

    if (isMigration()) {
      note.textContent = plural(features.length, "destination advantage") + ", " + plural(technicalChanges.length, "technical change") + ", " + plural(breakingChanges.length, "potential change") + ", and " + plural(requirements.length, "recommended action") + " for Enterprise " + state.from + " → Cloud " + state.to + ".";
    } else {
      const prefix = isCore() ? "" : data.products[state.product].short + " · ";
      note.textContent = prefix + plural(features.length, "notable capability", "notable capabilities") + ", " + plural(technicalChanges.length, "technical change") + ", " + plural(breakingChanges.length, "potential change") + ", and " + plural(requirements.length, "preparation action") + " across the selected route.";
    }
  }

  function renderTechnicalChanges(view) {
    const changes = view?.technical || selectedTechnicalChanges().map(item=>window.VersionCompassTechnical.present(item,state));
    const requiredCount = changes.filter(function (item) { return item.actionLevel === "Required"; }).length;
    const reviewCount = changes.filter(function (item) { return item.actionLevel === "Review"; }).length;

    if (isCore() && state.platform === "enterprise") {
      technicalTitle.textContent = "What changes underneath";
      technicalIntro.textContent = "Only technical transitions encountered across the selected route are shown. Component changes are kept separate from items Splunk explicitly identifies as potentially breaking.";
    } else if (isCore() && state.platform === "cloud") {
      technicalTitle.textContent = "Customer-visible platform changes";
      technicalIntro.textContent = "Splunk manages the underlying service. This view is limited to technical contracts customers may need to validate, including APIs, apps, certificates, permissions, and integrations.";
    } else if (isMigration()) {
      technicalTitle.textContent = "How the technical operating model changes";
      technicalIntro.textContent = "The migration view focuses on customer-actionable differences between a self-managed Enterprise deployment and Splunk Cloud Platform, plus technical contracts present at the selected destination.";
    } else if (isObservability()) {
      technicalTitle.textContent = "What changes in telemetry and workflow contracts";
      technicalIntro.textContent = "SaaS milestones are separated from versioned collectors, charts, detectors, data models, and instrumentation that customers still manage.";
    } else {
      technicalTitle.textContent = "What changes inside the product";
      technicalIntro.textContent = "A collapsed, route-specific view of application data models, runtimes, APIs, dependencies, configuration, and operating behavior.";
    }

    if (!changes.length) {
      technicalSummaryTitle.textContent = "No highlighted technical transition";
      technicalSummaryMeta.textContent = "Review the official release guidance for environment-specific changes";
      technicalContent.innerHTML = '<div class="technical-empty"><p>No technical baseline change is highlighted for this route. This curated view is not a software bill of materials or an exhaustive compatibility assessment.</p></div>';
      return;
    }

    technicalSummaryTitle.textContent = plural(changes.length, "technical change") + " across this route";
    const summaryParts = [];
    if (requiredCount) summaryParts.push(plural(requiredCount, "required action"));
    if (reviewCount) summaryParts.push(plural(reviewCount, "compatibility review"));
    summaryParts.push(plural(new Set(changes.map(function (item) { return item.domain; })).size, "technical area"));
    technicalSummaryMeta.textContent = summaryParts.join(" · ");

    const milestones = Array.from(new Set(changes.map(function (item) { return item.milestone; })));
    const rowLink = listLink();
    renderList(technicalContent, ['<p class="technical-context"><strong>How to read this:</strong> “From” and “to” describe the documented state change—not necessarily an in-place conversion. Required actions and compatibility reviews should be reconciled with the readiness and potential-breaking-change sections.</p>', ...milestones.map(function (milestone) {
      const items = changes.filter(function (item) { return item.milestone === milestone; });
      return '<section class="technical-group" aria-label="' + escapeHtml(milestone) + '"><div class="technical-group-head"><h3>' + escapeHtml(milestone) + '</h3><span>' + plural(items.length, "change") + '</span></div><div class="technical-items">' + items.map(function (item) {
        if(item.held)return '<article class="technical-item"><h4>'+escapeHtml(item.component)+'</h4><p><strong>Guidance withheld</strong> · '+escapeHtml(item.action)+'</p></article>';
        const actionClass = item.actionLevel.toLowerCase();
        return '<article class="technical-item"><div class="technical-item-head"><div><span class="technical-domain">' + escapeHtml(item.domain) + '</span><h4>' + escapeHtml(item.displayName || item.component) + (window.VersionCompassUpdates?.html('technical:'+state.product+':'+item.component,item)||'') + '</h4></div><div class="technical-badges"><span class="change-type">' + escapeHtml(item.changeType) + '</span><span class="action-level ' + actionClass + '">' + escapeHtml(item.actionLevel) + '</span></div></div><div class="technical-transition"><div><span>From</span><strong>' + escapeHtml(item.from) + '</strong></div><span class="technical-arrow" aria-hidden="true">→</span><div><span>To</span><strong>' + escapeHtml(item.to) + '</strong></div></div><div class="technical-explanation"><p><strong>Why it matters</strong>' + escapeHtml(item.implication) + '</p>' + stepLimit(item,'technicalChanges') + '<p><strong>Recommended action</strong>' + escapeHtml(item.action) + '</p></div><div class="technical-item-foot">' + rowLink(item.source, "Official source") + (item.supportingSource ? ' ' + rowLink(item.supportingSource, "Supporting source") : '') + '</div>' + relatedAdvisories(item) + evidence((item.displayName||item.component)+': '+item.implication,[item.source, item.supportingSource].filter(Boolean),item.action,item) + (window.VersionCompassAnswers?.contextLink?.('service',state,item)||'') + '</article>';
      }).join("") + '</div></section>';
    })], evidenceScope());
  }

  function renderBreakingChanges(view) {
    const changes = view?.risks || selectedBreakingChanges();
    if (isCore() && state.platform === "enterprise") {
      breakingTitle.textContent = "Changes Splunk says could break an upgrade";
      breakingIntro.textContent = "A concise view of high-priority items from Splunk's potential-breaking-change guidance for every release line on this route. It is not an exhaustive substitute for each READ THIS FIRST page.";
    } else if (isCore() && state.platform === "cloud") {
      breakingTitle.textContent = "Changes to validate before the release";
      breakingIntro.textContent = "Splunk manages the platform upgrade. These customer-facing behavior, compatibility, access, and integration changes can still require action before or after the release.";
    } else if (isMigration()) {
      breakingTitle.textContent = "Migration blockers and delay risks";
      breakingIntro.textContent = "Splunk separates showstoppers that must be resolved before migration execution from risks that can cause serious delays if they are not planned early.";
    } else if (isObservability()) {
      breakingTitle.textContent = "Telemetry and workflow changes to validate";
      breakingIntro.textContent = "Rolling SaaS delivery can still remove metrics, rename workflows, change defaults, or require newer customer-managed collectors and agents.";
    } else {
      breakingTitle.textContent = "Product and platform changes that can block the route";
      breakingIntro.textContent = "Compatibility gates, one-way transitions, data-model changes, runtimes, APIs, and dependency shifts called out in Splunk's product guidance.";
    }

    if (!changes.length) {
      breakingList.innerHTML = '<div class="empty-state breaking-empty"><span>✓</span><div><h3>No potential breaking change highlighted</h3><p>This summary is selective. Review the official guidance and validate apps, integrations, access, and critical workflows for your environment.</p></div></div>';
      return;
    }
    const rowLink = listLink();
    renderList(breakingList, changes.map(function (item, index) {
      const milestone = item.milestone || "Release " + item.release;
      return '<article class="breaking-item"><div class="breaking-marker" aria-hidden="true">' + String(index + 1).padStart(2, "0") + '</div><div class="breaking-copy"><div class="breaking-meta"><span class="impact ' + item.level.toLowerCase().replace(/\s+/g, "-") + '">' + escapeHtml(item.level) + '</span><span>' + escapeHtml(milestone) + '</span></div><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.detail) + '</p>' + stepLimit(item,'breakingChanges') + stepContext(item,'breakingChanges') + '</div>' + stepLinks(item,"Review official callout",rowLink) + '</article>';
    }), evidenceScope());
  }

  function renderReadiness(view) {
    const requirements = view?.readiness || selectedReadinessItems();
    if (isCore() && state.platform === "enterprise") {
      readinessIntro.textContent = "Release-specific work to place into discovery, app testing, recovery, and change planning.";
    } else if (isCore() && state.platform === "cloud") {
      readinessIntro.textContent = "Splunk manages the platform release. Your work centers on integrations, apps, access, and changed behaviors.";
    } else if (isMigration()) {
      readinessIntro.textContent = "A prioritized, source-backed sequence for discovery, remediation, migration, acceptance, and cutover. Treat blockers as gates—not late-stage checklist items.";
    } else if (isObservability()) {
      readinessIntro.textContent = "Separate rolling-service availability from the collector, instrumentation, data-model, realm, and entitlement work your team still owns.";
    } else {
      readinessIntro.textContent = "Prepare the product, its dependencies, and the exact Splunk platform maintenance pairing as one coordinated change.";
    }

    if (!requirements.length) {
      readinessList.innerHTML = '<div class="empty-state"><span>✓</span><div><h3>No special item highlighted here</h3><p>Use the official release notes and your environment inventory as the final source of truth.</p></div></div>';
      return;
    }
    const rowLink = listLink();
    renderList(readinessList, requirements.map(function (item, index) {
      const milestone = item.milestone || "Release " + item.release;
      return '<article class="readiness-item"><div class="readiness-number">' + String(index + 1).padStart(2, "0") + '</div><div class="readiness-copy"><div class="readiness-meta"><span class="level ' + item.level.toLowerCase() + '">' + escapeHtml(item.level) + '</span><span>' + escapeHtml(milestone) + '</span></div><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.detail) + '</p>' + stepLimit(item,'readiness') + stepContext(item,'readiness') + '</div>' + stepLinks(item,"Official guidance",rowLink) + '</article>';
    }), evidenceScope());
  }

  function renderSources() {
    if (isMigration()) {
      sourceTitle.textContent = "Open the migration playbook.";
      sourceActions.innerHTML = externalLink(data.migration.sources.overview, "Migration guided path", "primary-link") + externalLink(data.migration.sources.scma, "SCMA assessment", "secondary-link") + externalLink(data.migration.sources.approaches, "Migration approaches", "secondary-link");
      return;
    }
    const track = activeTrack();
    const target = track.releasesData[state.to];
    if (isObservability()) {
      sourceTitle.textContent = "Follow the rolling service and component changes.";
      sourceActions.innerHTML = externalLink(target.source, state.to + " release notes", "primary-link") + externalLink(track.releaseOverview, "All release months", "secondary-link") + externalLink(track.collectorSource, "Collector guidance", "secondary-link");
      return;
    }
    if (!isCore()) {
      sourceTitle.textContent = "Verify the product and its platform pairing.";
      let actions = externalLink(target.source, state.to + " release notes", "primary-link");
      if (state.product !== "es" || state.platform !== "cloud") actions += externalLink(track.compatibilitySource, "Platform compatibility", "secondary-link");
      if (track.relatedAppsSource && (state.product !== "itsi" || /^5\.0(?:\.|$)/.test(state.to))) actions += externalLink(track.relatedAppsSource, "Related apps", "secondary-link");
      if (state.platform === "cloud") actions += externalLink(track.cloudServiceSource, "Cloud service versions", "secondary-link");
      sourceActions.innerHTML = actions;
      return;
    }
    sourceTitle.textContent = "Go deeper in the release notes.";
    let actions = externalLink(target.source, state.to + " release notes", "primary-link");
    if (state.platform === "enterprise") actions += externalLink(enterpriseRoute()?.source, "Upgrade paths", "secondary-link");
    sourceActions.innerHTML = actions;
  }

  function updateReportSummary() {
    let journey;
    if (isMigration()) {
      journey = "Splunk Enterprise " + state.from + " → Splunk Cloud Platform " + state.to;
    } else if (isCore()) {
      journey = data[state.platform].label + " " + state.from + " → " + state.to;
    } else {
      const platformContext = state.platform === "cloud" ? "Cloud " : "Enterprise ";
      journey = activeTrack().label + " " + state.from + " → " + state.to + " · " + platformContext + state.host;
    }
    printTitle.textContent = journey;
    printSubtitle.textContent = publicationSubtitle;
    document.title = "Version Compass | " + journey;
  }

  function syncControls() {
    document.getElementById("es-editions-promo").hidden = state.product !== "es";
    document.getElementById("es-editions-promo-link").href = themedUrl("?view=es-editions");
    const productInput = document.querySelector('input[name="product"][value="' + state.product + '"]');
    const platformInput = document.querySelector('input[name="platform"][value="' + state.platform + '"]');
    if (productInput) productInput.checked = true;
    if (platformInput) platformInput.checked = true;
    if (isCore()) {
      fromLabel.textContent = isMigration() ? "Enterprise release in place" : "Release in place";
      toLabel.textContent = isMigration() ? "Cloud destination line" : "Release under consideration";
    } else if (isObservability()) {
      hostLabel.textContent = "Splunk platform context";
      fromLabel.textContent = "Capability baseline";
      toLabel.textContent = "Milestone under consideration";
    } else {
      hostLabel.textContent = "Splunk release in place";
      fromLabel.textContent = "Product release in place";
      toLabel.textContent = "Product release under consideration";
    }
  }

  // Desktop and phone share the same evaluated path. The picture cannot
  // participate in a saved report or authorize an exact-build upgrade.
  function showSelection(blocked) {
    const ui = window.VC21;
    if (!ui) return;
    const enterprise = isCore() && state.platform === 'enterprise';
    const title = document.getElementById('page-title');
    const hero = title.closest('.hero');
    hero.classList.add('vc21-comparison');
    hero.classList.toggle('vc21-enterprise', enterprise);
    title.textContent = isMigration() ? 'Enterprise to Cloud' : activeTrack().label;
    hero.querySelector('.eyebrow').textContent = enterprise ? 'Customer-managed' :
      isMigration() ? 'Migration planning' : isObservability() ? 'Service milestones' :
      state.platform === 'cloud' ? 'Cloud' : 'Customer-managed';
    let picker = hero.querySelector('.vc21-switch');
    if (!picker) {
      picker = document.createElement('details');
      picker.className = 'vc21-switch';
      const summary = document.createElement('summary');
      summary.textContent = 'Change product or journey';
      picker.append(summary);
      const products = hero.querySelector('.product-switcher');
      products.before(picker);
      picker.append(products, hero.querySelector('.platform-toggle'));
    }
    if (blocked) picker.open = true;
    let diagram = hero.querySelector('.vc21-diagram');
    if (!diagram) {
      diagram = document.createElement('div');
      diagram.className = 'vc21-diagram';
      releaseSelectors.after(diagram);
    }
    let alert = hero.querySelector('.vc21-route-alert');
    if (!alert) {
      alert = document.createElement('p');
      alert.className = 'vc21-route-alert';
      alert.setAttribute('role', 'status');
      title.after(alert);
    }
    alert.hidden = true;
    alert.textContent = '';
    diagram.replaceChildren();
    diagram.hidden = true;
    if (!enterprise || blocked || state.environmentErrors?.length) return;
    const path = selectedPath();
    const condition = routeCondition(path);
    if (condition) {
      alert.hidden = false;
      alert.textContent = condition.status === 'hold_for_verification' && condition.id === 'kv-store-bridge'
        ? 'If you use KV Store, hold the final step. Confirm the bridge and exact builds with Splunk.'
        : condition.title + '. ' + condition.detail;
    }
    diagram.innerHTML = ui.route(path, Boolean(condition), condition?.id === 'kv-store-bridge');
    diagram.hidden = !diagram.childElementCount;
  }

  let printRequest = 0;
  function renderAll() {
    // A pending print and the dialog's private DOM copy belong to the old
    // comparison, even if the new route is blocked before any rows render.
    printRequest++;
    if (printState) restorePrintReport();
    const dialog = document.getElementById('evidence-dialog');
    if (dialog?.open) dialog.close();
    syncControls();
    environment.fill(state);
    renderLinkNotice();
    const blocked = Boolean(linkResolution && linkResolution.needsConfirmation);
    document.getElementById("results").hidden = blocked;
    copyLinkButton.disabled = blocked || Boolean(state.environmentErrors?.length);
    printButton.disabled = blocked || Boolean(state.environmentErrors?.length);
    showSelection(blocked);
    if (blocked) { note.textContent = "Choose or confirm the comparison releases to continue."; return; }
    renderEnvironment();
    const view = renderRouteGuidance();
    const migration = isMigration();
    pathKicker.textContent = "01 / " + (migration ? "THE MIGRATION" : "THE ROUTE");
    valueKicker.textContent = (migration ? "03" : "02") + " / THE RETURN";
    valueTitle.textContent = migration ? "Migration highlights" : "Capability milestones";
    valueIntro.textContent = migration ? "Cloud operating-model advantages are combined with highlights from the selected destination release." : isObservability() ? "Dated SaaS milestones are grouped by the outcomes teams can use; availability can vary by realm, entitlement, and release stage." : "Check the deployment, entitlement and rollout for each feature before including it in your plan.";
    technicalKicker.textContent = (migration ? "04" : "03") + " / TECHNICAL CHANGES";
    breakingKicker.textContent = (migration ? "05" : "04") + " / POTENTIAL BREAKING CHANGES";
    readinessKicker.textContent = (migration ? "06" : "05") + " / " + (migration ? "NEXT STEPS" : "READINESS");
    readinessTitle.textContent = migration ? "Recommended next steps" : "Prepare with confidence";
    renderCompatibility();
    renderPath();
    renderApproaches();
    renderValue(view);
    renderTechnicalChanges(view);
    renderBreakingChanges(view);
    renderReadiness(view);
    renderSources();
    writeUrlState();
    updateReportSummary();
  }

  function showShareStatus(message) {
    shareStatus.textContent = message;
    window.setTimeout(function () {
      if (shareStatus.textContent === message) shareStatus.textContent = "";
    }, 2600);
  }

  function fallbackCopy(value) {
    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(input);
    return copied;
  }

  copyLinkButton.addEventListener("click", function () {
    if ((linkResolution && linkResolution.needsConfirmation)||state.environmentErrors?.length) return;
    writeUrlState();
    const url = window.location.href;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(function () {
        showShareStatus("Report link copied");
      }).catch(function () {
        showShareStatus(fallbackCopy(url) ? "Report link copied" : "Copy was blocked by the browser");
      });
      return;
    }
    showShareStatus(fallbackCopy(url) ? "Report link copied" : "Copy was blocked by the browser");
  });

  let printState = null;
  function preparePrintReport() {
    if (printState || (linkResolution && linkResolution.needsConfirmation) || state.environmentErrors?.length) return;
    printState = { category: state.category, technicalOpen: technicalPanel.open, lifecycleOpen: document.getElementById("lifecycle-panel").open };
    state.category = "All";
    // Re-read current evidence even when the user did not change a release.
    // Keep the live decision controls, keyboard focus and history filter intact.
    const decision = document.createElement?.('div');
    const view = renderRouteGuidance(decision);
    renderCompatibility();
    renderPath();
    renderApproaches();
    renderValue(view);
    renderTechnicalChanges(view);
    renderBreakingChanges(view);
    renderReadiness(view);
    renderSources();
    technicalPanel.open = true;
    document.getElementById("lifecycle-panel").open = true;
    const sections = { getElementById(id) {
      return id === 'route-takeaway' && decision ? decision : document.getElementById(id);
    }};
    document.getElementById("release-report").innerHTML = window.VersionCompassReleasePrint.build(sections, window.location.href);
    document.documentElement.classList.add("printing-report");
  }

  function restorePrintReport() {
    if (!printState) return;
    document.documentElement.classList.remove("printing-report");
    technicalPanel.open = printState.technicalOpen;
    state.category = printState.category;
    document.getElementById("lifecycle-panel").open = printState.lifecycleOpen;
    printState = null;
    document.getElementById("release-report").innerHTML = "";
    renderValue();
  }

  window.VersionCompassBuildSnapshot = function(){
    if((linkResolution&&linkResolution.needsConfirmation)||state.environmentErrors?.length)throw Error('Resolve selection warnings first.');
    try{preparePrintReport();return document.getElementById('release-report').innerHTML;}finally{restorePrintReport();}
  };
  window.addEventListener("beforeprint", function () {
    preparePrintReport();
    if (printState) window.VersionCompassReports?.paper?.(document.getElementById("release-report"));
  });
  window.addEventListener("afterprint", restorePrintReport);
  printButton.addEventListener("click", function () {
    if ((linkResolution && linkResolution.needsConfirmation)||state.environmentErrors?.length) return;
    const request = ++printRequest;
    window.setTimeout(function () {
      if (request !== printRequest || printButton.disabled) return;
      // The native beforeprint event prepares the report for this selection.
      window.print();
    }, 40);
  });

  productInputs.forEach(function (input) {
    input.addEventListener("change", function () {
      if(["forwarders","soar"].includes(input.value)){ location.href = themedUrl("?product="+input.value); return; }
      clearLinkContext();
      state.product = input.value;
      if(state.product==="observability"&&state.environment)delete state.environment.experience;
      if (!isCore() && state.platform === "migration") state.platform = "enterprise";
      useDefaults();
      fillSelectors();
      renderAll();
    });
  });

  platformInputs.forEach(function (input) {
    input.addEventListener("change", function () {
      clearLinkContext();
      state.platform = input.value;
      useDefaults();
      fillSelectors();
      renderAll();
    });
  });

  hostSelect.addEventListener("change", function () {
    clearLinkContext();
    state.host = hostSelect.value;
    state.category = "All";
    renderAll();
  });

  fromSelect.addEventListener("change", function () {
    clearLinkContext();
    state.from = fromSelect.value;
    state.category = "All";
    fillTargetSelector();
    renderAll();
  });

  toSelect.addEventListener("change", function () {
    clearLinkContext();
    state.to = toSelect.value;
    state.category = "All";
    renderAll();
  });

  window.VersionCompassPage = Object.freeze({ getSelection: function () { return Object.assign({}, state); }, getLinkContext: function () { return linkResolution ? JSON.parse(JSON.stringify(linkResolution)) : null; } });

  window.addEventListener("popstate", function () { readUrlState(); fillSelectors(); renderAll(); });
  readUrlState();
  fillSelectors();
  renderAll();
}());
