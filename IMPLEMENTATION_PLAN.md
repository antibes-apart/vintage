# Implementation plan — SEO and conversion

> **Current execution:** use the [fixed 60-step master plan](docs/seo/MASTER_EXECUTION_PLAN.md) and [GitHub execution tracker](docs/seo/EXECUTION_TRACKER.md). New batches start on owner command. Prior hourly workflow and the checkpoints below are historical context, not the execution queue.

## Active Growth Plan — archive-driven programmatic SEO (10 December 2026)

This section supersedes earlier SEO priorities where they conflict. Allocation remains **70% programmatic / 15% existing SEO and conversion / 15% international**. Success is qualified traffic, relevant direct enquiries and sales, not the number of pages generated.

**Private foundation:** 1,218 catalogued Catawiki lots, 1,198 original descriptions and 22,358 gallery references (21,602 distinct image hashes). Those are lot records, not deduplicated physical specimens. The [archive profile and opportunity matrix](docs/seo/archive-opportunity-matrix.md) records 17 attribute dimensions, 19 types and 28 candidate family calculations. Counts are evidence leads, not verified dates, market volumes or permission to publish photos.

**Implemented in Cloud preview:** A read-only archive adapter ran on the real dataset through the existing shared generator's extension hooks (merged PR [#133](https://github.com/antibes-apart/vintage/pull/133)). Strict taxonomy resolved 533 rows into 23 brand × type intents; 685 remain outside this precision-first pass. 15 were assigned this pass to existing guide owners, five require more evidence and three noindex validation pages rendered (Le Creuset kettle, Le Creuset plate and Staub baking dish). Those three are integration proofs, not approved landing pages. Nine Node tests and the projection checks passed; the two existing approved guide outputs remained byte-identical. No site or production data changed.

### Implementation checkpoint: independent Instant review and first card prototype

- **Order:** launch existing Cousances FR/EN/NL improvements first. Use one concrete buyer decision (find the mark, distinguish type, compare the documented measurement axis), verified destination and relevant shop alternatives. Champagne reuses the same card component as the second context, consolidating rather than repeating existing galleries. No production authorization is implied by Instant's advice.
- **Tested privately:** 13 placements / 9 objects across five live owner routes (Cousances 7, Champagne 6), mobile-oriented grid. Three archive badges and ten listings with "check availability"; without a verified current reservation-aware feed, no positive stock assertion. Two targeted tests passed, including available/reserved/sold transitions, stale fallback and archive never becoming stock. Use existing site assets only; no Catawiki media release. General FR and EN maker guides and NL Doufeu own this preview. The specific FR 24 route could not be independently reconfirmed and is not linked in this prototype.
- **Size 26:** one Cook & Collect listing was corroborated: its [lid underside](https://cookandcollect.eu/items/le-creuset-26-cast-iron-dutch-oven-cream-ivory-mad/6.jpg) and [base underside](https://cookandcollect.eu/items/le-creuset-26-cast-iron-dutch-oven-cream-ivory-mad/8.jpg) show 26. The [opening](https://cookandcollect.eu/items/le-creuset-26-cast-iron-dutch-oven-cream-ivory-mad/9.jpg) and body-height photos document different axes; the listing reports 26 cm diameter. No exact lid-seat measurement, capacity, compatibility or dating conclusion. Advance evidence-backed private comparison; don't add a canonical until it offers a distinct buyer answer beyond the existing product and size/dating guides.
- **Next release check:** add the route-specific buyer decision aid to the existing shared template in isolated preview, check links and responsive/keyboard behavior, preserve existing card parity. Prepare Cousances separately before champagne repetition. No main push, deployment or write to live data.

### 17:00 Paris — tested owner-route checkpoint

Integrated the shared Cousances decision aid into three isolated snapshots of current FR/EN makers guides and NL Doufeu. Six placements: FR adds one round saucepan counter-example without duplicating its two oval examples; EN adds two archive examples and a Doufeu listing; NL replaces its plain list with two cards, preserving shipping information. FR's archive link explicitly points to the independently verified English archive. Two listing destinations confirmed on main. Nine Chromium viewport/keyboard checks passed (320/390/1280 px for each locale, existing CSS and outbound network blocked); the three canonicals and hreflang sets are unchanged, the previews are noindex and none claim current stock. This is a private integration preview, not production template code or a claim that every external image loaded.

This refinement is a component proof, **not the programmatic SEO strategy**. Next full work block: extend the reusable engine with a genuine normalized model × type/mark family (start La Mama, Coquelle, Doufeu, Automijoteur or size 26 where actual distinct buyer intent is shown). Verify one useful route against existing owner coverage and show that a new evidence record updates a rendered preview without a code edit. Treat final source-port of Cousances as a scoped release chore; no further general audit or visual polish at the expense of the 70% archive-driven priority. No main push, deployment or write to live data.

### Independent Instant review 02 — first actual programmatic family

**Decision: model × marking**, with the vessel and surface (lid, base, body) retained in evidence, not inferred from a number. The archive profile found **25 candidate keys, 17 supported by at least two listing leads**, not 17 verified pages or measured queries. This family is narrower than maker × type × numeric mark (84 keys), does not need dimensions for every page, and avoids the ambiguity of assigning a champagne house as maker. Existing edits remain secondary.

- Starting themes are La Mama, Coquelle, Doufeu, Nomar Automijoteur and Futura. These are hypotheses; real candidate intents must have a normalized key, useful sourced answer and no conflict with the current routes. Prioritize La Mama and Coquelle for triage where backing differs; cross-check Doufeu against current guide and Cousances 24 owners. No keyword-level demand claimed; Cousances/Doufeu and Nomar Search Console clusters justify research, not publishing all mark combinations.
- **Next engineering deliverable, not an article:** one shared identification template and deterministic route manifest from reviewed data. Generate an isolated noindex cohort without hardcoding per-page routes. Test an added source-linked row on an existing qualifying key (only affected page changes), qualifying a fresh key (route appears), and removal/invalidation (candidate withdrawn or noindexed; no change to any live URL). Also check deterministic rebuild hashes, canonical/internal links and exclusion from preview sitemap.
- One physical example can be useful with strong evidence; two listing leads are not a release rule. No indexation of seller-only tags, near duplicates, implausible attribution or unlicensed photos. Keep secondary details optional; omit them rather than block useful eligible pages. Public release still separate.

### Implemented preview — model × mark

The read-only archive scan now exports all 25 model × mark candidates as aggregate data only. The shared engine renders **two data-driven noindex pages** using independently checked first-party observations: [Coquelle 45](https://cookandcollect.eu/items/rare-vintage-le-creuset-raymond-loewy-coquelle-n45/4.jpg), raised between ribs of the vessel base, and [La Mama 29](https://cookandcollect.eu/items/vintage-le-creuset-la-mama-dish-by-enzo-mari-size-/9.jpg), in a circular mark on the shallow oval dish base. The other 23 remain seller leads; the existing size 25 owner is protected. No inference of centimeters, age, fit, capacity, or current stock. No Catawiki images or text were exported.

Preview gates and 11 targeted tests passed, including six existing guide parity tests. With no change to the template or a route list, a new observation changes only its own preview, a newly qualifying key gets a new route and a revoked key disappears from private output. Deterministic output; independent archive-vs-product link labels, no public sitemap or live writes. Keep synthetic test cases separate from the real cohort.

Next priority is not another bespoke page: verify exact intent/owner coverage and rights for these two candidates, then add a second independently supported observation or new key **only as data** (next promising Doufeu/Automijoteur/Futura lead if non-overlapping). Compare both pages' distinct usefulness to existing collection/guide routes. Prepare a scoped approval only if actual topic support and differentiation justify publication. Continue from this checkpoint without repeating the 1,218-lot audit.

### Model × mark — live demand/owner check and real-data update

Search Console, Web, 30 Sep–8 Dec 2026: a combined query regex for Coquelle+45, La Mama+29, either order, and Automijoteur returned no data. This reports visible site queries only; not proof of no market demand. Sampled public results lean toward individual listings/auctions. Coquelle 45 has a live product owner and only one verified specimen in this pipeline: keep the separate candidate private.

La Mama 29 has an actual potential buyer distinction beyond its product page. Its shallow dish has 29 cast into the base; a related grey lidded Enzo Mari-attributed piece has photographed 29 marks on the base and underside of the lid. Kept the grey piece comparison-only, not a confirmed La Mama attribution or fit proof. Added that observation as data and regenerated: only La Mama 29 changed. Coquelle 45 stayed byte-identical; comparison-only evidence cannot create a route. 13 targeted tests passed, with no production writes or sitemap additions.

Next: keep both previews noindex. If need a better first release opportunity, scope an evidence-led **Le Creuset 26** buyer-intent comparison (existing observed query signal) and compare product/guide ownership before nominating it. An alternative is a Nomar distinguishing buyer question with directly verified public evidence; do not infer demand for Automijoteur from Nomar overall. Never stall the data pipeline on unproved demand for a single mark.

### 18:00 Paris — Le Creuset 26, first demand-linked preview

Search Console Web, 30 Sep–8 Dec 2026: **20 visible query rows, 60 site impressions, 0 clicks, average position 21.8** for Le Creuset + standalone 26 in either order. The current EN product URL had 34 impressions; its legacy URL had 25; the FR product URL had 2. Page-level and site-level counts can differ. The two Dutch-oven query orderings had 9 and 4 impressions; “le creuset size 26” had 5 and “le creuset number 26” had 4. These are observed site impressions, not market volume or an estimate of potential traffic.

One new round-cocotte preview was generated by adding two first-party observations to the existing model × mark data, **with no change to the generator, template or route list**: the same piece carries 26 on its base and lid. The product reports 26 cm diameter; this is not a measured lid seat, and the page offers instructions for checking a replacement lid without promising fit. Both earlier previews remained byte-identical; 15 targeted tests passed. Three candidate pages in this family are private; nothing deployed or added to the sitemap.

**Decision:** Existing product URL owns transactional intent. Keep the candidate private, do not release an overlapping guide based on the broad query count. Preserve the data for a shared identification comparison. Next: move beyond Le Creuset, using independently backed Nomar/Fontignac subtype, or a copper form/mark with a distinct buyer question, rather than auditing 26 again. Record the next cohort candidate and validate its route against existing owners.

**Next execution queue and stop conditions**

1. Align the full normalized data with Identify Agent and verified site evidence. Build minimal sources/roles/links projection from the existing contracts, and keep seller language original but private. Retain the broader analyst taxonomy and improve ambiguity resolution in priority cohorts, not all lots at once.
2. First staged release cohort: existing Cousances FR/EN/NL and champagne owner-route enrichment; Le Creuset 26 as the first distinct URL if an evidence-backed measurement/identification answer clears the existing-route check. If blocked, ship nothing for that URL and advance to the Nomar/Fontignac subtype or an otherwise underserved copper buyer decision. Keep size 25 and fondue as verified migration/parity benchmarks. Use actual distinct intent and *verified* supply/demand to choose new URLs, not a calendar quota.
3. Review rights, routes, copy, proper card status and verified stock/links; run targeted preview checks, then consolidated release regression. Request owner approval for production as required. Monitor verified live changes using Search Console and existing first-party enquiry attribution, without manufacturing outcomes or requiring manual exports.
4. Proceed through the prioritized matrix. Add new markets only when local buyer wording and fulfilment fit. Use locale shared between compatible regions (for example FR/FR-BE and NL/NL-BE) without invented country variants.

**Operations:** reuse the hourly Paris-time SEO automation; do not restart Catawiki import or routine status reports. Never overlap integration writers. Record actual completed results and the next open action. No spending, further DataForSEO credits, banked Codex resets, unapproved production deployment/main push, permission changes or live database operations.

## Demand, existing URLs and seven-market rollout

Signals are from the already-saved 6 Dec DataForSEO Google Ads batch and the latest verified Search Console web checkpoint (30 Sep–7 Dec 2026), not a new export. Google Ads estimates per month are not Cook & Collect impressions; the same query may overlap clusters; no current standing or visibility may be inferred for an unreported query. No additional DataForSEO calls. Competition ratings are qualitative SERP/intent observations, not measured keyword difficulty.

| Signal | Current evidence | Page decision |
|---|---|---|
| Cousances/Doufeu | GSC 918 impressions/13 clicks (81 visible queries); “cocotte en fonte cousances 24” 36/0, pos. 7.1 | Expand current FR/EN guides or collection when intent matches. Start with existing Cousances 24 cards and the live [Dutch pilot](https://cookandcollect.eu/nl/guides/cousances-doufeu.html), not an extra generic Doufeu URL. Do not equate markings and diameters. |
| Le Creuset size/marks | GSC size 26 cluster 37 impressions/0 clicks; exact “le creuset 26” 16/0, pos. 21.3; “le creuset 26 dutch oven” 8/0, pos. 10.6 | Use [size 25 EN](https://cookandcollect.eu/en/guides/vintage-le-creuset-25-dimensions.html) as parity benchmark. First new-size candidate is 26, conditional on trustworthy differentiating facts, existing-owner overlap and separately scoped parts/axes. Do not auto-index all sizes. |
| Fondue and shaped models | GSC fondue 130/1; La Mama/Enzo 86/2; Coquelle/Loewy 13/0 | Enrich the [existing fondue guide](https://cookandcollect.eu/en/guides/vintage-le-creuset-fondue-sets.html). Model/variant identifiers may deserve distinct reference routes only when the collector task differs from the [existing Le Creuset hub](https://cookandcollect.eu/en/guides/vintage-le-creuset.html). |
| Nomar and Fontignac | GSC Nomar 116/4; Fontignac 187/0 (exact “cocotte en fonte fontignac” 66/0, pos. 20.2) | High commercial relevance. Use maker/type cohorts and observable construction/marks; no Paul Bocuse endorsement or undocumented dating. Check existing maker guides and listings first. |
| Copper | GSC mixed copper cluster 96/0; tin-lining question 32/0, pos. 20.9. Prior GSC English copper guide 28/0, English Mauviel 65/0 (different window). | Reuse [copper hub](https://cookandcollect.eu/en/guides/vintage-french-copper-cookware.html) and existing [Mauviel](https://cookandcollect.eu/en/guides/mauviel-vintage-copper-cookware.html), [Dehillerin](https://cookandcollect.eu/en/guides/e-dehillerin-copper-cookware.html) and [Lecellier/Cuivralec](https://cookandcollect.eu/en/guides/lecellier-cuivralec.html) owner routes. A true product-type decision aid can differ (e.g. tinned copper saucepan construction). Generic makers and new-product listings are existing competition. |
| Champagne buckets | Prior GSC EN guide 26/0 pos. 5.92; strongest cross-border discovery in paid dataset. | Enrich [FR champagne guide](https://cookandcollect.eu/fr/guides/vintage-french-champagne-buckets.html) and its EN equivalent with a data-driven house × object-type module. House branding is not a maker stamp. A Veuve Clicquot collector URL needs a decision aid beyond shop listing/history. Marketplace catalogue competition is substantial. |

| Market/language | Selected existing local estimates/month; GSC country clicks/impressions where supplied (30 Sep–4 Dec, whole property) | Action |
|---|---|---|
| France / fr | Le Creuset used cocotte 210; Cousances Doufeu 140; Veuve Clicquot champagne bucket 170; vintage champagne bucket 70. GSC 61/2,362. | First FR stock-aware modules, site-owned intent preferred. |
| Netherlands / nl | Cousances braadpan 70; vintage champagnekoeler 20; Franse koperen pannen 10. GSC 8/269. | Enrich existing Dutch Cousances content, then test barware if validated. |
| Belgium / nl + fr | Dutch Cousances/Doufeu and vintage cooler each 10; French used Le Creuset cocotte 20 and vintage champagne bucket 10. GSC 12/287. | Shared relevant NL and FR routes, not automatic BE clones; language/shipping clarity. |
| Germany / de | Vintage Champagnerkühler 110; Mauviel Kupfertopf 90 (may be new); used Le Creuset roaster 30. GSC 13/327. | Localized vintage-barware preview first, then copper if the vintage SERP and sales promise fit. |
| Italy / it | Vintage champagne bucket 170; Veuve Clicquot bucket 30; vintage Le Creuset cocotte 10. GSC 4/142. | Strongest barware localization experiment along with DE; verify shipping and margin before release. |
| Spain / es | Veuve Clicquot ice bucket 20; second-hand Le Creuset cocotte 10. GSC 3/169. | Narrow barware pilot after content and fulfilment validate. |
| Portugal / pt | Tacho de cobre antigo 40 (may be scrap/decoration); Le Creuset vintage 10. GSC 4/84. | Copper buyer-intent test, conditional, no automatic Portuguese taxonomies. |
| International / en | No English-local DataForSEO cell in research batch; existing English guide GSC evidence. | Shared source language for reference modules plus FR; localize winning intent, not every variant. |

**Test cohort order:** (1) enrich existing Cousances FR/EN and Dutch owner routes with archive-derived evidence/card candidates; (2) reuse the Le Creuset 25/fondue path and build the distinct size 26 preview, not production; (3) generate a logically separate champagne-house or Nomar/Fontignac buyer-reference candidate where data clears the bar; fallback is the existing copper/Champagne owner routes if the new URL decision is not justified. For an update-only candidate, land the preview as a protected diff, never a competing canonical. Each candidate ties a collector question to an honest available/archived state and relevant enquiry or collection.
## Architecture and implementation contract

**Source of truth and trust boundary.** The private catalogue is the input, not a storefront database: read the revision-pinned SQLite file with a read-only connection; the HTML is a verification surface. Preserve the seller description and Catawiki lot ID as private source records. Never ship SQLite, raw text, order exports, owner-only endpoints, storage keys or unreleased photos in Git, build output or sitemap. Archive status means documented, not in stock. No sale/valuation claims: this archive deliberately excludes transaction prices and buyer/order data.

| Layer | Responsibility | Contract |
|---|---|---|
| Raw/archive | Stable external lot ID, URL, source revision, original text, media refs | Immutable private snapshot; hashes, schema/version, idempotent append; a listing can be a set, and relistings do not prove separate objects. |
| Normalize | Canonical physical object, model, maker, retailer, designer, sponsoring brand; type, form, material, finish, measured attributes and exact markings | IDs separate from display labels; many-to-many role-specific entities; aliases such as Coussances → Cousances, Le Cellier/Cuivralec relationship explicit. Do not equate style or resemblance with maker. Keep component counts and lid/base identity separately. |
| Evidence | Assertion with subject, predicate, value/unit, part/location, source pointer and level: observed / documented / seller-reported / inferred / conflict / unknown | Map verified catalogue facts to Identify Agent evidence and claim-level provenance; raw product marketing text generates leads only. Optional attributes remain null; conflict is reviewable and never silently promoted. |
| Photographs | Content hash, metadata-stripped image, original-to-variant relation, purpose (mark/profile/construction), rights scope | Private by default; move only explicitly eligible rights-cleared WebPs to public archive media; use lazy variants and meaningful alt text. Photo object joins support multiple pages. Existing identify-agent separates private `EVIDENCE_IMAGES` from public `ARCHIVE_IMAGES`; no schema changes or live reads needed for pilot. |
| Candidate projection | `family, intentId, locale, entityIds, evidenceIds, eligibleSampleIds, existingCanonical, demandRef, usefulAnswer, relatedIds, status` | Read-only offline export, new opportunities do not publish on discovery. Stable key includes intent + locale, not title or mutable stock. Exclude overlapping intent and nearly identical example/query sets. Reuse an existing canonical where it answers the intent. |
| Website | Import only an allowlisted, rights-cleared, versioned projection into `vintage/scripts/pseo` and use the extension hook; not a new production renderer | Preserve parity for #133's existing two EN guides; reuse build, stock flags, locales and sitemap. Generate metadata and visible breadcrumbs from normalized data. Guides use Article/BreadcrumbList or ItemList only when shown; Product/Offer only existing true inventory and price data. No false revenue promise. |

**Commercial cards:** Available → verified same-language product URL; Reserved/Sold → permanent product URL with truthful badge and no available offer; Archive → specific documented archive example, never purchase CTA; external Catawiki examples remain private unless cleared for publication. Place badge upper right. Render candidate-level links to a same-family collection/enquiry even when stock is zero. Canonicals remain persistent and hreflang is reciprocal only between real equivalents; test localized intent before producing translations. Never publish faceted/filter combinations as independent indexable URLs by default.

### Engineering brief (hand to Kiro or low-cost Codex Cloud when needed)

| Order | Task / owner boundary | Acceptance |
|---|---|---|
| 1 | Archive adapter, normalize to candidate inputs, profile unknowns and evidence; offline in staging | Read-only SQLite; reproduce 1,218 source records, separate lot from physical item; ingest twice yields same IDs; source snapshot diff is explicit; duplicate lot/set cases tested. |
| 2 | Evidence registry adapter in identify-agent staging; keep claim IDs, confidence, defensive public export | Supplier vs maker, style vs designer, catalogue printing date vs production period, number vs measured axis or capacity; no seller narrative, private photos or secrets in output. Crosswalk existing claims rather than inventing a second D1. |
| 3 | Register reusable vintage family extensions (commercial type/maker, model reference, size/mark) under shared engine | Fixture with same Cousances 16 on an oval cocotte and a round saucepan never groups them or promises lid fit, width or capacity. New qualifying evidence joins existing page without code. At least one real-data private preview; production parity for existing guides. |
| 4 | Add inventory/media projection and site links | Available/reserved/sold/archive/zero-stock tests. No offers on archives. Keep persistent collection and editorial guidance at zero stock; no sitemap route for preview. Verify exact live/archive links without publishing. |
| 5 | Publication package and monitoring | Deliver supported count, eligible count, candidates rejected with reasons, canonical diff and targeted tests. Review real evidence, consent/rights and demand scope before approval. Draft new routes vs updates separately. No push to main, live D1 changes or deployment without approval. |

**Checks before any publishing:** one stable canonical per real intent, locale not merely translated title, nonempty distinct decision aid (dimensions, construction or buyer checks), at least one verifiable useful fact, proper ownership/role, no unsupported photo claims, responsive layout, link/sitemap consistency and honest availability. Photos and two specimens are not universal thresholds; a distinct demonstrably useful answer is. Reserve candidates shift forward when a family stalls. At meaningful release checkpoints run full regression; otherwise related tests and parity only.

**Measurement:** track eligible/indexable, published and GSC-indexed separately; 7/28/56-day impressions, clicks, country/language, open rate from guide to product, begin/submit enquiry and confirmed direct orders where available. No guaranteed 500/1,000/5,000/10,000 click milestones. Prioritize commercially qualified clicks and conversion over URL volume. No background import, new DataForSEO spend, paid tooling or banked resets.

---


Living status of the SEO and conversion work for cookandcollect.eu, based on the Search Console
export of 30 Sep – 11 Nov 2026 (119 clicks, 3,533 impressions, CTR 3.4%, average position 12.2,
77 of 119 clicks on mobile). **Keep this file up to date** (see AGENTS.md).

Status keys: ✅ done (tested locally) · 🟡 done in code, waiting for external setup · ⬜ to do

Last updated: 2026-11-18

**Live acceptance:** owner confirmed on 2026-11-16 that both "Enquire to Purchase"
and "Make an Offer" work and their emails arrive. Website commit `5b345f1`,
backend commit `25f6fa5`. This enquiry rollout did not change identification
logic or prompts.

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
| ⬜ | Responsive images: grid cards and gallery thumbnails load full photos (~215 KB average, 1280×1600; 5 files > 500 KB). Needs generated thumbnail/WebP variants + `srcset` | Main image already eager + `fetchpriority="high"` with width/height; thumbnails lazy |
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
