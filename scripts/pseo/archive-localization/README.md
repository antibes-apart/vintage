# Archive localization previews

A single locale compiler renders locale variants from the same reviewed cross-locale evidence and selected market-purchase instructions. The champagne module is revealed only when the normalized support and reviewed first-party selection survive. Exact prior route owners override generated localization routes, with a collision check. Alternate-language menu links stay inside the offline preview; no live hreflang, sitemap entry, written guide index, or inventory edit. The localized text, labels and buyer instructions are inputs, not custom per-page rendering routines.

- FR and EN champagne pages retain their present owners. Do not copy the FR variant alongside the Batch 05 version: keep one FR insertion into the authoritative existing guide.
- NL uses the existing Dutch Doufeu guide for both NL and Dutch-speaking BE. Localized buyer language states destination and postcode, with existing English collection/shipping links labelled EN. FR copy covers France and francophone Belgium.
- DE/IT extend a common vintage Champagne search theme: saved estimates for generic queries were 110 and 170; they are not volumes for the maker-stamp pages, and not traffic forecasts. ES/PT are lower-confidence language previews; the saved Spanish house-level signal is a proxy, and the proposed Portuguese intent is unmeasured.
- No prices, bundles, tariffs, sales or historical facts are derived from seller tags. The availability resolver uses the existing verified stock policy; without any confirmed reservation-aware feed the current renderings say availability unknown. No checkout or enquiry is submitted.
- Production needs the authoritative guide build hook plus site-owned sitewide locale/hreflang work and a separate release decision.

From the review workspace, use the actual pinned Batch 04 checkpoint and offline assets:
```sh
python3 scripts/pseo/archive-localization/checkpoint.py \
  /private/batch04/preview-optimized-input.json /private/localized-input.json \
  /private/live-sitemap.xml
node scripts/pseo/archive-localization/localize.cjs /private/main-engine/engine.cjs \
  /private/localized-input.json /private/batch04/assets
```
For the targeted Node tests set `CC_LOCALE_CHECKPOINT`, `CC_ENGINE`, `CC_ASSETS`, `CC_MEDIA` to those pinned artifacts and the shared archive media source. Chromium uses the saved local browser with offline network. Seven Node checks and fourteen mobile/desktop route checks passed.
