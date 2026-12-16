'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const evidence = require('./copper-junction-evidence.json');

const copy = {
  en: {
    title: 'Compare the same handle joint from outside and inside',
    captions: [
      'Outside, the handle foot is partly in frame. One head is fully visible and another is cut off at the edge.',
      'Inside, three rounded heads are visible in a row below the rim.'
    ],
    check: 'If a listing shows only one side, ask for the entire handle foot from outside and the corresponding wall from inside. Use a wider view to locate the joint on the same pan before comparing the visible heads.',
    link: 'See the documented sauté pan in the E. Dehillerin guide'
  },
  fr: {
    title: 'Comparer la même fixation du manche, à l’extérieur et à l’intérieur',
    captions: [
      'À l’extérieur, la platine du manche est partiellement cadrée. Une tête est entière et une autre est coupée par le bord de la photo.',
      'À l’intérieur, trois têtes arrondies sont visibles en ligne sous le rebord.'
    ],
    check: 'Si une annonce ne montre qu’un côté, demandez une photo extérieure de toute la platine et une vue intérieure de la paroi correspondante. Demandez aussi une vue d’ensemble pour situer la fixation sur le même ustensile avant de comparer les têtes visibles.',
    link: 'Voir la sauteuse documentée dans le guide E. Dehillerin'
  }
};

const escape = value => value.replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

function renderCopperJunctionEvidence(root, locale) {
  const text = copy[locale];
  if (!text) return '';
  const folder = path.join('selection', evidence.specimen);
  try {
    const record = JSON.parse(fs.readFileSync(path.join(root, folder, 'info.json'), 'utf8'));
    if (record.title !== evidence.title) return '';
    for (const view of evidence.views) {
      const bytes = fs.readFileSync(path.join(root, folder, view.file));
      if (createHash('sha256').update(bytes).digest('hex') !== view.sha256) return '';
    }
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }

  const figures = evidence.views.map((view, index) => `
          <g-figure frame="full" src="${escape(folder.split(path.sep).join('/') + '/' + view.file)}"
            alt="${escape(view.alt[locale])}" caption="${escape(text.captions[index])}"></g-figure>`).join('');
  return `
        <div id="cc-copper-junction-evidence">
          <h3>${escape(text.title)}</h3>
          <div class="guide-archive-grid">${figures}
          </div>
          <p>${escape(text.check)}</p>
          <p><a href="e-dehillerin-copper-cookware.html#guide-s3">${escape(text.link)}</a></p>
        </div>`;
}

module.exports = {renderCopperJunctionEvidence};
