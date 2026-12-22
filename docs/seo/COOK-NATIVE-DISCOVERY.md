# Cook native-market discovery contract

This extends the existing operator-controlled Search Console → private review → DataForSEO → analysis sequence. No new workflow schedule, provider credential, automatic dispatch, standalone publication or additional budget. The assistant still selects each query and decides whether a second or third round answers a material unresolved question; the protected runtime validates receipts and caps each round at four tasks and the whole cycle at USD 0.50. Research results are not permission to publish a page.

## Provider scope

Source: [DataForSEO Labs supported locations/languages](https://docs.dataforseo.com/v3/dataforseo_labs/locations_and_languages/), [official CSV](https://cdn.dataforseo.com/v3/locations/locations_and_languages_dataforseo_labs_2026_11_02.csv), published 2026-11-02, verified 2026-12-22 (7,395 bytes, SHA-256 `4634f2437cca5cd8edb773114dfe6bc9e89864d9b8b5154f246901b09bf8a6b3`). It supports Google Labs country-language combinations below. Luxembourg remains covered by the 17-country Search Console observation scope, but the official snapshot contains no LU Google Labs row; do not silently substitute another market or claim support.

| Market | Location code | Research languages |
|---|---:|---|
| AT | 2040 | de |
| BE | 2056 | fr, nl, de |
| CZ | 2203 | cs |
| FR | 2250 | fr |
| DE | 2276 | de |
| HU | 2348 | hu |
| IE | 2372 | en |
| IT | 2380 | it |
| NL | 2528 | nl |
| PL | 2616 | pl |
| PT | 2620 | pt |
| RO | 2642 | ro |
| SK | 2703 | sk |
| ES | 2724 | es |
| CH | 2756 | de, fr, it |
| GB | 2826 | en |

Search Console market geography is not search-query language. Paid DataForSEO discovery is not commercial feed activation. Existing exact localized-owner eligibility remains intact for FR/EN; the new research-only disposition allows a native query to use an independent FR/EN source owner as evidence, without asserting a route in that locale.

## Private reviewed seed entry

Use the existing pinned private `cook-private-reviewed-seeds/1` document and protected operator command. For a genuinely distinct, newly proposed phrase, choose the disposition `localized_discovery_research_only`. It accepts a query not already present in the GSC export or ranked FR list. Retain the existing source identity, proposal and review digests, exact website commit, numbered round and private budget receipts. Example is entirely synthetic:

```json
{
  "phrase": "fictional bräter erkennen",
  "review_reason": "Explore a distinct native identification question from the photographed example.",
  "disposition": "localized_discovery_research_only",
  "market": "DE",
  "language": "de",
  "canonical": "https://cookandcollect.eu/en/archive/fictional-oval-cocotte.html",
  "stock_or_archive_record": "archive/fictional-oval-cocotte/info.json",
  "website_commit": "<exact deployed source commit>",
  "gsc_period": "week",
  "gsc_sha256": "<exact private finalized Search Console report SHA-256>",
  "intent": "identify_date",
  "evidence_language": "en",
  "evidence_phrase": "identify fictional oval cocotte",
  "native_review": "agent_reviewed_native_intent",
  "distinct_question": "Which native identification terms describe this photographed object family?",
  "semantic_anchors": [
    {"native": "fictional bräter", "evidence": "fictional cocotte"}
  ],
  "market_observation": "not_observed_in_returned_market_rows"
}
```

All phrases are private. This entry refers to an existing verified regular available catalogue owner or a released photo-pinned archive specimen. For archival buying-interest research, use the exact archive record; this never establishes stock, a product recommendation or an Offer. For current item buying intent, regular available catalogue evidence remains mandatory. Curated/hidden and sold stock are excluded from that catalogue evidence. The source-side translated phrase must be supported by the exact record and intent; reviewed semantic anchors must occur in the native phrase and source identifying tokens. The runtime verifies these literal bindings, not the semantic correctness of an arbitrary translation; the assistant is responsible for native intent and meaningful correspondence. Avoid recipes, generic unrelated phrases, personal details, duplicate questions and unreviewed keywords.

The exact same-day finalized GSC snapshot and its period/country scope are required. Use `observed_in_returned_market_rows` only when there is a positive row for that market in the chosen period, otherwise `not_observed_in_returned_market_rows`. Both are observations of returned rows, not total demand. Never manufacture a native query occurrence, claim that zero returned rows means zero searches, or claim a country/language is active commercially. An unobserved-market research hypothesis is valid within the authorized scope if the assistant has independently selected the exact relevant archive/stock evidence.

The deployment evidence check uses `evidence_language`, not the query locale; it independently verifies the exact built canonical from the approved Pages artifact. Paid results from discovery have `canonical: null`, `evidence_owner: <existing source URL>`, and `research_only: true`, with the provider market, language and location explicitly recorded. Interpret these as evidence for choosing the next action, not an already existing localized target. The legacy protected adapter explicitly rejects this new disposition; only the regular reviewed operator route supports it. All existing cumulative budget, no-retry, receipt, prior-round and publication gates remain unchanged.

## Offline verification

Tests cover every official locale, unsupported Luxembourg and non-scope markets, no exact native GSC phrase needed, current country observation integrity, exact source record/photo and translated anchors, invalid stock and recipe rejection, private receipt expiry, cross-locale artifact evidence, research-only output, and a complete synthetic DE/NL/RO three-round operator flow with immutable prior claims and cumulative cost accounting. No provider credentials or real paid requests are used. 
