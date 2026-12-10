# Cook & Collect: steps 131–140 private evidence bridge

This adapter opens only existing offline inputs, does not call the Identify Agent service or D1, and does not change established CC-EVID-01/1 contracts. Its output CC-IDENTIFY-PSEO-BRIDGE/1 is not an approval or public data format. No raw image, OCR output, seller prose, prices, buyer information, credentials, or completed gallery is exported. Do not copy the private directory into Git, Library deliverables or production.

Reproduce with Python from root: `python batch131_agent/run.py --prior batch131_agent/private/Cook-Collect-Final-Opportunity-Matrix-411.json`. Tests: `cd batch131_agent && PYTHONDONTWRITEBYTECODE=1 python -m unittest -v`.

| Step | Outcome and limit |
|---|---|
| 131 | Existing preserved exporter validates source/page/claim/typed value and the review hash anew, then maps six exact approved legacy records into the private versioned envelope. No Identify Agent endpoint or schema changes; no new fact. |
| 132 | Reused normalized text and human-checked view roles to select 34 target images. Actual offline reducer verified archive member and content digest; cache keyed by image SHA + versioned processing/runtime identity. 34 successful first reads and 34/34 hits on the repeat; no accepted OCR text cues. |
| 133 | 81 maker-mark and 14 origin-mark seller-text leads. Inspection of two view-verified close-ups on one object independently shows central “24” on its body underside; surrounding maker/origin not reliably transcribed. No exact upgraded identity. |
| 134 | 305 lots with mark or model/size tokens and 58 with typed dimension leads. These sets can overlap. “24” is not 24 cm or a fit claim. No new verified dimensions or capacities. |
| 135 | 219 colour-family, 823 finish and 10 possible historic-colour labels remain source-limited. Scoped observation: this one specimen has an orange-coloured exterior at the rim in the photos; not a historical colour designation. Pixel palette is audit-only. |
| 136 | 52 shape and 12 construction leads; one specimen has round base outline and two opposed handles visible in the reviewed images. No automated construction or fit conclusions. |
| 137 | Local intake requires explicit byte SHA, safe rooted path, target page, private scope, document kind and a separate local OCR authorization. Registry/library did not supply authorized scanned catalogue bytes for this run; actual catalogue pages processed: zero. Existing legacy 1959 advertisement claim remains document-only. The synthetic CLI test is not a real catalogue pass. |
| 138 | 157 designer and 182 model leads, seven designer/model/relation intersections. Seller statement, explicit seller attribution and association-only remain separate. No endorsement, cross-lot identity, or historical attribution promoted. |
| 139 | Verified final matrix bytes and 411 rows. Extracted exact subset of 203 evidence-enrichment keys. Zero new approved exact claim mappings, zero upgraded keys; cached or private observations do not count as upgrades. |
| 140 | HOLD publication. No public media/claims promoted from steps 131–140; no database, branch, GitHub workflow, or production actions. |

Catalogue intake is opt-in via `--catalogue-root`, `--catalogue-manifest`, and `--catalogue-ocr`. Manifest entries require id, relativePath, sha256, pageNumber, scope, ocrAuthorized, locator and kind. Document text/OCR results remain in process; the report records only whether text existed. Any extracted fact would require a separately reviewed typed document-scoped claim. Catalogue absence does not block unrelated families.
