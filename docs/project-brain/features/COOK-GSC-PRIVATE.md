# Cook private research handoff (disabled)

The [synthetic foundation](COOK-GSC-RESEARCH.md) was independently exercised on
main in [run 50629396837](https://github.com/antibes-apart/vintage/actions/runs/50629396837)
for the 24 December fixture, artifact 17367486843. It demonstrated a matching
synthetic summary and zero paid requests. No private collection was involved.

This separate [manual workflow](../../../.github/workflows/cook-gsc-private.yml)
has a literal false job condition. The Python client also disables network
access and has no configured origin or recipient fingerprint. No live dispatch,
private hosting, secrets, schedule or activation is included. A skipped job is
never a collection receipt.

## Reproduce locally

Run from the repository root with Python 3.12, OpenSSL 3 and Node 24.

```sh
python3 -m unittest discover -s scripts/seo-opportunity -p 'test_*.py'
cd scripts/seo-opportunity/private-store
npm ci --ignore-scripts --no-audit --no-fund
node --test test.mjs
```

The PR-only [emulator workflow](../../../.github/workflows/cook-gsc-private-emulator.yml)
pins checkout and setup-node to their reviewed commits, checks the Miniflare
registry integrity and requires SHA-512 locks for dependencies. No protected
environment is attached. The package lock pins Miniflare. The tests run a SQLite Durable Object under
local workerd with external Worker fetches disabled. Independent Python
processes use loopback, generated keys, synthetic Google responses and a
fixture clock. The test reader uses the same successful-run verifier as Dot.
Tests restart the emulator, challenge wrong identities, credentials and
digests, race readers and advance time past expiry. Test credentials are
public dummy values. Never install them or the harness in a real service.
The processes share a temporary test directory. They demonstrate application
roles, not isolation by separate machines.

## Contract

- One Cook-only object. A first-attempt main dispatch must match the approved
  SHA, fixed workflow, repository, project, property and Paris Monday/Thursday.
  A protected writer attests the Actions identity. The Worker validates the
  supplied fields and pinned SHA, without independently querying GitHub.
  The unique cycle and run are held before the OAuth exchange. A failed
  producer leaves a tombstone. No automatic retry or release.
- Python uses a fixed Google token URL and Cook query URL, exact
  [read-only scope and finalized data](https://developers.google.com/webmaster-tools/v1/searchanalytics/query),
  no redirects or environment proxies, a 12-second per-operation timeout,
  3 MB response ceiling and 150-second producer deadline. One date probe and
  four bounded windows reuse #277. Only selected keys and metrics survive.
  Queries and pages remain confidential, including inside the reader.
- OpenSSL CMS AES-256-GCM seals the binding and report to a pinned public
  certificate. The writer sends a single ciphertext within five minutes.
  The service checks size and envelope type. Decryption and binding checks
  belong to the reader. Only the binding, status and ciphertext SHA-256 may
  enter the producer log. No report artifact or plaintext file is created.
- Distinct writer and reader keys authenticate method-restricted POST requests
  via HMAC-SHA256 over a domain label, path, timestamp and exact body.
  Responses bind the request signature and exact bytes. The clock tolerance
  is 60 seconds. SQLite transactions enforce one claim and upload. The first
  authenticated take locks the digest to one random delivery ID. Allow at
  most three reads by that same ID within ten minutes of the first take,
  bounded by report expiry. Failed delivery never authorizes a new collection.
  After CMS validation, the reader writes only ciphertext to an owner-only
  directory, fsyncs the file, links it by digest without overwriting and
  fsyncs the directory. Only then does it send a signed acknowledgement.
  If the response is lost, check the saved ciphertext against the trusted
  digest, then resend only /ack with the original binding, digest and delivery
  ID. Acknowledgement is idempotent until report expiry. Inspect a failed or
  exhausted lease privately. Never reassign it or reset the run.
- The payload expires six hours after claim even if the cleanup alarm is
  delayed. Acknowledgement clears it immediately. Binding, digest and status
  remain for replay prevention. Logical deletion does not establish physical
  erasure from provider backups. Verify retention and recovery policies first.

## Owner-controlled prerequisites for a later activation review

1. Approve a private Cook-only Worker origin and namespace on a verified
   free plan. Use store.mjs, a REPORTS binding to class Reports with a
   new_sqlite_classes migration, no public development URLs or preview routes,
   request body logging or shared report namespaces. Restrict ingress to the
   intended clients and keep HTTPS mandatory. Check [Free plan support](https://developers.cloudflare.com/durable-objects/platform/pricing/),
   [SQLite limits](https://developers.cloudflare.com/durable-objects/platform/limits/),
   [alarms](https://developers.cloudflare.com/durable-objects/api/alarms/) and
   [Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).
   No Cloudflare account, resources or remote availability were verified.
2. Generate independent 32-byte random lowercase hex secrets for WRITER and
   READER in private secret management. Give only WRITER to the protected
   GitHub environment as COOK_STORE_WRITER. Give only READER to a private
   Dot execution identity. Set service variables ACCESS=cook-private-v1 and
   APPROVED_COMMIT to the exact reviewed main SHA. Drain outstanding reports
   before changing the SHA. Rotate keys through the owner's secret manager.

   **Static pin gate.** An unrelated main change invalidates the approved
   head for new runs. Do not auto-follow main. Re-review workflow code,
   imported scripts, pinned actions and environment access on the proposed
   commit. Record the full approved SHA independently in the dispatcher's
   trusted configuration and update the service pin only after review.
   If the pin is stale, pause collection. A stable isolated collector identity
   remains future work.
3. Generate a dedicated RSA CMS recipient in the private reader environment.
   Keep its private key there with owner-only file permissions. Put the
   public PEM in COOK_PUBLIC_CERT and pin the SHA-256 of its DER encoding
   in private_gsc.py together with the reviewed HTTPS origin. Do not use
   the legacy one-shot certificate. Confirm Dot can use protected key storage,
   outbound HTTPS and private memory without logging report contents.
4. Verify [GitHub environment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
   for seo-opportunity-gsc. Enforce main-only access, required approval and
   workflow review. Audit all other jobs sharing that environment. Retain
   the existing three GSC OAuth secrets and restricted Cook grant only.
   Tests compare GSC_OAUTH_CLIENT_ID, GSC_OAUTH_CLIENT_SECRET and
   GSC_OAUTH_REFRESH_TOKEN by name with the existing provider smoke and
   one-shot workflows. Secret existence and values are not inspected.
   COOK_STORE_WRITER and COOK_PUBLIC_CERT are new prerequisites.
   If isolation cannot be established, keep the job disabled.
5. Prove the hosted boundaries first with a separately authorized synthetic
   rehearsal. Verify tampering, expiry, alarm cleanup, logs, receipt access
   and cross-machine one-time consumption. Then review an explicit change
   enabling HOSTED and removing the false job guard. Update the disabled-mode
   tests in that review. Never infer approval from a successful fixture.
6. Before dispatch record expected_cycle, approved_sha and the resulting
   expected_run independently of the receipt. Obtain the complete job list
   for that exact run from GitHub. Select the single successful collect job
   and take its ID from GitHub and ready JSON from that job's log only.
   The reader rejects missing, skipped or duplicate collectors, incorrect
   job IDs and unsuccessful collection steps. The run must be attempt 1.
   Additional job SHA and attempt fields are checked when GitHub exposes them.

7. Outside Actions, privately persist a random 32-byte hex delivery ID per
   report before calling the reader. Preserve this ID across recovery. Use
   an existing mode 0700 private directory on durable POSIX storage. Pass
   Paths for the key and folder. Never log report contents.

   ```python
   report = private_gsc.read_verified_run(
       receipt, run, key_path, reader_secret, expected_cycle=expected_cycle,
       approved_sha=approved_sha, expected_run=expected_run,
       collector_id=collector_id, jobs=jobs, delivery=delivery, folder=folder)
   ```

   **Live blocker.** No durable private Dot mount, key delivery or delivery
   ID registry has been established. Verify these, restore after restart,
   local ciphertext deletion within six hours of claim, and secure backup
   retention before enabling. Worker expiry cannot delete a reader copy.
   Acknowledgement confirms a local ciphertext save only. Track subsequent
   analysis separately and deduplicate it using the trusted run identity.
