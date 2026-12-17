'use strict';
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const profile=require('./saucepan-lid-seat.json');

// A comparison renders only when the complete reviewed set belongs to its
// owner. The shared selector checks public release, category membership via
// owner, exact bytes and exclusion of linked/stock specimens.
function select({themes,...input},p=profile){
 const owners=themes.filter(theme=>theme.id===p.owner);
 if(owners.length!==1||p.cases.length<2||new Set(p.cases.map(c=>c.specimen)).size!==p.cases.length)return [];
 const specs=p.cases.flatMap(({specimen,recordSha256,views})=>views.map(({feature,asset})=>({group:p.id,feature,asset,specimen,recordSha256})));
 if(new Set(specs.map(s=>s.asset.path)).size!==specs.length||new Set(specs.map(s=>s.feature)).size!==specs.length)return [];
 const photos=selectPhotoEvidence({...input,owners,specs,features:{[p.id]:specs.map(s=>s.feature)}});
 if(photos.length!==specs.length)return [];
 return p.cases.map((c,i)=>({specimen:c.specimen,i,photos:photos.filter(photo=>photo.specimen===c.specimen)}));
}
function render(rows,locale,esc,p=profile){
 if(rows.length!==p.cases.length||!Object.hasOwn(p.copy,locale))return '';
 const c=p.copy[locale],id=p.id;
 return `<section class="archive-section cc-compare" id="${id}" aria-labelledby="${id}-title">
 <h2 id="${id}-title">${esc(c.title)}</h2><p>${esc(c.lead)}</p>
 <div class="cc-cards">${rows.map(({i,specimen,photos})=>`<article><h3>${esc(c.headings[i])}</h3>
 ${photos.map(({image,width,height,alt})=>`<figure><img src="${esc(image)}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="${esc(alt[locale])}"></figure>`).join('')}
 <p>${esc(c.observations[i])}</p><a href="${esc(specimen)}.html">${esc(c.link)} : ${esc(photos[0].alt[locale])}</a></article>`).join('')}</div>
 <p>${esc(c.ask)}</p><p>${esc(c.note)}</p></section>`;
}
function link(rows,slug,locale,esc,p=profile){
 if(!Object.hasOwn(p.copy,locale)||rows.length!==p.cases.length||!rows.some(r=>r.specimen===slug))return '';
 return `<p class="archive-guide-link"><a href="/${locale}/archive/#${p.id}">${esc(p.copy[locale].back)}</a></p>`;
}
module.exports={select,render,link,profile};
