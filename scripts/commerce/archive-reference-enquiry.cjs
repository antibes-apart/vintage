'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {cohorts} = require('./archive-reference-enquiry.json');
const {similarPieceDraftUrl} = require('./similar-piece.cjs');
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digest = /^[a-f0-9]{64}$/;

// Initial reviewed cohort. A future cohort must point to already-published
// standalone records, never gallery-only, catalogue-linked or private material.
function select({records, pins, linked, sourceDir}, configured = cohorts) {
  const cases = new Map(), duplicates = new Set();
  for (const cohort of configured) {
    for (const [id, sha] of Object.entries(cohort.records)) {
      if (cases.has(id)) duplicates.add(id);
      cases.set(id, {brand: cohort.brand, category: cohort.category, sha});
    }
  }
  return new Set(records.flatMap(record => {
    const id = record.slug, rule = cases.get(id);
    const pin = Object.hasOwn(pins, id) ? pins[id] : null;
    if (!slug.test(id) || !rule || duplicates.has(id) || !digest.test(rule.sha) ||
        record.brand !== rule.brand || record.category !== rule.category ||
        record.shop_item || linked.has(id) || !pin || pin.gallery_owner ||
        pin.record_sha256 !== rule.sha) return [];
    try {
      const current = fs.readFileSync(path.join(sourceDir, id, 'info.json'));
      return createHash('sha256').update(current).digest('hex') === rule.sha ? [id] : [];
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }));
}

const copy = {
  en: {
    label: 'Ask about a similar piece on WhatsApp',
    hint: 'This archive piece is not for sale. Tell us which details matter to you, such as the shape, colour or dimensions. We’ll confirm whether we have anything comparable.',
    request: 'Hello, I’m looking for a similar piece to this archive reference (not the pictured object):'
  },
  fr: {
    label: 'Demander une pièce similaire sur WhatsApp',
    hint: 'Cette pièce d’archive n’est pas à vendre. Indiquez-nous les détails qui comptent pour vous, par exemple la forme, la couleur ou les dimensions. Nous vous dirons si nous avons une pièce comparable.',
    request: 'Bonjour, je cherche une pièce similaire à cet exemple d’archive (pas l’objet présenté) :'
  }
};

function render(eligible, record, locale, canonical, esc) {
  const c = Object.hasOwn(copy, locale) ? copy[locale] : null;
  if (!c || !eligible.has(record.slug) || !slug.test(record.slug) || record.shop_item ||
      canonical !== 'https://cookandcollect.eu/' + locale + '/archive/' + record.slug + '.html') return '';
  const title = record[locale]?.title;
  if (typeof title !== 'string' || !title.trim()) return '';
  const href = similarPieceDraftUrl(c.request, title, canonical);
  return `<!--cc-archive-reference-enquiry--><div data-archive-reference-enquiry>
          <a class="purchase-btn purchase-btn-secondary" target="_blank" rel="noopener noreferrer" aria-describedby="cc-archive-enquiry-note" href="${esc(href)}">${esc(c.label)}</a>
          <p class="purchase-note" id="cc-archive-enquiry-note">${esc(c.hint)}</p>
        </div><!--/cc-archive-reference-enquiry-->`;
}

module.exports = {select, render};
