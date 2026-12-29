"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, ArrowRight, Search, Radar, Layers3, BookOpen, GitBranch, CircleCheck, ShieldCheck, Star, ExternalLink, ChevronRight, Eye, Fingerprint, Menu, X, Printer, Link2, Activity } from "lucide-react";
import type { Selection, Snapshot, AssessmentRun } from "./lib/types";
import { baseline, families, sources, feeds } from "./lib/seed";
import { assessmentView, evaluate, requestedAssessment } from "./lib/exposure";
import Updates from "./components/updates";
import Investigations from "./components/investigations";

type View = "assessments" | "investigations" | "portfolio" | "sources" | "updates";
type Lookup = { id:string; found:boolean; description?:string; severity?:string; score?:number; modified?:string; status?:string; url?:string; ciscoImpact?:string; error?:string };
const date = (value?:string|null) => value ? new Date(value.length===10?value+"T12:00:00Z":value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}) : "Not run";
const familyName=(id:string)=>families.find(f=>f.id===id)?.name ?? id;
function download(name:string,content:string,type:string) { const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement("a"); a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
// A returned object can still be incomplete. Avoid swapping out a usable
// history view until the shared fields needed by both destinations are present.
function readableSnapshot(s:Snapshot):boolean {
  const rows=(v:unknown):v is {id:string}[]=>Array.isArray(v)&&v.every(x=>typeof x?.id==="string"&&x.id.length>0);
  return s?.schemaVersion===1 && rows(s.records) && rows(s.candidates) && rows(s.checks)
    && s.records.every(r=>[r.title,r.product,r.component,r.cve,r.family,r.scope,r.sourceId].every(v=>typeof v==="string")
      && (r.relatedEvidence==null||rows(r.relatedEvidence)) && (r.rules==null||Array.isArray(r.rules)))
    && (s.storage==="persistent"||s.storage==="baseline")
    && ["complete","partial","not_run"].includes(s.updateStatus)
    && (s.lastRun===null||typeof s.lastRun==="string"&&Number.isFinite(Date.parse(s.lastRun)))
    && (s.assessmentRuns==null||rows(s.assessmentRuns))
    && (s.operations==null||!!s.operations.queue&&!!s.operations.cost&&Array.isArray(s.operations.recentRuns)
      && Array.isArray(s.operations.contentHistory)&&s.operations.contentHistory.every(h=>typeof h?.at==="string"));
}
function bootstrapSnapshot(): Snapshot | null {
  const value=document.getElementById("ripple-bootstrap")?.textContent?.trim();
  if(!value)return null;
  try { const data=JSON.parse(value); return readableSnapshot(data)?data:null; }
  catch { return null; }
}

export default function Ripple({initialView="assessments"}:{initialView?:View}={}) {
  const [initial]=useState(bootstrapSnapshot);
  const [snapshot,setSnapshot]=useState<Snapshot>(()=>initial??baseline());
  const [retrieval,setRetrieval]=useState<"loading"|"embedded"|"loaded"|"unavailable">(initial?"embedded":"loading");
  const [view,setView]=useState<View>(initialView), [family,setFamily]=useState("all"), [filter,setFilter]=useState("all"), [query,setQuery]=useState("");
  const [selected,setSelected]=useState(() => requestedAssessment(new URLSearchParams(window.location.search))), [watch,setWatch]=useState<string[]>([]), [onlyWatch,setOnlyWatch]=useState(false);
  const [selections,setSelections]=useState<Record<string,Selection>>({});
  const [message,setMessage]=useState("");
  const [lookup,setLookup]=useState<Lookup|null>(null),[lookupBusy,setLookupBusy]=useState(false);
  const detailRef=useRef<HTMLElement>(null);
  const toolsRef=useRef<HTMLElement>(null);
  useEffect(()=>{const tools=toolsRef.current;if(!tools)return;const measure=()=>document.documentElement.style.setProperty('--ripple-tools-height',tools.getBoundingClientRect().height+'px');const observer=new ResizeObserver(measure);observer.observe(tools);measure();return ()=>observer.disconnect();},[]);
  useEffect(()=>{
    if(window.location.pathname.replace(/\/$/,"").endsWith("/updates")||new URLSearchParams(window.location.search).get("view")==="updates")setView("updates");
    const params=new URLSearchParams(window.location.search); if(["investigations","portfolio","sources","updates"].includes(params.get("view")??""))setView(params.get("view") as View);
    try { const saved=JSON.parse(localStorage.getItem("ripple.preferences.v1") ?? "{}"); if(Array.isArray(saved.watch)) setWatch(saved.watch.filter((v:unknown)=>typeof v==="string")); if(saved.selections && typeof saved.selections==="object") setSelections(saved.selections); } catch { /* unavailable browser storage is optional */ }
    const restore=()=>{const params=new URLSearchParams(window.location.search);const next=window.location.pathname.replace(/\/$/,"").endsWith("/updates")?"updates":params.get("view");setView(["investigations","portfolio","sources","updates"].includes(next??"")?next as View:"assessments");setOnlyWatch(false);setSelected(requestedAssessment(params));setFamily("all");setFilter("all");setQuery("");setLookup(null);};
    window.addEventListener("popstate",restore);
    if(initial)return ()=>window.removeEventListener("popstate",restore);
    const controller=new AbortController();
    fetch("/ripple/api/snapshot",{signal:controller.signal}).then(async r=>{
      if(!r.ok)throw new Error("Unavailable");
      const data=await r.json();
      if(!readableSnapshot(data))throw new Error("Incomplete");
      if(!controller.signal.aborted){setSnapshot(data);setRetrieval("loaded");}
    }).catch(()=>{if(!controller.signal.aborted)setRetrieval("unavailable");});
    return ()=>{controller.abort();window.removeEventListener("popstate",restore);};
  },[]);
  const save=(nextWatch:string[], nextSelections:Record<string,Selection>)=>{try{localStorage.setItem("ripple.preferences.v1",JSON.stringify({watch:nextWatch,selections:nextSelections}));}catch{setMessage("Browser storage unavailable. Your selections will last for this session.");}};
  const toggleWatch=(id:string)=>{const next=watch.includes(id)?watch.filter(x=>x!==id):[...watch,id];setWatch(next);save(next,selections);};
  const updateSelection=(product:string, value:Selection)=>{const next={...selections,[product]:{...selections[product],...value}};setSelections(next);save(watch,next);};
  const {publicRows, rows, record, state} = assessmentView(
    snapshot.records, {family,filter,query}, selected, onlyWatch ? watch : null
  );
  const selectionMessage = state === "filtered" ? "The selected assessment is hidden by the current filters." :
    state === "ambiguous" ? "This link does not identify a single assessment. Choose a record from the ledger." :
    state === "missing" ? retrieval === "loading" ? "Checking for the requested assessment…" :
      "The requested assessment is unavailable in this edition. Check the link or choose another record." :
    onlyWatch && !record ? "Choose an assessment to view its public evidence." : "";
  function clearFilters() {
    setFamily("all");setFilter("all");setQuery("");setLookup(null);setOnlyWatch(false);
  }
  const [copyNotice,setCopyNotice]=useState<{id:string;message:string}|null>(null);
  useEffect(()=>{setCopyNotice(null);},[view,record?.id]);
  const confirmed=snapshot.records.filter(r=>r.verdict==="affected"&&!r.reviewRequired).length;
  const excluded=snapshot.records.filter(r=>r.verdict==="not_affected"&&!r.reviewRequired).length;
  const reviews=snapshot.records.filter(r=>r.verdict==="review"||r.reviewRequired).length;
  const cves=new Set(snapshot.records.map(r=>r.cve)).size;
  function navigate(next:View) { setView(next);setOnlyWatch(false);const url=new URL(window.location.href);url.pathname=next==="updates"?"/ripple/updates":"/ripple";if(next!=="assessments"){url.searchParams.delete("assessment");setSelected(null);}if(next!=="assessments"&&next!=="updates")url.searchParams.set("view",next);else url.searchParams.delete("view");window.history.pushState({},"",url); }
  function choose(id:string) {setSelected(id);const url=new URL(window.location.href);url.pathname="/ripple";url.searchParams.delete("view");url.searchParams.set("assessment",id);window.history.replaceState({},"",url);if(window.innerWidth<1100)setTimeout(()=>{detailRef.current?.scrollIntoView({behavior:"smooth",block:"start"});detailRef.current?.focus({preventScroll:true});},50);}
  async function inspectCve(){const id=query.trim().toUpperCase();if(!/^CVE-\d{4}-\d{4,}$/.test(id)){setMessage("Enter a CVE such as CVE-2023-44487 in the search field.");return;}setLookupBusy(true);setLookup(null);try{const r=await fetch("/ripple/api/cve?id="+encodeURIComponent(id));const data=await r.json() as Lookup;if(!r.ok)throw new Error(data.error);setLookup(data);}catch(e){setLookup({id,found:false,error:e instanceof Error?e.message:"Lookup failed"});}finally{setLookupBusy(false);}}
  const sourceRegister=[...new Map([...feeds,...sources,...snapshot.checks,...snapshot.records.flatMap(r=>[...(r.evidence?[r.evidence]:[]),...(r.relatedEvidence??[])])].map(s=>[s.id,s])).values()];
  function exportReport(){download("ripple-assessments.json",JSON.stringify({exportedAt:new Date().toISOString(),edition:{retrieval,storage:snapshot.storage,sourceCheck:snapshot.lastRun,updateStatus:snapshot.updateStatus},scope:"Filtered public research only. No local versions or watchlist included.",records:publicRows,sources: sourceRegister.filter(s=>publicRows.some(r=>r.sourceId===s.id||r.relatedEvidence?.some(e=>e.id===s.id))),sourceChecks:snapshot.checks},null,2),"application/json");setCopyNotice(null);setMessage("Exported "+publicRows.length+" assessments matching the public filters. Local versions and watchlist filters are excluded.");}
  async function share(){if(!record)return;const url=new URL("/ripple",window.location.origin);url.searchParams.set("assessment",record.id);if(new URLSearchParams(window.location.search).get("theme")==="cisco")url.searchParams.set("theme","cisco");try{await navigator.clipboard.writeText(url.href);setCopyNotice({id:record.id,message:"Assessment link copied. Your local version and configuration are excluded."});}catch{setCopyNotice({id:record.id,message:"Assessment link: "+url.href});}}
  const status=record ? evaluate(record,selections[record.product]) : null;
  const source=record ? record.evidence ?? sources.find(s=>s.id===record.sourceId) : null;
  const sourceCheck=record ? snapshot.checks.find(s=>s.id===record.sourceId) : null;
  useEffect(()=>{
    const panel=detailRef.current;if(!panel)return;panel.scrollTop=0;
    let frame=0;
    const measure=()=>{frame=0;if(!matchMedia('(min-width:1100px)').matches){panel.style.removeProperty('--evidence-available-height');return;}const top=Math.max(parseFloat(getComputedStyle(panel).top)||0,panel.getBoundingClientRect().top);panel.style.setProperty('--evidence-available-height',Math.max(160,window.innerHeight-top-16)+'px');};
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    const observer=new ResizeObserver(schedule);observer.observe(panel);window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);measure();
    const keyboard=(event:KeyboardEvent)=>{
      if(event.target!==panel||!matchMedia('(min-width:1100px)').matches||panel.scrollHeight<=panel.clientHeight)return;
      const step=Math.max(80,panel.clientHeight-45),positions:Record<string,number>={Home:0,End:panel.scrollHeight,PageDown:panel.scrollTop+step,PageUp:panel.scrollTop-step,ArrowDown:panel.scrollTop+45,ArrowUp:panel.scrollTop-45};
      if(Object.hasOwn(positions,event.key)){event.preventDefault();panel.scrollTop=positions[event.key];}
    };
    panel.addEventListener('keydown',keyboard);return ()=>{panel.removeEventListener('keydown',keyboard);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};
  },[view,record?.id]);
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="workspace">
      <div className="topbar report-toolbar" aria-label="Ripple research actions"><span className="report-toolbar-title">Ripple <span className="workspace-scope">/ Cisco exposure intelligence</span></span><div className="topbar-actions header-actions"><span className={"feed-status "+(snapshot.updateStatus==="complete"?"connected":"")}><i/>{snapshot.lastRun ? snapshot.updateStatus==="complete"?"Sources checked":"Partial source check" : "Baseline edition"}</span>{view==="assessments"&&record?<><button className="header-action" onClick={share}><Link2 size={16}/><span>Copy link</span></button><button className="header-action" onClick={()=>window.print()}><Printer size={16}/><span>Print / PDF</span></button></>:null}<button className="header-action" onClick={exportReport}><ArrowDownToLine size={16}/><span>Export research</span></button></div></div>
      <nav className="ripple-tools" ref={toolsRef} aria-label="Ripple workspace">
        <button aria-current={view==="assessments"&&!onlyWatch?"page":undefined} onClick={()=>navigate("assessments")}><Radar size={17}/>Assessments<span>{snapshot.records.length}</span></button>
        <button aria-current={view==="investigations"?"page":undefined} onClick={()=>navigate("investigations")}><GitBranch size={17}/>Investigations<span>{snapshot.candidates.length}</span></button>
        <button aria-current={view==="portfolio"?"page":undefined} onClick={()=>navigate("portfolio")}><Layers3 size={17}/>Cisco portfolio</button>
        <button aria-current={view==="sources"?"page":undefined} onClick={()=>navigate("sources")}><BookOpen size={17}/>Sources &amp; method</button>
        <button aria-current={onlyWatch?"page":undefined} onClick={()=>{navigate("assessments");setOnlyWatch(true);}}><Star size={17}/>My watchlist<span>{watch.length}</span></button>
      </nav>
      <main id="main">
        <div role="status" aria-live="polite" className="edition-notice">
          {retrieval==="loading"?"Checking for newer records. Showing the bundled history.":
           retrieval==="unavailable"?"Latest records unavailable. Showing bundled history only. Check each entry’s original review date.":
           snapshot.storage==="baseline"?"Baseline edition. Check each entry’s original review date.":
           snapshot.updateStatus==="partial"?"Source check incomplete. Review individual dates before relying on this edition.":
           snapshot.lastRun?"Source check recorded "+date(snapshot.lastRun)+". Review dates vary by entry.":"No source check recorded for this edition."}
        </div>
        <div className="section-kicker"><span>RESEARCH WORKSPACE</span><span className="edition">01 / RIPPLE</span></div>
        {view==="assessments"?<>
          <section className="hero">
            <div className="hero-copy"><div className="eyebrow"><span className="tiny-line"/> FOLLOW THE DEPENDENCY</div><h1>Trace the CVE.<br/><span>Prove the exposure.</span></h1><p>A vulnerability upstream is only the beginning.<br className="desktop-break"/> Find the evidence that connects it to your Cisco products.</p><div className="hero-tags"><span><ShieldCheck size={14}/> Product-specific evidence</span><span><Eye size={14}/> Uncertainty visible</span></div></div>
            <div className="ripple-illustration" aria-hidden="true"><div className="orbit o1"/><div className="orbit o2"/><div className="orbit o3"/><div className="orbit o4"/><span className="orbit-core"><GitBranch size={27}/></span><span className="orbit-label upstream">UPSTREAM CVE</span><span className="orbit-label dep">DEPENDENCY</span><span className="orbit-label prod">CISCO PRODUCT</span><span className="orbit-node n1"/><span className="orbit-node n2"/><span className="orbit-node n3"/><div className="orbit-caption"><span className="caption-line"/> Every link needs evidence</div></div>
          </section>
          <div className="summary-strip"><div><span className="metric-number">{confirmed.toString().padStart(2,"0")}</span><span className="metric-label"><i className="dot coral"/>Vendor-confirmed scope</span></div><div><span className="metric-number">{excluded.toString().padStart(2,"0")}</span><span className="metric-label"><i className="dot mint"/>Vendor exclusions</span></div><div><span className="metric-number">{reviews.toString().padStart(2,"0")}</span><span className="metric-label"><i className="dot amber"/>Needs evidence</span></div><div className="summary-end"><strong>{cves} CVEs / {snapshot.records.length} assessments</strong><span>Scoped research · partial coverage</span></div></div>
          <section className="assessment-section"><div className="section-heading"><div><h2>{onlyWatch?"Your watchlist":"Exposure ledger"}</h2><p>Inspect the finding. Check the conditions. Follow the source.</p></div><button className="text-button" onClick={()=>navigate("portfolio")}>View coverage <ArrowUpRight size={15}/></button></div>
            <div className="filter-toolbar"><div className="search-box"><Search size={17}/><input aria-label="Search CVE, component or Cisco product" placeholder="Search CVE, component or product…" value={query} onChange={e=>{setQuery(e.target.value);setLookup(null);}} onKeyDown={e=>{if(e.key==="Enter"&&query.toUpperCase().startsWith("CVE-"))void inspectCve();}}/>{query?<button className="icon-button" aria-label="Clear search" onClick={()=>{setQuery("");setLookup(null);}}><X size={15}/></button>:null}</div><select aria-label="Cisco product family" value={family} onChange={e=>setFamily(e.target.value)}><option value="all">All Cisco families</option>{families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select><button className="outline-button lookup-button" onClick={inspectCve} disabled={lookupBusy}>{lookupBusy?"Looking up…":"Look up CVE"}<ArrowUpRight size={14}/></button></div>
            <div className="filter-tabs" aria-label="Filter assessments">{[["all","All findings"],["affected","Affected scope"],["not_affected","Vendor excludes"],["review","Needs evidence"]].map(([id,label])=><button key={id} className={filter===id?"selected":""} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}<span>{rows.length} results</span></div>
            {lookup?<div className="lookup-result"><div className="lookup-top"><strong>{lookup.id}</strong><button className="icon-button" onClick={()=>setLookup(null)} aria-label="Close CVE lookup"><X size={15}/></button></div>{lookup.error?<p>{lookup.error}</p>:!lookup.found?<p>No NVD record returned. This establishes no Cisco impact conclusion.</p>:<><p>{lookup.description}</p><div className="lookup-meta"><span>{lookup.severity}{lookup.score!==undefined?` · ${lookup.score}`:""} · upstream rating</span><a href={lookup.url} target="_blank" rel="noopener noreferrer">Open NVD <ExternalLink size={13}/></a></div><div className="uncertainty">{lookup.ciscoImpact}. {snapshot.records.some(r=>r.cve===lookup.id)?"Scoped assessments are shown below.":"No verified Cisco mapping is available in this dataset."}</div></>}</div>:null}
            {onlyWatch?<p className="local-filter-note">Export research includes all assessments matching the public filters, regardless of watchlist membership.</p>:null}
            {selectionMessage?<div className="assessment-unavailable" role="status">
              {selectionMessage}
              {state==="filtered"?<button className="text-button" onClick={clearFilters}>Show selected assessment</button>:null}
            </div>:null}
            <div className="ledger-layout"><div className="ledger"><div className="ledger-header"><span>VULNERABILITY / COMPONENT</span><span>CISCO PRODUCT</span><span>ASSESSMENT</span></div>{rows.length?rows.map(r=>{const result=evaluate(r,selections[r.product]);return <div key={r.id} className={"ledger-row "+(record?.id===r.id?"is-selected":"")}><button className="row-main" onClick={()=>choose(r.id)} aria-label={`Inspect ${r.cve} for ${r.product}`}><span className="cve-cell"><span className={"severity-bar "+r.severity.toLowerCase()}/><span><strong>{r.cve}</strong><small>{r.component}{r.kev?<em className="kev-label">KEV</em>:null}</small></span></span><span className="product-cell"><strong>{r.product}</strong><small>{familyName(r.family)}</small></span><span className="verdict-cell"><span className={"status-pill "+result.status}><i/>{result.label}</span><ChevronRight size={16}/></span></button><button className={"watch-button "+(watch.includes(r.id)?"watched":"")} onClick={()=>toggleWatch(r.id)} aria-label={`${watch.includes(r.id)?"Unwatch":"Watch"} ${r.cve} for ${r.product}`} aria-pressed={watch.includes(r.id)}><Star size={14}/></button></div>;}):<div className="empty-state"><Radar size={30}/><h3>{onlyWatch?"Keep your investigations close.":"No assessed match yet."}</h3><p>{onlyWatch?"Use the star beside an assessment to add it here.":"Try another search or family. An empty result does not mean a product is safe."}</p><button className="text-button" onClick={clearFilters}>Show all assessments <ArrowRight size={14}/></button></div>}<div className="ledger-foot"><span><i className="dot mint"/> Claims checked {date("2026-10-06")}</span><span>Library presence ≠ exploitable exposure</span></div></div>
              {record && status?<article className="evidence-panel" ref={detailRef} role="region" tabIndex={0} aria-label="Selected assessment evidence"><div className="panel-header"><span>EVIDENCE TRACE</span><span className="panel-tools"><button className="icon-button" onClick={share} aria-label="Copy assessment link"><Link2 size={16}/></button><button className="icon-button" onClick={()=>window.print()} aria-label="Print assessment"><Printer size={16}/></button></span></div><h3>{record.cve}</h3><p className="detail-title">{record.title}</p><span className={"status-pill interactive-verdict "+status.status}><i/>{status.label}</span><span className="print-verdict">Research determination: {evaluate(record).label}. Scope and conditions below apply.</span><div className="trace"><div className="trace-step"><span className="trace-number">01</span><div><span>UPSTREAM</span><strong>{record.component}</strong><small>{record.severity} · vendor advisory severity</small></div></div><div className="trace-step"><span className="trace-number">02</span><div><span>{record.relationship.toUpperCase()} RELATIONSHIP</span><strong>{record.product}</strong><small>{record.scope}</small></div></div><div className="trace-step"><span className="trace-number">03</span><div><span>APPLICABILITY</span><strong>{record.condition}</strong></div></div></div><div className="context-form"><h4>Check your context <span>DEVICE ONLY</span></h4><label>Installed product version<input value={selections[record.product]?.version ?? ""} onChange={e=>updateSelection(record.product,{version:e.target.value})} placeholder={record.rules?`e.g. ${record.rules[0].from}`:"Version / patch, if known"}/></label>{record.feature?<label>{record.feature}<select value={selections[record.product]?.feature ?? "unknown"} onChange={e=>updateSelection(record.product,{feature:e.target.value as Selection["feature"]})}><option value="unknown">Configuration unknown</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></label>:null}<p className={"context-result "+status.status}>{status.detail}</p></div><div className="next-action"><span>NEXT ACTION</span><p>{record.action}</p></div><div className="evidence-source"><div className="source-heading"><BookOpen size={15}/><strong>Source of determination</strong></div><a href={source?.url} target="_blank" rel="noopener noreferrer">{source?.name}<ArrowUpRight size={14}/></a><p>{record.section}</p><dl><div><dt>Claim verified</dt><dd>{date(record.verifiedAt)}</dd></div><div><dt>Source checked</dt><dd>{date(sourceCheck?.checkedAt ?? record.evidence?.checkedAt)}</dd></div></dl>{sourceCheck?.outcome!=="ok"&&sourceCheck?<p className="source-warning">{sourceCheck.message}</p>:null}{record.relatedEvidence?.map(e=><a key={e.id} className="upstream-link" href={e.url} target="_blank" rel="noopener noreferrer">{e.name}<ExternalLink size={12}/></a>)}<a className="upstream-link" href={`https://nvd.nist.gov/vuln/detail/${record.cve}`} target="_blank" rel="noopener noreferrer">Upstream CVE record <ExternalLink size={12}/></a></div></article>:null}
            </div>
          </section>
        </>:null}
        {view==="investigations"?<Investigations snapshot={snapshot} onOpenAssessment={id=>{navigate("assessments");setFilter("all");setFamily("all");setQuery("");choose(id);}} actions={<span className="scheduled-update">Intake + assessment daily · 07:00 Eastern</span>}/>:null}
        {view==="portfolio"?<><div className="page-heading"><span className="eyebrow dark">COVERAGE IS EXPLICIT</span><h1>The whole ecosystem.<br/><span>No assumed coverage.</span></h1><p>The research scope spans Cisco software, services and appliances. Family inclusion is a coverage target; each assessed product has its own evidence.</p></div><div className="coverage-table"><div className="coverage-header"><span>PORTFOLIO FAMILY / RESEARCH SCOPE</span><span>SCOPED ASSESSMENTS</span></div>{families.map((f,i)=>{const count=snapshot.records.filter(r=>r.family===f.id).length;return <button key={f.id} className="coverage-row" onClick={()=>{navigate("assessments");setFamily(f.id);setQuery("");setFilter("all");}}><span className="coverage-index">{String(i+1).padStart(2,"0")}</span><span><strong>{f.name}</strong><small>{f.products}</small></span><span className={"coverage-count "+(!count?"unassessed":"")}>{count?`${count} assessments`:"Not yet assessed"}<ArrowUpRight size={15}/></span></button>;})}</div><div className="coverage-note"><ShieldCheck size={23}/><div><strong>A clean search is not a clean bill of health.</strong><p>Product aliases, releases, acquired portfolios, external hosts, integrations, and customer applications require explicit mapping. No result is always an evidence gap.</p></div></div></>:null}
        {view==="sources"?<><div className="page-heading"><span className="eyebrow dark">TRANSPARENT BY DESIGN</span><h1>Evidence before<br/><span>inference.</span></h1><p>Every assessment keeps its product scope, source section, conditions and verification date. Intake, source checks, and claim verification are recorded separately.</p></div><div className="method-grid"><article><span className="method-number">01</span><h3>Detect the upstream change</h3><p>Cisco and Splunk feeds surface third-party advisories. CISA adds known-exploitation context. NVD supplies on-demand upstream details.</p></article><article><span className="method-number">02</span><h3>Establish the relationship</h3><p>Identify an embedded component, exposed protocol, external host, or integration. A package-name match is an investigation lead.</p></article><article><span className="method-number">03</span><h3>Bound the conclusion</h3><p>Require a product, release or patch scope, configuration conditions and authoritative vendor evidence. Keep exclusions and conflicts explicit.</p></article><article><span className="method-number">04</span><h3>Keep the evidence current</h3><p>Automatic refresh collects leads and source checks. The separate assessment stage records outcomes and reviewed claims. Changed evidence requires revalidation; unchanged claims retain their verification dates.</p></article></div><section className="source-register"><div className="section-heading"><div><h2>Source register</h2><p>Last refresh: {date(snapshot.lastRun)} · {snapshot.runs} persisted runs</p></div><span className="scheduled-update">Intake + assessment daily · 07:00 Eastern</span></div>{sourceRegister.map(s=>{const check=snapshot.checks.find(c=>c.id===s.id);return <article className="source-row" key={s.id}><BookOpen size={18}/><div><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}<ArrowUpRight size={13}/></a><p>{check?.message ?? "Initial claim research completed where mapped. Automated source check has not run."}</p></div><span className={"check-status "+(check?.outcome ?? "pending")}>{check?.outcome==="ok"?<CircleCheck size={14}/>:<Activity size={14}/>} {check?check.outcome:"Not run"}<small>{check?date(check.checkedAt):"—"}</small></span></article>;})}</section><div className="privacy-block"><Fingerprint size={26}/><div><h3>Research data, without your environment.</h3><p>Ripple stores public advisory data and update history. Product version selections and watchlists remain in your browser. No asset scans, customer inventory uploads, tracking scripts, or connected-app access. Hosting access and request processing are managed by Sites.</p><p>Independent project by Leiter Consulting. Not affiliated with or endorsed by Cisco. The current edition begins with selected historical advisories; comprehensive current coverage is still being built.</p></div></div></>:null}
        {view==="updates"?<Updates snapshot={snapshot}/>:null}
        <div className="notice" role="status" aria-live="polite">{(view==="assessments" && copyNotice && copyNotice.id===record?.id && copyNotice.message) || message || (snapshot.lastRun?`Latest source check ${date(snapshot.lastRun)}. Individual claim verification dates remain separate.`:"Selected historical assessments. This edition has no recorded source check.")}</div>
        <footer className="main-footer"><span>ripple<span className="brand-dot">.</span> <span className="footer-desc">Traceable exposure. Visible uncertainty.</span></span><div className="footer-links"><a href="/ripple/updates">Updates & roadmap</a><button onClick={()=>navigate("sources")}>Sources, scope & privacy <ArrowUpRight size={13}/></button></div></footer>
      </main>
    </div>
  </div>;
}
