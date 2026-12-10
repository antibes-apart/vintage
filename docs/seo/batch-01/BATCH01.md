# Batch 01 — source registration and normalization

## Reusable entry points
Use Python 3.11+ (stdlib only). Keep the actual archive, descriptions, gallery, normalized lots and image index outside Git. Point at the eight file ZIPs (1–380 plus the seven nonoverlapping updates) and the canonical 66-gallery update.
```sh
python3 docs/seo/batch-01/assemble_archive.py "/private/zip-directory" "/private/Cook-Collect-1218-actualizare-galerii-66.zip" "/private/work"
python3 docs/seo/batch-01/normalize_archive.py "/private/work/catalogue.sqlite3" "/private/work/normalized"
CC_PRIVATE_ARCHIVE="/private/work" python3 -m unittest discover -s docs/seo/batch-01 -p 'test_*.py' -v
node --test docs/seo/batch-01/adapter.test.cjs tests/pseo-existing-guides.test.js
```

The archive assembler resolves final paths to ZIP member locations without making a second copy of 1+ GB of images. It verifies actual WebP bytes against their filename SHA-256, preserves the final SQLite and HTML, excludes 66 superseded image files, and writes a private manifest and resolver index. HTML records are matched as a multiset against SQLite fields and ordered gallery paths, because the HTML does not encode lot IDs. Integrity and foreign-key checks passed. The manifest contains the canonical source hashes and each delivery ZIP hash.

The normalizer preserves the original descriptions in the unchanged private source. The projection preserves a source reference rather than copying the seller's raw words or the order content. It reuses the established archive adapter (533 strict rows unchanged) and the analyst vocabulary. Added rules normalize diacritics and multilingual category synonyms, downrank unsettled attribution, constrain scope, exclude promotional/list fragments, and separate maker, Champagne house, comparison, designer and model roles. It never writes to the source or installs dependencies.

A lot is not a physical specimen. The output contains declared child placeholders only for an explicitly sourced count; marketplace counts alone are hints. Set and accessory signals are kept at lot level when individual object attributes cannot be assigned. There are 21 listing-declared placeholders in eight lots and one count conflict; these are neither confirmed identities nor a count of all objects in the archive.

## Actual counts
- 1,218 lot records, 1,198 descriptions, 22,358 gallery associations, 21,602 distinct referenced and verified WebP hashes; all nine component ZIPs are represented in the resolver index.
- 819 single-maker leads, 254 ambiguous, 95 unknown, 50 description-only. The leading single-maker groups are Le Creuset (680) and Staub (52). The category path assigned 1,186 lots; top groups are cocottes/Dutch ovens (608), baking dishes (287), saucepans (67) and frying pans (59). Remain source leads, not verified claims.
- The combined projection found 66 maker × category keys; these are not pages or demand measurements.
- 948 excluded description fragments: 702 boilerplate, 219 multi-brand lists and 27 long unscoped passages.

See [coverage.json](coverage.json), [dataset-manifest.json](dataset-manifest.json), and [repository adapter notes](README.md). Private deliverable is named `Cook-Collect-Batch-01-dataset.zip`; no images are duplicated into that checkpoint, and all referenced media still require rights clearance before publication.

## Tests and scope
Seven Python tests on multilingual lookup, boilerplate, roles, category repair, quantities, canonical files, and 1,218-record privacy/coverage. Repeated normalization produced byte-identical JSONL and report. Ten Node tests covered adapter behavior and existing guide parity in the real offline Vintage engine. Identify Agent contracts were read and mapped; its live runtime and D1 were not invoked. No pages generated for public release; no deployment, production database write or paid service call.
