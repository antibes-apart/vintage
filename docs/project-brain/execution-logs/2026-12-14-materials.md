# Cook & Collect — next ten archive work steps (preview)
14 December 2026. Owner requested a further Cook & Collect batch after the 25-step conversion plan. That plan does not contain numbered steps 26–35; this is a separate ten-action evidence batch under the existing archive strategy. Scope pinned to live main `9b613cfbf03265d05fe9d743cce0eeb1c83fc02c`; no live changes or publication requested.

| # | Verified result |
|---:|---|
| 1 | Reconciled the existing programmatic SEO queue and current deployments. Kept tracking, GSC checkpoints and inventory untouched. |
| 2 | Reused the indexed release graph: 60 material edges (59 cast iron, one ceramic), 47 finish edges (46 enamel, one matte). These are explicit graph labels, not a census of all records. |
| 3 | Selected the strongest useful material contrast: two round archive dishes, one recorded as ceramic and one as cast iron. The cast-iron material is explicit in the pinned public record, although that graph edge is absent. Did not interpret the graph's broader token “ceramic-stoneware” as proof of stoneware. |
| 4 | Chose the existing bilingual baking/serving category. Existing comparisons cover shape, grips, marks and terrine lid/rim; no new competing canonical, finish family or unsupported bare/enamel comparison. |
| 5 | Verified two existing specimen pages in both languages and both category owners; reference links stay in the same locale and in the archive sitemap. |
| 6 | Matched both public record hashes and their existing small WebP photo bytes to the release allowlist; no new media written. |
| 7 | Generated one compact link-first module for the existing FR/EN category. It asks a practical buyer question without inferring maker, date, compatibility, grade or condition. No hardcoded offer or recommendation. |
| 8 | Verified exact HTML parity after removing only the preview insert and guard; existing canonicals, alternates, headings, shopping and comparison anchors retained. Preview marker/robots are local-only. |
| 9 | Reversed graph ordering, validated repeatability and rejected five invalid inputs (contradiction, duplicate, missing language route, gallery-only object, mutated photo). Passed four Chromium checks at 390/1440 px, keyboard focus, JS disabled and no site requests. |
| 10 | Saved the reproducible module, verification and decisions in this branch. Private preview, zero production URL/media/sitemap/analytics changes. |

The FR/EN owner is `/{fr,en}/archive/reference-archive-baking-serving-dishes.html`. Existing specimen slugs: `baking-dish-round-98d35c86a8` and `le-creuset-baking-dish-listed-ref-18-round-orange-concentric-u-469444550a`. The prototype adds only links to their existing pages. Inputs: built archive directory with release graph, record files and public photo manifest; deployed archive sitemap; captured FR/EN category and specimen HTML plus the two pinned small WebP bytes. No buyer or private order data is required.

`python scripts/pseo/archive-review/material/preview.py BUILT_ARCHIVE ARCHIVE_SITEMAP CAPTURES NEW_OUT` and `node scripts/pseo/archive-review/material/check-browser.cjs NEW_OUT BUILT_CSS CHROMIUM_BINARY` reproduce the checks. The module is not wired into the site build. Next considered release: at most the two existing archive category pages, only after review/approval and exact integration CI. No standalone material URL on current evidence. Keep working on independent cases while the release decision is pending.
