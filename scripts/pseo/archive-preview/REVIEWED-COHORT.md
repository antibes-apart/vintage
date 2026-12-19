# Compile an approved archive cohort

Runs locally with Python 3.11+ and Pillow. Use a fresh output directory outside the site repository. Never transfer the raw ZIP, SQLite, reconciliation, photo bytes, receipts or private review. Use a pinned site commit and exact source/package/reconciliation digests. The private reconciliation names existing public owners and any such match blocks a new object; human visual review and first-party photo provenance remain prerequisites.

Use the closed `cc.reviewed-cohort/1` review schema enforced by `prepare-reviewed-cohort.py`. Each approved source record specifies a new noncolliding slug, bilingual title and meta, typed archive category/brand, exact source sequence and SHA-256 per view, and explicit observed facts bound to those selected views. Give each view a different editorial role. Scope each batch to 1–20 reviewed candidates, not a calendar quota.

Copy only `archive/<slug>/info.json`, reviewed changes to `archive/public-photo-release.json`, and the matching stripped WebP derivatives. Stage independently, compare the sitemap and feed deltas, and test both language canonicals and return links with and without JavaScript. No publication claim until exact GitHub checks, Pages deploy and public origin checks.
