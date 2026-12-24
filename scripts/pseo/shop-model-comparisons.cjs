'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {validate, asComparable} = require('./measurement-contract.cjs');
const productReferences = new Map();
const reviewed = require('./reviewed-comparisons.cjs').loadReviewedComparisons();
const sizes = require('./measurement-adapter.cjs').adaptExisting(reviewed)
  .find(group => group.owner === 'fr/guides/cocotte-cousances-24-dimensions.html').records;
for (const raw of [...require('./product-references.json'), ...sizes]) {
  const record=validate(raw);
  if (!record.reference || record.reference.kind!=='observed-mark' || record.measurements.length>1 ||
      record.measurements.some(m=>!asComparable(m)||m.unit!=='cm') || productReferences.has(record.specimenId))
    throw Error('Invalid product photo references');
  productReferences.set(record.specimenId, record);
}
const {comparisons, guides} = reviewed.shop;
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
      row.items.some(piece => (piece.inspection && !languages.every(code => piece.inspection[code]?.trim())) ||
        !slug.test(piece.id) || !languages.every(code => typeof piece.label?.[code] === 'string' && piece.label[code].trim()) || !Array.isArray(piece.views) || !piece.views.length ||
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

// The product panel and the shop comparison must refer to the same gallery.
function reviewedViews(item,row,root) {
  if (!item || item.hidden || item.id !== row.id) return [];
  if (row.inspection) {
    const regular = item.sold === false && item.directSale === true && !item.reserved;
    if (item.curated || (!regular && item.sold !== true)) return [];
  }
  const views = row.views.map(view => ({view,href:galleryPhoto(item,view,root)}));
  return views.every(entry => entry.href) ? views : [];
}

function lidInspection({item,code,root}) {
  const group = visualComparisons.find(row => row.id === 'compare-doufeu-lids-and-marks');
  const row = group?.items.find(piece => piece.id === item.id);
  if (!row?.inspection?.[code]) return '';
  const views = reviewedViews(item,row,root).filter(({view}) => view.surface !== 'base');
  if (views.length !== 2) return '';
  const title = code === 'fr' ? 'Où se trouve la réserve d’eau du couvercle Doufeu ?'
    : 'Where is the water well on this Doufeu lid?';
  const photos = views.map(({view,href}) =>
    '<figure class="guide-figure guide-figure-full"><a href="'+h(href)+'"><img width="1200" height="1600" loading="lazy" decoding="async" src="'+
    h(href)+'" alt="'+h(view.text[code])+'"></a><figcaption>'+h(view.text[code])+'</figcaption></figure>');
  return '<section class="guide-note-box" id="doufeu-lid-views"><h2 class="guide-note-label">'+
    title+'</h2><p>'+h(row.inspection[code])+'</p><div class="guide-figure-pair">'+photos.join('')+'</div></section>';
}

function renderVisual({code, category, items, isPurchasable, strings, root}) {
  const available = new Map(items.filter(item=>!item.hidden).map(item=>[item.id,item]));
  return visualComparisons.filter(group=>group.category===category && group.copy[code]).flatMap(group=>{
    const cards = group.items.flatMap(row=>{
      const item=available.get(row.id);
      const views=reviewedViews(item,row,root);
      if(!views.length) return [];
      const label=row.label[code];
      const anchor = row.inspection ? '#doufeu-lid-views' : '';
      return '<li><a href="../collection/'+h(item.id)+'.html'+anchor+'">'+h(label)+'</a> <span>('+
        h(statusFor(code,item,strings,isPurchasable))+')</span><ul>'+
        views.map(({view,href})=>'<li><a href="'+h(href)+'">'+h(view.text[code])+'</a></li>').join('')+'</ul></li>';
    });
    if(cards.length<2) return [];
    const c=group.copy[code];
    return '<section class="shop-intro" id="'+h(group.id)+'" data-visual-comparison><h2>'+h(c.title)+'</h2><p>'+
      h(c.intro)+'</p><ul>'+cards.join('')+'</ul><p>'+h(c.limit)+'</p></section>';
  });
}

// Only expose a shop comparison when both regular listings still supply both views.
function sizePair({code,category,items,root=path.join(__dirname,'../..')}) {
  if (code !== 'en' || category !== 'vintage-cousances' || sizes.length !== 2) return [];
  return sizes.every(record => {
    const matches = items.filter(item => item.id === record.specimenId);
    const [item] = matches;
    return matches.length === 1 && !item.hidden && !item.curated && item.sold === false &&
      item.directSale === true && !item.reserved && galleryPhoto(item,record.reference.source,root) &&
      galleryPhoto(item,record.measurements[0].source,root);
  }) ? sizes : [];
}

function sizeShopLink(args) {
  if (!sizePair(args).some(record => record.specimenId === args.id)) return null;
  return {href:'../shop/vintage-cousances.html#compare-cousances-24',label:'Compare the two Cousances No. 24 rim measurements'};
}

function renderSizePair(args) {
  const pair = sizePair(args);
  if (!pair.length) return '';
  const rows = pair.map(record => {
    const color = record.specimenId === 'cousances-cast-iron-dutch-oven-no-24-made-in-franc' ? 'Yellow' : 'Cream';
    const label = color + ' pot · 24 ' + locales.en[record.reference.surface];
    return '<li><a href="../collection/'+h(record.specimenId)+'.html#mark-and-measurement">'+label+
      '</a> — about '+record.measurements[0].range.join('–')+' cm across the rim.</li>';
  });
  return '<section class="shop-intro" id="compare-cousances-24"><h2>Does No. 24 mean 24 cm?</h2>' +
    '<p>No. 24 is the size mark. For the width of each pot, read the tape across the rim without the handles.</p><ul>'+
    rows.join('')+'</ul><p>Similar spans do not establish a shared lid size. Compare the ledge inside each pot with the lip under the lid.</p></section>';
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
  const pair = renderSizePair({code,category,items,root});
  if (pair) content.push(pair);
  return [...content, ...guideLinks, ...renderVisual({code,category,items,isPurchasable,strings,root})].join('\n');
}

const fontignacReference = Object.freeze({
  id:'cocotte-fontignac-vintage-31-cm-fonte-maille', guide:'european-enamelled-cast-iron-makers', anchor:'maker-fontignac',
  cover:'5b6758f477b2359c227da154b6295360c3d424ccb11191b1ab9e2a4257bd216d',
  labels:{en:'Compare this photographed Fontignac cocotte with the maker guide',fr:'Comparer cette cocotte Fontignac photographiée avec le guide des fabricants'}
});

function fontignacReferenceLink({code,id,items,referenceGuideExists,root}) {
  const ref=fontignacReference;
  if (id!==ref.id || !languages.includes(code) || !referenceGuideExists(ref.guide)) return null;
  const matching=items.filter(item=>item.id===id);
  if (matching.length!==1) return null;
  const item=matching[0];
  if (item.sold!==true || item.hidden || item.curated || item.cover!=='items/'+id+'/cover.jpg' ||
      !galleryPhoto(item,{file:'cover.jpg',sha256:ref.cover},root)) return null;
  // The documented manufacturer-guide section already cites this exact page;
  // do not add a one-way or stale reference when a locale's section changes.
  if (!languages.every(locale=>{
    try {
      const guide=fs.readFileSync(path.join(root,locale,'guides',ref.guide+'.html'),'utf8');
      return guide.split('id="'+ref.anchor+'"').length===2 &&
        guide.includes('href="../collection/'+ref.id+'.html"');
    } catch { return false; }
  })) return null;
  return {href:'../guides/'+ref.guide+'.html#'+ref.anchor,label:ref.labels[code]};
}

function productLinks({code, id, items, guideExists, referenceGuideExists=()=>false, root=path.join(__dirname,'../..')}) {
  const result = [];
  for (const row of comparisons.filter(row => row.locale === code && row.pieces.some(piece => piece.id === id))) {
    if (examples(row, items).length >= 2) result.push({href:'../shop/' + row.category + '.html#' + row.id, label:row.productLink});
  }
  for (const row of guides.filter(row => row.locale === code && row.items.includes(id) && guideExists(row.guide))) {
    result.push({href:'../guides/' + row.guide + '.html', label:row.label});
  }
  const referenceLink=fontignacReferenceLink({code,id,items,referenceGuideExists,root});
  if(referenceLink) result.push(referenceLink);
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
  const size = sizes.some(row => row.specimenId === item.id);
  const target = size ? ' id="mark-and-measurement" open' : '';
  return '<details class="guide-note-box" data-product-reference'+target+'><summary>'+h(c.heading)+'</summary>'+name+measures+(measures?'<p>'+h(c.caution)+'</p>':'')+'</details>';
}
module.exports = {lidInspection, renderShop, productLinks, productReference, sizeShopLink};
