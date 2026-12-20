# Cook offline billing reconciliation

This fixture extends the [account safeguards](SEO-ACCOUNT-POLICY.md). No
credentials, live configuration, transport, workflow dispatch or funding
are needed. Only invented task identifiers and synthetic envelopes are
accepted. The two previously reported Cook calls each cost USD 0.01440.
Their known subtotal is USD 0.02880 (28,800 micro-USD). No provider record
was retrieved to confirm either charge in this rehearsal.

## Reproduce

From the repository root, use Python 3.12 and Node 24. The JS contract test
uses Node built-ins. The optional local workerd suite needs the existing
locked Miniflare installation from the gateway rehearsal.

```sh
python3 scripts/seo-opportunity/labs_fixture.py
python3 -m unittest discover -s scripts/seo-opportunity -p test_labs_reconciliation.py -v
cd scripts/seo-opportunity/gateway
node --test test.mjs
```

The fixed CLI prints aggregate synthetic validation only. The Python audit
also produces an internal commitment to sorted ledger receipts. Never publish
that internal object. The emulator compares the commitment with the separate
service-side ledger before importing charges or reserving. The historical
one-shot proof binds external debits only. It cannot resolve a managed claim.
Existing ledger-only tests use a test double. The integration test runs the
Python adapter and passes its result into the actual emulated object.
The digest checks consistency. It does not authenticate a live exporter.

## What the provider documents

- [Labs ID List](https://docs.dataforseo.com/v3/dataforseo_labs/id_list/)
  is documented as free, with USD cost per task, UTC post and completion
  timestamps, limit/offset pagination, and examples of Live task URLs.
  A result body can be unavailable while billing metadata still exists.
  Metadata has a one-month window, shorter than the six-month ID window.
  The documented maximum is 1,000 IDs per call and ten calls per minute.
- [Appendix ID List](https://docs.dataforseo.com/v3/appendix/id_list/)
  describes a path per API. A Labs scan cannot establish coverage of the
  other APIs, subscriptions, credits, adjustments or every account debit.
- [User Data](https://docs.dataforseo.com/v3/appendix/user_data/) describes
  remaining balance, spending groups by day/minute and basic pricing that
  excludes optional charges. None proves a final calendar-month statement
  or the maximum price of a particular paid request.

## Evidence gates

The synthetic query begins one UTC day before the Paris month boundary.
Both independent captures use the same UTC cutoff, account, endpoint,
metadata flag, ordering and explicit offsets. Each must end in an empty
page. Two records per page, five pages per pass and a 28-day age bound
are conservative test choices. A short page requires immediate empty
confirmation. Missing offsets, altered query echoes, repeated IDs, unknown
statuses, unsettled rows, excess precision and changed ordered results fail
closed. A missing echo or an unrecognized real response shape must be
reviewed before any future importer is enabled. The test expects explicit
offset zero and an empty array at the tail. Neither is a verified wire guarantee.

The two scans prove traversal of the supplied fixture, not provider-side
snapshot isolation. Equal scans can both omit a late or sparse record.
A second, independently sourced synthetic account statement is required.
It must cover Paris month start through the same exclusive cutoff, be at
most 60 seconds old and attest finality, identity, currency and completeness.
Each Labs row must match a unique receipt by task ID and exact amount.
Count attributed manual debits separately. Use the independently supplied
billing event for the project, month and cycle day. Post and completion
times alone cannot assign the debit. A prior-month overlap with unresolved
billing, a missing source, an unknown project or any unmatched charge stops
the simulation. The adapter intentionally supports only this Cook scenario.

## Proposed private read-only check, disabled

1. Obtain separate approval and an isolated, endpoint-restricted reader.
   Confirm current no-charge terms, account identity and actual permission
   boundaries. If provider credentials cannot be read-scoped, isolate them
   behind an egress allowlist for the reviewed list and account reads.
   Do not use public Actions or add credentials to this repository.
2. Obtain the two independent historical task IDs and exact authorized
   request identities from private receipts. If either is unavailable,
   report unverifiable. Never identify a charge by price or timing alone.
3. In private memory query only the bounded Labs ID List window covering
   the original calls. Use fixed UTC bounds, explicit ascending offsets,
   documented limits and a stable second traversal. Validate the response
   schema and final statuses. Compare exact IDs, endpoint, account and
   amounts. Strip provider echoes before parsing. Do not export IDs, URLs,
   task times, keyword data, raw pages, metadata or credential material.
4. Return only an aggregate pass/blocked result, matched count and verified
   subtotal. A successful pair check cannot authorize further calls.

## Funding remains blocked

Before a deposit, prove all billable sources and account identity, authoritative
settlement dates, delayed-charge handling, period boundary semantics, complete
historical coverage beyond the rolling metadata window, verified pricing and
fresh balance. Require private continuous exports, final receipt matching,
credential isolation, disabled legacy paths and the shared durable reservation
service with tested restore and unknown-cost holds. Keep spending suspended
on any gap. No fixture, balance, deposit or provider-side daily limit changes
the existing USD 10 ceiling or enables reserve use.
