# December 17: attribute the inscription, not the archive title

## Starting point

[PR #217](https://github.com/antibes-apart/vintage/pull/217) passed [CI 50097082431](https://github.com/antibes-apart/vintage/actions/runs/50097082431) and deployed on `5cf9e1801e9883edbb6e8419bf82213a2f1a576e` with [Pages 50098905310](https://github.com/antibes-apart/vintage/actions/runs/50098905310). Real HTTPS checks confirmed eight localized optional WhatsApp drafts (exact public title and canonical), explicitly archived status, two negative controls without a new action, and the unchanged sitemaps and France discovery feed. No messages were sent; conversion impact is not yet measured.

## Current release candidate — CC-N100-033/034

The existing bilingual Automijoteur archive specimen shows “31” under the lid. Its former title said “Nomar Paul Bocuse” and the maker directory grouped it under Staub, also producing a Staub-linked catalogue shelf. A corporate relationship or a seller label is not a maker mark. Keep that label in the evidence note for historic search context, but no longer present it as a manufacturer, signature or endorsement. The current record classifies the maker as unconfirmed, keeps the legacy canonical in both languages and keeps the original measurements, condition report and photographs. The sales shelf is replaced with an ordinary catalogue link; the archived specimen remains explicitly not for sale. The makers guide now accurately calls the label historical.

Acceptance: 316 full local unit tests pass; 2,635 deployable files. Exact stage diff: six existing pages (paired specimen, archive directories, makers guides), plus archive sitemap freshness dates for the cited specimen pair and archive index pair only. Same membership and image URLs (254 main /392 archive), same photo bytes, catalogues, Business Hub feed, enquiries, and inventory. No new URL or asset. Photo-review fingerprints were refreshed against metadata-only edits and continue to point to identical photos in the buying and Portuguese inspection guides.

Next: require exact GitHub unit/build and FR/EN mobile/desktop acceptance and independent live verification of both guide-to-record journeys and sitemap membership after Pages. Do not treat this correction as new evidence for a Staub family or for promoting any private candidates. All stock and reporting workstreams remain independent.
