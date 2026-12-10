# Cook & Collect cohort monitor (Step 59)

Python 3.11+ standard library only. Two modes: authenticated collection by a reporting runner, and offline verification/reporting against saved aggregate responses. No installations, website requests, Google token issuance, Indexing API, DataForSEO, or production integrations are required for offline mode. Everything in `examples/` is fictional, including paths, traffic, engagement and inspection. No collection was run against Google during implementation.

## Offline demo and tests

```sh
python3 cohort_monitor.py report \
  --cohort examples/synthetic-cohort.json \
  --snapshot examples/synthetic-snapshot.json \
  --engagement examples/synthetic-engagement.json \
  --inspection examples/synthetic-inspection.json
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v
```

- **Cohort:** Version 1 JSON; `cohort_id`, exact Search Console `property` (`sc-domain:cookandcollect.eu` or `https://cookandcollect.eu/`), `pages`. Each page needs `url`, `locale`, `family`, and `status` of `live_indexable`, `preview`, `hold`, or `noindex`. Set `released_on` (Pacific calendar date) when known. Only independently verified, owner-authorized live canonical routes should be marked eligible. No private preview route is ever requested.
- **Snapshot:** Stores only aggregate API responses from two adjacent equal (default 28-day) Pacific windows, Web type, finalized data, exact URL filters. Includes optional per-country results, not query names. No API snapshots or credentials belong in the site repository.
- **Engagement (optional):** Use a named, approved aggregate source covering the same windows and dates. Counts are separate from Search data and do not imply organic attribution. Only `guide_to_shop_clicks`, `qualified_enquiries`, and `confirmed_direct_orders` accepted. Omitted values remain null; zero is actual reported zero.
- **Inspection (optional):** Import independently captured Google URL Inspection records from the same exact property. For each URL, normalize `inspectionResult.indexStatusResult` to `verdict`, `coverage_state`, `google_canonical` and record `inspected_at` with timezone offset. No index claim is made from impressions, HTTP response or eligibility. This CLI does not run URL Inspection calls; missing evidence is `not_checked`.
- **Comparisons:** Page clicks/impressions are emitted separately by period. Change is null unless both rows were observed and the release date predates or equals the start of the baseline window. Missing/suppressed rows are not zeros and observed-only sums are not property totals. New pages without a valid prelaunch baseline should be monitored against future completed windows, not assigned a synthetic lift.

## Private query patterns (optional)

Use `--queries reviewed-queries.json --query-top 10 --out /private/new-report.json`. This offline input is separate from totals and will never print to stdout. Output files are created with owner-only permissions (mode 0600 on POSIX). Store both query input and output in private access-controlled storage, not a public artifact or a site/repo. Do not copy raw user queries into a scheduled notification or public page.

Use only a signed-off export reviewed for sensitive query terms. An approved read-only extractor can issue `searchAnalytics.query` grouped by `["query"]` with an exact matching page filter, Web type, finalized data, and the same two Pacific windows. The collector here deliberately does not retrieve queries. Normalize accepted raw rows to `keys` (one query), `clicks`, `impressions`, and `position`; remove personal and sensitive terms before import. Input identifies exact site/property, reviewed cohort ID, exact URL per period, named review receipt ID, original dimensions and both windows. The receipt is provenance for an independent approval record, not a cryptographic signature verified by this tool. See [synthetic schema example](examples/synthetic-queries.json).

At most 100 signed-off rows per page-period can be accepted and only 1–20 can be reported; ordering is clicks, then impressions, then query. Empty reviewed response is `no_visible_query_rows`, never zero search demand; absent periods are `not_collected`. Hidden, suppressed, or discarded rows do not turn into guessed queries or zero counts. Never add query totals to page totals. A clearly synthetic query snapshot is only accepted alongside a synthetic traffic snapshot.

## Future authorized collection

Use a short-lived access token minted by a managed identity restricted to the exact property and scoped to `https://www.googleapis.com/auth/webmasters.readonly`. Inject it in the parent runner as `GSC_ACCESS_TOKEN`; never pass it as an argument, store it in an example, print it, or use a production secret. Permission or scheduler changes are separate from this code delivery.

```sh
# Assuming the approved reporting runner has already injected GSC_ACCESS_TOKEN:
python3 cohort_monitor.py collect --cohort approved-cohort.json --days 28 \
  --country fra --country nld --out private-gsc-snapshot.json
python3 cohort_monitor.py report --cohort approved-cohort.json \
  --snapshot private-gsc-snapshot.json --out private-cohort-report.json
```

The optional country filters use ISO alpha-3 viewer-country codes: fra, nld, bel, deu, ita, esp, prt. Locale is a URL property, not inferred from viewer location. The collection cutoff is current Pacific date minus three days or a supplied earlier `--end`; it bounds at 200 calls per invocation and stops on the first failure without writing a successful snapshot. Output paths must be new (files are not overwritten). Limit the first run to cohort totals and only explicit country codes you need; page-filtered requests consume Search Console quota. Start with a known live reference URL and check property/freshness before turning on a periodic run. No schedule is included or enabled.

Primary docs: [Authorization](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing), [Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), [Get your performance data](https://developers.google.com/webmaster-tools/v1/how-tos/all-your-data), [Quota](https://developers.google.com/webmaster-tools/limits), [URL Inspection](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect).
