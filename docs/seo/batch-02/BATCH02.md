# Batch 02 — attributable archive enrichment

The private dataset stays out of Git. Batch 01 provides the canonical read-only catalogue, normalized lot IDs and a SHA-256 gallery resolver. Rebuild steps below assume paths named for illustration, not working-directory settings.

```sh
python3 docs/seo/batch-02/extract_attributes.py /private/catalogue.sqlite3 /private/normalized-lots.jsonl /private/batch02
python3 docs/seo/batch-02/scan_visual.py /private/normalized-lots.jsonl /private/photo-index.json /private/zip-directory /private/gallery-patch.zip /private/batch02/visual-lots.jsonl
python3 docs/seo/batch-02/build_enriched.py /private/normalized-lots.jsonl /private/batch02/text-leads.jsonl /private/batch02/cc-enriched.sqlite3 --visual /private/batch02/visual-lots.jsonl --reviewed /private/batch02/reviewed-views.jsonl
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s docs/seo/batch-02 -v
```

## Actual extraction
Coverage is by **lot**. Every text result remains a seller claim or unresolved label, not a confirmed attribute. The private source is immutable; only normalized identifiers, typed leads and field/fragment locators are copied.
- **11:** 182 lots with a model/collection lead, including La Mama (89), Doufeu (38), Coquelle (19), Automijoteur (19) and Futura (5). Explicit phrase discovery surfaced Hap-Sauce, Les Daubières and Oiseau de Paradis as provisional labels, not new verified taxonomy.
- **12:** 157 lots with a designer reference. Names, explicit seller attribution and association-only are distinguished; Paul Bocuse is not an automatic design credit.
- **13:** 58 lots with units-based dimensions, 2 with capacity, 3 with weight. 305 have a size/model or mark token (303 listing labels, 2 expressly described as marks). A token is not converted into a dimension. Multi-axis groups retain reported values without guessing axes; explicit axis, component and handle inclusion stay separate.
- **14:** 219 with colour-family leads, 823 finish leads and 10 possible historic colour-name mentions. Seller words and image-pixel colours do not identify factory colour codes.
- **15:** 52 shape, 1,145 material, 10 handle, 3 lid and 12 construction leads.
- **16:** 81 maker-mark leads, 14 origin-mark leads, 208 general origin claims before separate image clues. The presence and literal wording of a physical stamp is never asserted from seller copy; available component hints and provenance stay attached.

## Photos and the enriched snapshot
- **17:** bounded offline representative-image pipeline, aligned with the Identify Agent distinction between image preparation and verified observations. Verify SHA, decode/orient, calculate pixel-quality features and OCR only allowlisted text. No raw OCR or photos are copied to Git or sent to external APIs.
- **18:** two galleries, **47 photos directly reviewed**, yielding 61 labels covering overview, interior, underside, lid, mark close-up, measurement and condition detail. Two additional OCR-based mark-detail candidates are not verified. Automatic classification of anatomical viewpoints at archive scale is blocked without a suitable authorized semantic classifier; leave unsolved views unknown.
- **19:** 1,218 of 1,218 lots completed the local representative pass (1,218 primary + 24 supplemental = 1,242 images); no failures to decode or OCR. Only two images yielded allowlisted wordmarks. Whole-gallery semantic analysis is explicitly not claimed. Raw OCR was not retained. The complete result cache was revalidated and reused byte-for-byte, with zero new OCR calls. See [visual pipeline and cache](VISION.md).
- **20:** the private SQLite snapshot links all 1,218 lots and 22,358 gallery associations to 21,602 unique images, 22 attributes per lot (26,796 coverage states), and text, visual and reviewed observations. Photo capture role, visual candidate and manually assessed role are separate; an unknown stays unknown. The private ZIP also holds the coverage and view/lead checkpoints for the next batch.

The publication gate is unchanged: no stock, image rights, value, claims or public page authority is inferred from this dataset. Query candidate counts and supported evidence separately in Batch 03.
