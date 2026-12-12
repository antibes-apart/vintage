'use strict';

const {comparisons, guides} = require('./reviewed-comparisons.cjs').loadReviewedComparisons().shop;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*-?$/;
const h = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
for (const row of comparisons) {
  if (!['en','fr'].includes(row.locale) || !slug.test(row.category) || !slug.test(row.id) ||
      row.pieces.length < 2 || row.pieces.some(piece => !slug.test(piece.id)) ||
      new Set(row.pieces.map(piece => piece.id)).size !== row.pieces.length) {
    throw Error('Invalid shop comparison configuration');
  }
}
for (const row of guides) {
  if (!['en','fr'].includes(row.locale) || !slug.test(row.category) || !slug.test(row.guide) ||
      row.items.some(id => !slug.test(id))) throw Error('Invalid shop guide link configuration');
}

function examples(row, items) {
  const byId = new Map(items.filter(item => !item.hidden && !item.curated).map(item => [item.id, item]));
  return row.pieces.flatMap(piece => byId.has(piece.id) ? [{piece, item:byId.get(piece.id)}] : []);
}

function renderShop({code, category, items, isPurchasable, strings, guideExists}) {
  const content = comparisons.filter(row => row.locale === code && row.category === category).map(row => {
    const matched = examples(row, items);
    if (matched.length < 2) return '';
    const cards = matched.map(({piece, item}) => {
      const current = item.sold ? strings.collectionStatusSold : item.reserved === true
        ? (code === 'fr' ? 'Réservée' : 'Reserved')
        : isPurchasable(item) ? strings.collectionStatusAvailable : strings.collectionStatusNotForSale;
      return '<li><a href="../collection/' + h(item.id) + '.html">' + h(piece.label) +
        '</a> <span>(' + h(current) + ')</span>. ' + h(piece.note) + '</li>';
    });
    return '<section class="shop-intro" id="' + h(row.id) + '"><h2>' + h(row.title) +
      '</h2><p>' + h(row.intro) + '</p><ul>' + cards.join('') + '</ul></section>';
  });
  const guideLinks = guides.filter(row => row.locale === code && row.category === category && guideExists(row.guide))
    .map(row => '<p class="shop-intro"><a href="../guides/' + h(row.guide) + '.html">' + h(row.label) + '</a></p>');
  return [...content, ...guideLinks].join('\n');
}

function productLinks({code, id, items, guideExists}) {
  const result = [];
  for (const row of comparisons.filter(row => row.locale === code && row.pieces.some(piece => piece.id === id))) {
    if (examples(row, items).length >= 2) result.push({href:'../shop/' + row.category + '.html#' + row.id, label:row.productLink});
  }
  for (const row of guides.filter(row => row.locale === code && row.items.includes(id) && guideExists(row.guide))) {
    result.push({href:'../guides/' + row.guide + '.html', label:row.label});
  }
  return result;
}
module.exports = {renderShop, productLinks};
