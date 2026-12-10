# Step 97 · Search Console CSV export fallback (private, read-only)

Python 3.11+ standard library. The adapter reuses step 59 validation, file-permission and URL Inspection code. The monitor library is bundled alongside the importer for portable offline execution. No GSC, Codex or paid API calls.

## Import a reviewed export

Choose **Performance → Search results → Web**, without page, country, query, appearance or device filters, set exact dates, then **Export → Download CSV**. Confirm expected property and dates at export time. Google does not embed a property ID in each CSV; receipt is an operator's independently reviewed attestation, not a signature verified by the importer. Store the ZIP, reports and any approved query data only in private storage.

    python3 gsc_csv_import.py import --zip /private/performance.zip \
      --property sc-domain:cookandcollect.eu --approval-receipt gsc-export-review-EXAMPLE \
      --start YYYY-MM-DD --end YYYY-MM-DD --out /private/report-new.json

    python3 gsc_csv_import.py cohort --cohort approved-cohort.json \
      --report /private/report-new.json --out /private/observations-new.json
    PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v

- Requires UTF-8 Chart, Pages, Queries and Filters tables, with optional Countries; accepts UTF-8 BOM, semicolon decimal-comma input, and supported English/French labels. Unrecognized or missing format fails closed. Bounds must equal actual date rows in Chart. The optional --include-private-query-rows retains property-scope query text only if already reviewed for sensitive terms; default keeps only its row count. The importer will not emit query data to stdout, and JSON outputs are owner-only on POSIX. No output file overwrite.
- Clicks/impressions are exported counts; Google sometimes exports unavailability as zero. CTR/position with zero impressions remain null, as do certain suppressed/nonrepresentable quantities. No missing table row is filled. A 1,000-row cap is a warning, not proof of completeness below the cap.
- Page, query, country and daily chart tables are separate. Do not equate any sums, join them together, or infer the country or terms of a page from global query/country tables. No use of URL performance to infer indexing.
- The cohort adapter emits page_observations: exact URL, status, period and optional metrics. Observed requires a known eligible live URL released by the beginning of the interval and a matching Page row. Missing, unreleased, preview, unknown-release or partial-window statuses get null metrics. Separate --inspection takes the step 59 timestamped evidence format; without it index state remains not_checked.
- Tests create synthetic ZIPs at runtime and mark imported fixtures synthetic. There was no approved standard CSV ZIP present on disk for this execution. The original owner-supplied XLSX was read independently, without conversion to a synthetic CSV. The adjacent cc_existing_route_baseline_2026-12-06.json includes the precise workbook checksum, historical property chart totals and a subset of 16 observed existing-route baselines, not evidence about new URLs.
- Future handoff: the reporting consumer should preserve provenance and statuses, only admit actual source observations as actual production data, and avoid using this pre-release snapshot to assert lift.

Primary sources: [Search Console export format and caveats](https://support.google.com/webmasters/answer/12919797), [Performance reporting and freshness](https://support.google.com/webmasters/answer/17011364), [URL Inspection API](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect).
