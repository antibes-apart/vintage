'use strict';

const {selectPhotoEvidence} = require('./photo-evidence-lookup.cjs');
const specs = require('./decorated-ware-evidence.json');
const features = {surfaces: ['vase-front', 'vase-underside', 'plate-front']};

function select(inputs) {
  const objects = inputs.records.filter(record => record.brand === 'other' && record.category === 'Other');
  const examples = selectPhotoEvidence({...inputs, owners: [{objects}], specs, features});
  return examples.length === specs.length ? examples : [];
}

const copy = {
  en: {
    title: 'What can the photos tell you about a floral piece?',
    intro: 'Use the front view to compare decoration. Ask for a separate view of the underside to read any lettering or mark on that same piece.',
    vase: 'The vase has a floral and bird design on the front. “Gien” is legible in a separate photograph of its underside.',
    plate: 'The plate view shows dense floral decoration within a narrow rim. Its archive record assigns no maker. Ask for a clear photo of the underside before using a maker’s name.',
    link: 'View archive record',
    note: 'Documented archive pieces, unavailable for sale.'
  },
  fr: {
    title: 'Que peut-on apprendre des photos d’une pièce à décor floral ?',
    intro: 'Comparez le décor sur la vue de face. Demandez une photo séparée du dessous pour lire les éventuelles inscriptions ou marques sur cette même pièce.',
    vase: 'Le vase présente un décor d’oiseau et de fleurs sur la face. Le nom « Gien » est lisible sur une photo séparée du dessous.',
    plate: 'La photo de l’assiette montre un décor floral dense à l’intérieur d’un bord étroit. La fiche d’archive n’attribue pas de fabricant. Demandez une photo nette du dessous avant de proposer un nom.',
    link: 'Voir la fiche d’archive',
    note: 'Pièces documentées dans les archives, indisponibles à la vente.'
  }
};

function render(brand, examples, locale, escape) {
  if (brand !== 'other' || examples.length !== specs.length) return '';
  const text = copy[locale];
  const [front, underside, plate] = examples;
  const figure = photo => `<figure>
    <img src="${escape(photo.image)}" alt="${escape(photo.alt[locale])}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async">
    <figcaption>${escape(photo.alt[locale])}</figcaption>
  </figure>`;
  const card = (description, photos) => `<article>
    <div class="cc-views">${photos.map(figure).join('')}</div>
    <p>${escape(description)}</p>
    <a href="${escape(photos[0].specimen)}.html">${escape(text.link)} · ${escape(photos[0].alt[locale])}</a>
  </article>`;
  return `
        <div id="cc-decorated-ware" role="region" class="cc-compare" aria-labelledby="cc-decorated-ware-title">
          <h3 id="cc-decorated-ware-title">${escape(text.title)}</h3>
          <p>${escape(text.intro)}</p>
          <div class="cc-cards">${card(text.vase, [front, underside])}${card(text.plate, [plate])}</div>
          <p>${escape(text.note)}</p>
        </div><!--/cc-decorated-ware-->`;
}

module.exports = {select, render};
