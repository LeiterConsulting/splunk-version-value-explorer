# Source health and independent maintenance

The local planner prepares evidence for editorial review. It never grants coverage, promotes a release, changes a watch, opens an issue or contacts a vendor. The registry, historical coverage gates and independent release requirements remain in force.

## 1. Prepare the work that is supported

Run from the repository root. These commands write JSON to standard output.

```sh
node scripts/source-health.cjs --check
node scripts/source-health.cjs --inventory
node scripts/source-health.cjs --report
node scripts/source-health.cjs --packets
node scripts/source-health.cjs --observations latest.json
node scripts/source-health.cjs --packets latest.json
node --test tests/source-health.test.cjs
```

Archive each input and output separately. Give prepared packets to the named reviewers even when held packets exist in the same scope. Keep the first missed deadline, original observation and last independent assessment. Deduplicate on packet ID. Do not infer overall success from process exit. A run may be structurally valid with no current approvals.

The registry owns the source and assessment windows. The policy splits broad release and offering families, names supplemental dependencies and records unresolved findings. A binding includes the dataset at the registered pointer, owners, review windows, exact scope, sources, sections, alternatives and open findings. A change at a shared pointer conservatively requires renewed review. Shared dependencies remain mandatory. A failed retrieval never changes a binding. The retained inventory preserves 35 original deadlines and seven unknown deadlines. Overdue and undated dependencies cannot support a current recommendation without a fresh independent assessment. A source check date and a brief review date can differ. Neither extends the other.

A new diagnostic batch is a JSON array of registered URL, UTC timestamp and outcome fields named `url`, `at` and `outcome`. Use UTC to the second. Received or matched pages require a SHA-256 `digest` of the assessed representation. Keep representation types consistent. Never compare a normalized article digest to raw transfer bytes. Supply the latest diagnostic for each URL. A partial batch overlays the retained snapshot. A replay, duplicate, unknown URL, bad timestamp or invented verdict is an input error. Store only public diagnostic fields in the reviewed snapshot. The public generator checks against the register, omits raw responses and never exports private receipts.

The offline collector adapter accepts an injected bounded reader. It supplies an AbortSignal, caps the wait per document, deduplicates exact URLs and records failures separately. A reader must enforce its own transfer cap, honor cancellation and avoid following redirects. The adapter classifies HTML, including missing content and challenge responses. Other formats require a reviewed parser. A failed recording sink leaves the complete flag false. Persist the returned outcomes separately and resolve the recording failure. Nothing here registers a production collector.

## 2. Review alternatives and recover

A source can support several decisions. A replacement must establish the exact claim, release, deployment, edition, section and limitations. The two Enterprise archive candidates establish possible filename and build evidence only. They cannot establish the currently listed download, compatibility or issue coverage. A different authority requires a reviewed change to policy. A search result, similar title, working URL or community vote is insufficient.

1. Record the exact primary and any proposed alternate in a reviewed policy change. Keep the original citation. Check for contradictions, withdrawal and exclusions. No automatic admission follows from this edit.
2. The registered owner and a different independent reviewer each inspect the specific evidence and supply their own receipt in separate commits at `docs/audits/source-health-decision.json`. Retain both immutable objects. Record key, binding, sourceId, URL as `url`, section, role, person, evidence digest, reason, verdict, observedAt and decision time as `at`. For approval or restoration include HTTP 200 as `http`, the exact documentDigest and assessed true. The later reviewer binds the full owner JSON via `agreesWith` using the module hash. Distinct evidence is required.
3. After checking identities, evidence and lineage through the normal independent process, the trust list can pin the two reviewed commits. The pins are a reviewed code change. No input file, environment method or public UI can supply pins. There are no pins in the initial candidate. The planner checks ancestry and bindings. It cannot authenticate people from self-entered names. Independent repository review remains mandatory.
4. Confirm a broken URL only after two independently documented direct 404 or 410 observations. A transient failure, 403, 429, challenge, redirect or single 404 remains unconfirmed. Content disagreement and obsolete guidance block the affected advice. Recovery requires a fresh owner assessment and independent restoration verdict. An alternative cannot erase a known contradiction. A later mismatch, expiry or loss of the alternative closes its eligibility.
5. Run ordered generation, review the release diff and test the rendered reports. Preserve existing editorial, exact-candidate, delivery and activation controls. Do not change original verification dates or clear earlier overdue work from these diagnostics.

## 3. Protect readers

Open About and sources at `?view=about#sources-title`. Search by title, version, cited section, URL or decision. Counts overlap. The dated check covers only a subset of the register. Each citation retains its last recorded review. A retrieval alone gives no semantic credit. Named release and package facts can remain as historical context. Hold upgrade, AI, Advisor and regulated decisions when their required evidence is unavailable. Preserve qualified limitations and withdraw obsolete advice. Source context, portable reports and machine-readable answers carry the relevant qualifications.

## 4. Handle community feedback

The report and suggestion links open drafts in the public repository. Only the public title and URL are prefilled along with fixed instructions. Readers decide whether to submit. Omit personal data, deployment details, private URLs, credentials and logs. Do not copy issue prose into datasets, snapshots or receipts.

A human triager maps a public report to the inventory. Run `node scripts/source-health.cjs --triage ticket.json` with a positive issue number as `issue`, the exact `key`, `sourceId`, `original` URL and optionally a public `alternative`. This is a routing ticket only. Escalate ambiguous mappings, unregistered sources, URLs with parameters and new authorities for manual review. Check that proposed material is public before documenting it. Treat landing pages and archived editions as leads until the named section is independently assessed. Record the disposition and explanation separately, including rejection. Nothing fetches an issue URL, changes a badge or accepts a suggestion automatically.
