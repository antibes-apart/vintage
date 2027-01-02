# Interactive dating tools

Run `npm ci` and `npm run build`. The last build step generates three routes under each of `/en/guides/` and `/fr/guides/` and adds the links to the existing Le Creuset dating guide. The route names are `vintage-cookware-dating-tools.html`, `le-creuset-dating-tool.html` and `cousances-dating-tool.html`. Leave the original guide content and URLs intact. The source templates for PR #363 are outside this change.

## Evidence and coverage

The two makers have 112 selectable families and 246 signatures. Of the 229
signatures with at least one projected observation, several share visible traits.
The other 17 lack enough public detail for signature matching. No trait is
filled in for a visitor. A family-level estimate can stand without a signature.

| Vessel category | Families | Signatures | Construction | Acquisition phase only | Context only | No interval |
|---|---:|---:|---:|---:|---:|---:|
| Cocottes | 33 | 68 | 18 | 2 | 3 | 10 |
| Oven and serving dishes | 29 | 63 | 17 | 0 | 0 | 12 |
| Fondue | 14 | 24 | 13 | 0 | 0 | 1 |
| Pans and grills | 22 | 43 | 17 | 2 | 0 | 3 |
| Saucepans | 13 | 47 | 11 | 0 | 0 | 2 |
| Open pots | 1 | 1 | 0 | 0 | 0 | 1 |
| Total | 112 | 246 | 76 | 4 | 3 | 29 |

Two classic Le Creuset families can support working estimates. Another 74
families have conditional comparisons. Four named Cousances families can
show only a broad acquisition phase after confirmation of the cast-iron body
and full inscription. The remaining 32 have no specimen interval. Three
of these have documented model context. The 43 exclusions from the wider
registry include accessories, supports, tableware and a standalone lid.

The filter keeps the complete two-in-one saucepan distinct from its lid.
A multi-well escargot dish has an identification path without a flat-base
estimate. Open dishes cannot receive the lidded G3 generation. The distinct
dark-base comparison applies only to eligible fondue vessels. Cross-model
transfers require positive confirmation of cast iron and comparable construction.
The retail history of a pouring saucepan cannot establish its production date.
A lid-only comparison cannot trigger a body colour refinement or a completion.

The shared engine uses the export’s option IDs, candidate families, observed signature traits, conditions and priorities. A construction detail can match several variants. Origin marks only refine a fully examined early foot. A precise raised wordmark takes precedence over the finish of a smooth base. A conflicting early base stops a combined estimate. Separate the mark on the body from writing on the lid. AC alone cannot establish the acquisition phase. The conditional Doufeu comparison needs the marked body, the specific lid inscription and the radial peripheral return. Named finishes can suggest a narrower comparison beside the original estimate. A generic hue or a catalogue entry cannot date a specimen.

## Reproduce the approved snapshot

The private Family Memory repository is authoritative. Use the source revision in `scripts/dating-tools/publication.json` and keep private audit files outside this checkout. The exporter reads the existing operational registry, V2 policy, family source packs and named-finish definitions. No API, inference, vector search or database is involved.

1. In the source checkout run `node --test scripts/dating-tools/export-public.test.mjs` and `node scripts/dating-tools/export-public.mjs /path/to/public.json`.
2. Compare that file byte for byte with `data/dating-tools/family-memory.public.v1.json`. For a reviewed update, replace only the public JSON, update the commit and SHA-256 in the publication file, and review any changed image associations and hashes. Never copy the private audit, source catalogues or member records.
3. Run `npm run test:unit` and `npm run test:e2e -- tests/e2e/dating-tools.spec.js` after installing Playwright Chromium. Check the two guide entry points, results, language links, no-JavaScript route, mobile keyboard focus and the Pages staging output. Release separately after approval.

The build verifies exact snapshot bytes, content version and cross-references before inlining data. Historical references are outbound links, with no automatic requests. To add a maker, review its families and photos upstream, supply a new brand entry and bilingual card copy in the builder, and add tests for its reachable rules. The engine has no maker-specific date table.

## Photographs

The reviewed catalogue in the projection uses 16 original Cook & Collect images already published in bilingual guides and regular catalogue listings. Each has a `sourcePage`, an image path and a bilingual caption. The publication file pins their SHA-256 values. The builder checks both language pages and current manifest membership for listings. A removed, changed or unpublished photograph is omitted. Review a replacement before updating the pin. The editorial examples in this folder are reference material only. No private archive image, third-party illustration or image copied from a historical reference is licensed by this change. The three illustrated design choices are Doufeu, Coquelle and La Mama.
Other choices use descriptions, including all 103 added family selectors.
Shared shape and feature illustrations are examples only. No new family-specific
image rights were presumed. A raw iron surface has no verified photograph here.

## Optional global counter: release gate

The static site does not write or read counters by default. A completed supported
estimate can increment a private per-maker aggregate, once per attempt. Only the
global total is exposed, and only from 100 sessions onward. No brand subtotals
are returned: subtraction must not disclose a small brand count. These are
sessions, not distinct objects or people. Repeated visits can still affect totals.
No answers, photos, referrers or identifiers are stored in D1. The browser
honours Global Privacy Control and the endpoint honours Sec-GPC.

The optional Cloudflare adapter in `scripts/dating-tools/counter-worker.mjs`
requires a private `DATING_COUNTS` D1 binding and a `DATING_RATE_LIMITER`
binding for writes. The limiter receives the Cloudflare-provided client IP as
an ephemeral key; the application does not persist it. Missing or failed
limiting blocks writes. Configure a conservative limit and verify the binding
in a staging environment. Rate limits are not proof of distinct visitors.

Activation requires separate owner approval for infrastructure, privacy and
release. Verify that Cloudflare can route the exact same-origin
`/api/dating-counts` path to the adapter without disrupting GitHub Pages;
do not assume DNS proxying is enabled. Provision and migrate the private
binding, test the route and rollback, then set `CC_DATING_COUNTER_PATH` to
that exact path for the approved site build. Never point it at the commerce
events endpoint. Until all checks pass, leave the environment variable unset.

## Review without publishing

The Dating Tools PR's unit workflow uploads a `dating-tools-review` artifact
for the exact reviewed commit. Download and extract it, then run
`python3 -m http.server 8080` from the extracted directory and open
`http://localhost:8080/`. The six pages and their assets are local, counters
are disabled, and the bundle carries noindex metadata. Other site links point
to the public site. The preview is not a production deployment.

To generate it after a local build, run
`node scripts/dating-tools/preview.cjs /path/to/empty-directory`. Choose a
directory outside the checkout. The output contains only public projection
data and validated public assets.


The website also pins the public editorial catalogue by checksum. Its Futura
photograph is tied only to the two reviewed Futura design IDs and appears as an
illustration, not a date. The build checks both language guide pages and the
image hash before including it. Removing or changing the photograph requires a
new editorial review and checksum update.
