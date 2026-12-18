'use strict';
const categories=Object.freeze({
 'Cocottes':['cocottes','Cocottes and Dutch ovens','Cocottes'],
 'Skillets & Pans':['skillets','Frying pans and skillets','Poêles'],
 'Saucepans & Casseroles':['saucepans','Saucepans','Casseroles'],
 'Baking & Serving Dishes':['baking-serving','Baking and serving dishes','Plats à four et de service'],
 'Terrines':['terrines','Terrines','Terrines'],
 'Grill Pans':['grills','Grill pans','Plaques et poêles à griller'],
 'Fondues':['fondues','Fondue sets','Services à fondue'],
 'Tea Light Holders':['tea-light-holders','Tea light holders','Photophores'],
 'Copper':['copper','Copper cookware','Ustensiles en cuivre'],
 'Spare Parts':['parts','Spare parts','Pièces détachées'],
 'Ice Buckets':['buckets','Ice and Champagne buckets','Seaux à glace et à champagne'],
 'Other':['other','Other types','Autres types']
});
const groupLabels=Object.freeze({
 'le-creuset':['Le Creuset','Le Creuset'],
 cousances:['Cousances','Cousances'],
 staub:['Staub','Staub'],
 copper:['Copper group','Groupe cuivre'],
 other:['Other / unattributed','Autres / sans attribution']
});
function project(objects,linked){
 const rows=[];
 for(const o of objects){
  if(linked.has(o.slug))continue;
  if(!Object.hasOwn(categories,o.category)||!Object.hasOwn(groupLabels,o.brand))
   throw Error('A public archive record needs a supported finder classification');
  rows.push([o.slug,categories[o.category][0],o.brand]);
 }
 return rows;
}
function render(objects,linked,code,esc,themes=[],hasMarks=false){
 const rows=project(objects,linked),fr=code==='fr',i=fr?1:0;
 if(!rows.length)return '';
 const types=new Set(rows.map(r=>r[1])), groups=new Set(rows.map(r=>r[2]));
 for(const theme of themes)for(const r of theme.galleryOnly??[]){
  if(Object.hasOwn(categories,r.category))types.add(categories[r.category][0]);
  if(Object.hasOwn(groupLabels,r.brand))groups.add(r.brand);
 }
 const opts=(entries,idFn,labelFn)=>entries.map(e=>'<option value="'+esc(idFn(e))+'">'+esc(labelFn(e))+'</option>').join('');
 const typeOptions=opts(Object.values(categories).filter(x=>types.has(x[0])),x=>x[0],x=>x[i+1]);
 const groupOptions=opts(Object.entries(groupLabels).filter(([id])=>groups.has(id)),x=>x[0],x=>x[1][i]);
 const data=JSON.stringify(rows).replace(/</g,'\\u003c');
 return [
  '<section class="archive-section" id="cc-archive-finder" hidden aria-labelledby="cc-archive-finder-title">',
  '<h2 id="cc-archive-finder-title">'+(fr?'Rechercher dans les fiches d’archive':'Find archive records')+'</h2>',
  '<p>'+(fr?'Filtrez par type ou par groupe, ou recherchez un mot ou un numéro dans le titre. La recherche ne lit pas les marquages sur les photos. Ces pièces ne sont pas à vendre.':'Filter by type or archive group, or search for a word or number in the title. Search does not read markings in photos. These examples are not for sale.')+'</p>',
  hasMarks?'<label id="cc-archive-marks-option" hidden for="cc-archive-marks"><input type="checkbox" id="cc-archive-marks"> '+(fr?'Chercher dans les inscriptions relevées':'Search recorded markings instead')+'</label><br>':'',
  '<label id="cc-archive-query-label" for="cc-archive-query">'+(fr?'Mot, nom ou numéro dans un titre':'Word, name or number in a title')+'</label><br>',
  '<input id="cc-archive-query" type="search" maxlength="80" autocomplete="off" spellcheck="false">',
  '<button type="button" id="cc-archive-clear">'+(fr?'Effacer':'Clear')+'</button>',
  '<fieldset id="cc-archive-facets" hidden><legend>'+(fr?'Filtres facultatifs':'Optional filters')+'</legend>',
  '<label for="cc-archive-type">'+(fr?'Type de pièce':'Object type')+'<select id="cc-archive-type"><option value="">'+(fr?'Tous les types':'All types')+'</option>'+typeOptions+'</select></label>',
  '<label for="cc-archive-group">'+(fr?'Groupe d’archive':'Archive group')+'<select id="cc-archive-group"><option value="">'+(fr?'Tous les groupes':'All groups')+'</option>'+groupOptions+'</select></label>',
  '<label id="cc-archive-photos-option" hidden for="cc-archive-photos"><input type="checkbox" id="cc-archive-photos"> '+(fr?'Inclure les exemples uniquement en galerie':'Include photo-only gallery examples')+'</label>',
  hasMarks?'<div id="cc-archive-part-option" hidden><label for="cc-archive-mark-part">'+(fr?'Emplacement du marquage relevé':'Where the mark was recorded')+'</label> <select id="cc-archive-mark-part" disabled>'+
   '<option value="">'+(fr?'Toutes les parties':'All parts')+'</option><option value="lid">'+(fr?'Couvercle':'Lid')+'</option><option value="body">'+(fr?'Corps':'Body')+'</option><option value="underside">'+(fr?'Dessous':'Underside')+'</option></select></div>':'',
  '</fieldset><p role="status"></p><ul></ul>',
  '<button type="button" id="cc-archive-more" hidden>'+(fr?'Afficher plus de fiches':'Show more records')+'</button>',
  '</section>',
  '<script id="cc-archive-finder-data" type="application/json">'+data+'</script>',
  '<script defer src="../../js/archive-title-finder.js"></script>'
 ].join('\n');
}
module.exports={categories,groupLabels,project,render};
