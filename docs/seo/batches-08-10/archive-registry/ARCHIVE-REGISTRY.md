# Steps 81–83: archive disposition, identity and media authorization

## Actual result

All **1,218** private archive lot records were checked. There are **zero reviewed exact links** from private lot IDs to a public object, **zero approved new archive object previews**, **zero new image-embedding approvals**, and **zero pages released**. All lots remain private research leads.

The existing Cook & Collect archive has **9 object records**, matched by **18 EN/FR canonical routes** against the saved public archive sitemap and confirmed against recovered site files. Reuse those routes as links. Three additional archive slugs only exist under test-fixture directories; they are not candidates. No novel reviewed, rights-safe record was discovered in inspected source artifacts.

The private photo snapshot contains **22,358 gallery references and 21,602 distinct content hashes**. The first-party object snapshots reference **60 existing primary photos and 60 dimension-checked responsive pairs**. A filename, prior embed or identical picture does not prove a separate reuse permission or physical object identity. No market-origin media or seller descriptions are copied.

## Reuse contract

1. Only a narrowly reviewed exact private lot ID ↔ public archive-record ID can reuse an existing public route. Supported evidence is a documented exact source identifier or the owner's confirmed object identity, with separate review reference. Brands, title similarity, dimensions, and image hashes may guide review but never merge identities. Duplicate and many-to-one claims fail closed so linked pages avoid accidental duplicate evidence.
2. A new archive record may become an internal candidate on one exact reviewed identity, at least one differentiated and sourced owner observation, reviewed text disclosure, a distinct route, and explicit non-current-stock state. Missing secondary detail and no-photo text-only routes are supported. Any existing archive record or sitemap route vetoes new routing. The implementation emits proposed private paths, not pages and not a publish decision.
3. Existing first-party archive routes form a link-only evidence registry. It carries stable object IDs and field counts, not copied prose or unreviewed dates. Any extracted fact must be separately reviewed and source-linked. The approved-asset allowlist requires exact owner/canonical photo, specific first-party web scope, positive rights decision and a first-party byte-verification record. Responsive variants use the matching image number, aspect ratio, actual geometry (CDN filenames indicate long-edge bounding size), and declared byte hashes. Repeated bytes are not embedded twice. No raw photos, market URLs or buyer data leave private storage.
4. The registry produces Batch 04-compatible routes and assets maps plus a reference-only evidence map. If authorized pinned local JPEGs later need optimization, reuse the existing batch04/src/optimize-archive-asset.py (bounded 480/800 WebP, no install/network). For existing archive-CDN files, prefer a verified small+large variant pair rather than downloading/republishing. Use batch04/src/archive-media.cjs to render approved srcset values only. Keep the per-lot dispositions and any source attachment references under private/, never GitHub.

## Example

    PYTHONDONTWRITEBYTECODE=1 python pseo100/archive/registry.py --normalized batch01/private/normalized/normalized-lots.jsonl --site batch07/armed-check --archive-sitemap batch03/private/live-archive.xml --private-output pseo100/archive/private/run-verified
    PYTHONDONTWRITEBYTECODE=1 python pseo100/archive/test_registry.py

--review is an optional approved local JSON registry with lists exact_links, new_candidates, and image_rights; the tests document exact contracts using synthetic records. Do not copy fixture review entries into a real input. CI/source may carry the scripts, generated aggregate counts, and synthetic test fixtures only.

No newly acquired online stock, live D1, image authorization, redirects, file upload, GitHub changes or production publishing occurred in this step. Sitemap+recovered-page validation is not a new HTTP sweep.
