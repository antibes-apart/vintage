# December 16: exact Search Console launch groups (CC-N100-091)

The five public canonical guides published in PRs #193, #195, #196, and #198 are recorded in `monitor/public-guide-cohorts.json`. All five returned HTTP 200 on cookandcollect.eu, self-canonical, and appeared in the 251-entry main sitemap. Indexability is a publication state, not observed indexation. Keep the four content families and five language rows separate; a new local translation is not new archive inventory.

Use the existing checked `docs/seo/batches-08-10/monitor/gsc_csv_import.py` importer and its `cohort` mode with this manifest. Feed only the resulting page observations JSON and the manifest to `monitor/guide_coverage.py`. Use a finalized window beginning December 17 or later in Search Console's Pacific dates. Never round a missing row down to zero, merge marginals to infer query×page, or infer indexation, commercial conversion, or traffic uplift. The report keeps missing rows separate and suppresses incomplete totals. Existing authorized Dec 21, Dec 27 and Jan 10 checks remain the source of actual observations. No data has been collected in this implementation step. Six rollup tests and nine existing importer tests passed. No metrics, customer data or live code are published by this documentation branch.

## Previous production proof: similar-piece enquiry

[PR #200](https://github.com/antibes-apart/vintage/pull/200) was verified live at `dc2052ae20e61bc8771907c5d97d2008ff2b4ccc`, [Pages 49818106123](https://github.com/antibes-apart/vintage/actions/runs/49818106123) tests/build/deploy success. Eight direct origin page checks covered FR/EN sold-reference drafts, unaffected available purchase/offer actions, and the absence of the new action on Curated and historical archive routes. No messages sent, no new URLs, and sitemaps still contained 251 / 392 URLs. No commercial conversion inferred.

Next: use only an actual authorized export to score opportunities; leave query-level prioritization unevaluated until a comparable query×page dataset is available. If absent, keep the observation state unknown and continue another evidence-backed programmatic family.
