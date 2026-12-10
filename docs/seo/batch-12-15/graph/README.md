# Archive-First private projection, steps 121–130

Run from `batch121_agent`: `python3 graph.py ../batch11/workspace ../batch03/private/ranked-opportunities.csv fresh-output`. Tests: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v test_graph.py`. No dependency installs. The existing Vintage archive validator is called as a read-only subprocess. Source is the PR #139 working snapshot and its generated archive/owner sitemaps, not a rescan of the next cohort. The separate private signals read the pre-existing 405-key matrix card counts; no raw auction material is accessed.

| Step | Preview tooling |
| --- | --- |
| 121 | Inventory of 18 extant public specimen records, each with a verified EN/FR published route in the snapshot. 18 is the physical-record baseline, not the number of newly added locale URLs. |
| 122 | Typed evidence graph. Editor's brand bucket, directly observed named wordmark and observed Champagne house are different kinds. A label is never converted into a confirmed manufacturer. Exact reviewed scope corrects one broad catalogue type. |
| 123 | Maker × vessel cohorts by exact wordmark role plus type. Cousances saucepan set is not a cocotte; Nomar archived under legacy Staub bucket is not a confirmed Staub maker claim. |
| 124 | Model reference grouping. Automijoteur is scoped to its published object. Coquelle/La Mama/Futura remain owner-route leads without approved specimen joins in this baseline. |
| 125 | Specialist grill plate vs grill pan, fondue parts and lever corkscrew cohorts from known types. Standalone intent and publication require separate evidence and approval. |
| 126 | Moët, Pommery and Veuve Clicquot house/ice bucket cohorts link evidence to the established guide without a factory attribution. |
| 127 | Copper: no reviewed archive specimen explicitly supports a copper vessel group in this baseline; existing copper owner and private signals remain separate. |
| 128 | Ceramics: no reviewed ceramic material assertion for the brown rectangular dish; do not infer material from the shape or appearance. Existing Longwy owner is retained. |
| 129 | Tableware: known owner retained, no unsupported maker/material or valuation links, no publication. |
| 130 | 18 private non-sale archive cards, nine with exact hash-pinned public first-party thumbs and nine link-only legacy cards. Public links use existing archive URLs. No availability is inferred; commerce joins and module insertion remain separate release steps. |

Actual output contains 39 entities including specimen nodes, 39 edges, 19 private candidates across 9 families, 8 with an evidence-backed owner-module review path, 0 public-ready. No source path, buyer info, third-party image, or raw text emitted. The output is a noindex local review; it is not included in build, sitemap, shipping, stock or updated Search Console. No live writes. Viewpoint/identity assertions are not inferred by visual similarities or from private title keywords.
