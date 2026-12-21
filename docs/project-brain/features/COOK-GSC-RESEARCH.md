# Cook finalized search research

See the [disabled private storage adapter](COOK-GSC-PRIVATE.md) for the separate credentialed path and activation prerequisites.

[Manual workflow](../../../.github/workflows/cook-gsc-research.yml) and PR checks
are synthetic only. No credentials, live switch, outbound provider requests,
private artifacts, schedules or publishing. Existing smoke runs remain separate.
Use a Paris Monday or Thursday such as `cook-gsc-2026-12-21`. A repeat dispatch
on a fresh runner can repeat a synthetic rehearsal. Never treat this as new
research. Run the same entry point locally from a Git checkout with OpenSSL 3.

```sh
state_dir=$(mktemp -d)
export GITHUB_REPOSITORY=antibes-apart/vintage GITHUB_RUN_ID=123 GITHUB_RUN_ATTEMPT=1
export GITHUB_SHA=$(git rev-parse HEAD)
python3 scripts/seo-opportunity/gsc_research.py --state "$state_dir/claims.sqlite" --cycle cook-gsc-2026-12-21
python3 -m unittest discover -s scripts/seo-opportunity -p test_gsc_research.py
```

The CLI verifies the checked-out commit and binds the cycle, project, property,
repository, run ID, attempt and SHA inside the encrypted bundle. For PR events
GitHub's checked-out SHA can be a synthetic merge commit. Record the PR head
separately. A SQLite claim precedes collection and survives restart on the same
file. The consumer checks the independently recorded ciphertext digest and
binding, then atomically marks the receipt consumed. Failed claims remain held.
Only validated fixture metadata can leave the job. The rehearsal uses
the existing CMS AES-256-GCM pattern with an ephemeral recipient. It deletes
the local ciphertext and key when the job finishes. No external retrieval
or ongoing access to the one-shot recipient has been established.

## Dot verification after merge

Select workflow_dispatch on main, first attempt only. Supply a deterministic
cycle and one of these modes. Invalid branch, workflow ref, mode, cycle or
manual retry fails closed. A PR runs ci-fixture with its own fixed cycle.
That result cannot count as a manual dispatch.

- **roundtrip** is the default. Only the producing job decrypts the CMS report.
  There is no artifact or second reader.
- **dot-fixture** also uploads one one-day synthetic.json summary. It contains
  the validated binding, synthetic dates, fixed counts and zero-spend flags.
  No terms, pages, SQLite database, report ciphertext or keys are transferred.
  A separate runner downloads by artifact ID, verifies the file digest from
  the first job and independently reconstructs every allowed byte. It claims
  consumption once in a local SQLite file. This adapts the #263 handoff's
  exact-ID checks, size bound and canonical serialization. Its original
  observer remains pinned to its own workflow and READY format.

Record the requested main SHA and cycle before dispatch. Use the GitHub
connector to find the exact workflow_dispatch run on that SHA. Inspect its
run ID and jobs. Require completed success, attempt 1 and the matching
Verify job name with the expected cycle and run. Read the producer ROUNDTRIP
and consumer VERIFIED JSON lines from their job logs. Match repository,
workflow, event, mode, SHA, cycle, run, attempt and SHA-256 across both.
Record the consumer artifact ID. Reject missing, ambiguous or already
processed runs, including repeated successful dispatches for the same cycle.
Never fall back to the newest report. The file digest differs from the ZIP
digest. Connector inspection of a receipt does not establish independent
private decryption or durable cross-run exclusion.

Keep gsc_fixture_handoff.py synthetic-only. A later private adapter must
replace its produce/consume boundary in a separately reviewed protected
workflow with no public summary of real data. Never route live rows through
the fixture or rely on an ephemeral runner's claims for global exclusion.

## Final data contract

Use only the exact webmasters.readonly token scope and the fixed Cook domain
property. The 02:15 Paris cycle timestamp anchors the Pacific date. Probe the
seven preceding full Pacific days for the latest date with finalized rows.
Stop if none qualify. This is an observed cutoff, not a completeness guarantee.
Request four inclusive windows ending there (7, 28 and 90 days, plus the
immediately preceding disjoint 28 days). Each web query is capped at 1,000
top query/page/country/device combinations with clicks, impressions, CTR and
position. All five requests explicitly set dataState to final. Grouping by
four dimensions splits a query across multiple rows. Top-row truncation,
anonymized queries and changing group composition can hide demand and
distort period comparisons even below the cap. This is a ranked subset,
not a random sample or site total. Compare matching keys and validate any
trend against separate lower-dimensional totals before acting. Treat
omitted rows as unknown. Review caps before drawing conclusions.
See [Google Search Analytics](https://developers.google.com/webmaster-tools/v1/searchanalytics/query).

## Before authorized live collection

1. Verify an approved Dot recipient, key custody outside Actions, rotation and
   revocation. Test retrieval by Dot using synthetic data first. Use a protected
   default-branch-only environment with restricted read-only GSC access.
   Keep PR jobs isolated. Review the bounded no-redirect transport separately.
2. Provision an approved private encrypted store with short retention, access
   logs and separate write/read identities. Use immutable versioned objects,
   no public artifacts, and a trusted authenticated receipt registry. Replace
   runner-local SQLite with durable atomic cycle and consumer claims shared by
   all dispatchers. Bind the authorized cycle date to the dispatch event.
3. Match workflow, successful run, attempt, commit, cycle and object digest
   before private decryption. Reject stale or superseded attempts and duplicates.
   Investigate interrupted claims before explicit recovery. Validate end-to-end
   with synthetic ciphertext and a separate authorized reader. Require review
   and explicit authorization before any credentialed dispatch.

## Separate provider guardrails

DataForSEO documents [daily payment limits](https://dataforseo.com/help-center/limit-my-payments)
for all APIs or individual APIs. These can supplement account safeguards.
The [ID List export](https://dataforseo.com/help-center/export-dataforseo-tasks-with-id-list-endpoint)
covers task-based APIs and names Labs. Confirm actual Labs Live coverage,
late adjustments, timezone boundaries and completeness independently. Neither
control establishes authoritative calendar-month reconciliation. No provider
settings were changed.
