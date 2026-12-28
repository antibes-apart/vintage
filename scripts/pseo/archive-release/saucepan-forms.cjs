'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {archiveAlternatives} = require('./commerce.cjs');
const {evidence} = require('./public-archive-mark-register.cjs');

const anchor = 'cc-saucepan-forms';
const locales = ['en','fr'];
const single = 'le-creuset-saucepan-listed-ref-14-a659392054';
const group = 'cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f';
const records = new Map([
  [single,'7ce24d33c342277a028509dbfbadb61b3a33c4ffbc97012ad96e596c82057161'],
  [group,evidence[group]]
]);
// The first photo shows the profile. The second is the detail linked from the listing.
const products = [
  {
    id:'vintage-le-creuset-cast-iron-saucepan-orange-new-n',
    photos:{'4.jpg':'e39917d859b90ce558874915c6df09d30488046bbe0de69186c4c469db84ed93',
      '2.jpg':'bdd67c9091adeb4d4e44f66c6850800ec42ac94f541965a5ec5d427e54a5d577'},
    en:{
      title:'Orange saucepan',
      comparison:'The side view shows a deep bowl. From above, one long handle projects beyond the rim. A cocotte with two short grips has a different outline.',
      note:'Follow the handle to its rounded end in the overhead view. For storage, allow for the whole length from that end to the far rim.',
      photo:'See the handle from above',
      link:'Compare a single saucepan with a graduated set'
    },
    fr:{
      title:'Casserole orange',
      comparison:'De profil, on voit une cuve profonde. De dessus, un seul long manche dépasse du bord. Une cocotte à deux anses courtes présente une autre silhouette.',
      note:'Sur la vue de dessus, repérez le bout arrondi du manche. Pour le rangement, prévoyez toute la longueur entre cette extrémité et le bord opposé.',
      photo:'Voir le manche de dessus',
      link:'Comparer une casserole individuelle à une série graduée'
    }
  },
  {
    id:'vintage-le-creuset-enamel-saucepan-rare-floral-dai',
    photos:{'2.jpg':'aaae140cd3ef2cc77e00fb310a3457e70a149533fbf72bbc41b41590e30ed47a',
      '12.jpg':'42f39c90d10e906d0c5fdc3705980a2112bd870751fce9d9e8b6cf7352ae9920'},
    en:{
      title:'Floral saucepan',
      comparison:'A single handle extends from the low bowl. The side view shows the floral decoration and the underside carries the maker’s name.',
      note:'The flowers are on the outer wall. Turn to the base photo to read LE CREUSET and FRANCE inside a circle.',
      photo:'Read the circular base mark',
      link:'Compare the floral pan with other saucepan forms'
    },
    fr:{
      title:'Casserole fleurie',
      comparison:'Un manche prolonge la cuve basse. Le décor floral se voit de profil et le nom du fabricant se lit sous la cuve.',
      note:'Le décor floral se trouve sur la paroi extérieure. Sur la photo du fond, on lit LE CREUSET et FRANCE dans un cercle.',
      photo:'Lire le marquage circulaire du fond',
      link:'Comparer la casserole fleurie à d’autres formes de casseroles'
    }
  }
];
const copy = {
  en:{
    title:'One saucepan or a set? Count the bowls and check the marks',
    intro:'When saucepans nest, the largest bowl can hide the smaller ones in a side view. Ask for the pans side by side, then match each bowl to its own base photo.',
    question:'Where does 14 appear?',
    single:'The archive photo shows one saucepan with a pouring lip and a long handle. The listing gives reference 14. The photograph does not show a stamped number.',
    group:'The five red Cousances pans have four recorded base marks, ending in 14, 16, 18 and 20. One reads MADE IN FRANCE COUSANCES 14. Neither example establishes a 14 cm opening.',
    singleLink:'Archive photo · single Le Creuset pan', groupLink:'Archive record · five Cousances pans',
    back:'Compare a listed reference 14 with a base marked 14'
  },
  fr:{
    title:'Casserole seule ou série ? Compter les cuves et lire les marques',
    intro:'De profil, la plus grande casserole peut masquer les autres si elles sont emboîtées. Demandez une photo des pièces côte à côte, puis associez chaque cuve à la photo de son fond.',
    question:'Où apparaît le 14 ?',
    single:'La photo d’archive montre une casserole à bec verseur et à long manche. La fiche indique la référence 14. Aucun numéro frappé n’est visible sur cette vue.',
    group:'Pour les cinq casseroles rouges Cousances, quatre marquages du fond sont relevés. Ils se terminent par 14, 16, 18 et 20. On lit notamment MADE IN FRANCE COUSANCES 14. Aucun des deux exemples ne permet de conclure à une ouverture de 14 cm.',
    singleLink:'Photo d’archive · casserole Le Creuset seule', groupLink:'Fiche d’archive · cinq casseroles Cousances',
    back:'Comparer la référence 14 d’une fiche au 14 inscrit sur un fond'
  }
};

function matches(file, hash) {
  return fs.existsSync(file) && createHash('sha256').update(fs.readFileSync(file)).digest('hex') === hash;
}
const productFile = (root,lang,id) => path.join(root,lang,'collection',id+'.html');
const mount = '\n        <div class="shipping-note">';
function select({sourceDir,outRoot,objects,themes,catalog}) {
  if (!themes.some(theme => theme.id === 'archive-saucepans')) return null;
  for (const [slug,hash] of records) {
    if (!objects.some(object => object.slug === slug) ||
        !matches(path.join(sourceDir,slug,'info.json'),hash)) return null;
  }
  if (!matches(path.join(outRoot,'img/archive-specimens',single,'view-1-small.webp'),
    '537c5e02989a2772df7d6be21914d76d97d819a62cae7c4baf064db78e78435e')) return null;
  const available = archiveAlternatives({category:'Saucepans & Casseroles',brand:'other'},catalog,undefined,2,item=>{
    const row = products.find(p=>p.id===item.id);
    return row && Object.keys(row.photos).every(file=>item.images?.includes('items/'+row.id+'/'+file));
  });
  return products.filter(row=>available.some(item=>item.id===row.id) &&
    Object.entries(row.photos).every(([file,hash])=>matches(path.join(outRoot,'items',row.id,file),hash)) &&
    locales.every(lang=>{
      const file = productFile(outRoot,lang,row.id);
      if (!fs.existsSync(file)) return false;
      const html = fs.readFileSync(file,'utf8');
      return html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/collection/'+row.id+'.html"') &&
        html.includes('data-purchasable="true"') && html.split(mount).length===2;
    }));
}

function render(rows,lang,esc) {
  if (!rows) return '';
  const c = copy[lang];
  const cards = rows.map(row=>{
    const {title,comparison,photo} = row[lang];
    const views = Object.keys(row.photos).map((file,i) =>
      `<a href="../../items/${row.id}/${file}"><img src="../../items/${row.id}/${file}" width="1200" height="1600" alt="${esc(i ? photo : title)}" loading="lazy" decoding="async"></a>`);
    return `<article><h3><a href="../collection/${row.id}.html">${esc(title)}</a></h3>
      <div class="cc-views">${views.join('')}</div>
      <p>${esc(comparison)}</p></article>`;
  });
  return `<section class="archive-section cc-compare" id="${anchor}" aria-labelledby="${anchor}-title">
    <h2 id="${anchor}-title">${esc(c.title)}</h2><p>${esc(c.intro)}</p>
    ${cards.length ? '<div class="cc-cards">'+cards.join('')+'</div>' : ''}
    <h3>${esc(c.question)}</h3>
    <p>${esc(c.single)} <a href="${single}.html#mainImage">${esc(c.singleLink)}</a></p>
    <p>${esc(c.group)} <a href="${group}.html#cc-archive-recorded-markings">${esc(c.groupLink)}</a></p>
  </section>`;
}

function back(rows,slug,lang,esc) {
  return rows && records.has(slug) ?
    `<p class="archive-guide-link"><a href="./#${anchor}">${esc(copy[lang].back)}</a></p>` : '';
}

function update(root,rows,esc) {
  for (const row of products) for (const lang of locales) {
    const file = productFile(root,lang,row.id);
    if (!fs.existsSync(file)) continue;
    const original = fs.readFileSync(file,'utf8');
    const clean = original.replace(/\n        <p class="collection-related-links" data-saucepan-forms>[^\n]*<\/p>/g,'');
    const {note,photo,link} = row[lang];
    const view = Object.keys(row.photos).at(-1);
    const context = `\n        <p class="collection-related-links" data-saucepan-forms>${esc(note)} <a href="../../items/${row.id}/${view}">${esc(photo)}</a> · <a href="../archive/#${anchor}">${esc(link)}</a></p>`;
    const html = rows?.includes(row) ? clean.replace(mount,context+mount) : clean;
    if (html !== original) fs.writeFileSync(file,html);
  }
}
module.exports = {select,render,back,update,anchor,products};
