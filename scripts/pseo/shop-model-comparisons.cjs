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
const visualComparisons = require('./shop-visual-comparisons.json');
const visualIds = new Set();
const languages = ['fr','en'];
for (const row of visualComparisons) {
  if (!slug.test(row.id) || !slug.test(row.category) || visualIds.has(row.id) ||
      !Array.isArray(row.items) || row.items.length < 2 || row.items.length > 6 ||
      !languages.every(code => ['title','intro','limit'].every(key => typeof row.copy?.[code]?.[key] === 'string' && row.copy[code][key].trim())) ||
      new Set(row.items.map(piece=>piece.id)).size !== row.items.length ||
      row.items.some(piece => !slug.test(piece.id) || !languages.every(code => typeof piece.label?.[code] === 'string' && piece.label[code].trim()) || !Array.isArray(piece.views) || !piece.views.length ||
        piece.views.length > 3 || new Set(piece.views.map(view=>view.file)).size !== piece.views.length ||
        piece.views.some(view => !/^(?:cover|[1-9]\d{0,2})\.jpg$/.test(view.file) || !/^[a-f0-9]{64}$/.test(view.sha256) ||
          !['lid-top','lid-under','base','side','opening'].includes(view.surface) ||
          !languages.every(code => typeof view.text?.[code] === 'string' && view.text[code].trim())))) throw Error('Invalid visual shop comparison');
  visualIds.add(row.id);
}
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

function statusFor(code, item, strings, isPurchasable) {
  return item.sold ? strings.collectionStatusSold : item.reserved === true
    ? (code === 'fr' ? 'Réservée' : 'Reserved')
    : isPurchasable(item) ? strings.collectionStatusAvailable : strings.collectionStatusNotForSale;
}

function renderVisual({code, category, items, isPurchasable, strings, root}) {
  const available = new Map(items.filter(item=>!item.hidden).map(item=>[item.id,item]));
  return visualComparisons.filter(group=>group.category===category && group.copy[code]).flatMap(group=>{
    const cards = group.items.flatMap(row=>{
      const item=available.get(row.id);
      if(!item) return [];
      const views=row.views.map(view=>({view,href:galleryPhoto(item,view,root)}));
      if(views.some(x=>!x.href)) return [];
      const label=row.label[code];
      return '<li><a href="../collection/'+h(item.id)+'.html">'+h(label)+'</a> <span>('+
        h(statusFor(code,item,strings,isPurchasable))+')</span><ul>'+
        views.map(({view,href})=>'<li><a href="'+h(href)+'">'+h(view.text[code])+'</a></li>').join('')+'</ul></li>';
    });
    if(cards.length<2) return [];
    const c=group.copy[code];
    return '<section class="shop-intro" id="'+h(group.id)+'" data-visual-comparison><h2>'+h(c.title)+'</h2><p>'+
      h(c.intro)+'</p><ul>'+cards.join('')+'</ul><p>'+h(c.limit)+'</p></section>';
  });
}

function renderShop({code, category, items, isPurchasable, strings, guideExists, root=path.join(__dirname,'../..')}) {
  const content = comparisons.filter(row => row.locale === code && row.category === category).map(row => {
    const matched = examples(row, items);
    if (matched.length < 2) return '';
    const cards = matched.map(({piece, item}) => {
      const current = statusFor(code,item,strings,isPurchasable);
      return '<li><a href="../collection/' + h(item.id) + '.html">' + h(piece.label) +
        '</a> <span>(' + h(current) + ')</span>. ' + h(piece.note) + '</li>';
    });
    return '<section class="shop-intro" id="' + h(row.id) + '"><h2>' + h(row.title) +
      '</h2><p>' + h(row.intro) + '</p><ul>' + cards.join('') + '</ul></section>';
  });
  const guideLinks = guides.filter(row => row.locale === code && row.category === category && guideExists(row.guide))
    .map(row => '<p class="shop-intro"><a href="../guides/' + h(row.guide) + '.html">' + h(row.label) + '</a></p>');
  return [...content, ...guideLinks, ...renderVisual({code,category,items,isPurchasable,strings,root})].join('\n');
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
function galleryPhoto(item,ref,root) {
  const rel=(item.curated?'selection':'items')+'/'+item.id+'/'+ref.file;
  if(!item.images?.includes(rel)) return '';
  const file=path.join(root,rel);
  if(!hashes.has(file)) {
    try { hashes.set(file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')); }
    catch { hashes.set(file,null); }
  }
  return hashes.get(file)===ref.sha256?'../../'+rel:'';
}
function photoLink(item,ref,root,label) {
  const href=galleryPhoto(item,ref,root);
  return href?'<a href="'+h(href)+'">'+h(label)+'</a>':'';
}
function productReference({item,code,root}) {
  const record=productReferences.get(item.id);
  if(!record || !locales[code] || item.curated || item.hidden) return '';
  const c=locales[code];
  const mark=record.reference;
  const markImage=photoLink(item,mark.source,root,c.photo);
  if(!markImage) return '';
  const name='<p>'+h(c.observed)+' <strong>'+h(mark.literal)+'</strong> '+h(c[mark.surface])+'. '+markImage+'.</p>';
  const measures=record.measurements.map(m=>{
    const image=photoLink(item,m.source,root,c.photo);
    if(!image) return '';
    const f=new Intl.NumberFormat(code);
    const value=m.range[0]===m.range[1]?f.format(m.range[0]):m.range.map(n=>f.format(n)).join('–');
    return '<p>'+h(m.axis==='opening-rim-span'?c.span:c.handles)+': '+h(c.about)+' '+h(value)+' cm. '+image+'.</p>';
  }).join('');
  return '<details class="guide-note-box" data-product-reference><summary>'+h(c.heading)+'</summary>'+name+measures+(measures?'<p>'+h(c.caution)+'</p>':'')+'</details>';
}
module.exports = {renderShop, productLinks, productReference};
