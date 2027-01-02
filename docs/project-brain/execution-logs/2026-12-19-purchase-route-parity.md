# CC-N081–090 purchase-route parity

Preview candidate based on main `83526641459ea04e76b71a56f5b72dd43b7248e2`. The change adds browser coverage and this record. Generated public output has zero content, canonical, stock or tracking changes.

| Steps | Evidence and decision |
|---|---|
| CC-N081–082 | An existing Search Console Web export contains dated rows from 30 September through 4 December 2026. It lists both Cousances shop canonicals in the landing-page table and provides a separate query table. That export cannot assign a query to either owner. The later sitewide Web snapshot from 13 November through 10 December also lacks an owner-level query and conversion join. Hold title and description edits pending an authorized finalized query-by-page observation that supports a distinct change. |
| CC-N083–085 | The EN fondue buying guide and FR Cousances 24 guide render two current, relevant cards each from the built regular catalogue, with real product destinations. The checks confirm maker/category relevance, source eligibility, populated card content and mobile fit. The existing shared placement check also covers ten routes at two viewports, plus empty and stale catalogue cases. Hold wider rollout and placement changes pending a distinct evidenced need. |
| CC-N086 | The normal build serves the same public item and price through localized Product/Offer data, the on-page price and the enhanced purchase and offer dialogs. The available regular example opens the two distinct WhatsApp drafts with its canonical reference and current asking price. The sold example shows SoldOut and opens only a similar-piece WhatsApp draft, with the previous price omitted. Popup navigation is intercepted and fulfilled locally. The new tests use only read requests, leave the form empty and verify zero writes. |
| CC-N087–089 | Purchase copy explains that confirmation of availability, shipping and payment follows by email. Offer dialog copy describes a non-binding proposal, and the localized shipping link resolves. The test checks the existing local intent events separately from successful submission. Qualified enquiries, offers, orders and commercial lift lack verified attribution for these placements. Hold funnel or FAQ changes until there is a reproducible customer question or measured gap. |
| CC-N090 | Preview only. The test selects available and sold regular records from the generated manifest, and checks the two existing guide owners on desktop and mobile in FR and EN. Archive and SEO opportunity work use separate paths. Existing live delivery and order outcomes are outside this preview. |

Run `npm run test:e2e -- tests/e2e/purchase-route-parity.spec.js` from the normal site entry point. See the [metrics baseline](../METRICS.md) and [placement scope](../features/INTERNAL-ADS.md).

Local preview passed the normal build, 404 unit checks, eight new read-only browser cases, 26 existing mocked shop cases, and 24 existing Chromium placement checks.
