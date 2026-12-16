# December 16: Baking and serving archive photo workflow

## Previous release verified

[PR #198](https://github.com/antibes-apart/vintage/pull/198) was published at `f0190f6809f4842090de007ec347dfb82d2535d2` ([Pages 49797477035](https://github.com/antibes-apart/vintage/actions/runs/49797477035), test/build/deploy all passed). All 18 origin assertions passed: one Spanish fondue inspection canonical, three existing archive references, five exact photos, two discovery links, prior guides preserved, and 251 main / 392 archive sitemap URLs. Search indexation or sales impact is not yet confirmed.

## CC-N100-041/042 archival enrichment on existing owners

The existing bilingual Baking and Serving archive now has four comparison panels: inside opening versus base, underside and total footprint, oval base versus end grips, and inside depth versus total shelf clearance. These use 11 distinct, already-public gallery records across the parent and nested specialist sections. They do not add records, images, URLs or sale items. All 18 figures remain once per language and keep their archived, not-for-sale labels. The existing recess, open-basin, material and terrine evidence stays in place. The held candidate material from earlier work is not used.

Typed profiles verify the existing public gallery owner, the record and both image variants; they fail on missing or changed pins. The copy distinguishes where to ask a seller to measure and never derives size, model, date, compatibility or condition from an image. Local validation passed 254 unit tests, 22 exact public thumbnail/full-image hashes and a 2,630-file Pages stage. Only the two existing archive HTML owners changed in an exact staged comparison. GitHub CI and post-deploy verification remain separate release gates.

Origin acceptance: open the two `/{en,fr}/archive/reference-archive-baking-serving-dishes.html` routes; require status 200, self canonicals and reciprocal alternates; each of four new panel anchors once, 11 assigned records, 18 distinct gallery records total, and the original material and terrine anchors. Recheck all 22 image variants against the published gallery profile and require unchanged 251 / 392 sitemap counts. Resume the next eligible archival use case from observed evidence and user intent; do not treat deployment or a gallery count as measured traffic.
