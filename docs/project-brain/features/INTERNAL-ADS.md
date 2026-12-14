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
| 11 Dismissal | TODO | 09–10 | Session-only preference, storage failure tolerated | — |
| 12 Inventory regressions | TODO | 03, 08–10 | Verify curated, sold, reserved, unavailable, stale and zero-stock paths | — |
| 13 Analytics | TODO | 06–11, approved collection | Impressions, clicks, dismissals, visits, confirmed enquiries/offers distinctly measured without PII | — |
| 14 UX/SEO checks | TODO | 07–12 | 320–430px, tablet, desktop; accessibility, performance and SEO before/after | — |
| 15 Preview and release | BLOCKED | 07–14, verified reservation source and release approval | FR/EN preview/screenshots; exact CI and live verification before LIVE | Live cards require a verified reservation-aware read source. Preview work remains actionable. |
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
`build.js` reads `items/<id>/info.json`, regular photos and `selection/<id>/info.json`. Its manifest excludes hidden entries, has regular `sold` and `directSale` flags, localization, category, price and cover; curated rows can be present in both arrays. Regular scan does not emit a reservation signal. Check existing `scripts/pseo/archive-release/commerce.cjs`, which also distinguishes current reservations from the published snapshot. GitHub Pages builds through deploy.yml and manage-items.yml. Do not read private orders. Do not infer listing age from model age, dates in copy, or file mtime. Product placements stay off if verified reservation-aware confirmation or matched canonical listing data is absent. This dependency does not block Steps 06–11 in preview.

## Foundation verification

`node --test tests/internal-ads.test.js`: 10/10 passed. Replay of the public Dec 14 manifest (95 items incl. 13 curated; 13 selection entries) with **synthetic** positive reservation status: 40 eligible after all filters, 0 curated, 3 example guide picks. Without a trusted status snapshot: 0. This is a contract test, not a live reservation check or proof of sellable stock. No full build or browser tests: no production entry point touched.

Snapshot contract: read-only trusted caller provides `{ checkedAt, reservationAware: true, records: [{ id, availability, addedAt? }] }` in milliseconds; only explicit available, non-duplicate statuses within five minutes and at/before evaluation time qualify. This flag is a contract, not authentication: the adapter must verify the source and reject arbitrary client assertions. No source adapter or age feed is enabled. Reuse trusted manifest category and explicit maker/model when provided; narrowly match standard maker terms for placement only. Ephemeral visit seed, no tracking, no cookies. Relevance precedes a bounded age weighting (up to 2×); do not infer missing age. Future runtime should fail closed on missing/current inventory and never cache a recommendation past snapshot expiry.

Branch: `feature/cc-cro-01-foundation`. This feature plan and the source/test share a commit on that branch. No PR, merge or deployment. Then proceeded to steps 06–10 below.

## FR/EN preview, steps 06–10

`scripts/commerce/dating-guide-ads-preview.cjs` composes the existing guides in temporary output, never in the site build. `internal-ads-view.cjs` renders all layouts with one eligibility engine; `css/internal-ads.css` and `js/internal-ads.js` are feature-local. The regular shop is the static destination, not a category that might mix premium stock. Existing global premium navigation remains independent; old guide promo CTA and unverified end-grid are replaced only in the isolated preview.

17/17 targeted tests passed (10 engine + 7 preview). Both actual production guide snapshots render in populated simulation and zero-stock modes. The title, canonical, hreflang, existing structured data, H1, introduction, and all eight section anchors are unchanged. Sample shows two contextual sections plus mobile/desktop alternatives; zero-stock renders no ad cards, sticky controls or empty placeholders. Preview adds noindex/nofollow and disables analytics; source pages and sitemap untouched. Threshold logic was unit-tested at 320–430px, tablet and desktop widths; no browser/device performance or visual claims yet. Dismissal is in-page only pending step 11. No PR, deployment, tracking or live reservation feed.

Reproduce with Node: `node scripts/commerce/dating-guide-ads-preview.cjs INPUT_DIR PUBLIC_MANIFEST /tmp/cc-cro-preview sample` (or `empty`); input contains both existing locale guide paths. Demo stock is explicit and must never be treated as real. Start 11 (session persistence), continue 12 (fixture regression), and treat 13 production event collection separately under existing approvals.
