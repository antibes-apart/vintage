'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {galleryAssignments} = require('./archive-release/archive-graph.cjs');
const sourcePins = require('./cocotte-inspection-pins.json');
const cdn = 'https://images.cookandcollect.eu/';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hex = /^[a-f0-9]{64}$/;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const esc = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

const zones = [
  {
    id:'interior', views:['LC5'],
    en:['Inside floor', 'The overhead image shows dark spots on the floor of this archived cocotte. This lighting does not show whether any spot is raised or recessed.', 'A lid-off photo with the interior in diffuse light, plus a closer angled view if something stands out.'],
    fr:['Fond intérieur', 'La vue de dessus montre des points sombres au fond de cette cocotte d’archive. Sous cet éclairage, on ne distingue pas si ces points sont en relief ou en creux.', 'Une vue de l’intérieur sans le couvercle, en lumière diffuse, puis un gros plan de biais si une zone pose question.']
  },
  {
    id:'rim', views:['N3','N6'], sameObject:true,
    en:['Rim and sidewall', 'The overview and close-up are of the same pot. The close-up shows a thin line descending from the rim. It does not show how far the line extends through the wall.', 'A close-up of the same spot from inside and outside, with no tape or lid covering the rim.'],
    fr:['Rebord et paroi', 'La vue d’ensemble et le gros plan montrent la même cocotte. Sur le gros plan, un trait fin descend du rebord. La photo ne montre pas jusqu’où il pénètre dans la paroi.', 'Un gros plan du même endroit de l’intérieur et de l’extérieur, sans mètre ni couvercle devant le rebord.']
  },
  {
    id:'base', views:['B3','B2'], sameObject:true,
    en:['External base', 'The blue surface is the exterior of the pot, shown upside down. The other photo shows the pale interior of the same pot. A listing photo should make clear which surface you are looking at.', 'A separate photo of the whole outside base, including its edge, so it cannot be confused with the cooking surface.'],
    fr:['Fond extérieur', 'La surface bleue appartient à l’extérieur de la cocotte retournée. L’autre photo montre l’intérieur clair de la même pièce. Une annonce doit permettre de reconnaître la face photographiée.', 'Une photo séparée du fond extérieur entier jusqu’au bord, pour ne pas le confondre avec la surface de cuisson.']
  },
  {
    id:'lid', views:['B2'],
    en:['Underside of the lid', 'Here the lid is turned over beside the body. The shared frame is useful for orientation, but leaves part of the lid outside the image.', 'One close photo of the complete underside and rim, plus one with the lid on the pot if you need to see how it sits.'],
    fr:['Dessous du couvercle', 'Ici, le couvercle est retourné à côté de la cuve. On comprend l’orientation des pièces, mais une partie du couvercle sort du cadre.', 'Une photo rapprochée du dessous complet, bord compris, puis une vue du couvercle posé si vous voulez voir comment il se place.']
  }
];
const language = {
  en:{
    gallery:'The four views to ask for',
    ask:'Ask for:',
    reference:'See the archive record',
    copyTitle:'A message you can send to the seller',
    message:'Could you send four recent photos of this same cocotte in daylight: the inside with the lid off, the rim and sidewall, the outside base, and the turned-over lid? If a mark is visible, could you photograph the same spot close up from two angles?',
    limits:'These examples show what each angle can reveal. They are archive references, not offers for sale. A photo does not establish current condition or suitability for use.',
    shop:'Browse the current Le Creuset collection'
  },
  fr:{
    gallery:'Les quatre vues à demander',
    ask:'À demander :',
    reference:'Voir la fiche d’archive',
    copyTitle:'Un message à envoyer au vendeur',
    message:'Pourriez-vous m’envoyer quatre photos récentes de cette même cocotte à la lumière du jour : l’intérieur sans le couvercle, le rebord et la paroi, le fond extérieur et le couvercle retourné ? Si une marque est visible, pourriez-vous la photographier de près sous deux angles ?',
    limits:'Ces exemples montrent ce que chaque angle permet d’observer. Ce sont des pièces d’archive, non proposées à la vente. Une photo ne permet de confirmer ni l’état actuel ni l’aptitude à l’usage.',
    shop:'Parcourir la collection Le Creuset actuelle'
  }
};

function resolve(root, pins=sourcePins) {
  const keys=[...new Set(zones.flatMap(z=>z.views))];
  if(keys.length!==Object.keys(pins).length) throw Error('Unexpected condition-guide photo keys');
  const release=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
  const gallery=galleryAssignments(path.join(root,'archive/relationship-graph.json'),release);
  const photos=new Map();
  for(const key of keys) {
    const {specimen,recordSha256,index,photoSha256,alt}=pins[key]||{};
    if(!slug.test(specimen)||!hex.test(recordSha256)||!hex.test(photoSha256)||!Number.isInteger(index)||index<1||gallery.has(specimen)||
      !['en','fr'].every(l=>typeof alt?.[l]==='string'&&alt[l].trim())) throw Error('Invalid condition-guide photo pin: '+key);
    const bytes=fs.readFileSync(path.join(root,'archive',specimen,'info.json'));
    if(sha(bytes)!==recordSha256) throw Error('Condition-guide archive record changed: '+key);
    const record=JSON.parse(bytes), photo=record.photos[index-1]?.small;
    const asset='archive/'+specimen+'/'+index+'-'+photoSha256.slice(0,8)+'-800.jpg';
    if(record.slug!==specimen||record.shop_item||record.category!=='Cocottes'||photo?.key!==asset||
      !['height','width'].every(d=>Number.isInteger(photo[d])&&photo[d]>0)) throw Error('Condition-guide photo mismatch: '+key);
    photos.set(key,{specimen,url:cdn+asset,alt,width:photo.width,height:photo.height});
  }
  if(new Set([...photos.values()].map(({url})=>url)).size!==photos.size) throw Error('Duplicate condition-guide reference photo');
  for(const z of zones) if(z.sameObject&&new Set(z.views.map(k=>photos.get(k).specimen)).size!==1) throw Error('Condition-guide comparison needs one specimen: '+z.id);
  return photos;
}

function render(root, lang, pins=sourcePins) {
  if(!Object.hasOwn(language,lang)) throw Error('Unsupported condition-guide locale');
  const refs=resolve(root,pins), t=language[lang];
  return `<section class="guide-section" aria-labelledby="cc-cocotte-photo-title">
    <h2 id="cc-cocotte-photo-title">${esc(t.gallery)}</h2>
    ${zones.map(z=>{
      const [heading, observation, request]=z[lang], photos=z.views.map(key=>refs.get(key));
      return `<section class="guide-subsection" id="photo-${z.id}" aria-labelledby="title-${z.id}">
        <h3 id="title-${z.id}">${esc(heading)}</h3>
        <p>${esc(observation)}</p>
        <div class="guide-figure-pair">${photos.map(p=>`<figure class="guide-figure guide-figure-full">
          <img src="${esc(p.url)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" alt="${esc(p.alt[lang])}">
          <figcaption>${esc(p.alt[lang])}</figcaption>
        </figure>`).join('')}</div>
        <p><strong>${esc(t.ask)}</strong> ${esc(request)}</p>
        <p><a href="../archive/${photos[0].specimen}.html">${esc(t.reference)}</a></p>
      </section>`;
    }).join('')}
  </section>
  <section class="guide-section" aria-labelledby="cc-cocotte-photo-message">
    <h2 id="cc-cocotte-photo-message">${esc(t.copyTitle)}</h2>
    <blockquote>${esc(t.message)}</blockquote>
    <p class="guide-note">${esc(t.limits)}</p>
  </section>
  <section class="guide-section guide-shop guide-shop-empty" aria-labelledby="cc-cocotte-current-catalogue">
    <h2 id="cc-cocotte-current-catalogue">${esc(t.shop)}</h2>
    <p class="guide-cta"><a href="../shop/vintage-le-creuset.html">${esc(t.shop)}</a></p>
  </section>`;
}
module.exports={resolve,render};
