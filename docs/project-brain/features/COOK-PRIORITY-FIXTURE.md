# Cook synthetic opportunity backlog

[Finalized-window rehearsal](COOK-GSC-RESEARCH.md) now checks the
[expected backlog](../../../scripts/seo-opportunity/fixtures/priority-expected.json)
in PR mode. Its five groups use invented observations and reviews. No score
is a measured result, a new priority on the roadmap or permission to act.

## Verification

From the repository root run
`python3 -m unittest discover -s scripts/seo-opportunity -p test_priority.py -v`.
This exercises the same producer and consumer commands as the
[hosted workflow](../../../.github/workflows/cook-gsc-research.yml) in separate
temporary directories. The regular SEO fixture suite discovers the tests too.

Only ci-fixture adds the schema 2 digest. The producer binds the reviewed seeds,
synthetic demand, [period signals](../../../scripts/seo-opportunity/fixtures/priority-signals.json)
and [review index](../../../scripts/seo-opportunity/fixtures/priority-review.json).
The consumer verifies the independent producer digest and runner identity,
rebuilds the exact summary from its own checkout and claims the cycle before
ranking. A versioned expected result guards against unreviewed scoring drift.
The public priority receipt contains action codes, output digest and disabled
dispatch and publication flags. Manual synthetic modes keep the previous
schema and do not run this consumer.

The scenario uses 21 December 2026, 02:20 Paris as its review clock. Only
the exact four inclusive windows ending 17 December (or the preceding
disjoint 28 days) qualify. The per-intent counts are extra synthetic inputs
bound to the same cutoff. They are not extrapolated from the one-row GSC
transport test. No live data enters this path. Runner-local claims prevent
repeated reads on the same database only. There is no cross-run store or
provider authentication.

## Interpreting the fixture

| Factor | Points | Interpretation |
|---|---:|---|
| Demand and trend | 25 | 15 × log(1 + volume) / log(1001), capped at 15, plus 10 × current / (current + previous) impressions |
| Evidence readiness | 25 | Reviewed public object support and editorial readiness |
| Commercial relevance | 20 | Relevance to an eligible visitor decision |
| Organic feasibility | 15 | 100 minus organic difficulty, scaled to 15 points |
| Programmatic scale | 10 | Reuse across related evidence-backed objects |
| Seasonality | 5 | Reviewed timing signal |

The 15/10 split and volume cap are fixture assumptions. A pair of observed
zero counts earns zero trend points. A missing operand leaves the trend
unknown. Week and quarter counts provide context without scoring overlapping
periods twice. Paid competition never substitutes for organic difficulty.
The score interval shows the known contribution through its maximum possible
value if all missing factors scored fully. Coverage counts known weight.
Sort eligible groups first by descending lower bound, then coverage, then ID.

The pilot engine supplies grouped variants and public evidence paths.
Its legacy score and queue decisions do not set the new ranking. Recheck
intent, factual support, evidence, commercial relevance, privacy, visitor
value and unique ownership. Reviews older than 15 simulated minutes are
ineligible. Missing gaps, owner conflicts and unsupported targets stay on
hold. An existing canonical takes precedence over expanding a family.
These checks exercise synthetic attestations and public file existence,
without verifying live canonical tags or reviewing private records.

The fixture improves the existing reference-32 guide, proposes a separate
rim comparison within the baking and serving family, and holds an already
covered wire-loop intent, an unsupported attribution and an unreviewed
candidate. Archive objects are historical evidence only. No inventory,
commercial placement, localization, mission queue, roadmap, publication
or scheduled operation changes. Real adoption would require a separately
approved private reader, current ownership verification, privacy review and
calibration against later outcomes.
