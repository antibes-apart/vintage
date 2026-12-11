# Programmatic SEO execution tracker

Use the [fixed master execution plan](MASTER_EXECUTION_PLAN.md). Execute only the batch requested, in step order, without hourly scheduling. Status values: PENDING, IN_PROGRESS, COMPLETED, PARTIAL, BLOCKED. Publish only under existing production approval rules.

Batches 08–10 verified live in [one grouped production run](https://github.com/antibes-apart/vintage/actions/runs/48647508146): 9 new guides and 4 existing guides enriched. [Complete 71–100 release record](batch-08-10/PRODUCTION_RELEASE.md). Batch 07 baseline was 3 new and 9 existing. Actual Google indexation, fresh performance and remaining partial work are recorded below.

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
| 71 | 08 | COMPLETED | Re-evaluated 405 saved keys; 411 output rows including independently reviewed intents. Search signals never grant publication eligibility. |
| 72 | 08 | PARTIAL | Preserved maker/type owners. Fontignac overlaps an existing article and listing; standalone held. |
| 73 | 08 | PARTIAL | Retained model owners; the earlier La Mama/Coquelle comparison is not duplicated. Coquelle reference enriched under step 85. |
| 74 | 08 | COMPLETED | Separated nominal sizes, component marks and measurements in existing FR guide. Generic lid route held for overlap. |
| 75 | 08 | PARTIAL | Added colour/finish documentation to existing guide without naming unsupported factory colours. |
| 76 | 08 | PARTIAL | Applied reusable shape/material checks to actual cohorts; overlapping permutations held. |
| 77 | 08 | COMPLETED | Two new FR guides: Le Creuset fondue replacement components and Staub candle-warmer identification. |
| 78 | 08 | COMPLETED | Longwy backstamp and Mauviel producer-mark modules on existing FR owners. |
| 79 | 08 | COMPLETED | Validated approved route ownership, sitemap, navigation, safe evidence boundaries and equivalent hreflang. |
| 80 | 08 | COMPLETED | Batch 08: two new FR guides and three existing guides enriched in grouped production run 48647508146. |
| 81 | 09 | PARTIAL | 1,218 lots assessed privately; zero novel exact identities qualified. Reuse nine existing public records across 18 canonical routes. |
| 82 | 09 | PARTIAL | Indexed 60 existing responsive pairs and reused reviewed view roles. No rights-cleared new archive photographs. |
| 83 | 09 | COMPLETED | Added exact-purpose identity and media authorization registry; tests prevent rights bypass and mismatched derivative metadata. |
| 84 | 09 | COMPLETED | New FR Champagne institutional guide distinguishes commissioner, manufacturer and silver marks without universal inference. |
| 85 | 09 | PARTIAL | Coquelle two-museum comparison enriched existing FR Le Creuset owner; no overlapping designer hub. |
| 86 | 09 | COMPLETED | Historical loader validates linked source, document page, claim, confidence, scopes and revocation before rendering. |
| 87 | 09 | COMPLETED | New FR 1959 Le Creuset advertisement reader; date of document is not production date. |
| 88 | 09 | COMPLETED | Published specimen-scoped comparison and practical component checks without claiming verified fit or interchangeability. |
| 89 | 09 | COMPLETED | Typed relationships select related live same-language destinations without confusing broader guides with equivalent translations. |
| 90 | 09 | COMPLETED | Batch 09: two new FR guides and one existing FR guide enriched in grouped production run 48647508146. |
| 91 | 10 | COMPLETED | Ranked seven countries plus EN with historical direct/proxy evidence separated from actual exact-intent proof. |
| 92 | 10 | PARTIAL | FR gained four new guides across the grouped release. Existing EN owners preserved; no new duplicative EN route. |
| 93 | 10 | COMPLETED | NL and DE copper buyer pages live; Dutch shared with Belgium rather than duplicating URLs. |
| 94 | 10 | COMPLETED | IT, ES, PT localized copper buyer pages live. ES/PT Champagne remains excluded. |
| 95 | 10 | COMPLETED | Reads explicit static catalogue states where known; archive never for sale; no unverified live availability or shipping prices. |
| 96 | 10 | PARTIAL | A real reviewed 6420 observation admitted the fondue route; one-route change, identical replay. No unattended raw ingest. |
| 97 | 10 | PARTIAL | Read-only GSC CSV export fallback and real historical XLSX baseline verified. Live OAuth runner, indexation and post-release results unverified. |
| 98 | 10 | PARTIAL | Reusable evaluation joins reviewed evidence and exact saved search observations; a live autonomous discovery loop is not active. |
| 99 | 10 | COMPLETED | Five localized copper pages deployed in grouped production run 48647508146 with no misleading equivalents. |
| 100 | 10 | PARTIAL | Real 6420 observation validated through shared generation, authorized deployment and 13 live URL checks. Automatic raw ingest and post-release measurement not yet verified. |

| 101 | 11 | PARTIAL | Main XML live 200, 246 canonical-origin entries, no redirect, robots allowed; Google's live fetch succeeded and one resubmission acknowledged. Sitemaps processing status still pending resolution. |
| 102 | 11 | COMPLETED | Owner confirmed publication of original photography and descriptions; this release applies to original first-party material only in positions 1–50. No buyer or uncertain third-party content. |
| 103 | 11 | PARTIAL | All 1,218 lots have private dispositions; match screening against 9 existing records and 55 reachable primary photo hashes, plus visual checks. No exact public identity established; never merge on resemblance. |
| 104 | 11 | COMPLETED | Minimal existing archive record contract reused, with supported visual evidence, bilingual content, no private auction data, unknown attributes omitted. |
| 105 | 11 | COMPLETED | Authoritative archive builder renders promoted objects through the existing shared template; local first-party media delivery added without a new site. |
| 106 | 11 | COMPLETED | 33 reviewed photographs selected by distinct view roles and verified source hash, rewritten as 66 WebP variants; EXIF not carried. |
| 107 | 11 | COMPLETED | Collection authorization, scoped evidence, duplicate review, per-record and photo byte pinning, staged withdrawal regression. |
| 108 | 11 | COMPLETED | Processed lots 1–50 in stable catalogue order; 9 admitted, 41 held with reasons and no exact existing-object enrichments. |
| 109 | 11 | COMPLETED | Generated and staged 18 FR+EN pages; 38 archive sitemap entries total, 66 media variants, correct canonicals and non-sale state; 94 local unit checks and both PR checks passed. |
| 110 | 11 | COMPLETED | Owner explicitly approved PR #139. [Pages run 48657221749](https://github.com/antibes-apart/vintage/actions/runs/48657221749) succeeded; verified live 18 new FR/EN canonical URLs, nine specimens, 66 hashed media variants, hub links, non-sale labels and archive sitemap. Google indexing not asserted. [Live receipt](batch-11/PRODUCTION_RELEASE.md). |

## Archive-first checkpoints 111–150

[Recorded outcome and reusable tooling](batch-12-15/OUTCOME.md). PARTIAL and BLOCKED steps are not production-complete.

| Step | Batch | Status | Evidence |
|---|---|---|---|
| 111 | 12 | PARTIAL | 51–200: 150 screened; 138 private candidates, nine sets/components, two data holds and one duplicate lead. |
| 112 | 12 | PARTIAL | 201–400: 200 screened; 165 candidates, 19 sets/components, six data holds and 10 duplicate leads. |
| 113 | 12 | PARTIAL | 401–600: 200 screened; 160 candidates, 21 sets/components, two data holds and 17 duplicate leads. |
| 114 | 12 | PARTIAL | 601–800: 200 screened; 163 candidates, 18 sets/components, one data hold and 18 duplicate leads. |
| 115 | 12 | PARTIAL | 801–1,000: 200 screened; 150 candidates, 27 sets/components, 11 data holds and 12 duplicate leads. |
| 116 | 12 | PARTIAL | 1,001–1,218: 218 screened; 151 candidates, 47 sets/components, 10 data holds and 10 duplicate leads. |
| 117 | 12 | COMPLETED | All 1,218 have distinct sequence dispositions; no new exact public identity association. Previous 9 promoted and 41 held preserved. |
| 118 | 12 | PARTIAL | Shared renderer tested with two real additions in private (four FR/EN routes). No arbitrary indexable filters, no production pagination expansion. |
| 119 | 12 | PARTIAL | Targeted scope, image role, canonical, archive label, hubs and sitemap checks passed. CI/browser release regression and new cohort eligibility not complete. |
| 120 | 12 | PARTIAL | First eligible later-range release: two specimens, four FR/EN URLs and six photographs, 12 responsive variants; remaining records are not publication-ready. [Live verification](batch-12-15/RELEASE_140.md). |
| 121 | 13 | PARTIAL | Offline graph of 18 published records; 39 typed entities, 39 edges; automated projection not connected to production family builds. |
| 122 | 13 | PARTIAL | Maker/type candidate grouping works; legacy catalogue grouping is not a maker assertion. 66 lead combinations are not 66 eligible landing pages. |
| 123 | 13 | PARTIAL | Automijoteur joined to a documented object; existing La Mama, Coquelle and Futura routes not replaced by weak variants. |
| 124 | 13 | PARTIAL | Real grill and fondue relationships grouped; no additional standalone specialist cohort promoted. |
| 125 | 13 | PARTIAL | Moët, Pommery and Veuve Clicquot specimen associations kept as Champagne house, not maker; no new house collection deployed. |
| 126 | 13 | PARTIAL | Copper buyer guide owner preserved with real copper kettle preview tested; no maker or lining claim inferred, no family released. |
| 127 | 13 | PARTIAL | Existing ceramics/tableware owners retained and Gien vase preview verified; no maker × tableware cohort released. |
| 128 | 13 | PARTIAL | Eight of 19 candidates have a path to existing-owner additions; no public maker/category hub expansion. |
| 129 | 13 | PARTIAL | 18 generated non-sale archive cards, nine with pinned thumbnails. Commercial card production integration requires reliable stock join. |
| 130 | 13 | BLOCKED | No new commercial/collector cohort passed production eligibility. |
| 131 | 14 | COMPLETED | Working versioned offline Identify Agent bridge revalidated six existing approved assertions; no DB writes or new fact claims. |
| 132 | 14 | COMPLETED | 34 real targeted images reduced offline; 34/34 reused on repeat with versioned cache. |
| 133 | 14 | PARTIAL | 81 maker and 14 origin seller-text leads (may overlap); no maker/origin conclusively read on the inspected specimen. |
| 134 | 14 | PARTIAL | Observed one literal underside mark “24” on two views; not a dimension. 305 token and 58 dimension leads retained without metric inference. |
| 135 | 14 | PARTIAL | One scoped orange appearance observed; historic colour name unclaimed. No standalone colour family released. |
| 136 | 14 | PARTIAL | One round base and opposed handles documented; no unsupported construction or interchangeability claim. No new family released. |
| 137 | 14 | BLOCKED | Scoped historical catalogue reader tested on fixture; zero authorized fresh historical pages processed. |
| 138 | 14 | PARTIAL | Seven seller-only designer/model intersections kept as leads; no historical attribution promoted. |
| 139 | 14 | COMPLETED | 203 exact prior evidence-enrichment keys re-evaluated with real reviewed inputs; zero upgraded. |
| 140 | 14 | BLOCKED | No releasable new long-tail or identification cohort from these observations. |
| 141 | 15 | PARTIAL | 284 distinct sitemap URLs, 40 direct canonicals checked, 95 shop items and 18 archive slugs in registry; 23 reciprocal alternate pairs observed in scoped verification. |
| 142 | 15 | PARTIAL | Two real FR/EN pairs rendered privately; live 12 sampled reciprocal pairs counted and one manually checked factual parity instance. |
| 143 | 15 | PARTIAL | Existing NL and DE coverage verified; Netherlands/Dutch-speaking Belgium share locale. No new NL/DE archive-backed family published. |
| 144 | 15 | PARTIAL | Existing IT, ES, PT coverage verified; 22 scoped locale associations and 41 unsupported/unreviewed slots across seven languages; no new locale rollout. |
| 145 | 15 | PARTIAL | Local incremental replay reused 1,217 dispositions and recomputed one actual held-back record; unchanged run reused all 1,218. Unattended ingestion not wired. |
| 146 | 15 | PARTIAL | Verified new real specimens in production through shared build: archive sitemap 38 → 42, both archive hubs updated. Automated unattended intake and unrelated commercial family delivery not yet verified. |
| 147 | 15 | PARTIAL | Real approved historic GSC export replayed (234 clicks, 7,899 impressions). No current matched-cohort API/indexation measurement. |
| 148 | 15 | PARTIAL | 18 instrumented guide routes and privacy-safe aggregation validated; no actual new events, attributable lead submissions or sales measured. |
| 149 | 15 | BLOCKED | No eligible newly localized cohort to release. |
| 150 | 15 | PARTIAL | First phased archive-to-bilingual live release of two later-range specimens through shared build verified. No matched post-release Search Console/conversion measurement or automatic unattended intake. |

## Mandatory archive scalability checkpoint (2026-12-11)

- Production verified: [PR #141](https://github.com/antibes-apart/vintage/pull/141), [PR checks](https://github.com/antibes-apart/vintage/actions/runs/48730253564), [Pages deploy](https://github.com/antibes-apart/vintage/actions/runs/48730715561). Published 25 of 100 real source lots through the shared renderer: 50 live FR/EN URLs and 100 optimized derivatives of 50 authorized photographs. 36 of the 1,218 source lots are directly represented in production.
- 75 held, each with a private disposition: 25 weak maker evidence, 15 category not corroborated/conflict, 12 insufficient specimen-specific details, 8 sets, 8 targeted visual, 4 attribution/privacy flags, 3 potential identity overlaps. No private source data is in the public commit.
- [FR gallery](https://cookandcollect.eu/fr/archive/#le-creuset-baking-dishes) and [EN gallery](https://cookandcollect.eu/en/archive/#le-creuset-baking-dishes) group 21 specimens on the existing archive owners. An actual specimen remove/restore test updated both language URLs, galleries, links and archive sitemap. Live verified 92 archive sitemap entries; main sitemap stayed at 246. This is not a new standalone collection URL. Google indexation not verified.
- Cohort selection, bilingual projection, WebP generation and site rendering are reusable. Next 100 identified by the exclusion ledger, not processed. Targeted review remains for ambiguous facts, potential duplicates and media/rights flags. No unattended ingestion or steps 151–200 started.

## Archive recovery 151–160 (2026-12-11)

| Step | State | Evidence |
|---:|---|---|
| 151 | Implemented for this batch | Optional identification attributes no longer bar a useful documented record. Provenance, privacy, genuine dupe and factual usefulness gates retained. |
| 152 | Complete | Reconciled all 1,218 existing normalized sources and previous dispositions without renormalizing them. |
| 153 | Partial | 26 scoped records generated without an unsupported maker attribution; four had previously recorded maker-evidence flags. |
| 154 | Partial | Broader supported categories used; 309 further records require classification review. |
| 155 | Partial | Ten recovered records had prior insufficient-detail signals; 152 still lack shown distinctive utility. |
| 156 | Partial | Six documented original set/multi-object lots now live; 148 set composition checks remain. |
| 157 | Partial | 25 of the 26 recovered records have one sufficient photo. Additional automated-safety passes are not proof of rights; 507 remain private. |
| 158 | Partial | Exact source/media overlap and similarity signals checked; ambiguous matches held rather than merged. |
| 159 | Complete for scoped cohort | 26 higher-confidence records, 52 paths, 27 originals and 54 WebP variants generated through shared archive schema. 15 were withheld at the preceding checkpoint and 11 were older holds. |
| 160 | Complete for approved production cohort | [PR #142](https://github.com/antibes-apart/vintage/pull/142), [CI](https://github.com/antibes-apart/vintage/actions/runs/48747908222), [Pages deploy](https://github.com/antibes-apart/vintage/actions/runs/48748544943). Live 52/52 routes and 54/54 media verified. CI now explicitly tests both one-image lightbox and multi-image layouts. |

62 of 1,218 source lots are directly live, 507 additional preflight candidates remain private and 649 have other outstanding checks. This is not a claim of search indexation. Archive sitemap 144; main sitemap 246; Le Creuset thematic gallery remains 21 members. No steps 161+ started.

## Archive growth 161–200: verified grouped release (2026-12-11)

- **161–169:** 1,156 previously unpublished archive records reconciled and screened in six resumable batches. 44 selected and verified for this release. Screening/reconciliation for the remainder is not page generation or publication.
- **170, 171–180, 191–192, 199:** approved archive-and-gallery release [PR #143](https://github.com/antibes-apart/vintage/pull/143), [CI](https://github.com/antibes-apart/vintage/actions/runs/48754708211) (99 unit / 560 browser tests) and [Pages deploy](https://github.com/antibes-apart/vintage/actions/runs/48755602674). Verified 44 new archive records, 88 exact FR/EN URLs and 98 media files live. Five galleries added to the existing English and French archive hubs, two Champagne guide links, and the Le Creuset baking-dish gallery moved from 21 to 22. Available alternatives use the catalogue's category and stock flags; no inclusion of archived products as offers or compatibility claims. No newly created standalone thematic URL; nine exact opportunity keys reviewed with four candidate owner enrichments, no standalone unlock demonstrated.
- **181–190:** tested private evidence integration and localization only; no live Identify Agent/D1 synchronization, newly automated attribution or localized release. **193–196:** existing exports precede the newest cohorts, so no search indexation, traffic or commercial attribution claimed. **197–198:** private idempotent append of a real withheld archive object; independent of public release, no new post-export intake verified. **200:** handover records verified outcomes and remaining work; not a claim that all 40 steps are fully complete.
- 106 of 1,218 source lots directly live. Archive sitemap 232, main 246. This PR does not include private queues, external catalogue extracts, localization previews, or transaction data.


## Archive Recovery — first reuse batch, 2026-12-11

- Reconciled all 1,218 source records against 106 existing public specimen identities. Private per-lot dispositions distinguish missing distinguishing details (505), unresolved physical type (266), unscoped set composition (159), and concrete photo/identity/quantity exceptions. 158 progressed to media screening; 100 processed in the first batch.
- Preview verified: 51 specimens (102 FR/EN specimen routes, 51 original views, 102 WebPs) plus four canonical FR/EN thematic routes for vintage grill plates and table food warmers. 44 repeated factual signatures earmarked for thematic reuse, five targeted media/content discrepancies held after batch review. Unknown maker did not prevent 40 candidates. 107 unit tests passed; not deployed at this checkpoint.
- Historical opportunity replay (203 evidence, 183 utility): PR #143 gains one exact production enrichment, ten factual matches but no standalone release, and leaves 375 without attributed change. Two of those ten map to the staged thematic destinations. Search Console session signed out; indexation/traffic and attributable sales not measured. Identify Agent build bridge tested, no new approved claim or D1 write.

- Independent Instant review recommended separating landing eligibility from specimen contribution. Private dry routing of 505 category-supported records: 385 route to existing owner candidates; 27 match the grill-plate preview owner; 72 lack an exact current owner and 21 lack the confirmed Champagne-house relation required for their specialized owner. No 505-group public promotion or image approval implied.

- The 161 allowlisted files are now in [PR #144](https://github.com/antibes-apart/vintage/pull/144), pinned head `233480fa044255e83a4844f2e9f826785338f2ca`. Full browser CI and post-deploy verification outstanding. No production publication counted yet.

- **Production verified.** PR #144 merged as `dc9a6cb2c9e75edf4165e75235693e6feaa7a8af`; [exact PR CI](https://github.com/antibes-apart/vintage/actions/runs/48771319763) passed 107 unit tests and 764 browser tests; [main Pages deployment](https://github.com/antibes-apart/vintage/actions/runs/48772451435) passed. All 106 exact URLs returned HTTP 200 without redirects, with self-canonicals, reciprocal FR/EN links and archive sitemap entry; all 102 new derivatives matched their pinned bytes. Coverage is 157/1,218 source lots directly live. The archive sitemap has 338 URLs, the main sitemap remains at 246 (disjoint). Two historical evidence keys (grill plates and table warmers) now have live standalone thematic owners generated by one family. No Google indexation, traffic, sales or new Identify Agent facts claimed.


## Archive recovery closure without Identify Agent — 2026-12-11

- Identify Agent integration removed from this phase by the owner; existing inactive optional bridge was not activated or expanded; no calls, data imports or D1 changes.
- Completed the remaining 58 typed standalone candidates. 27 previewed automatically; six held for visible conflicts, repetitive designs or origin concern; 21 surviving records yield 42 standalone FR/EN routes. 31 were redundant for standalone intent.
- Reconciled 580 thematic candidate/evidence records (505 previously category-supported + 44 first-batch and 31 second-batch same-purpose specimens), with per-position dispositions. Screened 92 thumbnails, reviewed 47 survivors in grouped contact sheets, selected 41 genuine, authorized comparison photos across five owners. They add content to existing canonical gallery destinations, not pages. Local gate: 108 unit tests, 42 new standalone routes, 82 gallery cards across languages, 124 derivative hash checks. Not yet production at this entry.
- Updated opportunity attribution: 25 of the original 203 evidence keys show measurable structural changes after PR143–144: 2 new thematic destinations, 1 established owner enriched, 22 evidence-only. The 183 weak-intent keys do not have an attributable exact promotion. 296 exact canonical URLs split into PR141–144 measurement cohorts. Search Console browser signed out; indexation/traffic and attributable conversions are unknown. No spend or API calls.

- Combined release [PR #145](https://github.com/antibes-apart/vintage/pull/145) (`b398ef7583d9d5d8628c152fe31037ae2ede6066`) adds the six fondue and eight neutral baking/serving sets from the conflict sample. Totals: 21 standalone specimens/42 FR/EN URLs, 55 gallery-only records/110 localized cards on seven gallery destinations, 76 originals/152 pinned WebPs. All 108 local unit tests passed on the exact Git tree; CI and post-deploy verification outstanding. Independent conflict queue of 161: 14 staged, 10 sample holds, 8 exact-source/share holds, plus 55 comparisons already represented, 42 needing a cleaner photo, 12 requiring type/component scope, one near-identical view, and 19 shortlisted. Higher-resolution check shortlisted 15 supported captions and held four maker/number or repetitive views. The 15 are outside this locked release.

- **Production closure.** [PR #145](https://github.com/antibes-apart/vintage/pull/145) (`59c1293e8a492cb90de4a695003d68f4c91ffc30`) passed [108 unit and 856 browser tests](https://github.com/antibes-apart/vintage/actions/runs/48779637368); [main deployment](https://github.com/antibes-apart/vintage/actions/runs/48780795422) succeeded. Verified all 42 standalone URL canonicals and reciprocal alternates, 110 exact in-gallery placements and 152 SHA-pinned WebPs live. The 55 supporting records generate no standalone URLs and add no sitemap entries. [PR #146](https://github.com/antibes-apart/vintage/pull/146) (`04943eee501c9a2d1032a064244dd85bf843bc51`) adds the last 15 vetted examples after [its own CI](https://github.com/antibes-apart/vintage/actions/runs/48780845078) and [main deployment](https://github.com/antibes-apart/vintage/actions/runs/48782787072) passed. Verified 30 more FR/EN cards, 30 pinned WebPs, and unchanged sitemap. Final scope: 178 directly represented source lots plus 70 additional gallery-only lots across seven gallery destinations, **248/1,218** public archive coverage. 380 archive sitemap URLs (246 unchanged commercial sitemap URLs, disjoint). Identify Agent excluded; no paid services or D1 changes. Cohort monitoring is prepared; Search Console reauthentication and a finalized comparison window are required for performance conclusions.

- **Search Console, December 11:** authorized read-only access restored. Four inspected new pages (FR and EN grill plates, FR table food warmers, and FR baking dish ref. 18) were reported as unknown to Google; no wider indexation conclusion. Performance covered Sep 30–Dec 9 (274 sitewide clicks, 9.44k impressions), before archive release measurement. Search Console's archive sitemap row was Success, last read Dec 4, with 20 discovered; the main sitemap row reported Couldn't fetch. Independent public checks returned HTTP 200 and parsed 380 archive entries / 246 main entries. No submissions or indexing requests made. Scheduled follow-up Dec 21 at 11:00 Paris time, for the first finalized comparison window if available.
