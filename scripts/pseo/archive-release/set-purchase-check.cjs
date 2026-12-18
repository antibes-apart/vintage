'use strict';

const {derive, evidence, fragment} = require('./public-archive-mark-register.cjs');

// Reuse the canonical specimen gallery and the existing exact-record review.
// Do not expand an archive-only object into a product or a separate page.
const profiles = {
  'cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f': {
    en: {
      title: 'Buying a mixed-size saucepan set? Check each piece',
      example: 'The first gallery photo shows five pans. The record lists four underside readings: 14, 16, 18 and 20. There is no verified fifth reading or measured rim diameter, and this archived set has no lids.',
      steps: [
        'Ask for one photograph of everything included in the stated price, with the pans placed side by side rather than nested. Ask whether any lids in the advert are included.',
        'Ask the seller to label each pan A, B, C and so on, and keep the labels visible in the overhead and underside photos. This lets you match a mark and the interior condition to the same pan.',
        'If a particular size matters, ask for a ruler across the inside of that pan’s rim, with both edges visible. Record the measurement separately from the stamped number.'
      ],
      gallery: 'Back to the specimen photos', marks: 'Read the four recorded markings'
    },
    fr: {
      title: 'Acheter une série de casseroles ? Vérifier chaque pièce',
      example: 'La première photo montre cinq casseroles. La fiche relève quatre numéros au revers : 14, 16, 18 et 20. Aucun cinquième numéro ni diamètre au bord n’est vérifié. Cette série d’archive est sans couvercles.',
      steps: [
        'Demandez une photo de tout ce qui est compris dans le prix annoncé, avec les casseroles côte à côte plutôt qu’empilées. Si l’annonce montre des couvercles, demandez s’ils sont inclus.',
        'Demandez au vendeur de repérer les casseroles par A, B, C, etc., et de garder ces repères visibles sur les vues du dessus et du dessous. Vous pourrez rattacher le marquage et l’état intérieur à la bonne pièce.',
        'Si une taille précise vous importe, demandez une photo de la règle en travers de l’ouverture intérieure, avec les deux bords visibles. Notez la mesure séparément du numéro moulé.'
      ],
      gallery: 'Revoir les photos de la série', marks: 'Lire les quatre marquages relevés'
    }
  }
};
const pins = Object.fromEntries(Object.keys(profiles).map(slug => [slug, evidence[slug]]));

function select(sourceDir, records, linked) {
  return derive(sourceDir, records.filter(r => !linked.has(r.slug)), {pins}).slugs;
}

function render(selected, slug, locale, esc) {
  if (!selected.has(slug) || !Object.hasOwn(profiles, slug)) return '';
  const c = profiles[slug][locale];
  if (!c) return '';
  return `<section class="archive-section" id="cc-set-purchase-check" aria-labelledby="cc-set-purchase-check-title">
    <h2 id="cc-set-purchase-check-title">${esc(c.title)}</h2>
    <p>${esc(c.example)}</p>
    <ol>${c.steps.map(step => '<li>' + esc(step) + '</li>').join('')}</ol>
    <p><a href="#mainImage">${esc(c.gallery)}</a> · <a href="#${fragment}">${esc(c.marks)}</a></p>
  </section><!--/cc-set-purchase-check-->`;
}

module.exports = {select, render, pins};
