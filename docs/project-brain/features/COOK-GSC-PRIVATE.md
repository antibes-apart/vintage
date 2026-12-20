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
  After CMS validation the reader commits the ciphertext and stored phase
  together to the private SQLite journal with FULL synchronization. Only
  then does it send a signed acknowledgement.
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
   Require explicit job head_sha and run_attempt and the run creation time.
   Missing metadata blocks retrieval. Capture the trusted digest and exact
   run and job metadata privately for recovery. Never infer a new cycle,
   digest, run ID or approved SHA from the payload.

## Dot journal and recovery

Provision once with `receipt_journal.initialize(folder)` in an empty private
mode 0700 directory on a single durable local POSIX filesystem. Keep the key
elsewhere. Do not share the database over a network filesystem. Restore a
missing journal only from independently verified custody history. Never
initialize a replacement to resume a lost delivery.

Pass the independently checked metadata to the existing reader outside
Actions. The caller is responsible for preserving that approved metadata.
No API call is needed to reconstruct it on local restart.

```python
parameters = dict(expected_cycle=cycle, approved_sha=approved_sha,
                  expected_run=run_id, collector_id=job_id, jobs=jobs,
                  expected_digest=ciphertext_sha256, folder=folder)
read_verified_run(receipt, run, key_path, reader_secret,
                  operation="prepare", **parameters)
# First delivery or a restart uses only this second operation.
report = read_verified_run(receipt, run, key_path, reader_secret,
                           operation="resume", **parameters)
```

| Committed phase | Permitted next operation |
|---|---|
| prepared | The random delivery ID, complete binding, collector, digest and absolute expiry are durable before any read. |
| reading | Commit each attempt before /take. Only the same identity and delivery may retry within the original ten-minute lease and three-attempt limit. |
| stored | Check the local ciphertext digest and decrypt again. Send only /ack. Never repeat /take. |
| delivered | Terminal. No second reader or automatic downstream analysis. |
| purging | Block all deliveries until cleanup confirms removal. |
| clean | Metadata tombstone only. No replay. |

An exclusive nonblocking file lock spans recovery and transport. Contention,
missing or inconsistent state, clock rollback, a stale Paris cycle and expired
unpurged records block progress. Never re-dispatch a workflow to recover a
receipt. A failure after the delivered commit cannot establish whether the
caller received the in-memory return. Track downstream processing separately.

Local expiry is six hours from GitHub run creation, conservatively earlier
than or equal to the remote deadline. A separate trusted local supervisor
must call `receipt_journal.cleanup(folder)` at startup and by each expiry,
independent of future reads, and retry on contention. Cleanup clears the
ciphertext, commits purging, verifies empty custody and SQLite consistency,
then commits clean. Expired data is inaccessible through the reader even
if cleanup is late. No supervisor is installed. Verify unattended deletion,
disk and backup policy, and protection from database rollback before live use.
Logical SQLite deletion cannot confirm erasure from snapshots or physical media.

## Hosted synthetic probe inventory

| Capability | Evidence and limit |
|---|---|
| GitHub fixture CI | The existing repository ran credential-free synthetic jobs and local workerd with temporary storage. This supports emulator checks only. |
| Dot observation | The GitHub connector returned exact hosted fixture jobs and logs. The connector's job list lacked SHA and attempt. The official attempt-specific API supplied both on an existing public synthetic run. Use the independent evidence procedure below before private delivery. |
| Free private hosting | No owner-authorized private hosting entitlement, deployed namespace or endpoint was verified. The checkout has no Wrangler deployment config or Cloudflare provisioning workflow. No Cloudflare connector was available here. Documented free-plan eligibility alone proves no account authorization. |
| Dot persistence | The process-restart tests reuse one temporary directory. No persistent private mount, key broker, unattended cleanup supervisor or protected receipt registry outside the test is verified. |

For a later **synthetic-only** remote probe, first obtain explicit owner
authorization and confirmation of zero-cost quotas, private ingress and
least-privilege Worker deployment, SQLite migration and secret-binding
permissions. Require an isolated test namespace, one approved revision,
short-lived independent test identities, private transport from both clients,
a persistent reader sandbox and verified cleanup. Isolate test keys from
live keys. Use a separate approved synthetic producer without Google access,
protected from untrusted PR code. Prove exact job evidence, denied wrong-role
requests, restart recovery and deletion remotely before considering either
live guard. No probe endpoint or cloud resources were created here.

## Independent evidence and closed synthetic staging

Use the [official exact attempt API](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run-attempt).
Fetch the independently approved run ID directly from the official GitHub REST API,
then fetch attempt 1 jobs using `per_page=100` and ordered numeric pages. Require
all requested requests to succeed and the list to be complete; do not follow a
URL derived from a receipt. The current bounded contract allows at most four
pages. The `github_attempt.verify_attempt` helper checks repo, workflow, branch,
event, SHA, run time, success and unique collector metadata offline. Feed only
the original verified metadata to `read_verified_run`, which retains its own
digest, collector step, receipt and custody checks. This is not a dispatcher.
On December 20 the helper verified [fixture run 50634882460](https://github.com/antibes-apart/vintage/actions/runs/50634882460)
and both attempt-1 jobs against expected main SHA, workflow and producer job ID.
No reports, OAuth tokens or account data were fetched for that check.

`private-store/wrangler.synthetic.toml` is an unprovisioned, closed staging
configuration for the existing SQLite object. It declares no routes or secrets,
disables version/preview and workers.dev URLs, and disables observability in that
configuration. CI checks the no-route contract and exercises the existing local
emulator; it does not provision this configuration. No remote test is enabled.

Before considering a hosted synthetic-only probe:

1. Verify account ownership, Workers Free entitlement/quotas and permission for a
   disposable Cook-only Worker without changing existing Workers, DNS, Pages,
   or billing. Verify Cloudflare Access is already available on a free plan;
   stop if setup asks for payment. Scope protection to this Worker only.
2. With no public route, set up and verify a single-worker, deny-by-default
   [Cloudflare Access policy](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).
   Only after an explicit, reviewed staging configuration and a verified policy
   may this non-production Worker accept HTTPS, with preview paths still off.
   Use separate, short-lived test service identities for writer and reader,
   plus the independent application keys. Set no GSC credentials.
3. Test first as an anonymous client and wrong-role client: both must fail with
   no private data and no alternate routable preview. Then use only a fixed
   synthetic payload for one claim/upload/take/ack, expiry and restart tests.
   Validate independently that the remote policy holds, response or body
   logging is off, and the synthetic namespace is not shared. A failed
   access check stops the rehearsal; never weaken the protection to proceed.
4. Clean up the disposable setup after the test: first disable ingress, revoke
   the two short-lived service identities, confirm no remaining ciphertext in
   the test namespace, then remove only resources created for this probe.
   Verify the test URL is no longer reachable and record the scoped deletion.
   Local SQLite clearing does not certify deletion from provider backups.
   Keep the real collector disabled; the probe cannot authorize production.
