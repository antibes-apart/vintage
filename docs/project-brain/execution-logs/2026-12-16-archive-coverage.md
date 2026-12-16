# Archive utilization and release evidence (CC-N100-001/002/099)

Measured 16 December, independently of the website builds and Search Console.

- Exact Cook main `47a3f4ebb5339af3e41ca77523060cb6ede3288e`: the public photo manifest contains 248 pinned objects. 178 have both actual locale URLs in the public archive sitemap; 70 gallery-only objects occur in verified public FR/EN canonical HTML across ten captures and seven gallery assignments, and none has its own sitemap URL. Duplicate use across distinct venues does not increase the count. The archive sitemap has 392 page URLs including non-specimen pages and translations; this is not 392 objects, nor a Google indexed count.
- Historical object-only ledger: 1,218 distinct lot positions; the recorded dispositions are 178 direct, 70 gallery, 970 private. Matched all 70 gallery public-ID/owner pairs and the 21 direct rows with explicit canonical slug. The other 157 direct rows do not carry a public slug in that ledger, so equality of aggregate counts is **not** lot-level reconciliation. Do not assign new coverage by subtraction or by approximate name/photo match.
- No new lots/URLs or changes to the site, visibility requests, feeds, or any sales metric. The private ledger and identifiers were not copied into the repository.
- Six repeatable tests cover duplicate accounting, locale drift, preview exclusion, gallery-only URL leakage and nested image locations. Run `python -O -m unittest discover -s docs/project-brain/execution-logs/monitor -p test_archive_coverage.py -v`.

## Repeat a future release checkpoint

1. Download `archive/public-photo-release.json` and `archive/relationship-graph.json` at the exact Pages commit into an isolated folder as `exact-pins.json` and `exact-graph.json`.
2. Capture the official site archive sitemap as `sitemap-archive.xml` and the required canonical gallery owner pages as `<locale>-<file>.html` in the same folder; the archive hub uses `<locale>-index.html`. Use HTTP success, not cached errors or a PR preview. The required owner pages derive from the current graph, including the canonical parent of a nested gallery.
3. Run `python docs/project-brain/execution-logs/monitor/archive_coverage.py CAPTURE_DIR`. The output is aggregate only. Report pinned objects, standalone bilingual sitemap membership and gallery figures separately. Repeat only when archive publication changes; this is not a new polling job. To reconcile the remaining historical rows, obtain an authorized exact lot-to-public link export, not Catawiki account/order data.
