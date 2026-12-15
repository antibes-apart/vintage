'use strict';

const {selectPhotoEvidence} = require('./photo-evidence-lookup.cjs');
const specs = require('./saucepan-footprint.json');
const owner = 'archive-saucepans';
const features = {footprint: ['opposing-grip', 'unequal-bowls']};

function select({themes, ...inputs}) {
  const examples = selectPhotoEvidence({
    ...inputs, specs, features,
    owners: themes.filter(theme => theme.id === owner)
  });
  return examples.length === specs.length ? examples : [];
}

const copy = {
  en: {
    title: 'Will the saucepan fit in the space you have?',
    descriptions: {
      'opposing-grip': 'A short grip projects on the side opposite the long handle. Include both projections when measuring the total span.',
      'unequal-bowls': 'The two photographed bowls differ in size. One handle runs out of frame, so ask for a full view before comparing the overall spans.'
    },
    check: 'Ask for an overhead photo with the entire pan and both ends in frame. Measure between the furthest points along the handle axis, then measure across the widest point at right angles to it, including any pouring lip. Compare both dimensions with your drawer opening or shelf.',
    link: 'Open the archive specimen'
  },
  fr: {
    title: 'La casserole rentrera-t-elle dans l’espace prévu ?',
    descriptions: {
      'opposing-grip': 'Une petite prise dépasse du côté opposé au manche long. Incluez ces deux parties dans la mesure de l’encombrement total.',
      'unequal-bowls': 'Les deux cuves photographiées diffèrent en taille. Un manche sort du cadre : demandez une vue complète avant de comparer leur encombrement.'
    },
    check: 'Demandez une vue du dessus avec toute la casserole et ses deux extrémités dans le cadre. Mesurez entre les points les plus éloignés dans l’axe du manche, puis à angle droit, à l’endroit le plus large, bec verseur compris le cas échéant. Comparez les deux mesures à l’ouverture du tiroir ou aux dimensions de l’étagère.',
    link: 'Voir la fiche d’archive'
  }
};

function render(themeId, examples, locale, escape) {
  if (themeId !== owner || examples.length !== specs.length) return '';
  const text = copy[locale];
  const cards = examples.map(example => `
    <article>
      <figure><img src="${escape(example.image)}" width="${example.width}" height="${example.height}" loading="lazy" decoding="async" alt="${escape(example.alt[locale])}"></figure>
      <p>${escape(text.descriptions[example.feature])}</p>
      <a href="${escape(example.specimen)}.html">${escape(text.link)} · ${escape(example.alt[locale])}</a>
    </article>`).join('');
  return `
    <div role="region" id="cc-saucepan-footprint" class="archive-section cc-compare" aria-labelledby="cc-saucepan-footprint-title">
      <h3 id="cc-saucepan-footprint-title">${escape(text.title)}</h3>
      <p>${escape(text.check)}</p>
      <div class="cc-cards">${cards}</div>
    </div><!--/cc-saucepan-footprint-->`;
}

module.exports = {select, render};
