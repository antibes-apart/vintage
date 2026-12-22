'use strict';
const fs=require('node:fs'),path=require('node:path');
const locales=['en','fr'];
const owner='archive-cocottes',comparisonId='cc-cocotte-lid-compare',refId='dating-doufeu-patent';
const guide='guides/le-creuset-dating-guide.html',archive='archive/reference-archive-cocottes.html';
const pdf='https://patentimages.storage.googleapis.com/78/be/9c/fc62f41c696085/FR2490475A1.pdf#page=8';
const pins=[
  {
    "path": "/img/archive-comparisons/archive-cocottes/doufeu-22-lid-top.webp",
    "sha256": "3837ad16b27ecdae4e55ee5015de626f5bb068bf5501abd8980fd03e059a4ec9",
    "width": 465,
    "height": 620
  },
  {
    "path": "/img/archive-comparisons/archive-cocottes/doufeu-22-lid-underside.webp",
    "sha256": "4ed6222bf2ef7a59e604e870df6c84dba3605eea579da36ddab7670916428d1c",
    "width": 465,
    "height": 620
  },
  {
    "path": "/img/archive-comparisons/archive-cocottes/doufeu-22-body-base.webp",
    "sha256": "47031ed14378b949e25b177ed9dca2ce71abca5145d8c921d0d39d21b1588a4e",
    "width": 465,
    "height": 620
  }
];
const copy={
 en:{heading:'Cousances patent application FR2490475A1 — a documentary comparison',link:'Compare the photographed Doufeu 22 lid top, underside and body base',see:'See the dated patent drawings',back:'Read the dating guide: what the patent can and cannot tell us',
   detail:'Filed 24 September 1980 and published 26 March 1982. Figure 1 depicts the annular recess and side handles; Figure 2 illustrates radial ribs and a central knob. The grey archive lid shares visible features with both drawings, not an exact illustrated embodiment. The literal INT. PATENT mark does not identify this document. The filing or publication date is not a manufacturing date, and matching numbers do not establish original pairing.',source:'FR2490475A1, plate 1/1, figures 1–2 (PDF page 8)'},
 fr:{heading:'Demande de brevet Cousances FR2490475A1 — comparaison documentaire',link:'Comparer le dessus et le dessous du couvercle Doufeu 22 et le fond de sa cuve',see:'Voir le dessin du brevet daté',back:'Lire le guide de datation : ce que le brevet permet ou non de conclure',
   detail:'Déposée le 24 septembre 1980 et publiée le 26 mars 1982. La figure 1 montre le creux annulaire et les anses latérales ; la figure 2 illustre les nervures radiales et un bouton central. Le couvercle gris d’archive présente des traits visibles des deux dessins, sans correspondre exactement à l’un des exemples illustrés. La mention INT. PATENT n’identifie pas ce document. Les dates de dépôt et de publication ne datent pas la fabrication de la pièce et les nombres identiques ne prouvent pas un appariement d’origine.',source:'FR2490475A1, planche 1/1, figures 1–2 (PDF page 8)'}
};
const marker=/\n<!--cc-doufeu-document-context-->[\s\S]*?<!--\/cc-doufeu-document-context-->/g;
const mark=html=>'\n<!--cc-doufeu-document-context-->'+html+'<!--/cc-doufeu-document-context-->';
const step=/<section class="guide-section" id="dating-step-5"[^>]*>[\s\S]*?<\/section>/;
const note=/<p class="guide-note">[^<]+<\/p>(?=\s*<\/section>)/;
const period=/<dt id="dating-period-citations">[^<]+<\/dt><dd>[\s\S]*?<\/dd>/;
const regionStart='<div role="region" class="cc-compare" id="'+comparisonId+'"';
const regionEnd='</div><!--/cc-archive-comparison-->';
function admitted(comparisons){
 const c=comparisons.get(owner);
 return c?.id===comparisonId&&c.cards.filter(card=>!card.specimen&&card.views.length===pins.length&&
  pins.every((expected,i)=>['path','sha256','width','height'].every(k=>card.views[i][k]===expected[k]))).length===1;
}
function canonical(html,route){
 return html.split('rel="canonical"').length===2&&html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"')&&
 !/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
}
function range(html){
 if(html.split(regionStart).length!==2)return null;
 const begin=html.indexOf(regionStart),end=html.indexOf(regionEnd,begin);
 return end>=0&&pins.every(p=>html.slice(begin,end).includes('src="'+p.path+'"'))?end:null;
}
function update(root,comparisons,esc){
 const pages=locales.flatMap(l=>[guide,archive].map(route=>{
  const relative=l+'/'+route,f=path.join(root,relative);
  let original='';
  try{original=fs.readFileSync(f,'utf8')}catch(e){if(e.code!=='ENOENT')throw e;}
  return {l,route,relative,f,original,html:original.replace(marker,'')};
 }));
 const ready=admitted(comparisons)&&pages.every(p=>{
  if(!canonical(p.html,p.relative))return false;
  if(p.route===archive)return range(p.html)!==null;
  const block=p.html.match(step);
  return p.html.split(step).length===2&&block&&block[0].split(note).length===2&&p.html.split(period).length===2&&p.html.includes('id="guide-refs"');
 });
 for(const p of pages){
  let next=p.html,c=copy[p.l];
  if(ready&&p.route===guide){
   next=next.replace(step,s=>s.replace(note,n=>n+mark('<p class="collection-related-links"><a href="../'+archive+'#'+comparisonId+'">'+esc(c.link)+'</a> · <a href="#'+refId+'">'+esc(c.see)+'</a></p>')));
   next=next.replace(period,s=>s+mark('<dt id="'+refId+'">'+esc(c.heading)+'</dt><dd>'+esc(c.detail)+' <a href="'+esc(pdf)+'">'+esc(c.source)+'</a></dd>'));
  }else if(ready){
   const end=range(next);
   next=next.slice(0,end)+mark('<p class="cc-note"><a href="../'+guide+'#'+refId+'">'+esc(c.back)+'</a></p>')+next.slice(end);
  }
  if(next!==p.original)fs.writeFileSync(p.f,next);
 }
}
module.exports={update,admitted,copy,pins,pdf,comparisonId,refId,guide,archive};
