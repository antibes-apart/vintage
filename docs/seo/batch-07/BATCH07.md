# Cook & Collect archive engine, steps 61–70

Base: Vintage main b0df38b73. Reviewed archive adapter and typed scope from checkpoint 33fae83b5c5 reused without importing raw orders, data or photos. The first cohort is owner-approved subject to green checks on the activated configuration. Activation is scoped to the three listed pages and nine existing modules. No previews, ES/PT candidates, Fontignac page or archive wrappers are included. Deployment and live evidence are recorded in the execution tracker.

## Integration and verification

- The authoritative npm build now runs the same archive-release compiler after the app, editorial guides and public archive. Both ordinary Pages deploy and the issue-based catalogue workflows use it.
- Existing archive projection groups independently reviewed facts by family. Editorial additions and new standalone routes use the same Vintage engine, public styles and canonical owner rules. Projection facts were already public; counts are supporting archive leads, not proof, inventory, market demand or photo rights.
- The archive eligibility policy supports reviewed first-party, archive, museum/institutional, manufacturer and reliable external evidence. Missing images, demand metrics or inventory do not universally disqualify an informational candidate. Explicitly attached unauthorized images, insufficient utility, and duplicate ownership or aliases block release.
- The deterministic manifest includes known owner, locale, proposed indexability, reasons, evidence basis and links. Eligible local verification writes three new guides with self-canonicals, a FR and EN hub inclusion, sitemap entries, and equivalent DE/IT alternates. Scoped noindex preview writes neither sitemap nor live indexes. EN/FR general Champagne guides are broader than the two DE/IT identification and purchase guides and are not incorrectly added to that alternate pair.
- The Pages artifact is now staged by an explicit public allowlist. Source programs, private evidence/market aggregates, development data, raw item JSON and draft language variants are not uploaded. The final gate rejects staged outputs or discovery links not on the active release allowlist; fresh rollback staging excludes removed routes.
- Verified additive insertion into nine existing destination guides with original content and canonical intact. Known shop or product availability is never inferred; product links say availability must be checked and archive links are explicitly marked not for sale. No product, archive, live API, database or production content was changed in this execution.
- Verified: grouped unit suite, two viewport checks for 12 selected pages, and independent scoped review of code, archive observations, exact Champagne stamp and DE/IT alternate relationship. Hosted CI must pass before any activation.

## Owner-approved activation scope (subject to passing tests)

| New guide | Locale | Evidence |
| --- | --- | --- |
| /fr/guides/cocotte-nomar-identification.html | FR | 3 strict archive grouping leads; two existing archive references directly support a cocotte-vs-fondue identification and parts-check decision. |
| /de/guides/champagnerkuehler-vintage-stempel.html | DE | Reviewed vessel examples and locally useful purchasing questions. Archive coverage refers to vessel types, not this route's demand. |
| /it/guides/secchiello-champagne-vintage-marchi.html | IT | Same evidence and buyer intent, in Italian; reciprocal relationships only if the DE and IT pages both go live. |

Nine existing owners are in the verification manifest. Original route URLs and previous stock behavior stay unchanged.

**Held:** Fontignac has zero strict archive group matches and the existing makers guide and one verified listing already cover the exact useful features. No standalone unique indication was established. ES and PT remain local noindex only pending locale copy and buyer-path review, not for lack of a measured volume by itself. The two Batch 05 temporary archive mirrors remain excluded, since their real archive URLs already exist.

## Reproduce

From a clean disposable checkout on this branch:
1. Run npm run build and npm run test:unit. The emergency empty approval list emits none of the new paths; the approved path list enables only the reviewed cohort.
2. Run node scripts/pseo/archive-release/build.cjs --verify in that disposable checkout; it simulates indexable output without authorizing it. Optional --preview instead produces noindex HTML without sitemap/index entries. These modes are blocked inside GitHub Actions. CC_ARCHIVE_MANIFEST may point outside the publish tree.
3. Production CI runs npm run build and stages normally with node scripts/pseo/archive-release/stage-pages.cjs FRESH_EXTERNAL_DIRECTORY. The stage script refuses to package verification-only output. Only a separate owner-approved diff may activate the exact paths. Rebuild from clean source for rollback, never deploy a staging copy.
4. Following a later authorized deployment, record action run, HTTP status, rendered content, sitemap, canonical and public links in the tracker. Step 70 is complete only after live evidence is recorded, not after merge alone.
