# Archive dataset profile and opportunity matrix

Snapshot: 10 December 2026, 1,218 distinct Catawiki lots; not a count of physical specimens, quantities, historical claims or available inventory. Catawiki labels, titles and description patterns are leads only. Some lots are sets; manufacturer, design and colour associations can overlap and relisted items may duplicate physical specimens. Parsing does not grant public image rights.

## Data census

**1,218 lots · 1,198 descriptions (20 missing) · 22,358 gallery references · 21,602 distinct image hashes · 6–59 photos per lot (median 17).** Raw catalogue labels: 174 brand strings, 124 category strings. 821 lots have one recognized maker candidate in the header, 250 have mixed maker labels, 147 are unresolved (including 59 style-only). No validated transaction-price data, independent evidence claims or public photo clearances are encoded here.

| Dimension | Lots with signal | Unmatched | Distinct tokens | Main results (listing leads) |
|---|---:|---:|---:|---|
| brand header | 1,071 | 147 | 44 | Le Creuset: 870; Cousances: 168; Staub: 104; Nomar: 44; Invicta: 17; Émile Henry: 13; Fontignac: 12; Alessi / Alfra: 9; Couzon: 9; Peugeot: 7; FE Belgium: 5; Guy Degrenne: 5 |
| manufacturer mention | 1,176 | 42 | 45 | Le Creuset: 1,044; Cousances: 209; Staub: 165; Nomar: 54; Invicta: 34; Villeroy & Boch: 19; Fontignac: 18; Mauviel: 18; Émile Henry: 17; Couzon: 14; Alessi / Alfra: 12; Peugeot: 11 |
| category | 1,187 | 31 | 19 | Cocotte / Dutch oven: 589; Baking dish: 296; Frying pan / skillet: 154; Fondue: 152; Saucepan: 111; Plate / tableware: 45; Terrine: 45; Cookware set: 44; Champagne / wine cooler: 39; Ice bucket: 32; Food warmer: 23; Seasoning & cutlery: 13; Serving dish / tray: 13; Bar accessory: 12; Grill / grill plate: 12; Trivet: 9; Coffee & tea service: 7; Kettle / teapot: 6; Figurine / decor: 4 |
| category title | 1,080 | 138 | 19 | Cocotte / Dutch oven: 528; Baking dish: 291; Saucepan: 71; Fondue: 70; Cookware set: 40; Terrine: 33; Frying pan / skillet: 28; Champagne / wine cooler: 26; Plate / tableware: 26; Ice bucket: 23; Food warmer: 21; Serving dish / tray: 9 |
| model | 173 | 1,045 | 11 | La Mama: 83; Doufeu: 38; Automijoteur: 19; Coquelle: 19; Futura: 5; Grilladou: 2; Paon: 2; Screwpull: 2; Denver: 1; Fleurette: 1; Pulcina: 1 |
| designer mention | 165 | 1,053 | 6 | Enzo Mari: 103; Raymond Loewy: 38; Paul Bocuse (attribution/association lead only): 21; Jean-Louis Barrault: 6; Kristiina Lassus: 1; Michele De Lucchi: 1 |
| size mark | 541 | 677 | 45 | E: 160; 20: 53; 16: 42; 22: 37; 28: 32; 24: 29; 32: 28; 18: 25; 23: 23; 29: 22; D: 22; 3: 17 |
| dimensions | 67 | 1,151 | 42 | 16 cm: 13; 10 cm: 9; 11 cm: 9; 18 cm: 9; 24.5 cm: 9; 23 cm: 7; 21 cm: 6; 29 cm: 6; 19 cm: 5; 26 cm: 5; 30 cm: 5; 15 cm: 4 |
| colour | 236 | 982 | 11 | Red: 58; Black: 55; Orange / Flame: 54; Blue: 33; Yellow: 30; Brown: 17; White: 11; Green: 10; Beige / cream: 8; Turquoise: 3; Pink: 2 |
| material | 1,185 | 33 | 11 | Cast iron: 1,049; Ceramic / stoneware: 55; Stainless steel: 39; Aluminium: 27; Copper: 25; Plastic: 15; Porcelain: 15; Brass: 8; Glass: 4; Silver plate: 3; Wood: 3 |
| finish | 869 | 349 | 7 | Enamel: 791; Patina: 171; Matte: 55; Gradient: 25; Gloss: 15; Tin-lined: 7; Hammered: 1 |
| shape | 61 | 1,157 | 5 | Oval: 33; Round: 12; Rectangular: 9; Novelty: 6; Square: 4 |
| year claim | 0 | 1,218 | 0 | None safe to extract |
| decade claim | 68 | 1,150 | 10 | 1980s: 45; 1950s: 10; 1970s: 10; 1900s: 3; 1930s: 3; 1960s: 2; 1860s: 1; 1990s: 1; 2000s: 1; 70s (century unspecified): 1 |
| extra | 898 | 320 | 11 | Induction claim: 458; Unusual/rare claim: 323; Lid/couvercle: 229; Made in France: 224; Marks vocabulary: 171; Base marking: 50; Original box: 46; Set components: 45; Integrated handle: 5; Capacity: 3; Weight: 3 |
| champagne house | 40 | 1,178 | 11 | Veuve Clicquot: 10; Laurent-Perrier: 9; Moët & Chandon: 8; Pommery: 4; Nicolas Feuillatte: 2; Piper-Heidsieck: 2; Taittinger: 2; Billecart-Salmon: 1; Mumm: 1; Perrier-Jouët: 1; Ruinart: 1 |
| champagne house mention | 40 | 1,178 | 11 | Moët & Chandon: 12; Veuve Clicquot: 10; Laurent-Perrier: 9; Mumm: 6; Pommery: 4; Nicolas Feuillatte: 2; Piper-Heidsieck: 2; Taittinger: 2; Billecart-Salmon: 1; Perrier-Jouët: 1; Ruinart: 1 |

Interpretation: “unmatched” means absent or not reliably parsed, not proof it does not exist. Removed generic manufacturer/house lists and obvious brand biographies before extraction. Model and color tags require semantic/photo evidence; reported decades are not verified production periods. A mark such as 26 is not a measurement; 67 lots mention a unit measurement, not necessarily a known axis. “Rare” is listing wording, not evidence of rarity. House branding, retailers, makers and designers are separate roles.

## Capacity of candidate families

Each key is a distinct possible route intent **before** demand, uniqueness, rights and evidence checks. Counts under 1+, 2+ and 5+ are the number of keys supported by that many listing records, not site pages, forecasts or release gates. Counts are not additive between rows; language does not multiply capacity automatically. The internal archive card row is not a mass indexing proposal.

| Family | 1+ | 2+ | 5+ | Example signals |
|---|---:|---:|---:|---|
| manufacturer | 40 | 21 | 6 | Le Creuset (679); Staub (52); Alessi / Alfra (9) |
| type | 19 | 19 | 18 | Cocotte / Dutch oven (589); Baking dish (296); Frying pan / skillet (154) |
| manufacturer × type | 100 | 40 | 19 | Le Creuset / Cocotte / Dutch oven (337); Le Creuset / Baking dish (200); Le Creuset / Frying pan / skillet (106) |
| manufacturer × model | 9 | 7 | 4 | Le Creuset / La Mama (83); Le Creuset / Coquelle (19); Le Creuset / Doufeu (14) |
| manufacturer × designer | 6 | 3 | 3 | Le Creuset / Enzo Mari (103); Le Creuset / Raymond Loewy (34); Le Creuset / Jean-Louis Barrault (6) |
| manufacturer × colour | 42 | 17 | 6 | Le Creuset / Black (25); Le Creuset / Orange / Flame (25); Le Creuset / Red (18) |
| manufacturer × material | 60 | 28 | 8 | Le Creuset / Cast iron (655); Staub / Cast iron (47); Le Creuset / Ceramic / stoneware (15) |
| manufacturer × stated decade | 7 | 4 | 0 | Alessi / Alfra / 1950s (4); Le Creuset / 1950s (3); Le Creuset / 1970s (3) |
| manufacturer × shape | 13 | 6 | 3 | Le Creuset / Oval (12); Le Creuset / Rectangular (7); Le Creuset / Round (6) |
| manufacturer × marks evidence | 16 | 6 | 1 | Le Creuset / explicit marking vocabulary (79); Argit / explicit marking vocabulary (2); Couzon / explicit marking vocabulary (2) |
| manufacturer × type × numeric mark | 84 | 54 | 34 | Le Creuset / Frying pan / skillet / 16 (29); Le Creuset / Baking dish / 32 (21); Le Creuset / Baking dish / 28 (19) |
| manufacturer × type × letter mark | 23 | 11 | 6 | Le Creuset / Cocotte / Dutch oven / E (88); Le Creuset / Cocotte / Dutch oven / D (16); Le Creuset / Cocotte / Dutch oven / B (8) |
| manufacturer × type × mark | 107 | 65 | 40 | Le Creuset / Cocotte / Dutch oven / E (88); Le Creuset / Frying pan / skillet / 16 (29); Le Creuset / Baking dish / 32 (21) |
| manufacturer × type × measured cm or mm | 35 | 3 | 1 | Le Creuset / Cocotte / Dutch oven / 10 cm (7); Le Creuset / Baking dish / 29 cm (2); Le Creuset / Cocotte / Dutch oven / 30 cm (2) |
| model identification | 11 | 8 | 5 | La Mama (83); Doufeu (38); Automijoteur (19) |
| model × mark | 25 | 17 | 7 | La Mama / E (44); La Mama / 29 (14); La Mama / 25 (11) |
| model × colour | 13 | 8 | 1 | Coquelle / Yellow (8); Doufeu / Red (3); La Mama / Turquoise (3) |
| model × shape | 3 | 0 | 0 | Coquelle / Oval (1); La Mama / Oval (1); Pulcina / Round (1) |
| model × finish | 18 | 13 | 7 | La Mama / Enamel (68); Doufeu / Enamel (38); Automijoteur / Enamel (19) |
| material × type | 87 | 50 | 29 | Cast iron / Cocotte / Dutch oven (560); Cast iron / Baking dish (268); Cast iron / Frying pan / skillet (151) |
| type × shape | 21 | 13 | 5 | Cocotte / Dutch oven / Oval (18); Baking dish / Rectangular (9); Baking dish / Oval (6) |
| type × colour | 101 | 56 | 23 | Cocotte / Dutch oven / Black (38); Cocotte / Dutch oven / Orange / Flame (30); Baking dish / Red (23) |
| champagne house × vessel | 20 | 11 | 4 | Veuve Clicquot / Champagne / wine cooler (10); Moët & Chandon / Ice bucket (7); Laurent-Perrier / Champagne / wine cooler (6) |
| champagne cooler manufacturer | 5 | 3 | 0 | Argit (3); Couzon (3); Letang Rémy (2) |
| copper manufacturer | 7 | 4 | 0 | Mauviel (4); Le Creuset (2); Tournus (2) |
| copper manufacturer × type | 12 | 3 | 0 | Mauviel / Saucepan (4); Le Creuset / Fondue (2); Tournus / Cocotte / Dutch oven (2) |
| model co-mentions (not automatically comparison pages) | 0 | 0 | 0 | No credible automatic pairs |
| archived object evidence card | 1,218 | 0 | 0 | Reusable archive objects, not a public cohort |

## Opportunity decisions (not every key is an SEO page)

| Workstream | Search intent and competition | Evidence and usefulness | Commercial / localization / effort | Owner linking |
|---|---|---|---|---|
| P0 commercial type × maker/material/shape (including non-Le Creuset) | Transactional and comparison; shops and marketplaces compete | Big archive cohorts, type/shape need qualification; no archive offer | High; FR/EN then proven language; M | Collection, same-type available cards, archive examples, enquiries |
| P0 type × numeric/letter mark and actual measurements | Identification and lid fit; generic marks/dating guides are common | Separate marks from measured axes; define minimum useful answer. Distinct from existing guides only when evidence and SERP support it | High for buyers replacing lids or choosing size; FR/EN, later NL/DE; M–H | Dating and owner-size guide, matched shape/model collection |
| P0 house × barware type and cooler makers | Brand-specific collecting or buying. Marketplace competition high | 40 lots with protected house labels; use photos of construction or stamps when rights allow; never label a house as the maker. Merge ice/champagne cooler synonyms where intent overlaps | High DE/IT/FR; M | Champagne hub and house-specific available/archive examples |
| P1 model identification / maker×model / comparisons / variations | Identification and differentiated buyer reference; general collector guides and marketplaces | Prefer strongly backed La Mama, Coquelle, Doufeu, Automijoteur, Futura. Model × mark/shape/finish mostly sections, not separate canonicals. No automatic Cartesian comparisons | High FR/EN, Dutch Doufeu first; M | Existing vintage guide, designers collection, equivalents and stock |
| P1 Nomar/Fontignac and other makers (not generic hubs) | High-intent maker and maker×type queries; retailer pages and existing maker guide | Exact source match and example coverage before claims; manufacturers inferred from mixed text are not confirmed | Commercially relevant FR/EN; M | Existing makers guide, matching products and enquiries |
| P1 copper manufacturer/type/material and lining | Transactional for certain maker/type, identification for marks/tinning. Existing broad collector content plus modern shops | 25 copper-worded lots; few repeated maker×type keys. Start with existing maker owners; evaluate cookware type and lining as distinguishable needs | High but thinner inventory; FR/EN and DE/PT conditional; M | Copper guide/selector, Mauviel, Dehillerin, Cuivralec and exact products |
| P2 colour, finish, pattern, novelty, sets and accessories | Collector identification and purchase; broad colour searches often modern. Set completeness or matching parts can be useful | Alias color families, distinguish seller’s color term from calibrated observation; verify shape/lining from gallery. No date or rarity solely from paint or text | Medium, FR/EN then signals; M–H | Model collectors’ references, parts/measurement and matching items |
| P2 designer/period/mark dossiers | Collector provenance; authority competition stronger than inventories | Both designer/editorial and age claims need documentary sources or independently supported evidence; separate Bocuse association from design credit | Medium–high where authentic; FR/EN, IT especially for Enzo Mari only after demand; H | Designer collection, model guides and independently supported archive evidence |
| P3 documented individual objects | Rare specific lookup, not bulk standalone indexing | 1,218 private candidate evidence cards; publish exceptional documentary specimens only with vetted facts/rights and differentiated query | Selective; M | Evidence cards across several families; no storefront availability inferred |
| Blocked: valuation/transaction pricing | Appraisal where credible prices exist | No price history in approved data. Never invent or re-access private transaction data for this work | No launch | Use non-price buyer checks in existing paths |

Priority and country metrics: see the operational Growth Plan. M means moderate engineering effort; H depends on evidence and locale readiness. Public approval for new routes remains separate.
