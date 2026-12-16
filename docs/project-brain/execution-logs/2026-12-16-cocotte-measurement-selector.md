# CC-N100-064–065 — Review gate for comparable cocotte measurements

**Outcome:** Tested offline. Neither measured example qualified for a new comparison or selector. No production page, index request, enquiry or data collection changed.

The existing measurement adapter distinguishes an opening from an overall handle span and excludes listing readings whose axis is unknown. This separate, non-publishing prototype checks the next oval cohort before anyone proposes to add it. It keeps short and long opening axes separate, requires both endpoints on the inside rim for a reviewed opening, checks pinned evidence against bytes and canonical specimen membership, and never derives capacity from dimensions or a model mark. A future useful-volume figure would need a declared common fill point and independent recorded fill and measured-volume views. It would be a measurement of one specimen, not its maker's capacity specification.

## Real examples and acceptance

- Both French and English public detail pages for the Le Creuset with an F under the lid and the oval Fontignac returned self-canonical HTML and link to their tape photos. Four exact public photo bytes match the existing originals. The source URLs follow the ID and filename in `oval-cocotte-evidence.json`. Both long-axis photos place the tape hook on the grip side; the photographs do not settle an inner-rim zero. The short-axis photos are useful to request or retake a dimension but were likewise not admitted as exact same-method endpoint evidence. No statement about present availability or ordering is inferred.
- Run `node --test docs/project-brain/execution-logs/monitor/selector-evidence.test.cjs`. Seven cases passed, including mismatched axes or units, missing/modified photos, duplicate inputs, the reference fill point, and zero emitted measures for the actual held candidates.
- **Next:** Reuse the current guide/archive owners. If clear same-method photos of two published specimens become available, compare that one axis with approximate intervals and link to the source views. Wait for separately measured volumes before any capacity-based selector. No release from the current inputs.

## Previous verified production change

PR [#203](https://github.com/antibes-apart/vintage/pull/203) is already live: PR CI 49866318347; squash `47a3f4ebb5339af3e41ca77523060cb6ede3288e`; exact Pages 49868149368 green. Direct HTTPS checks: 18 existing product pages, four archive destinations, two sold controls, 252 main and 392 archive sitemap routes unchanged. This gate does not modify that release.
