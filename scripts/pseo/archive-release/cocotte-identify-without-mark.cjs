'use strict';
const fs=require('node:fs'),path=require('node:path');
const guide='guides/european-enamelled-cast-iron-makers.html',checklist='guides/vintage-cocotte-photo-checklist.html';
const anchor='cc-cocotte-without-clear-mark',begin='<!--without-clear-mark-->',end='<!--/without-clear-mark-->';
const copy={
 en:{heading:'How to identify a cocotte without a clear mark',
  first:'One overall photograph can be enough to describe the likely type: round or oval profile, one long handle or two side handles, lid shape, grip and visible surface. Start with what is actually visible.',
  optional:'If the maker or exact model remains uncertain, a single additional detail of the base or underside of the lid may help. A hidden or worn inscription is not proof that there is no mark. Similar features can occur on different makers’ pieces; leave the maker or date unresolved rather than forcing an attribution.',
  more:'For a purchase decision, see the four-photo inspection guide',
  back:'Identifying a cocotte when its mark is not visible'},
 fr:{heading:'Comment identifier une cocotte sans marquage lisible',
  first:'Une vue générale peut suffire à décrire le type probable : profil rond ou ovale, manche long ou deux anses, forme du couvercle, prise et surface visible. Commencez par ce que montre réellement la photo.',
  optional:'Si le fabricant ou le modèle exact reste incertain, un seul détail supplémentaire du fond ou du dessous du couvercle peut aider. Une inscription masquée ou usée ne prouve pas l’absence de marquage. Des caractéristiques similaires existent chez différents fabricants ; laissez l’attribution ou la date incertaine plutôt que de les imposer.',
  more:'Pour une décision d’achat, voir le guide des quatre photos à vérifier',
  back:'Identifier une cocotte dont le marquage n’est pas visible'}
};
function render(locale,esc){
 const c=copy[locale];
 return '<section class="guide-section" id="'+anchor+'"><h2>'+esc(c.heading)+'</h2><p>'+esc(c.first)+'</p><p>'+esc(c.optional)+'</p><p><a href="vintage-cocotte-photo-checklist.html">'+esc(c.more)+'</a></p></section>';
}
const targets=[
 {route:guide,mount:/<section class="guide-section" aria-labelledby="guide-method">[\s\S]*?<\/section>/,kind:'guide'},
 {route:checklist,mount:/<p class="guide-intro">[\s\S]*?<\/p>/,kind:'link'}
];
function update(root,esc){
 const pages=[];
 for(const lang of ['en','fr'])for(const t of targets){
  const file=path.join(root,lang,t.route);if(!fs.existsSync(file))continue;
  const original=fs.readFileSync(file,'utf8'),html=original.replace(/\n?<!--without-clear-mark-->[\s\S]*?<!--\/without-clear-mark-->/g,'');
  const canonical=html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/'+t.route+'"');
  pages.push({...t,lang,file,original,html,canonical});
 }
 const ready=pages.length===targets.length*2&&pages.every(p=>p.canonical&&p.html.split(p.mount).length===2);
 for(const p of pages){
  let next=p.html;
  if(ready){
   const block=p.kind==='guide'?render(p.lang,esc):
    '<p class="guide-note"><a href="european-enamelled-cast-iron-makers.html#'+anchor+'">'+esc(copy[p.lang].back)+'</a></p>';
   next=next.replace(p.mount,m=>m+'\n'+begin+block+end);
  }
  if(next!==p.original)fs.writeFileSync(p.file,next);
 }
 return ready;
}
module.exports={guide,checklist,anchor,render,update};
