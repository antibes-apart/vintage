'use strict';
const fs=require('node:fs'),path=require('node:path');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const owner='archive-baking-serving-dishes',anchor='cc-terrine-evidence-index',route='reference-archive-baking-serving-dishes.html';
const refs={
 'le-creuset-terrine-listed-ref-18-dd919fb1b9':2,
 'le-creuset-terrine-listed-ref-28-416da33d75':2,
 'le-creuset-terrine-listed-ref-32-3c8e926c26':2,
 'le-creuset-terrine-oval-d66e2026c5':1,
 'le-creuset-terrine-round-orange-a7132d8e73':0
};
function select({sourceDir,records,pins,linked,comparisons}){
 if(comparisons.get(owner)?.id!=='cc-terrine-lid-rim-compare')return [];
 const rows=Object.entries(refs).flatMap(([s,i])=>{
  const r=records.find(o=>o.slug===s),p=pins[s];
  if(!r||r.category!=='Terrines'||r.shop_item||linked.has(s)||!p||p.gallery_owner)return [];
  const raw=fs.readFileSync(path.join(sourceDir,s,'info.json'));
  if(sha(raw)!==p.record_sha256)return [];
  const f=JSON.parse(raw).archive_findings[i];if(!f?.fr||!f.en)return [];
  const ref=/^Reference in the archive listing: [0-9]+ \(not a measured dimension\)\.$/.test(f.en);
  if(!ref&&!/oval shape|round exterior/.test(f.en))return [];
  return [{s,r,f,ref}];
 });
 return rows.some(r=>r.ref)&&rows.some(r=>!r.ref)?rows:[];
}
const copy={
 en:{title:'Find a photographed terrine by the evidence available',intro:'A listing reference gives you a record to look up, not a length. A documented outline helps you compare shape, but it does not establish that a loose lid will fit.',reference:'Listing references, not dimensions',contour:'Documented outline',comparison:'Compare photos of the rim and lid',back:'See other terrine records and compare lid evidence'},
 fr:{title:'Retrouver une terrine photographiée selon les indices disponibles',intro:'Une référence de fiche aide à retrouver un exemplaire, pas à connaître sa longueur. Le contour documenté aide à comparer les formes, mais ne garantit pas qu’un couvercle séparé s’ajustera.',reference:'Références de fiche, pas dimensions',contour:'Contour documenté',comparison:'Comparer les photos du rebord et du couvercle',back:'Voir d’autres terrines et comparer les indices sur les couvercles'}
};
function render(key,rows,l,esc){
 if(key!==owner||!rows.length)return '';
 const c=copy[l];
 return `<section class="archive-section" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${esc(c.title)}</h2><p>${esc(c.intro)}</p>
 ${[true,false].map(group=>`<h3>${esc(group?c.reference:c.contour)}</h3><ul>${rows.filter(x=>x.ref===group).map(({s,r,f})=>`<li><a href="${s}.html">${esc(r[l].title)}</a> : ${esc(f[l])}</li>`).join('')}</ul>`).join('')}
 <p><a href="#cc-terrine-lid-rim-compare">${esc(c.comparison)}</a></p></section>`;
}
function link(rows,s,l,esc){return rows.some(r=>r.s===s)?`<p class="archive-guide-link"><a href="${route}#${anchor}">${esc(copy[l].back)}</a></p>`:'';}
module.exports={select,render,link,refs};
