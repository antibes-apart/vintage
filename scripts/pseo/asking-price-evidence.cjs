'use strict';

const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const escape = text => text.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);

const cocottes = {
  id: 'cc-cocotte-asking-price',
  category: 'Cocottes',
  refs: [
    ['le-creuset-cocotte-listed-ref-25-bb597fde61', '90dc5a57d5aa8b5a382e5f73c3b60b9ab636d5160ed2711a3bdd43025d50b5e5', '99d247cbfe2a3768fe4dd4e5ba27d40462b1f2d8aed61d1c2c02da286eb7add8', 0],
    ['le-creuset-cocotte-yellow-listed-ref-25-26d321626e', '9a8c8217e9a7e184661c3664bf99e641aca9aa8190f38282af8f23d2715cb96a', '8ffbc4927c9facf27c7c1febf93b7d22bd0b5c76d73a08f3a9eed70d1176795d', 1]
  ],
  en: {
    title: 'Is the asking price comparable?',
    intro: 'Both archive listings say “25”, yet the lid profiles differ. That reference is not a measured size and does not make these the same model or the same basis for a price.',
    steps: [
      ['Match the piece', 'Compare the body shape, measured opening and lid profile. If the seller charges more for a rare colour or designer attribution, ask for a source that supports that claim for this piece.'],
      ['Match condition and what is included', 'Compare a pot sold with a lid and knob to another complete listing. Note any disclosed replacements or damage. If you need a close-up and cannot get one, leave condition unverified rather than treating it as equivalent.'],
      ['Compare the total', 'Add the quoted delivery and any fees to the asking price. A listing price is not proof of what a buyer paid; if you find no documented comparable sale, leave the market value open.']
    ],
    note: 'The pictured pieces are archive references, not offers for sale or evidence of sale prices.'
  },
  fr: {
    title: 'Le prix demandé est-il comparable ?',
    intro: 'Les deux fiches d’archive indiquent « 25 », mais le profil des couvercles diffère. Cette référence n’est pas une dimension mesurée et ne suffit pas à identifier le même modèle ni à comparer les prix.',
    steps: [
      ['Comparer des pièces similaires', 'Comparez la forme de la cuve, l’ouverture mesurée et le profil du couvercle. Si le prix est plus élevé en raison d’un coloris rare ou d’une attribution à un designer, demandez une source qui étaye cette affirmation pour cette pièce.'],
      ['Vérifier l’état et les éléments inclus', 'Comparez une cocotte vendue avec couvercle et bouton à une autre annonce complète. Notez les pièces remplacées et les dommages signalés. Si un gros plan nécessaire manque, ne supposez pas que les deux pièces sont dans le même état.'],
      ['Comparer le coût total', 'Ajoutez au prix demandé les frais de livraison confirmés et les éventuels frais annexes. Un prix affiché ne prouve pas le montant réellement payé. Sans vente comparable documentée, laissez la valeur indéterminée.']
    ],
    note: 'Les pièces illustrées sont des références d’archive, non proposées à la vente, et ne documentent aucun prix de vente.'
  }
};

function render(root, lang, cohort = cocottes) {
  if (!['en','fr'].includes(lang)) return '';
  const c = cohort[lang];
  let refs;
  try {
    refs = cohort.refs.map(([slug, recordHash, imageHash, finding]) => {
      const raw = readFileSync(join(root, 'archive', slug, 'info.json'));
      if (digest(raw) !== recordHash) return null;
      const r = JSON.parse(raw), photo = r.photos?.[0]?.small;
      const key = `img/archive-specimens/${slug}/view-1-small.webp`;
      if (r.slug !== slug || r.shop_item || r.category !== cohort.category || photo?.key !== key ||
          ![photo.width, photo.height].every(n => Number.isInteger(n) && n > 0) ||
          digest(readFileSync(join(root, key))) !== imageHash) return null;
      return {slug, key, photo, title: r[lang].title, finding: r.archive_findings[finding][lang]};
    });
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
  if (refs.length < 2 || refs.some(ref => !ref) || new Set(refs.map(ref => ref.slug)).size !== refs.length) return '';
  const id = escape(cohort.id);
  return `<section class="guide-section" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${escape(c.title)}</h2>
    <p>${escape(c.intro)}</p>
    <div class="guide-figure-pair">${refs.map(({slug,key,photo,title,finding}) => `<figure class="guide-figure guide-figure-full">
      <img src="../../${key}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" alt="${escape(finding)}">
      <figcaption><a href="../archive/${slug}.html">${escape(title)}</a> · ${escape(finding)}</figcaption>
    </figure>`).join('')}</div>
    <ol>${c.steps.map(([title,text]) => `<li><strong>${escape(title)}:</strong> ${escape(text)}</li>`).join('')}</ol>
    <p class="guide-note">${escape(c.note)}</p>
  </section>`;
}
module.exports = {cocottes, render};
