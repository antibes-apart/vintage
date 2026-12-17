'use strict';
const prefix='cc-archive-gallery-';
const root='cc-archive-gallery-directory';
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const {categories,groupLabels}=require('./archive-finder-data.cjs');
const route=/^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;

function directory(themes,code){
 const byId=new Map(themes.map(x=>[x.id,x]));
 const seen=new Set(),sections=[];
 for(const theme of themes){
  if(!theme.galleryOnly?.length)continue;
  if(typeof theme.titles?.[code]!=='string'||!theme.titles[code].trim())throw Error('Missing public gallery label');
  const destination=theme.parent?byId.get(theme.parent)?.landing?.route:theme.landing?.route??'index.html';
  if(!destination||!route.test(destination))throw Error('Missing canonical owner for public gallery photograph');
  const members=theme.galleryOnly.map(record=>{
   if(typeof record.slug!=='string'||!slug.test(record.slug)||record.slug.length>80||record.shop_item||seen.has(record.slug)||
    typeof record[code]?.title!=='string'||!record[code].title.trim())
    throw Error('Invalid public gallery directory member');
   seen.add(record.slug);
   return {id:prefix+record.slug,title:record[code].title,facets:Object.hasOwn(categories,record.category)&&Object.hasOwn(groupLabels,record.brand)?[categories[record.category][0],record.brand]:null,href:(destination==='index.html'?'':destination)+'#'+prefix+record.slug};
  });
  sections.push({id:theme.id,title:theme.titles[code],members});
 }
 return {sections,count:seen.size};
}

function render(themes,code,esc){
 const model=directory(themes,code);if(!model.count)return '';
 const fr=code==='fr';
 const title=fr?'Parcourir les exemples disponibles uniquement en galerie':'Browse photo-only gallery examples';
 const intro=fr?'Ces vues documentaires sont classées dans leurs galeries. Elles ne correspondent ni à des fiches individuelles ni à des pièces à vendre.':'These reference views are grouped in their galleries. They are not standalone specimen records or pieces for sale.';
 return '<section id="'+root+'" class="archive-section" aria-labelledby="'+root+'-title"><h2 id="'+root+'-title">'+title+'</h2><p>'+intro+'</p>'+
 '<details><summary>'+(fr?'Afficher les '+model.count+' exemples par galerie':'Show all '+model.count+' examples by gallery')+'</summary>'+
 model.sections.map(g=>'<details data-cc-gallery-index="'+esc(g.id)+'"><summary>'+esc(g.title)+' ('+g.members.length+')</summary><ul>'+
  g.members.map(r=>'<li><a href="'+esc(r.href)+'"'+(r.facets?' data-cc-gallery-type="'+esc(r.facets[0])+'" data-cc-gallery-group="'+esc(r.facets[1])+'"':'')+'>'+esc(r.title)+'</a></li>').join('')+'</ul></details>').join('')+
 '</details></section>';
}
module.exports={prefix,root,directory,render};
