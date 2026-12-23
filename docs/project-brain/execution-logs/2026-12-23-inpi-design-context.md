# INPI design-context pilot — 23 December 2026

Status: draft validation only, not merged, deployed, origin-verified or indexed. Scope: two existing owner pages in English and French; no new canonical routes, source assets or commerce changes.

## Reviewed public evidence

- [FR93645-001](https://data.inpi.fr/dessins_modeles/FR93645-001?q=#FR93645-001), Le Creuset SARL mono-grill. Filed 23 November 1967; published 2 August 1968; bulletin 1968-03 p81, reproduction 111551. Registry reproduction shows a round shallow grill, straight parallel ribs, rim projection and long loop wire handle. Existing archive owner photo `img/archive-specimens/round-ribbed-grill-plate-with-a-folding-wire-handle-ce13b7d9a9/view-1.webp`, SHA-256 `d1b639e7ba6a0cebe048aa0dabd87f0ad4e5cc1b38cea4d4ee0118de341bce1b`, closely resembles these features. Its underside is not documented; maker, exact registered design and manufacture date remain unconfirmed.
- [FR108915-001](https://data.inpi.fr/dessins_modeles/FR108915-001?q=#FR108915-001), Le Creuset SARL fondue service. Filed 1 February 1973; published 18 May 1973; bulletin 1973-02 p40, reproduction 137660. Registry reproduction shows a rounded tapered open pot, paired short grips bent down at ends, six forks and an enclosed heater. The actual existing owner photo `items/vintage-le-creuset-fondue-set-complete-cast-iron-o/cover.jpg`, SHA-256 `5276e642cdcc076c3cb7f6a700d6df40351cf7b3e98a6ca8ee3d5c59e8a57e08`, has comparable vessel and fork features but a distinct open cradle support. No same-model or manufacture-date conclusion.

No original INPI image is reproduced. Both notices and owner photographs are cited as links. Photographs are byte-pinned, with context suppressed if the pin or owner/photo association is unavailable. Product descriptions, stock status, price, buyer aids, Offer, and feed generation remain unchanged.

## Local validation

Baseline main 691d53b279ad47fcf64453a1d2d0156c34539f19. Isolated baseline and candidate build both passed. Unit tests 470/470 including three focused tests. Four rendered owner pages differ from local baseline only by the added editorial section; all existing canonical/hreflang retained. Identical SHA-256 before/after for main sitemap (27cfc075e918cfd18b1cd6a6daac44a71fb9940efb5f9d058263a5f16a1ad19d), archive sitemap (885f7647103e93f564e83d05513c0e61e6dc94abddf2056fb8922f72bd7f3cd7), manifest (509641272b173f06a17f72e37e666841f0a00c4a75cfb26fc85a1f51808e023e), regular and Europe normalized feed projections (50 rows each).

Eight no-JavaScript desktop/mobile browser cases are prepared; local browser launch blocked because /usr/lib/chromium/chromium is missing. Require ordinary exact-head CI and production checks before any release. This is not a production or indexing claim.
