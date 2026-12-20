# Cook offline billing reconciliation

This fixture extends the [account safeguards](SEO-ACCOUNT-POLICY.md). The offline accounting adapter accepts only invented task IDs and
synthetic envelopes. Its separate manual metadata comparison is disabled
in code and workflow. No credentials or live transport are used in tests. The two previously reported Cook calls each cost USD 0.01440.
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

## Disabled historical comparison

The [manual workflow](../../../.github/workflows/cook-labs-trial-check.yml)
is separate from the fixture adapter. It never populates the ledger. The
job condition is literally false, the acknowledgement defaults to DISABLED
and the Python guard is off. A skipped job is no evidence. To reproduce the
mocked checks run
`python3 -m unittest discover -s scripts/seo-opportunity -p test_labs_trial_check.py -v`.
The existing SEO fixture workflow discovers these tests on PRs without
provider credentials. It never dispatches the protected comparison.

These 20 December 2026 UTC boundaries come from the request-step start
and safe-summary log timestamps, rounded down to whole seconds. They are
runner observations and cannot establish provider billing time.

| Run and request job | Inclusive match seconds | Padded query bounds |
|---|---|---|
| [50622404626](https://github.com/antibes-apart/vintage/actions/runs/50622404626/job/156202853058) | 12:02:06 to 12:02:07 | 12:02:05 to 12:02:09 |
| [50625743161](https://github.com/antibes-apart/vintage/actions/runs/50625743161/job/156213162635) | 12:34:19 to 12:34:20 | 12:34:18 to 12:34:22 |

Only one direct TLS POST to the documented Labs ID List path is possible
per enabled invocation. Its fixed array contains two queries with a limit
of two each to detect an extra result. The client does not follow redirects,
read proxy settings, retry or paginate. It requires JSON, bounded framing,
a 10-second socket timeout and 25-second overall deadline. A conservative
28-day expiry from the first request blocks old lookups before credentials
are inspected. Never widen the bounds or substitute a new trial.

Both response tasks must have successful zero-cost envelopes, exact echoed
query parameters and one distinct successful historical Keyword Ideas Live
row per window. Both post and completion timestamps must be inside the
unpadded match range. Each historical cost must equal 14,400 micro-USD.
The precise batch, echo, metadata and clock assumptions remain unverified
against the live service. Schema drift, ambiguous framing, missing, repeated,
extra or partial results, and any error produce HOLD with zero matches.
No partial pass, automatic fallback or diagnostic payload is released.

- ID_MATCH with two matches requires both privately supplied IDs to agree
  in order. Partial, malformed or mismatched IDs block the check.
- CORROBORATED with two matches is possible only when neither ID is supplied.
  Timing, endpoint and cost agreement alone do not identify a transaction.
- Neither outcome proves settlement, account identity, total spending or
  approval to spend. The script outputs only the code and matched count.
  Never upload provider data, IDs, query terms, logs of responses or artifacts.

Any future use requires separate owner review of the code guards, documented
zero pricing, access isolation and the approved full main SHA in the repository
variable COOK_LABS_CHECK_SHA. Require a protected main-only environment named
cook-labs-receipt-check with reviewer approval, isolated API authorization,
and no debug logging. Restrict outbound access to the reviewed method and
path. Use private environment secrets for both historical IDs if available.
Never put them in inputs. Confirm the exact revision and first manual
attempt. No such environment, variable, credential or access has been
provisioned by this change. A timeout or ambiguous result requires private
investigation, never a blind redispatch.

## Global UTC-day backstop arithmetic

[DataForSEO daily limits](https://dataforseo.com/help-center/limit-my-payments)
describe a global option and per-API options on UTC days. The offline
`utc_backstop.exposure` helper counts UTC dates intersecting a half-open
Europe/Paris month, including partial days. December 2026 runs from
30 November 23:00 UTC through the instant before 31 December 23:00 UTC.
With one unchanged global limit effective throughout and no outstanding
exposure, 32 × $0.31 = $9.92 and 32 × $0.32 = $10.24. The former leaves
only $0.08 of arithmetic headroom. These are stress tests, not recommended
settings. March and October tests cover daylight-saving changes.

For a mid-month activation, require independently reconciled prior debits,
remaining authorized monthly budget and an upper bound for unsettled exposure.
The cash balance cannot supply that history. Add prior debits and unsettled
exposure to the full cap for each remaining UTC date, including the day of
activation. For example, $6.20 prior plus $0.09 pending plus 12 × $0.31
is $10.01. Reject missing or inconsistent balances and discontinuous limits.
Minimum accepted value, precision, delayed debits, exceptions and coverage
of all charge types remain unverified. The helper never enables spending
or writes settings. Keep project and cycle limits independently enforced.

## Funding remains blocked

Before a deposit, prove all billable sources and account identity, authoritative
settlement dates, delayed-charge handling, period boundary semantics, complete
historical coverage beyond the rolling metadata window, verified pricing and
fresh balance. Require private continuous exports, final receipt matching,
credential isolation, disabled legacy paths and the shared durable reservation
service with tested restore and unknown-cost holds. Keep spending suspended
on any gap. No fixture, balance, deposit or provider-side daily limit changes
the existing USD 10 ceiling or enables reserve use.
