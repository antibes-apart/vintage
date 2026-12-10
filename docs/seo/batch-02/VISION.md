# Batch 02 · Steps 17–19 · offline private vision audit

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s batch02/vision -v
PYTHONDONTWRITEBYTECODE=1 python3 batch02/vision/scan_visual.py \
  batch01/private/normalized/normalized-lots.jsonl batch01/private/photo-index.json \
  batch01/private/packages Cook-Collect-1218-actualizare-galerii-66.zip \
  batch02/private/visual-lots.jsonl
```

All inputs are private and read-only; outputs stay under `batch02/private`. The two final output filenames must be unused. Primary checkpoint is newline JSON flushed to disk throughout a run. Keep the final coverage SHA with the JSONL. It is not a resumable state database; a stopped run is a separate partial checkpoint, not a fully analyzed dataset. Unlike the conservative geometry of this step, a future independent image assessment can populate structural views only when a human or authorized visual model labels the actual image.

## Existing Identify Agent contracts

Read from the private repository, without a live call: `src/observations/images.local.ts` (blob `617c6885`) validates file type/pixels, applies orientation, hashes image bytes, and distinguishes derived overview/detail crop metadata from evidence. `src/observations/adapter.ts` (blob `fe73522f`) works with individually keyed inputs. The deployed semantic backend in `src/observations/gemini.ts` (blob `fdf27fce`) sends photographs over the network to Gemini, with credential and billing-dependent behavior. It was intentionally not called. This scanner reproduces bounded, typed image provenance using installed Pillow and Tesseract English only; no reusable dependency was installed and no images or OCR were sent out. It is **not** a substitute for the Gemini observation contract and must never be treated as its output.

## What was measured and what was not

- Open one representative indexed source asset from each lot, plus up to 24 supplementary candidates across lots with no first-pass OCR cue. The supplementary view samples the late part of a lot gallery to diversify, not because position proves the subject.
- Verify ZIP identity, path, byte length, digest, dimension bound, EXIF orientation; derive image pixel palette, contrast, edge and low-quality review proxies. Palette describes the photograph, never material, finish, subject or product color.
- Local OCR uses only English installed data and a fixed brand/origin whitelist plus a strict same-line number/unit rule. Private output retains typed cue IDs, local OCR confidence and asset SHA/sequence. General OCR text and photo bytes are never emitted. A house wordmark is not a manufacturer. A near-wordmark number is not a size. An OCR number followed by a unit is not a measured axis, lid fit, dimensions or capacity.
- A strong cue is a `view_candidates` review pointer only. The coverage JSON includes machine-readable supported review roles. Unknown anatomical views stay unknown, including overview, base, interior, side, lid/knob, handle and condition; no semantic model was run. (The image sampling role field is not a viewpoint classification.)
- The JSONL is private and has no rights assertion, verified product claim, publication or live-stock action. Absence of OCR is not absence of a stamp, and low contrast/focus are statistical triage, not a rejection of photographs.

Sources: final archive manifest/normalizer from Batch 01; installed Pillow/Tesseract; checked existing Identify Agent source contracts. No full-gallery semantic review.

## Reusing validated completed work

Do not restart the OCR if the exact data and runtime scope match. `cache_visual.py seal NORMALIZED PHOTO_INDEX RESULT COVERAGE PRIVATE_SEAL` validates the complete lot ordering, selected asset hashes/sequence against the source index and result digest, then seals exact normalized/index bytes, analysis revision, runtime versions and original output/coverage digests. `cache_visual.py reuse NORMALIZED PHOTO_INDEX RESULT COVERAGE PRIVATE_SEAL --out NEW_RESULT --report NEW_COVERAGE` verifies the same scope before copying and records zero new OCR calls. The full 1,218-lot output is now sealed, reused byte-identically and audited; only the completed cache is reusable, not a stopped-run checkpoint. Any different dataset/index/analysis version or altered bytes fail closed. No archive reprocessing took place during this test.
