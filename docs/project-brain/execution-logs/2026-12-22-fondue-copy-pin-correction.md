# Fondue catalogue proof reconciliation

The production release of #311 correctly withheld two regular offers because their bilingual copy digests were stale. Exact local re-build and Pages staging of the merged source reproduced this independently: Harmonic 6420 and Paon were absent from the shopping shelf and return-navigation anchors, while the boxed set and separate vessel remained. This was proof drift, not a cache issue or stock change. The two canonical catalogues remained purchasable.

Requalify the existing two covers and actual generated current bilingual copy. Correct both digests. The 6420 wording now distinguishes cover-observed items from confirmed listing contents. No price, stock, product record, image, feed, URL or archive-owner changes. Add an independent production-build regression that compares expected regular stock in the reviewed cohort with the gate's actual output; copy or cover drift requires review, while changed availability correctly withdraws offers.

Candidate only until exact CI, deploy and origin verification.
