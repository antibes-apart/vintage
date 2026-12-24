# December 24 — sold reference navigation and locale scope

## C37, C40, C41

Main inspected at 2eacb13f1945bae6391ccd485cfc25f5bb160aaf. The two exact regular product data records (Fontignac 31 cm and Cousances crêpe pan No. 5) are sold. Both are published references, not stock. The tracked collection HTML is stale for some records; the freshly built manifest/pages, not checked-in HTML, own current status. The existing Fontignac maker-guide link remains; the crepe-pan maker link remains. The new small editorial links reach the separate existing category archive owners only, not a replacement product or purchase claim. The generated owner must be valid in both languages and the generated sold product status must be consistent. The link fails closed if a record or theme changes; related cards and transaction handling are untouched.

The legacy URL contract is still the existing same-language Worker map plus JavaScript fallback. A JS-disabled, Worker-free static page formerly displayed Loading; the candidate template now displays direct links to the existing sold list and available collection in that locale instead. It does not create redirects or change query handling. CI tests exercise both sold pages and the static legacy fallback; production Worker behavior is deliberately unverified.

## I44–I50

- I44: existing Dutch /nl/guides/vervangend-deksel-gietijzeren-braadpan-opmeten.html and German equivalent already offer the exact physical measurement task; current Dutch provider output is generic size, not verified lid fit demand. Carry #268 without creating a second canonical.
- I45: /de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html is the equivalent owner; existing locale-cluster tests verify shared evidence, reciprocal alternates, distinct self canonicals, sitemap membership, no invented diameter and no purchase product. German results do not prove demand for new markings content.
- I46: UK Doufeu content already prepared in independent draft #344. No duplicate here.
- I47 and I48: weak Italian Nomar and Romanian bucket searches are held, not absence-of-demand claims.
- I49: other supported markets await evidence-backed distinct questions rather than automatic translation or paid filler.
- I50: existing locale pair source and tests checked; generated validation is part of candidate CI; future approved releases still require direct origin verification.

No change to prices, stock records, product schema, transaction actions, feeds, sitemaps or canonical destinations. No new URL, usage charges, publication or direct production claim. Exact draft CI and final owner approval remain gates.
