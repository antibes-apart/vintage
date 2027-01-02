# Interactive dating tools

Run `npm ci` and `npm run build`. The last build step generates three routes under each of `/en/guides/` and `/fr/guides/` and adds the links to the existing Le Creuset dating guide. The route names are `vintage-cookware-dating-tools.html`, `le-creuset-dating-tool.html` and `cousances-dating-tool.html`. Leave the original guide content and URLs intact. The source templates for PR #363 are outside this change.

## Evidence and coverage

The reviewed projection includes 110 cookware families and 244 signatures:
33 cocottes, 28 baking/serving, 14 fondue vessels, 22 pans, 12 saucepans and one
open pot. 75 families have construction comparisons; 35 have no specimen interval,
including three with historical context only. The other 45 registry entries are
outside this vessel questionnaire. These counts are coverage, not measured accuracy.
Category, shape and model choices narrow the catalogue before construction questions.
The original nine reviewed cocotte families retain their existing interpretation rules.
An unknown model, missing observation, unsupported interval and contradiction are
distinct outcomes. Named-model context is never automatically a specimen date.

The shared engine uses the export’s option IDs, candidate families, observed signature traits, conditions and priorities. A construction detail can match several variants. Origin marks only refine a fully examined early foot. A precise raised wordmark takes precedence over the finish of a smooth base. A conflicting early base stops a combined estimate. Separate the mark on the body from writing on the lid. AC alone cannot establish the acquisition phase. The conditional Doufeu comparison needs the marked body, the specific lid inscription and the radial peripheral return. Named finishes can suggest a narrower comparison beside the original estimate. A generic hue or a catalogue entry cannot date a specimen.

## Reproduce the approved snapshot

The private Family Memory repository is authoritative. Use the source revision in `scripts/dating-tools/publication.json` and keep private audit files outside this checkout. The exporter reads the existing operational registry, V2 policy, family source packs and named-finish definitions. No API, inference, vector search or database is involved.

1. In the source checkout run `node --test scripts/dating-tools/export-public.test.mjs` and `node scripts/dating-tools/export-public.mjs /path/to/public.json`.
2. Compare that file byte for byte with `data/dating-tools/family-memory.public.v1.json`. For a reviewed update, replace only the public JSON, update the commit and SHA-256 in the publication file, and review any changed image associations and hashes. Never copy the private audit, source catalogues or member records.
3. Run `npm run test:unit` and `npm run test:e2e -- tests/e2e/dating-tools.spec.js` after installing Playwright Chromium. Check the two guide entry points, results, language links, no-JavaScript route, mobile keyboard focus and the Pages staging output. Release separately after approval.

The build verifies exact snapshot bytes, content version and cross-references before inlining data. Historical references are outbound links, with no automatic requests. To add a maker, review its families and photos upstream, supply a new brand entry and bilingual card copy in the builder, and add tests for its reachable rules. The engine has no maker-specific date table.

## Photographs

The reviewed catalogue in the projection uses 16 original Cook & Collect images already published in bilingual guides and regular catalogue listings. Each has a `sourcePage`, an image path and a bilingual caption. The publication file pins their SHA-256 values. The builder checks both language pages and current manifest membership for listings. A removed, changed or unpublished photograph is omitted. Review a replacement before updating the pin. The editorial examples in this folder are reference material only. No private archive image, third-party illustration or image copied from a historical reference is licensed by this change. Text-only options remain available where a photograph cannot distinguish a feature, including raw iron.

## Optional counters remain disabled

No production endpoint, D1 binding, migration or event registration is made here. Leave `CC_DATING_COUNTER_PATH` unset. The commercial events endpoint does not accept these sessions. Never reuse a purchase event or send questionnaire data to it.

The local mock tests the optional same-origin handler. A session qualifies once it reaches a supported estimate without a conflict. Back and colour changes do not increment it again. Starting over clears the attempt without recording a completion. The only possible request body contains the maker. It includes no answers, identifier, image, referrer or credentials. Global Privacy Control suppresses the requests. Totals combine both languages and apply the threshold of 100 independently to the hub and each brand. These are completed sessions. Anonymous aggregates cannot establish distinct objects or prevent repeat visits. Exact totals may allow a smaller brand value to be inferred by subtraction.

Before activation obtain separate infrastructure and privacy approval. Validate rate limits and abuse controls, bind the approved database to `DATING_COUNTS`, provision the reviewed schema separately, verify the handler at the same-origin `/api/dating-counts` route and reconcile the aggregate totals privately. Only then configure that exact build path with approval. The default site contains no public usage count.
