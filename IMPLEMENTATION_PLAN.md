# Implementation plan — SEO and conversion

**Project entry point:** [Project Brain](docs/project-brain/README.md). CC-CRO-01 execution and statuses live in [INTERNAL-ADS.md](docs/project-brain/features/INTERNAL-ADS.md); do not mirror them here.

**Current numbered execution queue:** [C-SEO-AUDIT permanent roadmap](docs/seo/C-SEO-AUDIT.md). Use its statuses and acceptance tests without rerunning the audit.

**Parallel infrastructure:** [SEO Opportunity Engine fixture pilot](docs/project-brain/features/SEO-OPPORTUNITY-ENGINE.md); this does not change numbered roadmap status.

## Interactive dating tools

- 🟡 [Bilingual hub and guided comparisons](docs/project-brain/execution-logs/2027-01-02-dating-tools-review.md) for 112 vessel families across six categories. Draft review in progress. Counters remain disabled.

## Post-audit: existing URL improvements

- 🟡 [Individual saucepans and graduated sets](docs/project-brain/COOK-NEXT-100-TRACKER.md#individual-saucepans-and-graduated-sets) on the existing archive hubs and four bilingual records. Pending review and release.

- 🟡 December 25: [Cousances 28 lid / 12 body evidence](docs/project-brain/execution-logs/2026-12-25-cousances-28-12-components.md) in both existing sold listing pages and maker guides. Exact candidate build and units passed; hosted browser checks and owner release approval pending.

- 🟡 December 25: [Nomar 20/29 photographic comparison](docs/project-brain/execution-logs/2026-12-25-nomar-inscriptions-20-29.md) in the existing French identification guide and reciprocal archive owners. Exact candidate build and units passed; hosted browser checks and owner release approval pending.

- 🟡 December 24 classic SEO: sold-reference archive navigation and legacy no-JS fallback prepared; see [execution log](docs/project-brain/execution-logs/2026-12-24-sold-reference-navigation.md). No publication until exact CI and owner approval.

[December 24 fondue component recognition](docs/project-brain/COOK-NEXT-100-TRACKER.md#december-24--p31p35--fondue-component-recognition) is in draft review. Production verification is pending.

- 🟡 [Cocotte mark positions](docs/project-brain/COOK-NEXT-100-TRACKER.md#cocotte-mark-positions) in the existing bilingual archive finder with a link from each Dating Guide. Pending review and release.

- 🟡 [Doufeu lid photographs](docs/project-brain/COOK-NEXT-100-TRACKER.md#doufeu-lid-photographs) on three existing bilingual listings, the model guide and the Cousances comparison. Pending review and release.

- 🟡 [Cousances 24](docs/project-brain/COOK-NEXT-100-TRACKER.md#cousances-24-rim-comparison) photo evidence on both product pairs, French size guide and English shop. Pending review and release.

- ⬜ Recheck both regular Cousances 24 listings before comparing marked sizes with recorded measurements.

- 🟡 Copper lining identification on the existing FR/EN guides. [Evidence and release gates](docs/project-brain/COOK-NEXT-100-TRACKER.md#copper-lining-evidence).

- Bring the cocotte archive comparison and the Le Creuset stock status to the opening of both dating guides. Add an archive route from both guide indexes and Le Creuset shop pages; only show appropriately documented, purchasable cocottes in the dating guide.
- Build the reusable Cousances Model 16 comparison on the existing English shop; connect both product pages to it. Connect the existing French 24 guide to both products and the shop without changing its factual evidence.
- Keep existing titles, URL structure, archive placement, and sitemap membership. No new standalone identification page and no change to analytics collection. Measure organic cohorts separately after release.

## Archive reference profiles

- Automijoteur marked 31: separate the former Nomar/Paul Bocuse label from maker attribution, retain both canonical references, and avoid implied stock matches; see the [release log](docs/project-brain/execution-logs/2026-12-17-automijoteur-attribution.md).

- ✅ Serving tray vs table support: three photographed archive-only examples on both existing language hubs; see the [December 17 release log](docs/project-brain/execution-logs/2026-12-17-serving-tray-or-warmer.md) for gates.

## Archive next release: specimen-to-comparison links

- Add evidence-bound contextual links on nine already-public specimens (18 FR/EN pages). The locale-specific destination is an existing comparison; the build omits the link if reviewed evidence, its source pin, or membership changes.
- No new canonical pages, photos, rights scope, stock claims, or sitemap routes in this release.
- Measure the four PR #150 category URLs separately from the specimen cohort. Treat publishing and sitemap membership as distinct from Google indexing and attributed commercial engagement.
- The next reusable comparison uses the approved graph and three existing fondue specimen photos: a lidded pot, a pouring spout, and a long-handled pot on a stand. It is rendered in the existing FR/EN archive section.
- Keep the existing baking, frying-pan, grill-plate, and saucepan search owners. A separate URL for those comparisons is not justified by the evidence currently available. No new fondue canonical is introduced either.
- Shop targets on the specimen pages use the existing inventory filter. Do not equate public InStock metadata with a reservation-aware feed. Archive-to-shop attribution is not yet isolated in the current reporting interface.


Living status of the SEO and conversion work for cookandcollect.eu, based on the Search Console
export of 30 Sep – 11 Nov 2026 (119 clicks, 3,533 impressions, CTR 3.4%, average position 12.2,
77 of 119 clicks on mobile). **Keep this file up to date** (see AGENTS.md).

Status keys: ✅ done (tested locally) · 🟡 done in code, waiting for external setup · ⬜ to do

Last updated: 2027-01-02

🟡 [La Mama museum specimen comparison](docs/project-brain/execution-logs/2026-12-23-la-mama-smithsonian-comparator.md): clarify overall dimensions and dating boundaries in the existing bilingual model field guide; candidate checks and owner release approval pending.

🟡 [Doufeu 22 documentary comparison](docs/project-brain/execution-logs/2026-12-22-doufeu-22-documentary-comparison.md) expands the existing archive comparator and links dated primary evidence from both dating guides; candidate CI and production verification pending.

🟡 [Fondue component choices](docs/project-brain/execution-logs/2026-12-22-fondue-component-choices.md) extend the existing archive and separate current set and vessel listings; candidate CI and production verification pending.

✅ [Cocotte number locations](docs/project-brain/execution-logs/2026-12-22-cocotte-number-locations.md) in the existing French and English makers guides.

✅ [Boxed fondue contents and archive comparison](docs/project-brain/execution-logs/2026-12-21-boxed-fondue.md) on the existing French and English product pages.

**Live acceptance:** owner confirmed on 2026-11-16 that both "Enquire to Purchase"
and "Make an Offer" work and their emails arrive. Website commit `5b345f1`,
backend commit `25f6fa5`. This enquiry rollout did not change identification
logic or prompts.

## Archive navigation and discoverability

| Status | Item | Where |
|---|---|---|
| 🟡 | FR/EN archive index with compact category cards; pilot category pages for cocottes and baking/serving dishes; stable specimen URLs and working old fragment links | Existing archive builder and relationship graph. Local preview only; production release not yet approved. |
| ⬜ | After release, compare query and page discovery in Search Console; expand other categories only where useful and distinct from existing guides | FR/EN archive cohorts |

## Ground rules

- Catalog only: no cart, checkout, payment or customer accounts.
- Keep working URLs, EN and FR, existing research and photos. Never redirect to the home page.
- Never invent prices, dates, specifications, attributions, ratings or reviews.
- Catawiki pieces must never look directly purchasable (`directSale: false` in `info.json`).
- Do not claim something works until it has been tested.

## P0 — Technical SEO, premium inventory, enquiry forms, conversion events

| Status | Item | Where |
|---|---|---|
| ✅ | Permanent product pages in English **and French** (`/{en,fr}/collection/<id>.html`), self-canonical, reciprocal hreflang + x-default | `build.js` (`renderCollectionPage`) |
| ✅ | Legacy `item.html?id=` (root, `en/`, `fr/`) → same-language permanent page in JS, UTM and hash kept, unknown ids still "not found" | `js/app.js` |
| ✅ | Server 301 for legacy URLs from `legacy-redirects.json` | Worker deployed and route active; live EN product redirect verified 2026-11-16 |
| ✅ | Mapping report of every Search Console product URL (60 URLs, all mapped, none removed) | `docs/seo/search-console-url-mapping.md` |
| ✅ | Home canonical `/`; `/en/index.html` canonicalised to `/` | `build.js` |
| ✅ | Sitemap: canonical indexable pages only, FR pages, shop pages and curated product pages (230 URLs) | `build.js` |
| ✅ | JSON-LD: Product/Offer (real price, sku, seller, `SoldOut` when sold, no reviews), BreadcrumbList, Organization, WebSite | `build.js` |
| ✅ | `directSale` flag separates premium inventory from Catawiki pieces | `build.js`, `info.json` |
| ✅ | "Enquire to Purchase" / "Make an Offer" on available direct-sale pieces only; WhatsApp fallback | `build.js`, `js/enquiry.js`, `css/style.css` |
| ✅ | Enquiry / offer form (EN/FR, validation, honeypot, Turnstile, idempotent retry, clear errors) posting to `POST /enquiry` | Both flows confirmed live by owner 2026-11-16; EN/FR behaviour covered locally, live test languages not recorded |
| ✅ | Owner email notification via Cloudflare Email Routing | Owner received both purchase enquiry and offer emails 2026-11-16 |
| ✅ | Cookieless first-party events (`view_item`, `select_item`, begin/submit enquiry and offer) with source attribution (google, guide, category, pinterest, UTM…) | Real events read back from live D1 on 2026-11-18 (all six event types, sources google/direct/other/guide/category) |
| ✅ | Owner events report: `npm run report:events [-- --days 30 --json]` calls `GET /events/summary` | `scripts/events-report.js`, `tests/events-report.test.js`; live run needs `EVENTS_ADMIN_KEY` |
| ✅ | Curated selection pieces (Available/Sold) get permanent EN/FR product pages with documented details, Product JSON-LD (brand, `additionalProperty`), per-photo alt text, purchase actions | `build.js` (`curatedItemFrom`), `manifest.items` with `curated: true` so the enquiry Worker accepts them unchanged |
| ✅ | Curated landing cards: "View details", "Enquire to Purchase", "Make an Offer" deep links (`#enquire` / `#offer` open the form); `select_item` tracked with list `curated` | `js/selection.js`, `js/enquiry.js`, `js/track.js` |
| ✅ | `directSale: false` pieces: no Offer JSON-LD, no price, "Not for sale here" badge, no shop breadcrumb, excluded from home grid, identify sidebar, archive "available now" | `build.js`, `build-archive.js`, `tests/seo.test.js` (no such items today) |
| ✅ | Privacy page: statistics and enquiry data handling | `i18n.js`, `templates/privacy.html` |

## P1 — Categories, guides → products, homepage, product metadata

| Status | Item | Where |
|---|---|---|
| ✅ | Shop pages EN/FR: Vintage Le Creuset, Cousances, Designer cookware (Loewy, Enzo Mari) — built only with ≥ `MIN_SHOP_ITEMS` pieces | `build.js` (`SHOP_CATEGORIES`), `i18n.js` `shop*` |
| ⬜ | Shop pages for French copper and champagne buckets/barware — wait until enough available pieces (now 1 and 0) | `SHOP_CATEGORIES` |
| ✅ | Guides show up to 4 matching available pieces, or a collection link (never unrelated items) | `build-guides.js` (`GUIDE_SHOP`) |
| ✅ | In-text guide links (EN+FR) to the 8 curated pieces the guides study (Veuve Clicquot, Jean Couzon, Dehillerin, Lecellier, 2 Limoges Castel, Longwy, Dior); test checks every guide → collection link resolves | `i18n.js`, `tests/seo.test.js` |
| ✅ | H1 audit: Le Creuset shop H1 differentiated from the guide H1 ("…Cast Iron for Sale"); no other duplicate indexable title/H1 | `i18n.js` |
| ✅ | Curated pieces stay off the home grid (owner decision 2026-11-18); FR curated breadcrumb reads "Notre sélection" | `build.js` `isHomeGridItem`, `i18n.js` `curatedBreadcrumb` |
| ✅ | Homepage title, meta description, H1 | `i18n.js`, `templates/home.html` |
| ✅ | Product breadcrumbs point to the shop category; related available pieces; sold note | `build.js` |
| ✅ | Item text language declared: `info.json` `"language": "fr"` (default `en`) sets the `lang` attribute of untranslated title/description on both locales (no item needs it now) | `build.js`, `tests/seo.test.js` |
| ✅ | French title + description for all 82 shop items (`info.json` `fr`), faithful to the English text (numbers, marks, line structure checked automatically). Fontignac cocotte: owner's French kept as `fr`, English translation is now the main text | `items/<id>/info.json` |
| ⬜ | Owner proofreading of the 82 French item translations | `items/<id>/info.json` |
| ✅ | Build lists items without a French translation (warning only); archive "available now" cards use French titles and link to `fr/collection/` directly | `build.js`, `build-archive.js` |
| ✅ | `le-creuset-cocotte-ovale-vintage-fonte-maille-oran`: French title over an English description renamed to English ("Vintage Le Creuset Oval Cocotte – Enameled Cast Iron – Iconic Orange"); URL unchanged | `items/<id>/info.json` |
| ⬜ | Add French title/description (or a language choice) to the add-item issue form, so new items arrive translated | `.github/ISSUE_TEMPLATE/add-item.yml`, `.github/scripts/add-item.js` |
| ⬜ | More descriptive image alt text per photo for shop items (curated pieces done via `imageAlts`; shop items need owner-provided descriptions) | `build.js`, `info.json` |

## P2 — Content and performance

| Status | Item | Notes |
|---|---|---|
| ⬜ | Cousances content: history, markings, Doufeu, sizes, "Made in France" marks, value | Improve the cast-iron makers guide first; only verified facts and own catalog photos |
| ⬜ | Designer cookware pages: La Mama (Enzo Mari), Raymond Loewy Coquelle | Product-specific titles; keep researched claims |
| ⬜ | Responsive images: grid cards and gallery thumbnails load full photos (~215 KB average, 1280×1600; 5 files > 500 KB). Cousances FR/EN pilot: generated WebP + `srcset`, pending release verification; other grids and galleries unchanged | Main image already eager + `fetchpriority="high"` with width/height; thumbnails lazy |
| ⬜ | Google Merchant `shippingDetails` / return policy | Only once real terms are decided; never invent |
| ✅ | Stale `collection/` page detection: build warns about pages with no published item (report only, never deletes); none today | `build.js` |
| ⬜ | Decide redirect/removal for any stale page the build reports | Check Search Console traffic first |

## Rollout and remaining acceptance

- ✅ Cloudflare Email Routing delivers to vintagetreasurecontact@gmail.com.
- ✅ D1 backup taken at `~/perso/backups/identify-agent-db-2026-11-16.sql`,
  then migration `0012_enquiries.sql` applied and Worker deployed.
- ✅ Website pushed/deployed. Live product pages load the enquiry and tracking
  scripts with `https://api.cookandcollect.eu`; the enquiry widget has a
  configured Turnstile site key. Legacy HTTP 301 is active.
- ✅ Owner tested both purchase enquiry and offer; emails received.
- ✅ Real conversion events confirmed in live D1 (2026-11-18).
- ⬜ Record language-specific EN and FR live acceptance if both languages were
  not included in the owner's test.

The identification chat is also published, but its real-Gemini quality
acceptance remains separate. It is not required for enquiries and this rollout
did not modify its logic or prompts.

## Tests

- `npm test`: build + 46 unit tests + 118 Playwright tests (desktop and mobile) — passing on 2026-11-18.
- identify-agent: 500 tests passing, typecheck clean.
- Key files: `tests/seo.test.js`, `tests/e2e/shop.spec.js`, `tests/e2e/site.spec.js`.

## Search Console checks after deploy

- Legacy `item.html?id=` URLs reported as redirects; their targets indexed.
- French product pages and shop pages indexed; sitemap resubmitted and read without errors.
- Product snippets kept; sold items shown as out of stock.
- The 13 curated product pages (`/{en,fr}/collection/<curated id>.html`) discovered and indexed via the sitemap.
- Google-selected canonical for the home page is `/`.
- Positions/CTR for "cousances", "doufeu cousances", "le creuset enzo mari", "le creuset fondue set vintage".

## Archive specimen commercial relevance

- Local candidate. Two promoted specimens with a documented copper-colour observation keep their neutral catalogue link and omit the related shop cards in EN and FR. The scoped configuration uses the reviewed specimen IDs.
- The standard build and 68 archive tests passed. Only the four target archive HTML files changed in the before/after archive comparison. Both sitemaps and the reflective-interior control were byte-identical. Release remains pending.

The [CC-N100 archive activation tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md) records the separate evidence-backed extension and unpublished-lot input gates.

CC-N100-045 adds a bilingual saucepan footprint check to the existing archive hub. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md) for the photo evidence and release boundary.

CC-N100-059 projects photographed decoration and underside evidence on the existing bilingual archive hubs. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

CC-N100-046 gives the existing frying-pan archive group a bilingual canonical, with a reviewed gallery comparison and legacy hub links. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

CC-N100-051/054 adds scoped Piper inscription evidence to the existing Champagne archive owner. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

CC-N100-048/050 groups six released fondue support photos within the existing archive owner. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

CC-N100-055–057 adds a documented outside-and-inside handle comparison within the existing FR and EN copper guides. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

CC-N100-041/042 adds two groups for recess and basin photographs within the existing bilingual baking and serving archive owner. See the [permanent tracker](docs/project-brain/COOK-NEXT-100-TRACKER.md).

- **2026-12-17, CC-N100-086:** [Archive alternative-enquiry pilot](docs/project-brain/execution-logs/2026-12-17-archive-alternative-enquiries.md): four strictly pinned references in FR and EN, no purchase or stock claims. Exact CI and post-deploy verification required; no account, stock, archive assets or feed changes.


## CC-HIST-ENAMEL-01 — documentary process and observed finish

- 🟡 Draft candidate: exact FR2718754A1 title-leaf/claim evidence adds a practical three-surface comparison to the existing cocotte colour owner and two archive-only reciprocal links. [Execution log](docs/project-brain/execution-logs/2026-12-23-enamel-process-context.md). Pending PR CI, Pages deployment and origin verification; no new canonical or NEXT-60 count change.
