'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const pins = [
  ['copper-kettle-blue-white-grip-riveted-brackets','4021d99fc7d6d4e20c5c354ef95b4ae2aef5acab6bc58581b4a6bd97c4a8b3e6','5cd302e8d99b1a84d556e4d31d679a0646fd363335079b47c6463eb0715181f2'],
  ['white-kettle-with-black-upright-handle-and-separate-lid-86ded97061','166d9fb04fac6e3e3aac4bb7cc2952a2445a18c31a7ae030a4d7d092fea58b92','271e286435daaa52daeb401d78ecb6c8471883b65377f5ec1e86516b97438d3e']
];

const copy = {
  en: {
    title:'Can the kettle lid clear the overhead handle?',
    details:['On the copper kettle, look at where the lid knob sits beneath the grip. The still photo does not show how the lid comes off.',
      'The pale kettle is photographed with the lid already off. That shows the opening and the lid separately, but not how the lid passed the handle.'],
    ask:'Ask for the same side view with the lid seated and then just lifted above the rim. Ask whether the handle had to move. A photo from above can show whether the lid needs to tilt as it comes off.',
    link:'See archive photos'
  },
  fr: {
    title:'Le couvercle de la bouilloire passe-t-il sous l’anse ?',
    details:['Sur la bouilloire en cuivre, repérez le bouton du couvercle sous l’anse. La photo ne montre pas le geste pour retirer le couvercle.',
      'La bouilloire claire est photographiée avec le couvercle déjà retiré. On voit l’ouverture et le couvercle séparément, mais pas comment le couvercle est passé sous l’anse.'],
    ask:'Demandez deux photos prises du même côté : couvercle posé, puis soulevé juste au-dessus du rebord. Demandez s’il a fallu bouger l’anse. Une vue du dessus peut montrer si le couvercle doit être incliné pour sortir.',
    link:'Voir les photos d’archive'
  }
};
const escape = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function renderKettleLidEvidence(root, lang) {
  if (!Object.hasOwn(copy,lang)) return '';
  const c=copy[lang];
  let examples;
  try {
    const released=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
    examples=pins.map(([slug,recordSha,imageSha])=>{
      const entry=released[slug];
      const bytes=fs.readFileSync(path.join(root,'archive',slug,'info.json'));
      const row=JSON.parse(bytes);
      const photo=row.photos[0];
      const asset='img/archive-specimens/'+slug+'/view-1-small.webp';
      if (row.slug!==slug || row.shop_item || entry?.gallery_owner || entry?.record_sha256!==recordSha || sha(bytes)!==recordSha ||
          photo.small?.key!==asset || !entry.assets.some(a=>a.path==='/'+asset&&a.sha256===imageSha) ||
          sha(fs.readFileSync(path.join(root,asset)))!==imageSha) return null;
      return {slug,photo,asset};
    });
  } catch (err) {
    if (err.code==='ENOENT') return '';
    throw err;
  }
  if (examples.some(x=>!x)) return '';
  return `<section class="guide-section" id="cc-kettle-lid-evidence" aria-labelledby="cc-kettle-lid-evidence-title">
    <h2 id="cc-kettle-lid-evidence-title">${escape(c.title)}</h2>
    <div class="guide-archive-grid">${examples.map(({slug,photo,asset},i)=>`<article class="guide-preview-card guide-archive-card">
      <figure class="guide-archive-card-media"><img src="/${asset}" width="${photo.small.width}" height="${photo.small.height}" loading="lazy" decoding="async" alt="${escape(photo.alt[lang])}"></figure>
      <p>${escape(c.details[i])}</p>
      <p><a href="../archive/${slug}.html">${escape(c.link)}: ${escape(photo.alt[lang])}</a></p>
    </article>`).join('')}</div>
    <p class="guide-note">${escape(c.ask)}</p>
  </section>`;
}
module.exports={renderKettleLidEvidence};
