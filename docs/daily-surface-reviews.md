# Daily public surface reviews

The coverage registry adds **17 individually reported scopes** for the Release
Guide, ES Editions and Cloud Environment. It retains the eight 11.x Prep checks
and all earlier obligations. The public record for each run is the existing
dated `docs/audits/*-coverage.json` receipt, linked to its review inputs. Search
the [audit directory](audits/) for the date and assigned watch. A completed
source review can conclude that the published guidance needs no change.

| Eastern schedule | Existing task | Primary daily scopes |
| --- | --- | --- |
| 03:00 | Version Release Watch | Eight 11.x Prep checks first, then nine Release Guide paths: Enterprise, Cloud, Enterprise-to-Cloud, ES, ITSI, Observability, SOAR, Universal Forwarder and Heavy Forwarder. |
| 04:00 | ES Editions Watch | Edition and licensing, release history and entitlement changes, deployment and regional prerequisites, and feature and workflow dependencies. |
| 05:00 | CSP FedRAMP Watch | Provider and region, Classic/Victoria and service controls, FedRAMP Moderate/High, and premium services and Observability realms. |
| 06:15 daily | Version Guidance Audit | Integrate dated owner receipts every day. On Mondays and Thursdays also review scope, evidence, contradictions, and citation parity for changed claims. |
| 09:45 | Audit VersionCompass and Ripple | Read-only reconciliation of the due primary-owner rows, linked receipts, and publication evidence. |

The 9:00 a.m. Eastern Sites-linked steward remains the sole public Site
publisher. Watches record and integrate evidence through the existing GitHub
process. Candidate qualification and public readback follow
[release control](release-control.md). Issue-feed changes use the existing
contract and provenance gates.

## Observing active reviews

During an owner run, monitor the scheduled task list, the owner's GitHub branch and its read-only checks. Leave the task conversation idle until its completion appears. On November 24 an in-run status inquiry became Release Watch’s saved result and linked an earlier PR. A status inquiry provides no evidence that a claim was assessed.

After completion match the task, occurrence and precise start to the owner’s GitHub receipts. Read the result heading and follow its links. A link to an earlier review, another owner’s result, or a changed start needs independent reconciliation before granting credit. Keep the original evidence and count each verified section once. For multiple same-day occurrences, pass the latest native snapshot with `--tasks FILE` and earlier snapshots with repeated `--prior-owner-tasks FILE` arguments to `scripts/pipeline-status.mjs`. Each review uses its own occurrence clock. A later rerun can supplement earlier sections while the latest disposition stays visible. If the owner reassesses a section and defers it, the new finding reopens that section. The earlier pass stays in the history. Current coverage resumes when a subsequent verified assessment resolves the gap. Only the existing 09:00 steward can publish a qualified correction.

A healthy manifest fetch does not, on its own, qualify the reader. Match the
publication and engine actually loaded by each browser page to the checked
manifest before verifying the visible answer or exporting it. Reject legacy
fallback even when the old text and citation still look correct; record the
browser failure and retain the prior verified evidence. This does not disable
the public fallback for visitors or replace the existing export matrix.

Use the dated saved configuration observed before each run, including when an owner tests twice in one day. The task API can identify whether the caller is inspecting its own task. If the recorded readback identifies that caller flag, the diagnostic can check the original full digest with only that flag restored. Schedule, prompt, environment, permissions and all other saved settings must still match.

When official sources disagree, identify the exact scope of the disagreement and test what readers see. A claim that the public authorities disagree can be checked against both passages. Keep an unsupported availability or entitlement decision open and record the remaining question. Independent field verification uses the published revision even when an owner has deferred part of its source review.

For the Enterprise release guide, check the current download selector and the exact filenames for the named operating systems. Compare the four-segment package and build with the public readiness answer and its exports. The [November 24 package receipt](audits/2026-11-24-enterprise-download-selector.json) shows the separate origin results and public package header checks. A working older package URL alone cannot establish the current selection.

## 11.x Prep first pass

Start with the eight `prep11.*` rows and the exact sections in the
[coverage registry](../content/automation-coverage.json). Finish those reviews,
including applicable indexed evidence, then assess the nine `release-guide.*`
paths individually before the broad source sweep. Use
[the page's evidence rules](prep11.md) to compare each Prep11 source section
with the current claim. Give each path its own budget and finish other paths if
a source is blocked.

1. **Announcement discovery.** Check the mapped official release and announcement
   channels for explicit Enterprise 11.x statements. Record the channels and
   search boundary. Require a directly retrieved public source for a new
   future requirement.
2. **Operator compatibility.** Compare the official Help matrix and linked change
   log. Retain both tuples, their dates, and any contradiction.
3. **Architecture and recovery.** Review the storage, resilience, and recovery
   guidance in the applicable architecture.
4. **App delivery.** Assess the App Framework and Premium Apps sections
   independently, even when the same document supplies the architecture check.
5. **Workload controls.** Check the exact 10.6 Basic and Advanced modes, including
   prerequisites, fallback behavior, and supported operations for each mode.
6. **Cloud alternative.** Assess the staffing, communication, and transition
   sections of the Cloud readiness guide.
7. **Version detection.** Check the version-format changes and the exact action
   documented for apps and integrations.
8. **AI infrastructure context.** Check the product, deployment, and
   release-stage scope in the Cisco AI POD announcement.

Use exact official indexed sections when the available evidence supports that
specific review. Retain the retrieval method and any direct-access failure.
Search snippets, status codes and digests alone do not substantiate assessments.
Preserve current-release context separately from any future announcement.
Explicitly defer a missing source or assessment and finish the other rows.

## Checking the ES summary against release notes

For the current ES release, the ES Editions Watch compares material changes in the official release table with the visible edition spotlight, the capability filter, and the edition report. Release Watch checks the same changes against the matching upgrade interval and its report. Record the vendor section, the visitor route, and the supported change or reason for excluding it from the summary. An existing catalog row alone cannot establish that a visitor sees the update. For ES 8.8, exercise Exposure Analytics in the edition spotlight, recent-updates filter, and the 8.7-to-8.8 Release Guide. Preserve edition inheritance and deployment qualifications in the PDF and saved HTML.

## What a receipt proves

- Record every due row with its exact scope, official URL and section, supported
  claim assessment, and actual check times. Compare the mapped baseline with the
  current official release notices, lifecycle, advisories and compatibility
  discovery where applicable. Assess changed and due scope within each named
  path. Cite changed sections and exact applicability, including branch, package,
  entitlement, experience, provider, or region where relevant.
- Use the existing `changed`, `assessed-no-change`, `deferred`, `blocked`,
  or `failed` dispositions as supported. List the precise unchecked scope,
  accountable owner, next action and review date for each gap. Retain prior
  evidence dates and any public qualifications when the evidence is incomplete.
- Use `scripts/record-automation-coverage.cjs` and the existing
  [writer procedure](automation-operations.md#daily-writer-procedure). Link the
  watch's own scheduler attempt, bind its review inputs, and include a public
  receipt even if no site fact changes. A changed review still follows the
  normal issue-feed and candidate-validation gates.
- The 9:45 a.m. Eastern audit joins the due tasks for the Eastern run date to their own
  receipts. List each row as completed, incomplete, or missing. Link each
  receipt and call out late or mismatched outcomes. Report independent Guidance,
  GitHub integration, steward selection and live verification with their own
  evidence. Reconcile late receipts using their original clocks. A failed retry
  can coexist with a useful earlier assessment. Show both with their respective
  identities and preserve separate public records for distinct attempts.

Prompt readback happened November 19. First matching scheduled executions
under the new registry and their delivery evidence are pending in the
[amendment ledger](../content/automation-amendments.json).

The existing 9:45 a.m. Eastern diagnostic emits `coverage.daily` for the Eastern calendar date, covering the mandatory sections owned by the three daily watches. Each section lists its primary owner, receipt history, dispositions and recorded follow-ups. `reviewedToday` requires a dated assessment for every claim family in the successful row. A retry that reuses older assessments retains their dates. `nativeReviewMatched` also requires the corresponding native attempt and result. With no scheduler snapshot, the native count is unknown. A missing same-day receipt remains visible even when yesterday’s review was complete. Independent Guidance and Ripple are reconciled separately.

### Recovering a misrouted result

Read the saved task ID, its native attempt ID and its full-precision start before associating a result with a public review. On November 22 the Release and ES task views showed the same ES result, and the CSP service reported distinct starts under a reused run ID. Preserve each observation. The coverage writer and CI check a supplied task identity against the versioned owner mapping and reject conflicting task, run or start fields between a linked source audit and its coverage receipt. Each receipt file needs its own public run ID. A manual review can record actual work and leave any unavailable scheduler identity unknown. Only the subsequent matching native result establishes execution credit.

The [November 22 official-source readback](audits/2026-11-22-release-recovery-source-readback.json) supplies attributed source evidence for the six earlier Release gaps. It records fresh source retrieval times alongside the comparison to the previously retained articles. Owners retain responsibility for comparing their claims and reporting their own outcome.

## Daily GitHub handoff and reader checks

Starting November 25, 2026 (Eastern), use registry 1.5.2 for the primary morning
reviews. Release (03:00), ES (04:00) and CSP (05:00) assess their registered
sections. The 06:15 Guidance task owns their daily integration into GitHub.
Guidance continues its own substantive research on Mondays and Thursdays.
Ripple retains its separate 07:00 refresh. The 09:00 Sites steward alone publishes.
The 09:45 audit reads back each stage, including the configured checks for both public hosts.

**Source owners.** Answer a concrete question a visitor would ask. Compare the
official publication's actual section, the canonical fact, the prominent summary
or decision, and the export. If the answer changed, edit every affected
presentation. Retain edition, deployment, version, access and availability
qualifications. A completed primary row includes a `readerReview`. Choose a
positive route in `tools/export-verification/routes.json` for the section's first
interface. Give the reader-visible region a simple CSS id or class selector.
Quote a distinctive answer from that region. Cite a source from a successfully
assessed claim in the same row. Use the actual review time.

For example, the ES 8.8 Editions history row can use route `editions`, region
`.edition-highlights`, source `rn88` and the release-notes section about Exposure
Analytics. The question is “What can an ES 8.8 operator automate with entity
actions?” The currently displayed excerpt is “Entity actions automate configured
follow-up”. The receipt fields are `question`, `routeId`, `region`, `answer`,
`claimIds` (here `["es-editions.history"]`), `sourceId`, `sourceSection` and `checkedAt` (timestamp with zone). If the
report uses different wording, include the exact corresponding `reportAnswer`.
Add `additionalReaderReviews` for other affected answers or reports. Every changed claim family needs an assertion backed by one of its own assessed sources. Verify the answer and link before recording it. If a row has insufficient
evidence, record the actual disposition, owner, next action and review date.
Keep the last genuine assessment date. No receipt is a distinct outcome.

**Release Watch issue tables.** For the Enterprise and SOAR fixed and known issues in the owner questions, run `node tools/export-verification/splunk-issue-tables.mjs --release-watch`. Install both engines once with `tools/export-verification/node_modules/.bin/playwright install --with-deps chromium webkit`. Each article is read under its own release heading. Some Splunk Help articles load their rows from a second public service. The command records access to the article and its declared issue data separately, then opens the public article in WebKit if Chromium cannot recover the rows. The existing owner verification workflow retains the four results in its own `release-issue-tables` artifact. Its per-article records include the actual engine, retrieval time, row contents, headings and ordered table digest on success.

During the primary watch, use the itemized rows to assess the exact issue identifiers, descriptions and deployment labels against the guide, HTML and PDF. Keep each historical observation dated. If the runner cannot execute the helper, open the same public article in its normal interactive browser, wait for visible issue-number cells, and use `--release VERSION --browser-script` for the same scoped extraction. If neither route yields rows, defer that source and retain the failure. The [November 25 readback](audits/2026-11-25-release-issue-row-retrieval.json) records each article, the access failure, the recovered rows and the SOAR fixed article’s conflicting introductory version. A later independent readback must carry its own time and provenance.

For other release pages use `node tools/export-verification/splunk-issue-tables.mjs --release VERSION URL ...`. Choose the version from the review question. An older maintenance table under another heading can be present on the same page. The [November 24 source readback](audits/2026-11-24-release-issue-table-readback.json) covers the earlier Cloud, Enterprise, ES and SOAR observations.

**06:15 integration.** Read today's source PRs (including drafts, retries and
late arrivals) and unresolved prior handoffs from the public repository. Fetch
the exact head of each into local refs. Record each PR URL and full SHA. From a
trusted checkout run `node scripts/daily-handoff.mjs YYYY-MM-DD MAIN_SHA OWNER_SHA ...`.
Exit 2 means the report has open section reviews. Exit 1 means an input failed
validation. The output distinguishes records already on main from records only
on owner branches, and accounts for each unique attempt once. Read all changed
guidance, feed and release-note diffs even when receipts are identical.
Never repair a collision by dropping either attempt or advancing an assessment date.

Create one combined branch from fresh main. Merge the pinned owner commits with
normal Git ancestry. Preserve distinct append-only audits and feed checkpoints,
resolve substantive overlaps against their cited sources, and regenerate derived
outputs with `npm run maintenance:sync`. Run the handoff check again with the
candidate as base, then `npm run maintenance:verify`. Compare the change set and
every included receipt against the pinned inputs. Commit the complete generated
set and run `node scripts/maintenance.cjs --prepush` before pushing. The command checks the
committed SHA/tree in an isolated checkout and cannot regenerate or push.
Repeat this sequence after late receipts, source changes, and integration
conflicts; never overwrite an old receipt to make generation pass. Qualify
the exact pull request and its downloaded export package before merge, then
qualify the separate exact-main push artifact after merge. Refetch main and the PR
heads before the merge. If they moved, reassess the delta and requalify the
resulting candidate. Report the merged main SHA, its successful validation and
package identity to the steward. If the cutoff arrives first, name the prior
qualified release and the outstanding PRs. Preserve ownership and dates for any
open content gaps that can safely ship with their existing qualifications.

**09:45 public verification.** Compare the source PRs with the actual merge,
selected main SHA and package, the steward deployment and the public delivery receipt for both host roles.
Use the existing pipeline diagnostic with the native task, publisher and Sites
readbacks. From a clean checkout of the selected SHA with the export harness
installed, run `node tools/export-verification/live-reader.mjs SELECTED_MAIN_SHA YYYY-MM-DD STEWARD-AND-DEPLOYMENT.json`.
The command checks the public About summary and source-linked answers, reopens
visitor downloads offline and inspects the printed PDF. It emits per-host,
per-route results and signals partial coverage. Supply its JSON as
`--reader-evidence FILE` to `scripts/pipeline-status.mjs` alongside the Sites
and native task evidence to verify the source receipts under the [public host policy](release-control.md#public-host-cutover-and-rollback). Use the real clock on public Advisor
briefs. Inspect Ripple's own daily result separately. Record the first failed
stage, affected answer, owner, next action and last verified date. Verify the
correction at the failed stage and close it only after a subsequent live check.

The November 24 scheduler editor readbacks are recorded in
`content/automation-amendments.json`. Use a supported native task configuration
read to retain two matching full configuration reads and bind future scheduled
attempts. An editor prompt digest covers only the visible text. Native execution
and current public delivery each require their own evidence.

## Same-day material corrections

When an owner opens a dated review, pass its identity JSON to
`node scripts/record-automation-coverage.cjs --paths`. Include `watchId`,
`kind`, `runId` and the actual `execution` start and identifiers. The command
returns the source and coverage filenames for that attempt. An operator recovery
and a timed run can start from the same GitHub base and each retain its own
files. Continue a partial review at its original paths with the same identity.
If an active timer still displays an earlier result, compare the result’s run ID
with the current attempt and await its own report. An assessment earns scheduled
credit only inside the native start and completion clocks.

After a correction merges, qualify the exact main commit and its export artifact. Check for an in-flight release, then use **Run now** on the existing Site-linked steward. Its normal 09:00 Eastern schedule continues. Capture the saved version and deployment, check both public hosts, reopen downloaded HTML offline and inspect printed PDFs for the changed answer and vendor citation. Record the actual observation times. A same-day field check can close a delivery defect; only a dated primary-owner receipt can close that owner's daily review.

For a recovery run, search today's release note and dated independent source reviews for the open sections. Use the original source URLs, headings and retrieval times to find the relevant evidence. Recheck the official pages and the actual reader answers, and record the watch's own assessment time and disposition. The [November 24 source review](audits/2026-11-24-independent-gap-source-readback.json) covers the two open AI areas and seven Release Guide areas, including the documented limits for SOAR and Enterprise issue lists.

A replay that cannot obtain a native start can still hand off a cited reader correction. Bind its source and coverage files to the same registered task ID, actual editorial work start and source digest. Record it as an implementation review with no native start, scheduler ID, completion claim or delivery claim. The integrator reports the replay separately and still checks the other owners. Crediting a daily section requires a dated owner execution.

For the ES 8.9 Essentials phishing email history correction, select prospective registry `1.5.5` explicitly for the existing independent Version Guidance Audit role. The scheduled registry stays at `1.5.4`. At `editions-history-es89`, use only `es-editions.history.8.9-essentials-phishing` with `rn89` and `matrix89`. A bound source audit must record the reviewer’s actual approval time and exact engineering base under `editorialAssessment`, and retain the successful direct HTTP 200 attempts for both articles under `sourceChecks["es-editions.history"]`. Bind each attempt to its exact URL, section, completion time, byte count and SHA-256, with zero redirects. Keep the broader `es-editions.history` row deferred and include only the scoped assessment and its reader checks. The narrow review does not activate the registry, qualify a native run or use the ITSI-only PR preview. Normal exact-main release qualification and public reader checks still apply.

For an ITSI-only correction, base the scoped assessment change on the combined
carrier and reader code. Include the accepted ITSI projection and digest, an
editorial coverage receipt from the registered Release or independent Guidance
role, and its bound source audit. A consolidated draft must bind its audit to
the exact engineering ancestor after the rehearsed carrier and before the
editorial delta. The scoped Release preview checks the ITSI minimums without
claiming a native Release or Guidance occurrence. Under `sourceChecks["advisor.itsi-versions"]`, retain each
of the three exact source IDs, URL, section and successful attempt, including
its completion time, response status, final URL, bytes and body digest. The
first two sources also bind to the registered coverage retrievals. The preview
requires fresh direct transport for all three. Other Release sources are still
observed. Their failures remain unresolved with zero credit and do not fail the
scoped preview unless there is uncertain overlap. Scheduled reviews, the issue
feed checkpoint, and the full release and public reader checks keep their own
requirements.

For a same-day owner check, use `node tools/export-verification/owner-reader.mjs --list SECTION` to get valid report IDs and registered source URLs. During the saved owner run, use `node tools/export-verification/owner-reader.mjs ORIGIN CHECKS.json` on each full-report origin in the public host policy. Retain each host’s content revision, check time, HTML hash and PDF hash with the source assessment. For a pending correction, also test the candidate preview and record the production discrepancy. The steward’s post-release readback confirms when the corrected answer reaches both public sites. Supply an array of objects with `capabilityId`, `routeId`, `sourceId`, `region`, `answer`, and optionally `reportAnswer`. The command checks each selected route once, reopens its downloaded HTML offline, and reads the actual PDF text and links. Its output records the completion time and report hashes. Bind the reader check to the same task occurrence as the source assessment. A subsequent operator check establishes public delivery independently. Review every required source family and retain the actual native owner and date before claiming a completed section. Record detailed runtime and provenance diagnostics in the GitHub audit. Keep public maintenance summaries focused on what changed for readers, when it was checked, and what remains open.

For an activated www redirect, run the full owner command on the apex with
`--attempt FILE`. Supply the actual native `taskId`, `schedulerRunId` and
`startedAt` at the top level of that JSON file. The apex report includes its
own first-hop www evidence for the revision and digest actually observed. Save
the complete report under `ownerReaderResult` with its existing `attempt`
wrapper, hash the file, and reference the apex receipt and actual HTML/PDF
hashes in `publicOriginEvidence`. The morning owner's selected live revision
can precede the next steward release. Supplemental workflow observations can
use `--live` without native attempt input. Scheduled credit still requires the
actual native attempt, its clocks and source receipts. Historical references
retain their two original host artifacts.

The [November 24 ES citation check](audits/2026-11-24-es-source-locator-recovery.json) records the two retired topics and their verified replacements. After a batch of connection timeouts, retry one outstanding section with at most two simultaneous requests per host and a bounded connection retry. Check the article heading and required passages. Preserve both the original failures and retry times.

Public maintenance history shows the dates, outcomes and scope of reader-facing reviews. Check all historical entries as well as current summaries with `node scripts/record-maintenance.cjs --check`. The recorder and normal maintenance verification use the same rule. Keep execution identifiers in their appropriate diagnostic records.

The [Threat Graph citation check](audits/2026-11-24-threat-graph-source-locator.json) records the official ES 8.8 topic move and its published prerequisites.

For the November Observability SaaS guide, check the host-based edition comparison in the benefits list. Verify the edition qualification and direct Splunk comparison link in the saved HTML and PDF as well as the live guide.

### Verify an overdue Advisor decision without blocking unrelated updates

An exact candidate can ship independently verified changes while a named Advisor
decision is paused. The owner check still runs the registered query. Only the
latest candidate receipt from the exact primary owner, bound to its source audit,
can qualify a short, dated deferral for a registered pause-aware route. It cannot
qualify a missing, changed, undated or prematurely future-dated admission. The
active answer and source assertions still run whenever admission is current.
A claimed fresh reader answer in a receipt never receives a pause alternative.

A qualified pause must show the exact decision, original evidence deadline,
decision-specific next step and absence of a current recommendation on screen,
downloaded HTML and printed PDF. It earns no source-review credit and the
original section remains deferred. After a missed follow-up, the same verified
reader behavior is reported as `deferred` with the original `followUpReviewBy`
date. The overdue disposition leaves the follow-up open and cannot replace an
affirmative receipt assertion. Live verification still requires public readback,
and release admission still requires the exact-main export attestation.
