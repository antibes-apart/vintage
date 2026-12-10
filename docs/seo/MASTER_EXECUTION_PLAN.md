# COOK & COLLECT — PROGRAMMATIC SEO MASTER EXECUTION PLAN

## Execution protocol

This is a fixed, sequential execution plan, not a request to create another strategy.

When instructed to execute steps 1–10, complete the entire batch before returning control to the owner.

- Do not use dates, deadlines or hourly planning for this execution backlog.
- Maintain a persistent execution tracker in GitHub.
- Assign each step a status: PENDING, IN_PROGRESS, COMPLETED or BLOCKED.
- Record the actual deliverable produced by each completed step.
- Reuse existing work instead of restarting.
- Continue automatically between steps.
- If blocked, record the reason and continue with the next independent step.
- Do not request routine owner approval.
- Do not create a commit or pull request for every generated page.
- Group changes into logical implementation batches.
- Use targeted tests during development and full regression testing at major release checkpoints.
- Consult Instant only for substantial architectural or SEO decisions.
- Do not rewrite this plan after every consultation.
- Use Codex for engineering tasks where appropriate.
- Keep the raw archive and private order information outside the public repository.
- Programmatic SEO is the primary objective. Editorial improvements are secondary.

A step is completed only when its required deliverable exists. A recommendation to implement something does not count as implementation.

## BATCH 01 — Archive integration and normalization

**Step 01.** Register the final catalogue.sqlite3 and Catalog.html from the 66-gallery update as authoritative archive sources. Reuse the existing archive adapter.

**Step 02.** Integrate the complete archive from all nine ZIP files. Preserve the final catalogue version and resolve photographs using their existing hash-based paths.

**Step 03.** Produce a machine-readable dataset manifest covering all 1,218 lots, 1,198 descriptions, 22,358 gallery associations and 21,602 distinct referenced image hashes.

**Step 04.** Map the existing archive database to the identify-agent and website architecture. Implement an adapter rather than unnecessarily rebuilding the database.

**Step 05.** Implement multilingual text normalization for French, English and other languages encountered in the archive.

**Step 06.** Detect and exclude generic promotional paragraphs, competitor brand lists and irrelevant historical boilerplate from product classification.

**Step 07.** Normalize brand attribution. Distinguish manufacturer, designer, collection, comparison brand, uncertain attribution and unbranded objects.

**Step 08.** Normalize product categories. Correct category fields containing designers, materials, brand names or incorrect marketplace categories.

**Step 09.** Separate physical objects from auction lots. Support lots containing multiple objects, complete sets and accessories without inventing their attributes.

**Step 10.** Produce the normalized dataset and a coverage report showing actual brand and category distributions. Store the reusable normalization rules.

## BATCH 02 — Attribute extraction and visual intelligence

**Step 11.** Extract model and collection names, starting with La Mama, Coquelle, Doufeu and automatically discovered additional models.

**Step 12.** Extract designer relationships, including Enzo Mari, Raymond Loewy and other designers found in the complete dataset.

**Step 13.** Extract dimensions, capacities, weights and marked size numbers. Store these as separate attributes.

**Step 14.** Extract product colours and finishes, preserving uncertainty between visual colour and official historical colour names.

**Step 15.** Extract shape, material, handle type, lid type, construction and manufacturing characteristics.

**Step 16.** Extract inscriptions, manufacturer markings, country-of-origin markings and other identification clues.

**Step 17.** Build a batch image-analysis pipeline using the existing identify-agent capabilities. Prioritize representative photos instead of processing every image with an expensive vision model.

**Step 18.** Classify useful photographic views: overview, interior, underside, lid, maker's mark, measurements and condition details.

**Step 19.** Run visual enrichment across the complete archive in manageable batches, storing intermediate results and avoiding repeated processing.

**Step 20.** Generate an enriched archive database with attribute-level provenance and confidence, including explicit unknown values.

## BATCH 03 — Programmatic SEO opportunity discovery

**Step 21.** Calculate actual entity counts and attribute combinations across the entire normalized archive.

**Step 22.** Discover scalable brand × product type page families.

**Step 23.** Discover brand × model, model × size and brand × marked-size page families.

**Step 24.** Discover brand × colour, model × colour, shape and material page families.

**Step 25.** Discover designer, collection, maker's mark and historical identification page families.

**Step 26.** Discover cross-brand comparison, lid identification, model variation and replacement-part opportunities.

**Step 27.** Discover specialized opportunities outside Le Creuset, including champagne accessories, copper cookware, ceramics, tableware and other archive categories.

**Step 28.** Combine the candidate page inventory with Search Console, existing DataForSEO research and relevant external search results. Distinguish measured demand from unmeasured opportunities.

**Step 29.** Map all candidates against existing Cook & Collect routes. Identify opportunities requiring a new page versus improvements to an existing page.

**Step 30.** Produce a ranked, machine-readable opportunity matrix containing supported entities, potential page count, demand, commercial value, evidence, competition and implementation complexity.

Do not stop at this report. Use it as the input for the following implementation batches.

## BATCH 04 — Shared programmatic generation infrastructure

**Step 31.** Extend the existing shared generator to consume normalized archive entities and page-family configurations.

**Step 32.** Implement a reusable entity landing-page template supporting brands, models, designers, categories and collections.

**Step 33.** Implement a reusable attribute landing-page template supporting sizes, colours, shapes, materials and meaningful combinations.

**Step 34.** Implement a reusable identification and comparison template driven by documented attributes and evidence.

**Step 35.** Implement a reusable documented archive-object template with stable identifiers and URLs.

**Step 36.** Implement automatic archive gallery selection, image optimization, relevant image alt text and reusable image references. Publish only assets authorized for use.

**Step 37.** Implement available-product and archived-object cards. Available objects link to commercial listings; unavailable objects link to archive records.

**Step 38.** Implement automatic internal linking between brands, models, variants, designers, categories, identification resources and commercial listings.

**Step 39.** Implement automated metadata, canonical URLs, appropriate structured data, breadcrumbs, sitemap inclusion and permanent zero-stock landing pages.

**Step 40.** Generate a private preview cohort across multiple page families. Demonstrate that adding an archive record or configuration automatically enriches or creates relevant pages without dedicated per-page code.

Run a grouped architecture and regression checkpoint.

## BATCH 05 — Generate and publish the archive-driven SEO cohorts

**Step 41.** Generate the highest-priority Le Creuset model and collection cohort, including supported La Mama and Coquelle variants.

**Step 42.** Generate the highest-priority Cousances and Doufeu cohort, including relevant models, marked sizes and identification pages.

**Step 43.** Generate the highest-priority Staub, Nomar, Fontignac and Invicta cohort using resolved manufacturer and collection relationships.

**Step 44.** Generate designer-driven page families, including Enzo Mari, Raymond Loewy and additional supported designers.

**Step 45.** Generate supported fondue, grill, food warmer, fish cookware and other specialized cookware families across brands.

**Step 46.** Generate champagne and ice-bucket page families, including supported Champagne houses, manufacturers, materials and designs.

**Step 47.** Generate supported copper cookware, ceramics, tableware and other commercially relevant vintage categories.

**Step 48.** Generate supported colour, size, shape, marking and historical variation cohorts across the entire archive.

**Step 49.** Generate documented individual archive pages where they offer distinct identification, historical or collecting value. Integrate them with the relevant parent families.

**Step 50.** Validate the generated cohorts and publish eligible pages in grouped releases. Record all newly published URLs, improved existing URLs, excluded candidates and reasons.

Do not require a fixed number of proprietary photographs when sufficient alternative evidence exists. Do not publish unsupported combinations solely to increase page counts.

## BATCH 06 — International growth and continuous scaling

**Step 51.** Build a reusable localization layer for all eligible page families, using locale-specific terminology rather than literal translations.

**Step 52.** Expand priority French and English page families based on actual search intent and commercial relevance.

**Step 53.** Expand Dutch page families targeting Netherlands and Belgium.

**Step 54.** Expand German page families based on validated opportunities.

**Step 55.** Expand Italian page families, including relevant champagne and cookware opportunities.

**Step 56.** Expand Spanish and Portuguese page families.

**Step 57.** Integrate localized purchasing information, relevant available inventory, shipping information and enquiry or purchase calls to action.

**Step 58.** Implement incremental archive ingestion. New objects must automatically enrich relevant existing pages and enable justified new pages.

**Step 59.** Implement cohort-level Search Console monitoring for impressions, clicks, indexation, CTR, search queries and commercial engagement.

**Step 60.** Produce the next ranked execution backlog using actual dataset coverage and SEO performance. Include additional scalable families, unpublished justified candidates and expansion opportunities.

Publish the updated execution tracker, release manifest and architecture documentation in GitHub.

## Publication rules

Every generated page must serve a distinct user need and provide meaningful information or commercial utility.

Use the proprietary archive, identify-agent, historical catalogues, external evidence, existing website information and available search data.

Do not invent historical facts, dimensions, designer attribution, prices or transaction values.

Do not require complete historical certainty for every secondary attribute. Publish useful supported information and leave unknown attributes unspecified.

Never present sold or archived objects as available inventory.

Do not let one blocked entity or family prevent progress on the remaining families.

## Batch completion report

At the end of each requested batch, provide:

- Completed step numbers.
- Blocked step numbers and reasons.
- Deliverables and their locations.
- Actual entity and page counts where applicable.
- Files changed.
- Grouped commits and releases, if applicable.
- Tests performed.
- Next pending step.

Do not return control between individual steps unless execution is genuinely impossible.

The owner will initiate subsequent batches using commands such as "Execute steps 11–20".
