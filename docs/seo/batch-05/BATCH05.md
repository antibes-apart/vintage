# Batch 05, steps 41–49: expanded FR private cohort

## Result
- 11 FR renderings, up from 5. The six additions are **five modules for existing owners** and **one archive mirror** pointing to the existing public archive record. No additional standalone URL is recommended or approved here. Nomar and Fontignac remain the two earlier new-route candidates.
- Compare La Mama / La Coquelle (108 strict same-lot model-label records); read Cousances n°24 safely (1 strict Cousances/cocotte record, **not** a count for n°24); distinguish Staub warmers (10 exact category×maker leads); distinguish the E. Dehillerin stamp and Lecellier/Cuivralec attribution (two first-party comparison rows per module, no strict archive matches); and consult the verified Cousances five-saucepan archive record without selling it.
- `reason-ledger.json` records admission logic, owners, distinct buyer question, evidence scope and held concepts. The six additions do not dilute the earlier lining module: it retains exactly its two verified comparator objects and eight lead records.
- 17 first-party evidence objects, 21 displayed photo references per viewport, 30 local WebP variants plus two existing verified source JPG thumbnails. No marketplace image, description, price or buyer data was exported. Existing product stock remains unverified; archive photographs do not create an offer.
- 19 Node tests, 22 real Chromium checks across 390 and 1,280 px with networking blocked after asset preparation; all construction and tests ran in isolated scratch. No website writes, publish, push, Google request, new index entry, paid query or automated release.
- Cousances size24 owner's 200/self-canonical is confirmed in the earlier explicit Batch 03 HTTP check. No new GSC or DataForSEO data was collected in this batch. The overlay positions in actual live owner templates and stock API integration remain unimplemented; preview is not a PR or release recommendation.

## Reproduce from workspace root
1. Run `python3 batch05/src/plan.py` to build the additive registry and family config.
2. Run Batch 04's `prepare_preview.py` with `pseo23/site`, the Batch 02 read-only `cc-enriched.sqlite3`, both verified Batch 03 sitemap copies, and `--evidence batch05/private/registry.json --families batch05/private/families.json`. Then run `prepare_assets.py` exactly as documented in Batch 04 against this output. Open the authoritatively generated preview from `batch05/private/pseo-preview-lalNHg/index.html`.
3. Run `CC_VINTAGE_ENGINE="$PWD/batch04/private/main-engine/engine.cjs" node --test batch05/src/test_batch05.cjs batch04/src/archive-extension.test.cjs batch04/src/test-archive-media.cjs pseo23/site/tests/pseo-existing-guides.test.js`.
4. Run existing `browser-check.cjs` with the preview directory, dedicated screenshot target and existing headless shell, then use `reason_ledger.py` on baseline and expanded manifest.
