# Cook & Collect | CC-N100-048/050: documented fondue navigation
16 December 2026.

- Deliverable: use the already-reviewed comparison cards as the source for reciprocal links from the three exact pictured archive records, in both languages. These six existing pages previously had no direct route back to the comparison. No new URL, media, archive object, stock or purchasing claim.
- Implementation: only comparison cards that already identify the exact member, and whose single thumbnail matches the released asset pin, can auto-link. The comparison build already checks reviewed record and thumbnail bytes. Use the existing archive route, translated caption and fragment. Manual links take precedence, including withheld stale manual entries; gallery-only, inactive and shop-linked records do not become specimen owners. No keyword, resemblance or category-only match.
- Acceptance: existing explicit contextual links and both sitemaps unchanged; three same-locale links each way, same canonical and archive-only labels, unpictured Nomar not linked. Focused gates for stale assets, excluded records, malformed translated captions, missing parents and duplicate rows. Run repository CI and verify the six localized fragments directly after deployment.
- Next: use the same path for future reviewed comparisons with exact first-party, published exemplars. No private lot release; do not activate unconfirmed matches.

Local result: 260/260 unit tests, 2,630 public files staged. Compared against the reconstructed base: only the six named archive outputs changed; both sitemap files and both comparison owner files were byte-identical. Desktop/mobile browser journeys are part of pre-merge CI, not claimed locally.

Inherited checkpoint: [#200](https://github.com/antibes-apart/vintage/pull/200) ran on deployed `dc2052ae20e61bc8771907c5d97d2008ff2b4ccc` with Pages workflow `49818106123`. Direct checks verified the sold-only option to ask for a similar piece in both languages and the original purchase/offer actions on the active listing. No stock, new route or conversion claim.
