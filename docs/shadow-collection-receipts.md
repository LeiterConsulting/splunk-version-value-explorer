# Read-only collection receipt verification

Use the original Actions artifacts from each first attempt. The collector,
processor, independent audit stage, and no-write admission stage must refer to
the same attempt start and plan. A new execution gets a distinct run identity.
A replay of these receipts verifies a retained execution and adds no run, source
assessment, or publication credit.

1. Read the exact attempt using GitHub's run attempt endpoint and save the raw
   JSON as `run.json`. Check the repository, commit, and successful jobs. Get
   the artifact IDs from that run, download all five ZIPs, and compare each
   archive's SHA-256 with GitHub's artifact metadata before extracting.
2. Regenerate `plan.json` from the exact inputs of the original run. For a new
   plan run `node tools/release-coordination/shadow-collection-plan.cjs COMMIT`.
   For a historical rehearsal use the original stage's plan command and Git
   tree. The early rehearsal roster predates the Advisor admission bindings.
3. Extract the first checkpoint, final checkpoint, processor, audit, and
   admission ZIPs into `initial`, `collector`, `processor`, `audit`, and
   `admission` directories within one evidence directory. Use a fresh evidence
   directory for each run and keep it outside Git.
4. Run the verifier from a fresh process against the original bytes.

```sh
node tools/release-coordination/shadow-collection-receipts.cjs \
  "$EVIDENCE/plan.json" "$EVIDENCE/run.json" "$EVIDENCE" > "$EVIDENCE/verified.json"
```

The command reopens retained source bodies, verifies exact checkpoint and
downstream acknowledgement digests, recalculates due retries, and reproduces
the processor's pre-cutoff and post-cutoff dispositions. A missing or changed
receipt fails the chain. A valid chain with zero dispatched retries does not
prove retry recovery. If a worker disappears after acquiring a dispatch claim,
retain the original checkpoint and reconcile the missing result before any
action. The already claimed request cannot be treated as unsent.

Compare separate fresh collection runs before operational adoption. Each needs
attributable evidence for Release, ES Editions, and CSP FedRAMP, an independent
claim and reader assessment for any completed scope, and original export
evidence for the exact candidate selected by the existing steward. Keep gaps
scoped to the affected owner and source family. The verifier records a no-write
hold and has no access to saved tasks, Sites, or D1.
