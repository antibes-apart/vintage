# Batch 03 — archive-driven opportunity matrix

## Decision for the next implementation batch

Build one shared evidence-and-stock pipeline, not one generator per URL. Start with **Nomar cocotte identification** as an entirely new private-route candidate; there are three strict archive lot leads and owned round/oval examples to scope an identification question. **Fontignac cast-iron cocotte** is the second candidate: its saved exact product phrase has **66 site impressions, 0 clicks, position 20.2**, but the strict archive currently provides **zero** Fontignac × cocotte matches and the site has a separate product owner. Prototype an identification answer narrowly from the public product and independent evidence. Do not frame the market signal for that product phrase as measured demand for the new guide. If the photograph or product facts cannot support distinction, keep the same-market improvement on the established maker/product owner; do not generate the new canonical. Neither candidate is approved to publish.

Build three reusable modules on current owners in the same architecture phase:
1. **Brand/model identification and live-product/archived cards:** Cousances/Doufeu and Le Creuset owners; use existing FR Cousances 24 and NL Doufeu without replacing their URLs.
2. **House × vessel:** verified Champagne-house badge vs maker, material and fit on the existing FR/EN guide. The France broad Veuve phrase is an estimated 170/month; German and Italian generic vintage champagne-cooler seeds are 110 and 170. They motivate localization research, not automatic local variants or shortcuts on fulfilment.
3. **Copper form × observable lining:** augment the existing FR/EN copper owner with an identification/condition decision. The saved tin-lining question observed 32 impressions/0 clicks, position 20.9. No material inferred from patina and no exact capacity/compatibility assumptions.

The La Mama/Coquelle parent modules, existing EN Fondue guide and current size 25 output are parity benchmarks. Size 26 stays private: 60 observed site impressions/0 clicks (30 Sep–8 Dec), but buyer demand already lands on the product/legacy URL and there is no verified replacement-lid seat measurement. The early archive adapter and model-mark previews remain usable; do not repeat broad extraction.

## Actual counts and steps

- **21:** read-only enriched SQLite sweep of 1,218 lots. 37 identified single-maker labels, 18 primary product types, 11 lexicon-recognized models, 5 designer references (plus one association-only name), 11 colour families, 5 shapes, 11 materials and 30 size/model labels after two ambiguous literal tokens were excluded. None is automatically a historical fact. 
- **22–25:** 66 maker × type keys; 9 maker × model, 7 model × size-label and 48 maker × type × size-label after conservative generic-token filtering. Family counts in [summary.json](summary.json) are authoritative after final rules. Model/letter/number are not measurements. Colour and finish are seller descriptions; designer mentions do not prove authorship. Maker/origin marking and historical-construction families are queued without dating claims.
- **26:** registered only named purposeful comparisons where both sides occur, not every possible pair. Cousances/Le Creuset and Nomar/Staub retained; support is asymmetrical. Replacement fit is blocked: zero verified compatibility records and zero maker × lid-seat-width groups in this private projection. Component geometry must be measured independently; useful current dial/part guides are not proof parts fit.
- **27:** Champagne-house × vessel (9 keys), copper maker × type (6), copper form × finish (9), ceramics maker × type (17), tableware maker × type (15) and specialized types (6) beyond Le Creuset. Émile Henry × baking dish has six leads, but the live Gastron plate is merely related; keep the larger cohort private until a distinct identification task or measured demand arises.
- **28:** joined saved Google Search Console checkpoints, the existing DataForSEO Google Ads batch, and sampled public commercial/guide competition. [Market sources with exact scope](market-join.json). Six keys have direct measured signals at scope, 28 have only measured proxies, and 371 are not measured in the joined evidence. No new paid calls; no proxy or non-reporting is interpreted as market volume. France first for the narrow maker candidates; NL/BE use existing Dutch Doufeu; DE/IT barware first for future localization, ES only brand proxy, PT copper intent is ambiguous, and no fabricated English-market volumes.
- **29:** matched against both current live sitemaps (234 main + 20 archive = 254 unique canonical candidate URLs). Checked 31 shortlisted URLs directly: all HTTP 200, self-canonical and no robots noindex observed. This is not a Google indexation test. For each non-curated key, owner suggestions are contextual/lexical and held rather than asserting uniqueness. Exact product listings are not the same as a parent guide or a proposed new page.
- **30:** 27 configured families (25 have archive support), **403 distinct archive-backed keys plus two site-anchored decisions without strict archive lots**, **405 evaluated**. Ranked dispositions: 13 existing-page opportunities (across 19 distinct verified existing URLs, including translations), two new private candidates, 390 held. No page is release-ready by this run. Overlapping groups are not additive page, specimen or demand counts.

## Reproduce

The private ZIP contains the full ranked JSON and CSV, sitemap snapshots, normalized metrics, and direct route checks. It contains **no raw catalogue content, gallery files, lot identifiers, prices or order details**. Git stores reusable code, market evidence, route rules and the compact selectable summary. Public-source samples support competition and route ownership, not seller provenance.

```sh
python3 docs/seo/batch-03/opportunities.py \
  /private/cc-enriched.sqlite3 /private/normalized-lots.jsonl \
  docs/seo/batch-03/route_rules.json docs/seo/batch-03/market-join.json /private/opportunities.json \
  --sitemap /private/live-sitemap.xml --sitemap /private/live-archive.xml
CC_MATRIX=/private/opportunities.json python3 -m unittest discover -s docs/seo/batch-03 -p 'test_*.py' -v
```

Priority score uses an explicit route decision, log-capped lot count, commercial relevance (0–3), implementation effort (1–3), direct/relayed market evidence, available first-party evidence and a qualitative competition penalty. This is a decision heuristic, not click, sales or ranking forecast. Within the first implementation cohort, protect public owners, use actual availability and hold all new URLs noindex pending independent evidence, rights clearance and release approval.
