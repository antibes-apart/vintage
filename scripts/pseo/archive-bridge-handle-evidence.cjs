'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const pins = require('./archive-bridge-handle-evidence.json');
const {galleryAssignments} = require('./archive-release/archive-graph.cjs');
const pair = ['le-creuset','cousances'];
const cdn = 'https://images.cookandcollect.eu/';
const hex = /^[a-f0-9]{64}$/;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const escape = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

const copy = {
  en: {
    title: 'Does an arched lid handle identify the maker?',
    intro: 'Not on its own. Both of these archived cocottes have a handle that arches over the lid. Compare the outline first, then turn the pieces over and look at the markings separately.',
    observations: ['The round Le Creuset example has raised rings on the lid. A D in a diamond is visible under the body.', 'The oval Cousances example has a dark lid with an arched handle too. The archive documents a COUSANCES FRANCE mark and a 9 on the ribbed base.'],
    views: ['Lid viewed from the side', 'Underside of the body'],
    ask: 'Ask for three views of the same pot: the lid from the side, the underside of the lid on its own, and the underside of the body. Write down what is actually on each part. A shape, letter or number alone cannot confirm the maker, the date or whether the lid is original to the body.',
    link: 'Open the archive record',
    archive: 'These specimens are references, not stock for sale.'
  },
  fr: {
    title: 'Une poignée pont permet-elle de reconnaître le fabricant ?',
    intro: 'Pas à elle seule. Ces deux cocottes d’archive ont une poignée en forme d’arche sur le couvercle. Comparez d’abord leur silhouette, puis retournez les pièces et examinez les marquages séparément.',
    observations: ['Sur la cocotte ronde Le Creuset, le couvercle présente des cercles en relief. Un D dans un losange est visible sous la cuve.', 'La cocotte ovale Cousances a elle aussi une poignée pont sur son couvercle sombre. La fiche documente un marquage COUSANCES FRANCE et un 9 sous le fond rainuré.'],
    views: ['Couvercle vu de côté', 'Dessous de la cuve'],
    ask: 'Demandez trois vues de la même cocotte : le couvercle de profil, son dessous photographié séparément et le dessous de la cuve. Notez le marquage de chaque pièce. Une forme, une lettre ou un chiffre ne suffisent pas à confirmer le fabricant, la date ou le fait que le couvercle soit d’origine.',
    link: 'Ouvrir la fiche d’archive',
    archive: 'Ces pièces servent de référence et ne sont pas à vendre.'
  }
};

function resolve(root, configured = pins) {
  if (configured.length !== 2 || new Set(configured.map(x => x.specimen)).size !== 2) return [];
  let examples;
  try {
    const released = JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
    const galleryOnly = galleryAssignments(path.join(root,'archive/relationship-graph.json'),released);
    examples = configured.map(({specimen, record_sha256, views}, i) => {
      if (!slug.test(specimen) || !hex.test(record_sha256) || galleryOnly.has(specimen) ||
          views?.length !== 2 || views[0].index !== 1 || views[1].index <= 1) return null;
      const bytes = fs.readFileSync(path.join(root, 'archive', specimen, 'info.json'));
      if (hash(bytes) !== record_sha256) return null;
      const record = JSON.parse(bytes);
      if (record.slug !== specimen || record.shop_item || record.category !== 'Cocottes' || record.brand !== pair[i]) return null;
      const photos = views.map(({index, public_url, sha256}) => {
        if (!Number.isInteger(index) || !hex.test(sha256)) return null;
        const photo = record.photos[index - 1];
        const expected = 'archive/' + specimen + '/' + index + '-' + sha256.slice(0,8) + '-800.jpg';
        if (photo?.small?.key !== expected || public_url !== cdn+expected ||
            !['en','fr'].every(l => typeof photo.alt?.[l] === 'string' && photo.alt[l].length) ||
            !['width','height'].every(n => Number.isInteger(photo.small[n]) && photo.small[n] > 0)) return null;
        return {url:public_url, alt:photo.alt, width:photo.small.width, height:photo.small.height};
      });
      return photos.every(Boolean) ? {specimen, label:{en:record.en.title,fr:record.fr.title}, photos} : null;
    });
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  return examples.every(Boolean) ? examples : [];
}

function render(root, lang, configured = pins) {
  if (!Object.hasOwn(copy,lang)) return '';
  const c = copy[lang], examples = resolve(root, configured);
  if (!examples.length) return '';
  return `<section class="guide-section" id="cc-bridge-handle" aria-labelledby="cc-bridge-handle-title">
    <h2 id="cc-bridge-handle-title">${escape(c.title)}</h2>
    <p>${escape(c.intro)}</p>
    <div class="guide-archive-grid">${examples.map(({specimen,label,photos}, i) => `<article class="guide-preview-card guide-archive-card">
      <h3>${escape(label[lang])}</h3>
      <p>${escape(c.observations[i])}</p>
      <div class="guide-archive-grid">${photos.map(({url,alt,width,height}, j) => `<figure class="guide-archive-card-media">
        <img src="${escape(url)}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="${escape(alt[lang])}">
        <figcaption>${escape(c.views[j])}</figcaption>
      </figure>`).join('')}</div>
      <p><a href="../archive/${specimen}.html">${escape(c.link)}: ${escape(label[lang])}</a></p>
    </article>`).join('')}</div>
    <p class="guide-note">${escape(c.ask)}</p>
    <p>${escape(c.archive)}</p>
  </section>`;
}
module.exports = {render, resolve};
