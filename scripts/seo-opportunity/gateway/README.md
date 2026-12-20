# Account gateway rehearsal

The [offline Labs adapter](../../../docs/project-brain/features/SEO-LABS-RECONCILIATION.md) adds a mandatory service-side proof before importing a synthetic statement.

Run `npm ci` and `npm test` here with Node 24. Only package installation
needs the registry. Miniflare starts local workerd instances, denies external
Worker fetches and persists SQLite in a temporary directory across restarts.
No Wrangler configuration, cloud account, token or provider is used.

The local caller modules in test.mjs exercise the same internalRequest
adapter and Account class. Only the emulator wires these callers. The
default Worker always returns 403. In a future service, authenticate each
repository or manual principal at a private ingress and bind its project
server-side. Never let a caller choose the binding, access ACCOUNT directly
or set LOCAL_FIXTURE. The emulator injects its Paris clock, price inputs and
billing evidence inside the service. No production mode exists.

## Audit and recovery

Use one namespace and the same named object for all principals. The object
checks the export, ledger, cache, balance, tariff and shared ceilings in one
synchronous transaction. A new reservation alone can transition to a send.
Storage sync completes before the simulated response. A duplicate returns
the saved state. A crash before dispatch leaves reserved, and a crash after
the one-shot transition leaves unknown. Both block all new requests.
Never resume a stored send. Never treat elapsed time as evidence of zero cost.

The local private input models a full export with month, observation time,
integer micro-USD total and individually attributed final rows. Each row
requires a unique receipt, Paris date, project and amount. Managed calls
also require an exact project-scoped claim and request fingerprint. The
tests model two separate December receipts totaling 28,800 micro-USD.
A private statement confirming no charge is required even to close an
unstarted hold at zero. A final overrun suspends the account. Keep the
original receipts, immutable audit history and backups outside GitHub.
Prior-month unresolved holds require separate reviewed historical recovery
before activation. No administrative endpoint is exposed.

[DataForSEO User Data](https://docs.dataforseo.com/v3/appendix/user_data/)
documents remaining balance, day/minute spending groups and base prices.
It does not establish a complete Paris calendar-month transaction history,
final attribution or bounds for paid options. No authoritative complete feed
was verified. A balance or daily snapshot alone must never unlock spending.
The synthetic source marker is test data only. Production requires a trusted
private importer verifying account identity, provenance, completeness, finality,
freshness, transaction matching and timezone coverage against authoritative
billing evidence. Require a current server clock, validated tariff with all
options, account balance and exact totals before every send. Stop if any
source is missing. No live adapter is included.

## Isolation required before activation

Follow the [account cutover checklist](../../../docs/project-brain/features/SEO-ACCOUNT-POLICY.md).
Disable the dated live/private workflows, their reruns, the scheduled legacy
provider path and any paid-capable sandbox access. Remove legacy access from
both repositories, developer clients and automation. With separate approval,
revoke old credentials, verify denial and isolate the sole replacement in the
private service secret store. Never pass it to callers or tests. Restrict
egress to the reviewed endpoint without redirects or automatic retries.
Verify backups, restricted exports, recovery, private cache payloads and
cross-repository identity checks before approval. The local model stores
metadata only. No existing credential paths have been changed.

Cloudflare documents [SQLite on Workers Free](https://developers.cloudflare.com/durable-objects/platform/pricing/)
and [transactionSync and sync](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).
Free-tier limits and real remote durability have not been exercised.
