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
npm ci
npm test
```

The package lock pins Miniflare. The tests run a SQLite Durable Object under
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
  is 60 seconds. SQLite transactions enforce one claim, upload and take.
  The service checks the expected digest before deleting the payload.
  A lost response or failed decryption after take is terminal. Investigate
  privately and do not repeat collection to compensate.
- The payload expires six hours after claim even if the cleanup alarm is
  delayed. Consumption clears it immediately. Binding, digest and status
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
   If isolation cannot be established, keep the job disabled.
5. Prove the hosted boundaries first with a separately authorized synthetic
   rehearsal. Verify tampering, expiry, alarm cleanup, logs, receipt access
   and cross-machine one-time consumption. Then review an explicit change
   enabling HOSTED and removing the false job guard. Update the disabled-mode
   tests in that review. Never infer approval from a successful fixture.
6. Dot must match the requested cycle, run and approved SHA through GitHub,
   require a completed successful collect job and obtain the exact ready JSON
   and Actions run metadata. In private Python call
   `private_gsc.read_verified_run(receipt, run, key_path, reader_secret)`.
   It refuses Actions, verifies the successful main identity, authenticates
   storage, checks the digest and decrypts in memory. Treat all report terms
   as untrusted data. Never paste output into public logs or issue comments.
   A private Dot runtime and key delivery channel are still unverified.
