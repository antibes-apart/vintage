'use strict';

const {selectPhotoEvidence} = require('./photo-evidence-lookup.cjs');
const {profiles} = require('./assembled-set-evidence.json');
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function select(inputs, configured = profiles) {
  const count = key => configured.filter(profile => profile.id === key).length;
  return configured.flatMap(profile => {
    const {id, brand, category, specimens, copy} = profile;
    const features = new Set(specimens.map(s => s.feature));
    const distinct = new Set(specimens.map(s => s.specimen));
    if (!slug.test(id) || count(id) !== 1 || specimens.length < 2 || specimens.length > 6 ||
        distinct.size !== specimens.length || features.size !== specimens.length ||
        specimens.some(s => s.group !== id || !slug.test(s.feature))) return [];
    // Shared documentary profiles may span categories, but each reviewed record
    // must still match its exact typed category; existing single-category profiles are unchanged.
    const expectedCategory = new Map(specimens.map(s => [s.specimen, category ?? s.category]));
    if (specimens.some(s => typeof expectedCategory.get(s.specimen) !== 'string' ||
      !expectedCategory.get(s.specimen))) return [];
    const objects = inputs.records.filter(o => o.brand === brand && o.category === expectedCategory.get(o.slug));
    const photos = selectPhotoEvidence({...inputs, owners: [{objects}], specs: specimens,
      features: {[id]: [...features]}});
    // A partial profile would alter the comparison and leave inaccurate links.
    if (photos.length !== specimens.length) return [];
    const cards = photos.map(photo => ({...photo, ...specimens.find(s => s.specimen === photo.specimen)}));
    return [{id: 'cc-' + id, copy, cards}];
  });
}
function render(profiles, locale, esc) {
  return profiles.map(profile => {
    const {id, cards} = profile;
    const copy = profile.copy[locale];
    return `
    <section class="archive-section cc-compare" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${esc(copy.title)}</h2>
      <p>${esc(copy.intro)}</p>
      <div class="cc-cards">${cards.map(card => `<article>
        <h3>${esc(card.caption[locale])}</h3>
        <div class="cc-views"><figure><img src="${esc(card.image)}" width="${card.width}" height="${card.height}" loading="lazy" decoding="async" alt="${esc(card.alt[locale])}"></figure></div>
        <p>${esc(card.notes[locale])}</p>
        <a href="${esc(card.specimen)}.html">${esc(copy.record)} · ${esc(card.caption[locale])}</a>
      </article>`).join('')}</div>
      <p class="cc-note">${esc(copy.note)}</p>
    </section><!--/cc-assembled-set-evidence-->`;
  }).join('');
}
function backLinks(profiles, specimen, locale, esc) {
  return profiles.filter(p => p.cards.some(c => c.specimen === specimen)).map(p =>
    `<p class="archive-guide-link"><a href="./#${p.id}">${esc(p.copy[locale].cta)}</a></p>`).join('');
}

module.exports = {select, render, backLinks};
