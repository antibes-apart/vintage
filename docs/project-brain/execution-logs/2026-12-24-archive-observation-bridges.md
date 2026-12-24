# Archive observation bridges — 24 December 2026 (draft)

## Baseline and rationale

PR #350 merged at `204179e8b37153dc9b3edee919d9955997c7243a`; exact Pages 51591377703 completed. The two latest cohorts (#349 and #350) represented nineteen additional historical source groups in the deployed artifact. Remaining unqualified candidates are not automatically promoted. Rather than adding another redundant guide, reuse the existing mark provenance, lid anatomy, fondue, saucepan, dish-outline, grill and set-inclusion owners and the existing Dating Guide.

## Functional outcome

`archive-observation-bridges.cjs` extends the existing archive release projector. The versioned closed JSON input binds each member to its exact public archive record SHA-256, observed finding index, and one or two independently pinned full/small public WebP views. The shared photo-evidence lookup is reused for owner, record and thumbnail validation; the full image bytes are checked separately. No inferred maker, date, original grouping, stock, replacement fit or dimension is generated. The rendered copy is the already-reviewed literal observation.

The pilot processes nineteen exact archive groups in eleven evidence batches. The owners are five existing canonical surfaces: archive home, cocotte archive, baking-dish archive, grill archive and Le Creuset Dating Guide (each EN/FR). Contextual links at existing anchors open the corresponding additional photographic comparison; each card links to its archive specimen, and a reciprocal link adjacent to the non-sale notice reaches the exact comparison. Missing or invalid owner, anchor, reciprocal language, record, expected media, non-sale marker or gallery/commercial ownership removes both directions for the affected evidence; independent qualified members proceed. Duplicate or malformed input is rejected. No new URL or inventory change. The normal authoritative build runs before this projector and regenerates the source owners; applying the projector again to its emitted owners is idempotent, including the later commerce render.

## Reuse

For a later released archive-only group, add a reviewed row in the versioned manifest, selecting one or two specifically relevant photos and their existing observed finding indices. Pin record and exact full/small media digests from the public photo release registry. Identify one existing bilingual self-canonical owner and an exact shared HTML comparison anchor; check that the owner intent genuinely answers the collector's question. Never infer identity from category, title, colour, photo similarity or commercial listing. Validate both languages before admitting an edge. Keep held/private evidence, customer data and original archive positions outside public repository.

## Gates

Independent baseline/candidate Pages stages both contain 3,386 files. Exactly 48 existing HTML files change (38 specimen references, 10 bilingual owner pages); stripping the managed bridge markup recovers byte-identical prior HTML. No files added or removed; both sitemaps (263 main, 556 archive), both OpenAI product feeds and stock manifest are byte-identical. No additional paid calls. Unit tests cover exact scope, all 19 edge pairs, stale record/full/small pins, missing/duplicate owner anchor, missing language reciprocity, non-sale marker, malformed inputs and idempotence; the browser suite traverses all 19 edges in EN/FR on desktop/mobile, with and without JavaScript.

This is a draft; exact hosted CI, scoped owner approval, deployment and origin verification remain separate gates. The previously unconfirmed origin is not recast as an outage or indexing result.

The first hosted attempt (51596106620) passed all new bridge journeys but caught two existing mobile navigation timeouts on affected owner surfaces (Dating Guide footer/privacy and FR cocotte-number return). The candidate was kept as a draft. The photo comparisons are now native, initially collapsed details to avoid extending the initial mobile layout or loading new panels before the user chooses the anchor and opens a summary. Reopening after return is tested with and without JavaScript. No existing test was weakened. Full exact-head CI must pass before any approval request.
