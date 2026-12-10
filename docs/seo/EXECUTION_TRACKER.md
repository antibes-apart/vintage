# Programmatic SEO execution tracker

Use the [fixed master execution plan](MASTER_EXECUTION_PLAN.md). Execute only the batch requested, in step order, without hourly scheduling. Status values: PENDING, IN_PROGRESS, COMPLETED, BLOCKED. Publish only under existing production approval rules.

Batch 07 complete: [first archive-driven release](https://github.com/antibes-apart/vintage/actions/runs/48641778142) verified live: 3 newly published URLs and 9 existing guides enriched. See [production evidence](batch-07/PRODUCTION_RELEASE.md) and [steps 61–100 supplied by the architect](MASTER_EXECUTION_PLAN_61_100.md). Batch 05/06 holds and search measurement constraints remain recorded below. Next pending: Step 71, not started.

| Step | Batch | Status | Deliverable / pending work |
| --- | --- | --- | --- |
| 01 | 01 | COMPLETED | Canonical SQLite and HTML registered by SHA-256 from the final 66-gallery update; HTML and SQLite reconcile. |
| 02 | 01 | COMPLETED | Nine official ZIPs reconciled by hash. All 21,602 referenced WebP files verified; 66 superseded, unreferenced images excluded. |
| 03 | 01 | COMPLETED | Machine-readable dataset-manifest.json: 1,218 lots, 1,198 descriptions, 22,358 gallery associations, 21,602 referenced image hashes. |
| 04 | 01 | COMPLETED | Read-only adapter and architecture mapping for Vintage and Identify Agent; exercised in offline Vintage preview. |
| 05 | 01 | COMPLETED | Versioned multilingual normalization rules and tests for FR, EN, NL, DE, IT, ES and PT vocabulary. |
| 06 | 01 | COMPLETED | 948 out-of-scope description fragments excluded before classification (702 boilerplate, 219 brand lists, 27 unscoped long fragments). |
| 07 | 01 | COMPLETED | 819 single-maker leads; competing, comparison, designer, collection and Champagne-house roles remain separate. |
| 08 | 01 | COMPLETED | 1,186 classified category leads; 32 held as uncertain or unknown. |
| 09 | 01 | COMPLETED | Lot records separated from 21 listing-declared object placeholders across eight lots, plus set/accessory and unknown states. |
| 10 | 01 | COMPLETED | Private normalized JSONL, private photo index, aggregate brand/category coverage; reproducible with checked-in rules. |
| 11 | 02 | COMPLETED | 182 lots with a model/collection lead; 3 new explicit provisional labels. |
| 12 | 02 | COMPLETED | 157 lots with designer reference and explicit attribution/association distinction. |
| 13 | 02 | COMPLETED | 58 dimension, 2 capacity, 3 weight; 305 marked or named-size leads qualified by source. |
| 14 | 02 | COMPLETED | 219 colour-family, 823 finish and 10 possible historic colour-name lots; no factory claim. |
| 15 | 02 | COMPLETED | Shape, material, handles, lids and construction retained as separate candidate attributes. |
| 16 | 02 | COMPLETED | Maker, number, country marking and general origin separated and linked to provenance. |
| 17 | 02 | COMPLETED | Offline representative scanner and typed output using Identify Agent contracts; remote semantic API not called. |
| 18 | 02 | BLOCKED | 47 real photographs reviewed across 7 useful photo roles; 2 OCR candidates. Full automatic semantic classification is blocked: available offline OCR cannot identify components; unknown views remain unknown. |
| 19 | 02 | COMPLETED | 1,218 of 1,218 representative lots passed; 1,242 images analyzed; verified cache reused without new OCR. |
| 20 | 02 | COMPLETED | Private, attributable SQLite snapshot with 22 attributes per lot and explicit unknown state. |
| 21 | 03 | COMPLETED | Recomputed entity/feature distributions for all 1,218 enriched archive lots. |
| 22 | 03 | COMPLETED | 66 maker × type keys from observed same-lot support. |
| 23 | 03 | COMPLETED | Separated brand/model, size labels and explicit seller marks; zero model+explicit mark in this strict projection, prior verified preview evidence retained. |
| 24 | 03 | COMPLETED | Mapped colour, shape, finish and material combinations without inferring color codes or construction. |
| 25 | 03 | COMPLETED | Designer roles, origin/maker mark and construction cohorts; no unsupported dating. |
| 26 | 03 | COMPLETED | Two supported proposed cross-maker comparisons; no evidence-backed lid fit, so that class stays held. |
| 27 | 03 | COMPLETED | Champagne house/vessel, construction-based copper, ceramics, tableware and specialized cookware mapped. |
| 28 | 03 | COMPLETED | Joined saved GSC and DataForSEO with qualitative current public sources, distinguishing 6 directly measured, 28 proxy, 371 unmeasured. |
| 29 | 03 | COMPLETED | Mapped against 254 sitemap URLs and directly verified 31 selected canonicals. 13 existing modules, 2 private new candidates; 390 held. |
| 30 | 03 | COMPLETED | Ranked aggregate JSON/CSV and reproducible implementation, with evidence, commercial/effort and route flags. |
| 31 | 04 | COMPLETED | Shared engine reads a normalized archive support projection; first-party reviewed data and explicit fallback control candidate admissions. |
| 32 | 04 | COMPLETED | Shared entity template for typed brand/model/designer/category/collection groups. |
| 33 | 04 | COMPLETED | Shared attribute template; preview shows comparable copper lining evidence. |
| 34 | 04 | COMPLETED | Shared identification/comparison template with exact first-party observation linkage. |
| 35 | 04 | COMPLETED | Stable public archive object references and preserved archive canonical in private preview. |
| 36 | 04 | COMPLETED | Rights-allowlisted galleries and 17 private/reused responsive files, alt text and no marketplace media. |
| 37 | 04 | COMPLETED | Shared status cards; tested five states. Real cohort uses unknown/archive without verified stock. |
| 38 | 04 | COMPLETED | Same-locale relation and source links generated from typed entity graph; verified route/source binding. |
| 39 | 04 | COMPLETED | Metadata, canonicals, breadcrumbs, proposed sitemap decisions and persistent zero-stock drafts; no live writes. |
| 40 | 04 | COMPLETED | Five private previews across four templates; actual archive source/addition changes output, plus grouped 37-check checkpoint. |
| 41 | 05 | COMPLETED | Reusable La Mama/Coquelle module on the existing FR guide, 108 archive model leads; additional variants held. |
| 42 | 05 | COMPLETED | Cousances 24 existing-owner preview; reusable Doufeu buyer module retained under the existing NL owner. |
| 43 | 05 | COMPLETED | Nomar/Fontignac new drafts carried forward; Staub warmer owner module rendered; Invicta held. |
| 44 | 05 | BLOCKED | Model comparison works. Standalone designer family is held for corroborated attribution and a distinct intent; no duplicate model URL. |
| 45 | 05 | COMPLETED | Staub warmer recognition module rendered; existing fondue owner retained. Grill/fish extensions remain held. |
| 46 | 05 | COMPLETED | FR Champagne house/manufacturer evidence module retained; locale variants in Batch 06; no duplicate FR owner. |
| 47 | 05 | COMPLETED | Existing copper, E. Dehillerin and Lecellier/Cuivralec owner modules; ceramics/tableware excluded until buyer intent and evidence distinguish them. |
| 48 | 05 | BLOCKED | Used verified shape/mark cues in existing modules; no distinct scalable colour/history or size grid currently qualifies. |
| 49 | 05 | COMPLETED | Two archive mirrors preserve existing archive canonicals and never present pieces as offers. |
| 50 | 05 | BLOCKED | Validated 11 FR previews. No production change: authoritative site build integration, release eligibility and scoped production approval outstanding. |
| 51 | 06 | COMPLETED | Shared compiler, localized terminology, commerce profiles and a fail-closed locale/owner contract. |
| 52 | 06 | COMPLETED | FR/EN champagne module previews preserve both existing owners; select one FR review variant. |
| 53 | 06 | COMPLETED | Existing Dutch Doufeu guide gets one private buyer module for NL and Dutch-speaking BE; no separate duplicate. |
| 54 | 06 | COMPLETED | One private German Champagne guide; generic demand is only a proxy. |
| 55 | 06 | COMPLETED | One private Italian Champagne guide using the same evidence and a local buyer path; not yet published. |
| 56 | 06 | COMPLETED | One ES and one PT private preview. ES proxy; PT exact demand unmeasured, both remain exploratory. |
| 57 | 06 | COMPLETED | Localized links to existing listings, collection and shipping; no invented prices or unverified availability. Actual feed not connected. |
| 58 | 06 | COMPLETED | Private paired archive ingest and automatic rerender mode; 1,218 real lots, 403 keys, identical replay no-op; no live data changes. |
| 59 | 06 | BLOCKED | Read-only collector and reporting code passed 13 tests; actual collection pending verified OAuth runner access. Index and engagement independently sourced. |
| 60 | 06 | COMPLETED | Ranked machine-readable follow-on backlog based on 405 observed opportunities and saved search data, linked to release decisions. |
| 61 | 07 | COMPLETED | Integration branch pinned to current main while reusing archived projection and engine from the previous checkpoint; no repeated extraction. |
| 62 | 07 | COMPLETED | Executable evidence policy; tests distinguish approved facts/images, distinct intent and ownership from available stock or known demand. |
| 63 | 07 | COMPLETED | Authoritative npm build now includes the archive engine; both Pages and catalogue workflows use it. Publication allowlist remains empty. |
| 64 | 07 | COMPLETED | Production-compatible deterministic manifest with owner, canonical, locale, policy reason, supporting evidence and related routes. |
| 65 | 07 | COMPLETED | Verified private production-shaped sitemap, guide hubs, breadcrumbs, internal discovery and safe artifact staging, without modifying live output. |
| 66 | 07 | COMPLETED | Integrated nine additive owner modules in the verification build. Original owner bytes outside inserted section and original canonical retained. |
| 67 | 07 | COMPLETED | FR Nomar passed the verification build with distinct cocotte vs fondue intent and first-party archive references; Fontignac held as overlapping the current owner. |
| 68 | 07 | COMPLETED | DE and IT passed production-shaped build with reciprocal alternates; ES and PT remain local noindex with market copy review pending. No new BE duplicate. |
| 69 | 07 | COMPLETED | 91 local unit tests + 24 Chromium mobile/desktop checks. Verified complete production-shaped artifact twice with byte-identical result; Both [GitHub CI jobs passed](https://github.com/antibes-apart/vintage/actions/runs/48639762361) on draft PR #136. |
| 70 | 07 | COMPLETED | Owner-approved PR #136 deployed on GitHub Pages run 48641778142. Verified live HTTP 200 on 3 new routes and 9 existing owner modules, sitemap and hub links, canonical tags and reciprocal DE/IT; Google indexation not verified. |
