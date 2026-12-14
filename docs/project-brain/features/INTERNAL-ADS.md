# CC-CRO-01 — Internal advertising
One reusable regular-catalogue recommendation engine for editorial/archive/PSEO pages. Pilot on the existing FR/EN Le Creuset Dating Guides. Keep all URLs, metadata and editorial contents; use real photo, price and product route. Old-stock preference applies only within equal relevance. Zero eligible products means no product placement.

The table is the authoritative execution tracker for this feature. TODO items have no implementation, test, PR or deployment evidence. LIVE requires end-to-end production verification.

| Step | Status | Depends on | Deliverable and acceptance | Actual, evidence and next |
|---|---|---|---|---|
| 01 Persistent plan | DONE | Existing repo docs | Link existing plans; reflect all numbered steps without duplicating audit | Project Brain indexed from AGENTS and Implementation Plan. Next 02. |
| 02 Inventory source | DONE | 01 | Identify source, regular vs premium, publication and reservation semantics | Build scans `items/` and `selection/`, emits ignored `manifest.json`; regular items share `items[]` with curated rows. Explicitly deny both `curated` and every ID in `selection[]`. See notes below. Next 03. |
| 03 Eligibility | DONE | 02 | Strict, reusable positive gate; unknown/expired → no placement | Guard implemented in `scripts/commerce/internal-ads.cjs`; Tested against curated overlaps, stale reservations and no-stock. Next 04. |
| 04 Context | DONE | 03 | Reuse category and match evidence-backed maker/model/section; no unrelated fallback | Exact category and maker constraints; explicit model boosts rank without asserting model identity from free text. Tested wrong-maker/category and model precedence. Next 05. |
| 05 Selection/rotation | DONE | 03–04 | Rotate with a per-visit seed; weight verified age only within equal relevance | Deterministic weighted sampling within tied relevance; tested 600 seeded visits: both eligible products selected, old inventory preferred, stable on input reorder. Next 06. |
| 06 Visual components | DONE | 05 | Reusable compact cards/banners, existing site styling, no external scripts | Shared FR/EN card/placement renderer, CSS and first-party JS, scoped to preview. Next 07. |
| 07 Opening CTA | DONE | 06 | Clear regular-shop link early in FR/EN; preserve intro and metadata | Prominent regular-shop CTA replaces the top shop link; archive comparison remains beside it. Next 08. |
| 08 Contextual cards | DONE | 06 | Real relevant cards between editorial sections, no empty placements | Two inline slots near shape and lid sections; old end-grid removed from this preview so it cannot bypass eligibility. Next 09. |
| 09 Mobile sticky | DONE | 06 | Dismissible compact placement after ~25% scroll; no navigation obstruction | Compact dismissible mobile placement at 25% of article scroll; suppress near inline placement, focus obstruction and article end. Next 10. |
| 10 Desktop sidebar | DONE | 06 | Opt-in by viewport width, dismissible, no layout overlap | Dismissible sticky rail at ≥1320px and ≥560px height; tablet inline only. Next 11. |
| 11 Dismissal | DONE | 09–10 | Session-only preference, storage failure tolerated | Same-tab FR/EN sessionStorage dismissal; JS memory fallback if unavailable. Mobile Escape and desktop click persist across reload. Next 12. |
| 12 Inventory regressions | DONE | 03, 08–10 | Verify curated, sold, reserved, unavailable, stale and zero-stock paths | Explicit Available/Sold from current manifest; curated overlap, conflicting flags, duplicate, stale and empty preview rejected. Next 13. |
| 13 Analytics | REVIEW | 06–11, approved collection | Impressions, clicks, dismissals, visits, confirmed enquiries/offers distinctly measured without PII | Isolated, tested event contract only; no live instrumentation or events. Approved source/transport integration pending. Continue 14. |
| 14 UX/SEO checks | REVIEW | 07–12 | 320–430px, tablet, desktop; accessibility, performance and SEO before/after | 10 Chromium viewport cases passed with real photos; metadata and editorial sections unchanged. Lab/field performance cannot be inferred. Continue 15. |
| 15 Preview and release | LIVE | 07–14, current catalogue integration and release approval | FR/EN preview/screenshots; exact CI and live verification before LIVE | [PR #165](https://github.com/antibes-apart/vintage/pull/165) published and verified on both live guides. See production evidence below. Next 16 in private. |
| 16 Shared PSEO templates | TODO | 15 | Default reusable support; no per-URL widget implementation | — |
| 17 Promotion configs | TODO | 16 | Shared controls per family, category, maker and model | — |
| 18 Cousances rollout | TODO | 16–17 | Contextual placements on eligible existing pages | — |
| 19 Category rollout | TODO | 16–17 | Validate copper, fondue and champagne configuration independently | — |
| 20 Archive rollout | TODO | 16–17 | Eligible specimen/collection contexts distinctly labelled; no historical stock claims | — |
| 21 Reporting | TODO | 13 | Useful denominator and first-party commercial event report | — |
| 22 Age configuration | TODO | 05, verified listing-age source | Bounded age preference and tests; no age guesses | — |
| 23 Improve matching | TODO | 16–20 | Evidence-backed profiles and no unrelated product fallback | — |
| 24 Placement tests | TODO | 15,21 | Test one format/CTA change at a time; measurable, no SEO regression | — |
| 25 Optimize | TODO | 21,24, sufficient data | Use verified conversions; document findings, uncertainty and next iteration | — |

## Source and release dependency
`build.js` reads `items/<id>/info.json`, regular photos and `selection/<id>/info.json`. Its manifest excludes hidden entries, has regular `sold` and `directSale` flags, localization, category, price and cover; curated rows can be present in both arrays. Per owner clarification, regular inventory uses only Available and Sold. A successful current catalogue fetch supplies status; no reservation feed is required. Any malformed/contradictory status must never override a sold/not-for-sale exclusion. GitHub Pages builds through deploy.yml and manage-items.yml. Do not read private orders. Do not infer listing age from model age, dates in copy, or file mtime. Product placements stay off if a fresh catalogue verification or matched canonical listing data is absent. This dependency does not block Steps 06–11 in preview.

## Foundation verification

`node --test tests/internal-ads.test.js`: 10/10 passed. Replay of the public Dec 14 manifest (95 items incl. 13 curated; 13 selection entries) with **synthetic** positive status in the earlier foundation test: 40 eligible after all filters, 0 curated, 3 example guide picks. Without a trusted status snapshot: 0. This was a contract test, not a claim about stock outside Cook & Collect. No full build or browser tests: no production entry point touched.

Snapshot contract (updated in steps 11–15): derive from a freshly fetched/revalidated published manifest via `publishedStockSnapshot(manifest, checkedAt)`; only explicit available, non-duplicate statuses within five minutes and at/before evaluation time qualify. `checkedAt` represents the verified catalogue response, not an expired cache stamped at render. Production fetch exists in the candidate only; the site and inventory age feed remain unchanged. Reuse trusted manifest category and explicit maker/model when provided; narrowly match standard maker terms for placement only. Ephemeral visit seed, no tracking, no cookies. Relevance precedes a bounded age weighting (up to 2×); do not infer missing age. Future runtime should fail closed on missing/current inventory and never cache a recommendation past snapshot expiry.

Branch: `feature/cc-cro-01-foundation`. This feature plan and the source/test share a commit on that branch. No PR, merge or deployment. Then proceeded to steps 06–10 below.

## FR/EN preview, steps 06–10

`scripts/commerce/dating-guide-ads-preview.cjs` composes the existing guides in temporary output, never in the site build. `internal-ads-view.cjs` renders all layouts with one eligibility engine; `css/internal-ads.css` and `js/internal-ads.js` are feature-local. The regular shop is the static destination, not a category that might mix premium stock. Existing global premium navigation remains independent; old guide promo CTA and unverified end-grid are replaced only in the isolated preview.

17/17 targeted tests passed (10 engine + 7 preview). Both actual production guide snapshots render in populated simulation and zero-stock modes. The title, canonical, hreflang, existing structured data, H1, introduction, and all eight section anchors are unchanged. Sample shows two contextual sections plus mobile/desktop alternatives; zero-stock renders no ad cards, sticky controls or empty placeholders. Preview adds noindex/nofollow and disables analytics; source pages and sitemap untouched. Threshold logic was unit-tested at 320–430px, tablet and desktop widths; no browser/device performance or visual claims yet. Dismissal is in-page only pending step 11. No PR, deployment, tracking or live reservation feed.

Reproduce with Node: `node scripts/commerce/dating-guide-ads-preview.cjs INPUT_DIR PUBLIC_MANIFEST /tmp/cc-cro-preview sample` (or `empty`); input contains both existing locale guide paths. Older previews used simulated status; the current preview uses a captured public catalogue and labels it as a preview. Do not treat screenshots as current availability.

## Steps 11–15 verification

Owner clarified there is no separate reservation status: Available is not reserved; only Available/Sold control stock. This supersedes the earlier requirement to obtain a separate reservation feed. Use fresh public catalogue state, no Curated Selection, no inferred status. Site build and/or reader must use the current manifest after normal inventory deploys, discard stale results, and fall back to the regular-shop CTA without product ads.

23 targeted unit/contract tests passed. Chromium 156: FR and EN at 320, 390, 430, 768 and 1440 px, 10/10 cases. Verified overlay threshold, contact-button clearance, focus recovery, dismissal after reload, zero stock, live source photos in enabled placements, neither horizontal overflow nor unexpected markup/metadata differences. Captured 10 screenshots. Desktop/mobile screenshots include real catalogue data at capture time. No Safari, field Core Web Vitals or end-to-end funnel test. Preview CSS and JS remain lightweight; field performance still needs the released population.

Analytics fixture only: viewability threshold, deduplication, separate journeys, confirmed submissions only, no PII, no network. No production transport, monitoring, cookies or new data collection authorized or activated.

The release candidate below completes this private integration step. No production approval inferred.

## Release candidate — 14 December, 11:00 Paris slot

`build-guides.js` mounts the shared component only on existing FR/EN Dating Guides. The existing site build creates a compact allowlisted `internal-ads-catalogue.json` from the generated public manifest, not a second inventory system. The first-party deferred bundle revalidates the same-origin catalogue, clears expired/unreachable results, and retains the regular shop CTA without script or stock. No new event wiring, tracking or changes to sitemap, archive or curated pages. No product cards are baked into HTML. Normal sold publication is reflected on new requests; active tabs revalidate at four-minute intervals when visible. Missing age data is not guessed.

Scoped real guide build with existing templates/sources: 26 HTML outputs, 24 byte-identical; only Dating Guide FR/EN differ. Both retain title, canonical, hreflang, existing structured data, intro, step anchors and existing analytics script. Rollback `CC_CRO_DATING_GUIDE=0` produced all 26 original hashes and removed generated pilot data/bundle. 28 targeted Node checks passed (26 feature + 2 existing dating route checks); release-browser script 14/14 Chromium checks across FR/EN current, sold, curated, stale, offline, zero, no-JS. Additional assets for current inventory total ~10.6 kB gzipped before lazy images. No claim about field Core Web Vitals. Full repository GitHub checks and production approval are still pending. Follow existing PR/Pages flow and confirm real catalogue endpoints, both pages and regular-only recommendations live before recording LIVE.

## Design revision — 14 December, 11:06 Paris

Owner sent three visual references. Supersedes the previous candidate and its release watch. Show one current photographed piece just below the guide title, keep the guide's original editorial photos and intro, animate nothing, and use quiet warm-toned blocks with at most two available examples between chapters. Photo cards include real price, short link and current catalogue status; no inline repeat of a piece already shown above. The mobile banner remains compact, dismissible and clear of contact controls; desktop rail shows up to two photo-led entries where there is room. All rendering uses the same regular-catalogue selection; mockup products and Etsy imagery were not copied. A Le Creuset lid on an otherwise unattributed object is not used to recommend its body as Le Creuset.

Verification: 28 feature tests and 2 built-guide route tests passed; built candidate passed 14 Chromium fresh/sold/curated/stale/offline/empty/no-script scenarios. Ten visual viewport checks passed for FR/EN at 320, 390, 430, 768 and 1440 px, and eight screenshots with actual catalogue images were captured. First photo starts within the first screen at the tested phone sizes. Scoped generated output remains only the two Dating Guides. No production authorization or deployment; revised full CI is pending. Next: verify exact revised candidate's GitHub checks; then request approval for production.

## Production confirmation — 14 December

14 December 2026: owner approved PR #165 for the two Dating Guides only. Exact PR test/build-preview run 49266478554; squash main 79485f088e8d53366b057e883db199ebfd537e1c; exact Pages 49269014069 passed. Both FR and EN routes returned 200, canonical and reciprocal alternates unchanged; the cloud browser rendered the lead photograph and two contextual card groups in both languages. The public feed had 40 regular listings, 0 sold or curated after joining the current manifest; main/archive sitemap counts remain 246/384. No new analytics or stock changes. User informed.

[French guide](https://cookandcollect.eu/fr/guides/le-creuset-dating-guide.html) · [English guide](https://cookandcollect.eu/en/guides/le-creuset-dating-guide.html) · [Pages run](https://github.com/antibes-apart/vintage/actions/runs/49269014069). The production checkpoint is saved in the next work branch without triggering a standalone docs-only deployments. Do not treat this pilot approval as permission for another release.
