# December 16: similar-piece enquiries

## Prior production proof

[PR #199](https://github.com/antibes-apart/vintage/pull/199) is live at `ddb230559d641a622f3cb3528d2284426b6888ff`: exact [Pages run 49801783223](https://github.com/antibes-apart/vintage/actions/runs/49801783223) passed test, build and deploy. Both custom-domain archive owners passed reciprocal canonicals/alternates and preserved all 18 existing gallery figures, their not-for-sale labels, and the original comparisons. Four new panels reuse 11 already-public gallery objects; all 22 referenced image variants matched production hashes. The main and archive sitemaps still contained 251 and 392 URLs; no archive object, URL or sale item was added.

## CC-N100-085/086: recover intent on sold catalogue pages

A sold regular-catalogue object can now open a customer-controlled WhatsApp draft asking about alternatives. The draft carries only the localized public title and canonical reference. It never uses the previous sale price, creates a reservation or stock alert, submits a form, or promises inventory. Available catalogue purchase/offer actions, Curated Selection and historical archive routes are unaffected; the sold reference note no longer promises recommendations when none qualify. No new tracker, checkout, data store, marketing or collection of personal information was introduced.

Acceptance: French and English desktop/mobile; confirmed sold regular listing shows the new action and never purchase/offer; a currently available listing shows existing actions but not the new one; existing archive and Curated Selection do not gain it; no page navigation sends a message during tests. Unknown status and invalid canonical references fail closed. Focused helper tests and a compatibility build passed locally; only exact CI, deploy and custom-domain verification authorize production. No claimed enquiry, revenue, indexation or new URL. Measure qualified enquiries separately from clicks if a supported attributable signal becomes available; do not activate any wishlist/notification capture.
