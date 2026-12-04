# CI render lanes

`Validate release metadata and reports / validate` remains the full
Ubuntu 24.04 render check for pull requests and canonical main pushes.
Feature-branch pushes do not start a second full render. A newer run for the
same PR may supersede a pending or running PR check. Main pushes have a distinct
concurrency group per workflow run, so later main pushes cannot cancel or
replace the first exact run. The workflow and job names are unchanged.

The canonical main push re-renders and retains the exact original export ZIP;
PR or local artifacts are not substitutes. Only attempt one, successful
validation, exact main ref, and the upstream repository make the existing
attestation job eligible. Its permissions and artifact naming are unchanged.

`Verify owner sources and public reports` retains the existing owner matrix
and read-only source retrieval. Its PR browser check uses the exact PR head's
loopback preview and compares the preview manifest against that checkout.
Misrendered answers, missing citations, and failed exports block that check.
The separately retained production observation runs only via the existing manual
dispatch and is not a prerequisite for an unpublished candidate. Its attached
`readers.json` reports the actual outcome, even when the observation is
non-blocking. Independently verify qualified corrections on both public
hostnames after publication; this workflow does not publish.

Before rollout, inspect protected branch settings and organization rules
with authorized access. Confirm existing check contexts remain satisfied
and no policy depends on a feature-branch push (rather than PR) render.
No rules or settings are changed by this patch.
