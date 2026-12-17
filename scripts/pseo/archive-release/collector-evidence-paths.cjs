'use strict';

// These destinations are reviewed editorially, not derived from maker, stock or
// image names. Only exact, uniquely addressable owners in both locales qualify.
const groups=[
 [
  "marks",
  "Je lis une inscription",
  "I can read a mark",
  [
   [
    "",
    "cc-archive-mark-register",
    "Comparer une inscription selon la partie où elle apparaît",
    "Compare an inscription by the part it appears on"
   ],
   [
    "reference-archive-cocottes.html",
    "cc-cocotte-size-mark",
    "Lire un chiffre sous un couvercle de cocotte",
    "Read a number on the underside of a cocotte lid"
   ],
   [
    "reference-archive-baking-serving-dishes.html",
    "cc-baking-mark-32",
    "Comparer trois plats portant la référence 32",
    "Compare three dishes recorded with reference 32"
   ]
  ]
 ],
 [
  "measurements",
  "J’ai des mesures",
  "I have measurements",
  [
   [
    "reference-archive-cocottes.html",
    "cc-cocotte-recorded-measurements",
    "Distinguer diamètre, axes et mesure approximative",
    "Distinguish diameter, two axes and approximate measurements"
   ],
   [
    "",
    "cc-saucepan-footprint",
    "Comparer l’encombrement de deux casseroles",
    "Compare the overall footprint of saucepans"
   ],
   [
    "",
    "cc-nested-storage",
    "Évaluer l’encombrement d’objets empilés",
    "Check how much space nested pieces take up"
   ]
  ]
 ],
 [
  "views",
  "Il me manque une vue",
  "I need another angle",
  [
   [
    "reference-archive-baking-serving-dishes.html",
    "cc-baking-listed-reference-views",
    "Distinguer une vue du dessous d’une vue intérieure",
    "Tell an underside photo from an interior photo"
   ],
   [
    "reference-vintage-grill-plates-and-pans.html",
    "cc-grill-top-underside",
    "Comparer le dessus, le dessous et une grille séparée",
    "Compare the top, underside and separate grid"
   ],
   [
    "",
    "cc-serving-tray-or-warmer",
    "Distinguer un plateau d’un chauffe-plat",
    "Tell a serving tray from a table warmer"
   ]
  ]
 ]
];
const LOCALES=['fr','en'];
const ID='cc-collector-evidence-paths';
const SLOT='<section class="archive-brand-directory" aria-labelledby="archive-brand-title">';
const count=(html,needle)=>html.split(needle).length-1;

function apply({read,isOwner,esc}){
 const out=new Map();
 const archive=l=>'/'+l+'/archive/';
 const hubs=LOCALES.map(l=>read(archive(l)+'index.html'));
 if(hubs.some((h,i)=>!h||!isOwner(h,archive(LOCALES[i]))||count(h,SLOT)!==1||count(h,'id="'+ID+'"')))return out;
 const pages=new Map();
 const has=(l,path,id)=>{
  const route=archive(l)+path;
  if(!pages.has(route))pages.set(route,path?read(route):hubs[LOCALES.indexOf(l)]);
  const h=pages.get(route);
  if(!h||!isOwner(h,route))return false;
  // Use exact attribute values, matching HTML even if emitted with single quotes.
  const hits=[...h.matchAll(/\s+id\s*=\s*(["'])([^"']+)\1/g)].filter(x=>x[2]===id);
  return hits.length===1;
 };
 const ready=groups.map(([key,fr,en,links])=>[key,fr,en,links.filter(([path,id])=>LOCALES.every(l=>has(l,path,id)))])
  .filter(([, , ,links])=>links.length>=2);
 if(!ready.length)return out;
 LOCALES.forEach((l,i)=>{
  const fr=l==='fr', title=fr?'Comparer selon les indices dont vous disposez':'Compare using the evidence you have';
  const intro=fr?'Partez de votre inscription, mesure ou photo. Ces exemples documentent des objets d’archive, non proposés à la vente. Ils ne suffisent pas à identifier ou dater votre pièce.':'Start with your inscription, measurement or photo. These examples document archive pieces, not items for sale. They cannot by themselves identify or date your piece.';
  const block=`<section class="archive-section" id="${ID}" aria-labelledby="${ID}-title">
   <h2 id="${ID}-title">${esc(title)}</h2><p>${esc(intro)}</p>
   ${ready.map(([,a,b,links])=>`<h3>${esc(fr?a:b)}</h3><ul>${links.map(([path,id,nameFr,nameEn])=>`<li><a href="${esc(archive(l)+path+'#'+id)}">${esc(fr?nameFr:nameEn)}</a></li>`).join('')}</ul>`).join('\n')}
  </section>\n`;
  out.set(archive(l)+'index.html',hubs[i].replace(SLOT,block+SLOT));
 });
 return out;
}
module.exports={apply};
