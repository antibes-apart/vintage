# Batch 04 — shared generator, private five-page cohort

Open `index.html` at the root of the attached/unzipped private preview. The bundle includes local responsive images and two screenshots. The rendered existing-owner views are **proposed modules**, not replacements for the public articles. No route, sitemap, index or store was changed.

## Delivered by step

| Step | Result |
| --- | --- |
| 31 | The read-only adapter consumes maker/type and material classifications from the Batch 02 SQLite, applies configured same-lot admission rules, and projects only separately reviewed first-party entities, records and photographs to the existing shared engine hooks. Unknown marketplace rows cannot create a route by themselves. |
| 32 | Shared entity template for brands, categorization, models, designers, collections and houses; generic typed grouping and metadata, not one code path per subject. |
| 33 | Shared attribute template for comparable properties; the private copper module shows a documented tinned example and a set labeled without tinning. The context is a buyer's decision, not a claim about current restoration or food safety. |
| 34 | Shared identification/comparison template shows parts, dimensions or marks only when a reviewed source binds the observation to the same object. It does not convert an identifier into a dimension or claim fit, age or attribution. |
| 35 | Stable object IDs and archive record canonicals. The archive wrapper is a private rendering of the existing record and never introduces a public competing archive URL. |
| 36 | Purpose-aware gallery with alt text, rights/identity plus exact source prefix checks; 16 compressed local WebPs and one existing approved archive thumbnail. Unregistered or marketplace media are excluded. Existing CDN variant is used only after byte verification. No assets uploaded to the website. |
| 37 | One status-card component for available, reserved, sold, unknown and archive. Real cohort uses 'status unconfirmed' or 'archive': no fresh reservation-aware feed was used. Archive stays non-sale, product links land on validated stable listings, status appears at top right. |
| 38 | Calculated same-locale links from shared entities across the preview cohort plus first-party source links; canonical route registry and exact observation-to-object binding are enforced. |
| 39 | Unique per-intent metadata, proposed canonicals for new candidates, preserved live canonicals for modules, breadcrumbs and conservative CollectionPage/WebPage schema. The sitemap manifest distinguishes proposed eligibility vs existing owner; actual sitemap and guide-index writes are disabled. Existing references survive zero stock. |
| 40 | Actual five-draft cohort across all four templates. A sixth known archive object creates one new *private* object rendering through data alone; changing actual Nomar archive support also removes/restores the candidate without changing the route list, template or editorial registry. |

## Real cohort

| Private rendering | Scope and evidence |
| --- | --- |
| Identification Nomar, FR | Three strict same-lot Nomar × cocotte matches determine admission. Three separately reviewed owned examples supply facts, including one prior archived piece. |
| Identification Fontignac, FR | Explicit first-party anchor fallback: zero strict archive matches for Fontignac × cocotte. Existing Fontignac product remains the commerce owner; one observed listing is not a canonical release decision. |
| Champagne, FR | Existing guide module with three current-site examples and 49 private vessel-category archive leads. That number is not house-specific demand or evidence. |
| Copper, FR | Existing guide module. Eight private copper × saucepan lot leads of any finish, and two sourced examples illustrating the lining decision. |
| Archive object record, FR | Same existing archive canonical, no active offer; currently demonstrated with Nomar. |

## Grouped checkpoint

- 22 Node tests including six existing published-guide parity tests; 5 Python tests covering local variants and the real enriched SQLite admission logic; 10 Chromium page × viewport smoke checks (390 and 1280 px, keyboard focus, local link and image integrity, metadata, network blocked). Two screenshots are included.
- The extension was run against the current Vintage shared engine and gate blobs from GitHub default branch (`f77e23d7` / `b234e4b1`); existing parity tests ran in the pinned workspace fixture tree. The extension adds private admission logic, not production release authorization.
- Added another independently documented public archive object as data and proved existing canonicals stay unchanged. Removed archive classification support in a throwaway in-memory copy, and independently proved that the preview gate drops Nomar at zero coverage. The checkout and canonical SQLite were unchanged.
- Production requirements remain separate: actual generated module placement into article build, complete intent deduplication including legacy aliases, claim and image clearance for wider publication, fresh fulfilment/stock, and explicit release authorization. No Catawiki photos were copied into this output.

## Reproduce

Run from the Vintage repo root with the approved private inputs. The tools use the already installed Python/Pillow and, for browser smoke tests only, installed Playwright/Chromium. No dependency installation is part of this batch.

```sh
P=scripts/pseo/archive-preview
python3 "$P/prepare_preview.py" "$PWD" /private/cc-enriched.sqlite3 /private/input.json --sitemap /private/live-sitemap.xml --sitemap /private/live-archive.xml
python3 "$P/prepare_assets.py" /private/input.json "$PWD" /private/preview-assets /private/input-optimized.json
CC_PREVIEW_INPUT=/private/input-optimized.json node --test "$P/archive-extension.test.cjs" "$P/test-cohort.cjs" "$P/test-archive-media.cjs" tests/pseo-existing-guides.test.js
CC_ENRICHED_DB=/private/cc-enriched.sqlite3 python3 -m unittest discover -s "$P" -p 'test_*.py'
# Run inside an empty private work directory, not in site output:
node /checkout/"$P/run-private-preview.cjs" /checkout/scripts/pseo/engine.cjs /private/input-optimized.json /private/preview-assets
```
