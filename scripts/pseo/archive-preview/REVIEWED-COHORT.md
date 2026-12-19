# Compile an approved archive cohort

Runs locally with Python 3.11+ and Pillow. Use a fresh output directory outside the site repository. Never transfer the raw ZIP, SQLite, reconciliation, photo bytes, receipts or private review. Use a pinned site commit and exact source/package/reconciliation digests. The private reconciliation names existing public owners and any such match blocks a new object; human visual review and first-party photo provenance remain prerequisites.

Use the closed `cc.reviewed-cohort/1` review schema enforced by `prepare-reviewed-cohort.py`. Each approved source record specifies a new noncolliding slug, bilingual title and meta, typed archive category/brand, exact source sequence and SHA-256 per view, and explicit observed facts bound to those selected views. Give each view a different editorial role. Scope each batch to 1–20 reviewed candidates, not a calendar quota.

Copy only `archive/<slug>/info.json`, reviewed changes to `archive/public-photo-release.json`, and the matching stripped WebP derivatives. Stage independently, compare the sitemap and feed deltas, and test both language canonicals and return links with and without JavaScript. No publication claim until exact GitHub checks, Pages deploy and public origin checks.

## Widen exact coverage without creating duplicate canonicals

Use `reconcile-original-media.py` against the pinned archive contract and selected owner-cleared packages. It reads only source sequence, member path and image digest from the authoritative catalogue. It does not read listing prose, internal HTML or embedded database exports. It checks exact source bytes against exact approved original/public derivative bytes, tracks shared source-row ownership and leaves ambiguous matches out of a one-to-one count. It emits a private reconciliation and an aggregate summary. Never commit the detailed map.

Use `review-commercial-gallery-overlaps.py` only for otherwise-unresolved candidate positions, and against an exact site checkout. It parses genuinely rendered image sets belonging to canonical commercial owners, excluding unrelated recommendations. Exact JPEG bytes and conservative similar-frame checks are separate signals. A hit is an owner-review lead, not a same-object claim; no hit does not prove uniqueness. Keep commercial owners in place when the same specimen is already shown.

Before compiling, choose one disposition: standalone, gallery-only, enrich the existing archive owner, retain existing commercial canonical, hold ambiguous or omit unsupported. Keep proof by view and rights privately. Run `python scripts/pseo/archive-preview/test_exact_reconciliation.py` in a Python/Pillow environment for fixtures that reject shared ownership, wrong photo bytes and images outside the exact commercial gallery. Those fixtures contain no operational archive data.

Exact concordance must positively verify the source position and each selected sequence; a position without a reported existing owner can still be outside checked inputs. The commercial screen covers canonical regular and Curated gallery owners without reading private transaction or purchase data. Run `test_reviewed_cohort.py` as a second synthetic fixture suite; it exercises approved sources and rejection of missing positions/views and existing owners.
