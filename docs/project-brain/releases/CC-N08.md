# Cook & Collect product buyer checks: CC-N08 preview

## Verified live: CC-N07

[PR #265](https://github.com/antibes-apart/vintage/pull/265) went through exact [PR checks 50522711724](https://github.com/antibes-apart/vintage/actions/runs/50522711724) and [Pages 50523788273](https://github.com/antibes-apart/vintage/actions/runs/50523788273), with production test/build/deploy success. All 24 custom-domain body pins matched on the first pass. Four FR/EN reference pages for two archive specimens and four existing FR/EN archive pages were affected. The [existing frying-pan comparison](https://cookandcollect.eu/fr/archive/reference-archive-frying-pans.html#cc-photo-pan-floor-and-wall) now shows where the flatter interior ends and the wall begins. The public sitemaps contained 262 main and 482 archive URLs; both product feeds were unchanged.

## Pending publication: CC-N08

Two existing regular-catalogue pages in French and English gain a small FAQ before the enquiry. On the Model 16 listing, the described model reference is separated from the listed 31 cm; the reader is told to ask which points were measured before judging fit. The Doufeu already lists 33 × 25 cm; the FAQ adds which separate measurements to request: opening, overall span with handles and height with the lid on. Both pages prompt the buyer to ask for rim and interior photographs, verify which lid and accessories are included, and provide destination country and postal code for a quote. None of these requests certifies a measurement endpoint, a fitting lid, condition, included accessories, a shipping cost or delivery.

The guidance stays hidden on sold, Curated, unsupported or no-longer-matching records. It adds no product, offer, price, shipping rule, tracker, identifier or sale event. Existing emphasis and eligibility for regular recommendations remain unchanged; the direct active offer, no-match hide, stale snapshot hide, both feeds, sold-only page and archive-only status were checked locally.

Validation: 414 unit/build tests and eight French and English mobile/desktop browser tests passed. Local dialog tests opened and closed the purchase and offer interfaces without filling or submitting either form; external mutations and external navigation were blocked. No-JavaScript tests checked both existing distinct WhatsApp draft links without opening them. No purchase, offer or enquiry was sent.

Staged result: only four existing public product HTML pages change. The two sitemap files and both product CSV files are unchanged. No new URLs, traffic or commercial outcome. This candidate awaits exact-base CI, deploy and origin verification.
