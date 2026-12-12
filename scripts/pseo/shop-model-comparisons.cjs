'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {validate, asComparable} = require('./measurement-contract.cjs');
const productReferences = new Map();
for (const raw of require('./product-references.json')) {
  const record=validate(raw);
  if (!record.reference || record.reference.kind!=='observed-mark' || record.measurements.length>1 ||
      record.measurements.some(m=>!asComparable(m)||m.unit!=='cm') || productReferences.has(record.specimenId))
    throw Error('Invalid product photo references');
  productReferences.set(record.specimenId, record);
}
const {comparisons, guides} = require('./reviewed-comparisons.cjs').loadReviewedComparisons().shop;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*-?$/;
const h = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
for (const row of comparisons) {
  if (!['en','fr'].includes(row.locale) || !slug.test(row.category) || !slug.test(row.id) ||
      row.pieces.length < 2 || row.pieces.some(piece => !slug.test(piece.id)) ||
      new Set(row.pieces.map(piece => piece.id)).size !== row.pieces.length) {
    throw Error('Invalid shop comparison configuration');
  }
}
for (const row of guides) {
  if (!['en','fr'].includes(row.locale) || !slug.test(row.category) || !slug.test(row.guide) ||
      row.items.some(id => !slug.test(id))) throw Error('Invalid shop guide link configuration');
}

function examples(row, items) {
  const byId = new Map(items.filter(item => !item.hidden && !item.curated).map(item => [item.id, item]));
  return row.pieces.flatMap(piece => byId.has(piece.id) ? [{piece, item:byId.get(piece.id)}] : []);
}

function renderShop({code, category, items, isPurchasable, strings, guideExists}) {
  const content = comparisons.filter(row => row.locale === code && row.category === category).map(row => {
    const matched = examples(row, items);
    if (matched.length < 2) return '';
    const cards = matched.map(({piece, item}) => {
      const current = item.sold ? strings.collectionStatusSold : item.reserved === true
        ? (code === 'fr' ? 'Réservée' : 'Reserved')
        : isPurchasable(item) ? strings.collectionStatusAvailable : strings.collectionStatusNotForSale;
      return '<li><a href="../collection/' + h(item.id) + '.html">' + h(piece.label) +
        '</a> <span>(' + h(current) + ')</span>. ' + h(piece.note) + '</li>';
    });
    return '<section class="shop-intro" id="' + h(row.id) + '"><h2>' + h(row.title) +
      '</h2><p>' + h(row.intro) + '</p><ul>' + cards.join('') + '</ul></section>';
  });
  const guideLinks = guides.filter(row => row.locale === code && row.category === category && guideExists(row.guide))
    .map(row => '<p class="shop-intro"><a href="../guides/' + h(row.guide) + '.html">' + h(row.label) + '</a></p>');
  return [...content, ...guideLinks].join('\n');
}

function productLinks({code, id, items, guideExists}) {
  const result = [];
  for (const row of comparisons.filter(row => row.locale === code && row.pieces.some(piece => piece.id === id))) {
    if (examples(row, items).length >= 2) result.push({href:'../shop/' + row.category + '.html#' + row.id, label:row.productLink});
  }
  for (const row of guides.filter(row => row.locale === code && row.items.includes(id) && guideExists(row.guide))) {
    result.push({href:'../guides/' + row.guide + '.html', label:row.label});
  }
  return result;
}
const locales = {
  en:{heading:'Marking and measurement', observed:'Mark visible in the photo:', base:'on the underside of the pot', lid:'under the lid',
    span:'Span across the top rim, excluding handles', handles:'Overall length including handles',
    about:'approximately', photo:'See the photo', caution:'The photo gives an approximate measurement. It does not confirm lid fit or capacity.'},
  fr:{heading:'Marquage et mesure', observed:'Marquage visible sur la photo :', base:'sous la cuve', lid:'sous le couvercle',
    span:'Largeur au niveau du rebord supérieur, hors poignées', handles:'Longueur totale avec les poignées',
    about:'environ', photo:'Voir la photo', caution:'La photo donne un ordre de grandeur. Elle ne confirme ni l’ajustement d’un couvercle ni la contenance.'}
};
const hashes = new Map();
function productReference({item,code,root}) {
  const record=productReferences.get(item.id);
  if(!record || !locales[code] || item.curated || item.hidden) return '';
  const c=locales[code];
  function photo(ref){
    const rel='items/'+item.id+'/'+ref.file;
    if(!item.images?.includes(rel)) return '';
    const file=path.join(root,rel);
    if(!hashes.has(file)) {
      try { hashes.set(file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')); }
      catch { hashes.set(file,null); }
    }
    if(hashes.get(file)!==ref.sha256) return '';
    return '<a href="../../'+h(rel)+'">'+h(c.photo)+'</a>';
  }
  const mark=record.reference;
  const markImage=photo(mark.source);
  if(!markImage) return '';
  const name='<p>'+h(c.observed)+' <strong>'+h(mark.literal)+'</strong> '+h(c[mark.surface])+'. '+markImage+'.</p>';
  const measures=record.measurements.map(m=>{
    const image=photo(m.source);
    if(!image) return '';
    const f=new Intl.NumberFormat(code);
    const value=m.range[0]===m.range[1]?f.format(m.range[0]):m.range.map(n=>f.format(n)).join('–');
    return '<p>'+h(m.axis==='opening-rim-span'?c.span:c.handles)+': '+h(c.about)+' '+h(value)+' cm. '+image+'.</p>';
  }).join('');
  return '<details class="guide-note-box" data-product-reference><summary>'+h(c.heading)+'</summary>'+name+measures+(measures?'<p>'+h(c.caution)+'</p>':'')+'</details>';
}
module.exports = {renderShop, productLinks, productReference};
