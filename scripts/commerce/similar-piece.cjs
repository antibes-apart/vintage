'use strict';

const CONTACT = 'https://wa.me/33627335434';
const COPY = {
  en: {
    label: 'Ask about a similar piece',
    description: 'Ask us about alternatives. This is not a reservation or a stock alert.',
    request: 'Hello, I am looking for a piece similar to this sold example:'
  },
  fr: {
    label: 'Demander une pièce similaire',
    description: 'Demandez-nous quelles alternatives sont possibles. Ce n’est ni une réservation ni une alerte de stock.',
    request: 'Bonjour, je cherche une pièce similaire à cet article vendu :'
  }
};

const escape = s => s.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

function similarPieceDraftUrl(request, title, canonical) {
  return CONTACT + '?text=' + encodeURIComponent(`${request} ${title}\n${canonical}`);
}

// A request for an alternative is not a purchase or a subscription.
// Only actual sold regular catalogue items can enter this branch.
function renderSimilarPiece(item, locale, title, canonical) {
  if (item?.sold !== true || item.curated || !/^[a-z0-9][a-z0-9-]*$/.test(item.id || '')) return '';
  const c = Object.hasOwn(COPY, locale) ? COPY[locale] : null;
  if (!c || canonical !== `https://cookandcollect.eu/${locale}/collection/${item.id}.html` ||
      typeof title !== 'string' || !title.trim()) return '';
  const href = similarPieceDraftUrl(c.request, title, canonical);
  return `<div class="similar-piece-enquiry" data-similar-piece-enquiry>
          <a class="purchase-btn purchase-btn-secondary" href="${escape(href)}" aria-describedby="similar-piece-note" target="_blank" rel="noopener noreferrer">${escape(c.label)}</a>
          <p id="similar-piece-note" class="purchase-note">${escape(c.description)}</p>
        </div>`;
}
module.exports = {renderSimilarPiece, similarPieceDraftUrl};
