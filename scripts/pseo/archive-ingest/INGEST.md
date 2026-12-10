# Step 58: private incremental archive ingestion

Reads the existing Batch 01 normalized JSONL and Batch 02 enriched SQLite from local private artifacts. Reuses Batch 03 typed family discovery; it does not refresh GSC, open archive photographs or repeat text/vision work. Reads the enriched DB in a query-only SQLite transaction. Validates private identity, matching lot IDs, schema, integrity, exact gallery associations and hash paths. No live D1, remote call, GitHub write, production data change, publication or index permission.

## Snapshot and delta contract

- Stable key: existing normalized opaque lot ID (`catawiki-<16 hex>`). All importer releases must preserve that ID for the same authoritative source lot. A redirect, relist or matching photograph does not establish same physical specimen; retain or reconcile separately, never auto-merge. The incremental checkpoint counts **lots**, not physical specimens.
- Supply a paired, completed Batch 01/02 full export for a snapshot, or paired normalized/enriched exports containing only the new and changed lots for delta. Validate upstream inputs with their own build/QA. Each incoming lot receives a canonical data/evidence hash which omits incidental SQLite observation row IDs; it detects changed material, gallery, mark, provenance or other typed source evidence. Unchanged data is a no-op even if row ordering or observation IDs were reassigned.
- Snapshot initialization caches just IDs, canonical data/evidence hashes, grouped axes, gallery counts and reviewed-view flags. The snapshot delta reports aggregate impact by shared candidate key. A change to a lot reports all group keys supported before or after it, including maker comparisons when their membership/evidence changes. Membership can decrease without a lot being deleted, e.g. after a corrected product-type claim. Archive leads remain private; the plan never authorizes indexing or public storefront updates. Verified public evidence, inventory, safe routes and query intent must be checked separately.
- A delta requires the exact published *private checkpoint revision* to prevent stale writes. Missing lots in a full snapshot cause an error rather than deletion. A retry against the fresh base returns an unchanged revision and zero affected keys. Keyspace changes require a fresh controlled baseline. Read outputs only when both the new checkpoint and plan exist and revisions agree; keep prior versions. Explicit retirement or privacy takedown is not modeled as an ingestion delete.
- Keep generated state and per-lot hashes **private, outside GitHub/source bundles**. Only this implementation, tests and a count-only summary belong in a source review. No raw descriptions, URLs, photos, customer data or metrics are emitted. Attribute classification changes from a fresh archive scan can be reviewed and released independently from the ingest's private correction plan.

## Example CLI

From the same workspace layout:

```sh
python batch06/ingest/incremental.py snapshot \
  --db batch02/private/cc-enriched.sqlite3 \
  --normalized batch01/private/normalized/normalized-lots.jsonl \
  --next /private/cc-ingest/checkpoint-01.json \
  --plan /private/cc-ingest/plan-01.json

python batch06/ingest/incremental.py delta \
  --db /private/cc-ingest/delta-enriched.sqlite3 \
  --normalized /private/cc-ingest/delta-normalized.jsonl \
  --base /private/cc-ingest/checkpoint-01.json \
  --expected-base '<base revision from the sealed checkpoint>' \
  --next /private/cc-ingest/checkpoint-02.json \
  --plan /private/cc-ingest/plan-02.json
```

All checkpoint and plan outputs use new files. Run one writer and verify the current checkpoint revision before choosing the base for the next run. This CLI does not implement a live ingestion queue or authoritatively advance an external 'current' pointer.

## Verified

- Real input baseline: **1,218 lots**, 403 affected family keys on initialization. Replay: **1,218 unchanged and zero affected keys**, byte-identical persisted checkpoint.
- Seven tests: stable ID/same-lot update without support inflation, exactly replayed no-op, changed old/new group keys and comparisons, stale delta rejection, snapshot deletion protection, corrupted-checkpoint/non-overwrite protection, raw-locator non-disclosure and invalid gallery rejection. Test command: `PYTHONDONTWRITEBYTECODE=1 python batch06/ingest/test_incremental.py`.
