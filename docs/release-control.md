# Release control: current behavior and inactive binding increment

## Current repository behavior

Public content GET/HEAD is read-only. With `VC_ACTIVE_DELIVERY` off, the exact
deployed revision is served from the saved Sites package. Its health reports
`storage: bundled`. Explicit historical reads and active delivery still require
D1 and report `storage: d1` when healthy. Check the full deployed bundle with
`node scripts/diagnose-content.cjs https://versioncompass.com --storage=bundled`.
See
[controlled seed preparation](controlled-seed-preparation.md) for bounded,
authenticated seed writes and separate bootstrap/head evidence.

The default/automatic publisher remains held. Manual observation, seed preparation,
staging and bootstrap are different modes with separate authority. Neither a
successful workflow nor this document enables automatic publication. Saved task
settings, actual active controls and live deployment must be read independently;
repository documentation is not evidence of their current state.

## Scheduled Sites packages

The 9:00 a.m. Eastern `Maintain VersionCompass GitHub` steward is the sole
production publisher for the public Site. The existing watches continue source
assessment, issue-feed work and authorized GitHub integration. Guidance Audit
keeps independent assessment and read-only live checks. The 9:45 a.m. Eastern operational
audit independently checks delivery and missed work.

Effective November 23, 2026, the seven existing tasks use America/New_York.
The publisher time is its scheduled start. Its deployment and public readback
have separate timestamps. See the [schedule and cycle evidence](audits/2026-11-22-cycle-and-schedule.md).

| Eastern time | Existing task | Cadence |
| --- | --- | --- |
| 03:00 | Version Release Watch | Daily |
| 04:00 | ES Editions Watch | Daily |
| 05:00 | CSP FedRAMP Watch | Daily |
| 06:15 | Version Guidance Audit | Monday and Thursday |
| 07:00 | Refresh Ripple exposure intelligence | Daily |
| 09:00 | Maintain VersionCompass GitHub | Daily, sole public Site publisher |
| 09:45 | Audit VersionCompass and Ripple | Daily, read-only |

1. Select one exact GitHub main commit and bind its tree to a successful main
   push of the validation workflow and its original export evidence. Verify the
   artifact digest and the extracted report evidence against that checkout.
2. Reconcile the publicly served manifest, latest native release, Sites source
   head and environment before writing. Keep the last verified native version
   available for rollback. If the selected tree is already live, verify it and
   report no change. If a prior attempt has an uncertain outcome, reconcile its
   actual source, save and deployment before doing any further promotion.
3. Build the entire package with the existing Site identity and binding. Start
   the Sites mirror from the source commit of the observed live version. Make
   the release commit a direct child of that baseline. An attempt-specific
   commit identity and a normal fast-forward-only push mean two attempts from
   the same baseline cannot both claim different source commits. Reconcile a
   rejected push with the native source and release state. This source guard
   serializes cooperating steward attempts. Site administrators still have
   their independent product permissions.
4. Save the matching archive and check the saved source and deployment identity.
   Promote only that exact saved version with bundled delivery selected. Verify
   both public hostnames under the release's host policy, the exact content bundle, landing review date, Ripple
   and a representative archived D1 read. An out-of-band runtime or database
   change requires separate coordination. Keep the historical D1 binding and the
   disabled D1 publisher out of the scheduled package promotion path.
5. Record the main commit and tree, validation run and artifact digest, saved
   version, deployment ID and public readback. If a new package regresses,
   reconcile the active deployment and restore the recorded prior version.
   A held, failed or no-change run has its own outcome.

The private scheduler exercises qualify build, source sync, save and deploy.
Public release qualification requires an actual scheduled steward occurrence
and independent public readback.

### Read-only daily reconciliation

`scripts/pipeline-status.mjs` looks up the Site-linked steward by task ID.
Its legacy GitHub publisher field records workflow telemetry. A held or absent
legacy workflow does not decide the status of the scheduled Site release.

Pass `--tasks FILE` for the supported native task snapshot. The result exposes
matching coverage receipt IDs even for a partial assessment. A failed retry,
different result ID or mismatched native start stays separate from the earlier
receipt.
When retained native snapshots are supplied, a separately identified occurrence
can still earn its own review credit. For a reused scheduler run ID, only the
latest native observation can confirm the saved-task receipt. Conflicting
observations at the same time fail closed. An unconfirmed earlier assessment
stays in source history but cannot supply current native review credit.

Optionally pass `--reviewed-task-baselines FILE` with `--tasks FILE`. Use only a
separately retained and reviewed private evidence file, not a value derived from
the snapshot being judged. Schema 1 identifies the registry and each task by
its declared role and task IDs. For each task, retain two distinct supported
native readback times, the matching complete saved-object digests and saved
update times, and the caller-ownership flag at readback. Digest using
`savedConfigurationDigest` on the original native save, not a projection.
Keep the evidence outside Git and record the authorized change that it proves.
The diagnostic appends applicable histories in memory and never credits an
earlier run under a newer readback. Configuration agreement does not supply a
missing native attempt, owner heading, source review, or publication receipt.

Pass `--sites-evidence FILE` from an exact Git checkout to compare retained
delivery evidence. The JSON contains a `steward` object with `taskId`,
`sourceCommit`, `validationRunId`, `versionId`, `deploymentId` and the observed
`publishedAt` and/or `reconciledAt` timestamps. Supply the matching native Sites
production `deployment` object. The following commands run from the clean checkout of
the selected GitHub SHA. Keep input and output files outside that checkout.

```sh
node scripts/collect-site-delivery.mjs "$RUN/steward-and-deployment.json" > "$RUN/sites.json"
node tools/export-verification/live-reader.mjs "$SELECTED_MAIN_SHA" "$REVIEW_DATE" "$RUN/sites.json" > "$RUN/readers.json"
node scripts/pipeline-status.mjs --tasks "$RUN/tasks.json" --sites-evidence "$RUN/sites.json" --reader-evidence "$RUN/readers.json"
```

The diagnostic checks exact-main validation and the latest steward publication
or no-change reconciliation. Source completeness and scheduled owner credit are
separate results.

A selected package can have `passed-with-verified-deferrals` reader health when
each recorded Agent Mode or ES SOC deferral is verified under the active
public-host policy. The collector requires the steward and native
deployment input. A deferral must bind to the latest applicable primary-owner
source audit and overdue follow-up in the selected commit, an intact overdue
Advisor decision, and the original recorded dates. Verify the safe pause in
the browser, saved HTML reopened offline, and printed PDF. An affirmative
assertion in the current scope still requires an affirmative answer. A pause
earns zero source-review, freshness, or scheduled delivery credit and does not
produce a clean daily audit. Keep the original reader and pipeline exit codes.

Before qualifying a partial package, confirm #435's affirmative receipt guard
is included, the real independently reviewed scope is bound to the package,
and exact-main validation and the signed original export pass. Reconcile the
selected version and deployment with independent Site evidence. A wrong
binding, failed required host, missing deferral receipt, or unsafe export holds
the release review. Apply the existing rollback procedure when needed.

### Public host cutover and rollback

The 09:00 Eastern steward remains the sole public publisher. A later authorized
change can append a UTC instant and an exact status, first 307 for temporary
routing and then 308 for permanent routing. Append a transition with JSON
`null` to return to two full hosts. Preserve prior entries. Ship a transition in
the steward's complete validated package before its effective time. Coordinate
the first subsequent steward reconciliation and 09:45 audit with that time.
Before activation, confirm that the saved steward and auditor use these receipt
commands and the morning watches retain the apex report with the native attempt
input described in [daily surface reviews](daily-surface-reviews.md).
If a collection straddles the change, repeat it against the reconciled release.

The planned December 15, 2026 14:35 UTC temporary redirect from #415 was
withdrawn before its activation time. Do not ship that timer in descendants.
A new cutover must use separately qualified evidence and a new window. Keep
the routing and evidence gates in place while the transition history is empty.
Never deploy a missed window; qualify a new UTC instant instead.

Before activation both hosts require all six delivery checks and the full
source-bound reader matrix. After activation only the apex runs those checks.
Each collector independently requests the saved ITSI comparison and
`/ripple/updates` on www without following redirects. The first response must
have the configured status and an absolute apex Location preserving every path
and query byte. A capture includes its two observation times, capture window,
purpose and binding. Delivery and reader probes bind the selected commit,
validation run and original attempt, Site project, version, deployment and
revision. Collect the probes at the end of the full checks and within 15 minutes
of the diagnostic. Public matrix navigations stop at a redirect. Historical
outcomes use the policy at their original verified clocks.

The saved comparison retains Enterprise 10.2, ITSI 5.0.2 to 5.0.3, and the
November 29 review parameters. A later app release can update the displayed
review date and show its shared-comparison notice. The first-hop Location must
still preserve the original URL. During a separately authorized activation,
check that selection and notice and open the Ripple updates page on the apex.

### November 19 main validation interruption

Guidance [PR #217](https://github.com/LeiterConsulting/splunk-version-value-explorer/pull/217)
passed candidate validation. Its merged main commit `30c7125` failed during
Chromium dependency installation after the Ubuntu package index requests lost
their connections. The first main attempt ran no native report renders and
produced no original export artifact or attestation. [Failed main run](https://github.com/LeiterConsulting/splunk-version-value-explorer/actions/runs/44535263562)

The steward still uses its existing admission rules. Candidate exports can
help isolate a setup failure. A publishable GitHub input must have its own
successful first main attempt, original rendered evidence and attestation.
Record the setup failure and separate it from the source coverage outcome.
Reconcile the frozen tree with the latest main source before checking a new
qualification. Keep the previous verified Sites package available when an
eligible candidate has not completed the required checks.

## Target release boundary

Parallel source assessment and candidate PR work feed one serialized runtime/data
release owner. The release is pinned, not an alias for moving main. Evidence and
integration may arrive out of order; later compatible work queues for the next
release instead of replacing an in-flight candidate. Changes to saved-task
responsibilities require separately retained authorization and readback. Nothing
here installs that ownership boundary or a distributed lock.

Stages: assess → prepare → validate → integrate → select immutable release →
retain executable artifact and rollback pair → prepare exact data → promote
coherent runtime/head → independently verify visitors → reconcile actual schedule.
A stage may be blocked or uncertain; time elapsed does not settle a lost response.
Activation and rollback preserve the existing publication-core provenance/CAS
checks. Do not bootstrap an existing channel to bypass ordinary advancement.

Runtime changes need a compatible runtime/data transition. Prefer an independently
qualified inactive preparation path. Where hosting cannot support that, explicitly
use the authorized bounded bundled-maintenance path, then enable the reader only
when the matching head/integrity checks pass. This is transitional fallback, not
an operational database-backed release. Archive the source/build and rollback
pair **before** changing the runtime, not after a failed promotion.

A GitHub concurrency group does not fence separate Sites deployers. All writers
must adopt the sole-owner boundary and prior owners must be quiescent before
claiming exclusion. Lease expiry, matching ref reads or local Git CAS tests alone
are not proof that a delayed Sites writer cannot act.

## New offline input binding (not activated)

`scripts/lib/release-binding.cjs` supplies two pure functions:

- `createBinding(input)` strictly validates a v1 supplied review snapshot, binds
  validation commit/tree/report fingerprint to the candidate, and returns a deeply
  frozen copy with deterministic `releaseId` and `bindingId`.
- `compareLive(binding, observedLive)` validates the binding again and compares
  all expected live identity, generation and control fields. Drift produces a
  hold; a matching snapshot still needs independent review and is not a lease.

Inputs are candidate and rollback artifact identities, candidate validation
references and expected live state. Complete source commit/tree, archive SHA-256
and size, report-input fingerprint, engine/content identity and record count are
required. Digests and CI IDs are **supplied assertions**, not authenticated service
receipts. Callers must independently establish complete source/archive bytes,
actual CI outcome, exports, authority, rollback availability and live observations.
No callback, network, filesystem, CLI, workflow or publisher adapter is included.

`releaseId` binds the candidate artifact tuple. `bindingId` additionally binds the
validation and expected-live/rollback snapshot. A different expected generation
therefore creates a different binding, not permission to guess a new CAS input.
A later main commit cannot modify a previously returned snapshot. Report/source
SHA and workflow-authorization SHA must not be conflated by a future adapter.

Current classification is deliberately conservative: identical whole runtime
archive **and** content identity can avoid a runtime change review; any archive
change requires runtime-transition review. Same engine alone is insufficient:
some hosted static assets are outside the current engine hash. A useful data-only
impact classifier needs a separately reviewed complete artifact inventory and
parity proof; this module does not invent that proof or remove engine inputs.

The binding makes no delivery, authorization, ownership, provenance or CI-pass
claim. Outputs explicitly retain these limits. It is not a production state
machine and cannot settle uncertain actions or transfer publishing authority.

## Existing work to reconcile, not duplicate

- Draft PR123 provides offline coordination transition/receipt validation.
- Draft PR124 adds bounded read-only observation and local Git race tests.
- Draft PR162 bounds the inactive advancement adapter to one stage batch.

Their exact heads and integration status must be freshly checked. None is installed
by this document or by the new input binding. Reconcile those pieces with current
main and existing publication core before building a trusted write adapter.

## Required next qualification

1. Retain approved ownership adoption/readback and drain previous deployers.
2. Verify full source and built artifacts, exact CI/export input binding and
   complete rollback pair before a release is selected for action.
3. Add a trusted observation/outcome adapter; test wrong owner, drift, stale head,
   interrupted and duplicate operations, lost acknowledgments and late main changes.
4. Qualify hosted compatible-content and runtime-change paths, with real auth,
   bounded writes, independent readbacks and rollback. No synthetic pass substitutes.
5. Only after separate activation authorization, observe an actual scheduled cycle
   end to end. Distinguish source freshness, attempt health, delivery and coverage.

Run `node --test tests/release-binding.test.cjs`. Fixtures are synthetic and these
checks are structural only. Existing maintenance, publication, coverage, feed,
export and integration gates remain unchanged.

## Explicit absent-head review snapshots (offline schema 2)

Schema 1 remains unchanged: its positive generation represents an existing head.
Schema 2 replaces `expectedLive.generation` with `publicationHead`, either exactly
`{"status":"absent"}` or `{status:"present", generation:<positive integer>, identity:<full identity>}`.
The existing `expectedLive.identity` identifies the deployed seed, not a fabricated
active head. A present head has its own complete identity and must share the deployed
engine. Unknown, failed or incomplete observations must not be encoded as absent.

An absent head always produces `absent-head-recovery-review`, including when the
runtime archive is unchanged. This is not bootstrap permission or a readiness result.
A fresh independently obtained observation must establish absence; the offline module
does not authenticate it. Head appearance/disappearance, generation, identity,
archive and control drift all hold. No publication endpoint, CAS, provenance gate,
OIDC policy, workflow or activation behavior changes. Existing rollback-byte and
ownership requirements remain; missing evidence cannot be replaced with a generation
borrowed from another engine. No trusted observation or mutation adapter is installed.
