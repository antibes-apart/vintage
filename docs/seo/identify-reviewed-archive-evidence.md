# Reviewed Identify Agent visual evidence at archive build time

`npm run build` uses the ordinary archive renderer. If
`archive/identify-reviewed-evidence.json` is absent, archive objects build
unchanged. The deployment stage does not copy this source file to the website.

The bundle (`CC-IDENTIFY-PUBLIC-EVIDENCE/1`) is an approved public-safe projection,
not the exported Identify Agent result. Omit unknown claims. Do not copy model
prose, private paths, private lot ids, raw/third-party media, or buyer data.
Each entry requires an independently approved observation and supplies a public
specimen slug, current public record SHA-256, full public view path and SHA-256,
and extraction version. Set `cacheKey` using
`visualCacheKey(photoSha256, extractionVersion)` from the bridge module. A
private cache using that key may reuse extraction candidates for an identical
image/version, but never substitutes for the publication review. Both file
hashes are checked again against the approved public release pins.

Supported types are literal inscriptions with a visible location and enumerated
observable construction details (handles, pouring spout, concentric lid ribs,
base ring). EN/FR use the same narrow typed value. A literal mark does not
automatically become a model, size, date or manufacturer. No evidence is copied
onto another object or introduced into the public graph as an attribution.
Recipes can add supported observation types without custom per-object rendering.

Source handoff is not yet automated: rev007's catalogue table values remain
AI-extracted and unverified, owner unit confirmation is document-only, and the
normalized evidence snapshot and local read-only D1 index are not present in
the current workspace. The existing read-only Identify Agent documentary query
requires both. Online identification was not called. Supply an approved typed
same-specimen evidence export (or restore the verified normalized inputs plus
local index to develop one), rather than putting the private catalogue or
model output in this repo. Do not arm a bundle until its claim scope, source
authorization and exact specimen/photo binding are verified.

Test: `node --test tests/archive-identify-evidence.test.js`. The real record and
published view fixture exercise rendering and URL stability; the test does not
claim a new observation, a new review, or deployment.
