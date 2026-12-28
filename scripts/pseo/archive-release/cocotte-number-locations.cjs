'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const marks = require('./mark-photo-provenance.cjs');
const {selectPhotoEvidence} = require('./photo-evidence-lookup.cjs');
const {compactCatalogue} = require('../../commerce/dating-guide-ads-release.cjs');
const evidence = require('./cocotte-number-locations.json');
const product = 'cousances-cast-iron-dutch-oven-no-24-made-in-franc';
const green = 'french-cast-iron-round-cocotte-in-green-marked-24-and-france-b5986b';
const anchor = 'cc-cocotte-number-locations';
const routes = {
  guide: 'guides/european-enamelled-cast-iron-makers.html',
  dating: 'guides/le-creuset-dating-guide.html',
  archive: 'archive/reference-archive-cocottes.html',
  item: 'collection/' + product + '.html'
};

function select(inputs, bundle = evidence) {
  const {version, observations, references} = bundle;
  const rows = marks.select(inputs, {version, observations});
  const listed = selectPhotoEvidence({...inputs, owners:[{objects:inputs.records}],
    specs:references, features:{listing:['ref-24','ref-20']}});
  return new Map([...rows,...listed].map(row => [row.feature,row]));
}

function eligible(root, manifest) {
  if (!compactCatalogue(manifest).items.some(x => x.id === product && x.catalogShape === 'round')) return false;
  const sample = require('../size-guides-fr.json').flatMap(g => g.specimens).find(x => x.id === product);
  return sample?.surface === 'lid' && [sample.markPhoto,sample.tapePhoto].every(([file,hash]) => {
    const photo = path.join(root,'items',product,file);
    return fs.existsSync(photo) && createHash('sha256').update(fs.readFileSync(photo)).digest('hex') === hash;
  });
}

const copy = {
  en: {
    tip:'Look under the lid for 24 above COUSANCES. The tape in the gallery spans the opening, not the handles.',
    title:'Where is the number on your cocotte?',
    link:'Compare 24, 28 and 20 on lids, bases and archive listings',
    intro:'Photograph the lid and the pot separately. A name beside a number identifies the inscription on that part alone. It cannot tell you when the pot was made or whether the two parts started out together.',
    product:'On the yellow Cousances, look above COUSANCES under the lid for 24. The tape across the opening reads roughly 24–25 cm. Measure the ledge where the lid rests separately to check fit.',
    item:'See the yellow Cousances 24 and its measuring tape photo',
    green:'The green round cocotte’s record places 24 on the lid and gives a diameter of about 24 cm and a height of about 11.5 cm. Those measurements belong to that pot alone.',
    orange:'The orange cocotte is listed as 24. The closed lid hides the inside and the pot’s base is out of view.',
    blue:'28 above COUSANCES on the inner face of the lid beside the blue pot',
    pale:'28 at the edge of the ribbed base of a different, pale green pot',
    lime:'20 in the centre of the circular base of the chartreuse pot',
    red:'The red cocotte with projecting handles is listed as 20. Its closed lid gives no view of the underside. Ask for a base photo before comparing it with the chartreuse pot.',
    archive:'These archive examples are for reference only and are not for sale.',
    measures:'Compare recorded measurements', dating:'Check other clues before dating a pot'
  },
  fr: {
    tip:'Sous le couvercle, le 24 apparaît au-dessus de COUSANCES. Sur la photo, le mètre traverse l’ouverture de la cuve, sans les anses.',
    title:'Où se trouve le nombre sur votre cocotte ?',
    link:'Comparer les nombres 24, 28 et 20 sur les couvercles, les fonds et les fiches d’archive',
    intro:'Photographiez le couvercle et la cuve séparément. Un nom à côté du nombre renseigne sur la pièce qui porte cette inscription. Il ne permet ni de dater la cocotte ni de savoir si le couvercle et la cuve étaient associés à l’origine.',
    product:'Sur la Cousances jaune, le 24 se lit au-dessus de COUSANCES, sous le couvercle. Le mètre posé en travers de l’ouverture indique environ 24 à 25 cm. Pour vérifier l’ajustement, mesurez aussi la portée du couvercle sur la cuve.',
    item:'Voir la Cousances jaune n° 24 et la photo de la mesure',
    green:'La fiche de la cocotte ronde verte situe le 24 sur le couvercle et indique environ 24 cm de diamètre et 11,5 cm de hauteur. Ces mesures ne valent que pour cette cocotte.',
    orange:'La fiche de la cocotte orange indique 24. La vue de la cocotte fermée ne montre ni le dessous du couvercle ni le fond extérieur de la cuve.',
    blue:'28 au-dessus de COUSANCES, sous le couvercle posé à côté de la cuve bleue',
    pale:'28 au bord du fond strié d’une autre cocotte, vert pâle',
    lime:'20 au centre du fond circulaire de la cocotte vert anis',
    red:'La fiche de la cocotte rouge à anses saillantes indique 20. Le couvercle est fermé et le dessous reste invisible. Demandez une photo du fond avant de le comparer à celui de la cocotte vert anis.',
    archive:'Ces exemples d’archives sont présentés pour comparaison et ne sont pas en vente.',
    measures:'Comparer les dimensions relevées', dating:'Recouper les indices avant de dater une cocotte'
  }
};

function render(rows, lang, stock, esc) {
  const c = copy[lang];
  const link = (url,label) => `<a href="../${url}">${esc(label)}</a>`;
  const reference = (id,label) => link('archive/'+id+'.html', label);
  const note = (id,description,label) => esc(description)+' '+reference(id,label);
  const photos = [['lid-28',c.blue],['underside-28',c.pale],['underside-20',c.lime]].map(([id,label]) => {
    const r = rows.get(id);
    return `<figure><a href="../..${r.full}"><img src="../..${r.image}" width="${r.width}" height="${r.height}" style="width:100%;height:auto" loading="lazy" alt="${esc(label)}"></a><figcaption>${reference(r.specimen,label)}</figcaption></figure>`;
  });
  return `<section id="${anchor}"><h3>${esc(c.title)}</h3><p>${esc(c.intro)}</p>
    ${stock ? '<p>'+esc(c.product)+' '+link(routes.item,c.item)+'</p>' : ''}
    <p>${esc(c.archive)}</p><p>${note(green,c.green,lang === 'fr' ? 'Fiche de la cocotte verte' : 'Green cocotte record')} ${note(rows.get('ref-24').specimen,c.orange,lang === 'fr' ? 'Vue de la cocotte orange' : 'Orange cocotte photo')}</p>
    <div class="guide-archive-grid">${photos.join('')}</div>
    <p>${note(rows.get('ref-20').specimen,c.red,lang === 'fr' ? 'Vue de la cocotte rouge' : 'Red cocotte photo')}</p>
    <p>${link(routes.archive+'#cc-cocotte-recorded-measurements',c.measures)} · ${link(routes.dating+'#dating-step-3',c.dating)}</p></section>`;
}

function update(inputs, manifest, esc) {
  const {outRoot} = inputs;
  const rows = select(inputs);
  const pages = [];
  const read = (lang,route) => {
    const file = path.join(outRoot,lang,route);
    const html = fs.existsSync(file) ? fs.readFileSync(file,'utf8') : '';
    return html.includes(`rel="canonical" href="https://cookandcollect.eu/${lang}/${route}"`) ? html : '';
  };
  const mounts = {
    guide:/<h2 id="maker-cousances">Cousances<\/h2>[\s\S]*?<\/div>\s*<\/div>/,
    archive:/<h2 id="cc-cocotte-recorded-measurements-title">[^<]+<\/h2>/,
    dating:/<h2 id="dating-step-3-heading">[^<]+<\/h2>/,
    item:/<p class="collection-related-links" data-cc-shape-context>[^\n]+<\/p>/
  };
  const langs = ['en','fr'];
  const required = ['lid-28','underside-28','underside-20','ref-24','ref-20'];
  const ready = required.every(id => rows.has(id)) &&
    new Set([...rows.values()].map(r => r.specimen)).size === required.length && langs.every(l => [...rows.values()].every(r =>
    read(l,'archive/'+r.specimen+'.html').includes('class="archive-not-for-sale"')) &&
    read(l,routes.archive).includes(green+'.html#cc-archive-recorded-dimensions'));
  for (const lang of langs) for (const [key,route] of Object.entries(routes)) {
    const original = read(lang,route);
    const html = original.replace(/\n<!--number-locations-->[\s\S]*?<!--\/number-locations-->/g,'');
    pages.push({lang,key,route,original,html,mount:mounts[key]});
  }
  const mounted = p => p.html.split(p.mount).length === 2;
  const show = ready && pages.filter(p => p.key !== 'item').every(mounted);
  const stock = show && eligible(outRoot,manifest) && pages.filter(p => p.key === 'item').every(p =>
    mounted(p) && p.html.includes('data-purchasable="true"'));
  for (const {lang,key,route,original,html,mount} of pages) {
    let next = html;
    if (show && (key !== 'item' || stock)) {
      const block = key === 'guide' ? render(rows,lang,stock,esc) :
        `<p class="collection-related-links">${key === 'item' ? esc(copy[lang].tip)+' ' : ''}<a href="../${routes.guide}#${anchor}">${esc(copy[lang].link)}</a></p>`;
      next = html.replace(mount, m => m+'\n<!--number-locations-->'+block+'<!--/number-locations-->');
    }
    if (next !== original) fs.writeFileSync(path.join(outRoot,lang,route),next);
  }
  require('./cocotte-29-shapes.cjs').update(outRoot,manifest,esc);
  require('./cocotte-letter-e.cjs').update(outRoot,esc);
  require('./cocotte-identify-without-mark.cjs').update(outRoot,esc);
  require('./cocotte-28-component-evidence.cjs').update(outRoot,manifest,esc);
  require('./cousances-ac-20-component-evidence.cjs').update(outRoot,manifest,esc);
}
module.exports = {select,update,eligible};
