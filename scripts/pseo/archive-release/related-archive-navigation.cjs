"use strict";

const owners = [
 {locale:"fr", guide:"pieces-service-fondue-le-creuset-vintage.html", anchor:"cc-fondue-configuration-compare",
  help:"Voir les configurations photographiées dans l’archive", components:"Comparer les anneaux, supports et autres pièces photographiées", details:"Chercher des pièces de fondue : le guide de vérification"},
 {locale:"en", guide:"vintage-le-creuset-fondue-sets.html", anchor:"cc-fondue-configuration-compare",
  help:"Compare photographed fondue configurations in the archive", components:"Compare photographed rings, stands and loose pieces", details:"Buying a fondue set? Check the pieces in the buying guide"}
];
const marker = /<!--cc-owner-bridge-->[\s\S]*?<!--\/cc-owner-bridge-->/g;
function clear(html){return html.replace(marker,"");}
function block(href,label,esc,extra=''){
 return '<!--cc-owner-bridge--><p class="guide-note-box"><a href="'+esc(href)+'">'+esc(label)+'</a>'+extra+'</p><!--/cc-owner-bridge-->';
}
// Only connect two current, existing, indexable owners of different intents.
// Resolves relative URLs to the actual emitted archive anchor, not a new URL.
function connect({read,isOwner,esc,entries=owners}){
 const files=new Map();
 for(const {locale,guide,anchor,help,components,details} of entries){
  if(!/^(?:fr|en)$/.test(locale)||!/^[a-z0-9-]+\.html$/.test(guide)||!/^cc-[a-z0-9-]+$/.test(anchor))
    throw Error("Invalid related archive owner");
  const prefix="/"+locale;
  const guideRoute=prefix+"/guides/"+guide;
  const archiveFile=prefix+"/archive/index.html";
  const archiveCanon=prefix+"/archive/";
  const previousGuide=read(guideRoute);
  const previousArchive=read(archiveFile);
  if(!previousGuide||!previousArchive) continue;
  const g=clear(previousGuide),a=clear(previousArchive);
  if(!isOwner(g,guideRoute)||!isOwner(a,archiveCanon)) continue;
  const id='id="'+anchor+'"';
  const pos=a.indexOf('class="cc-compare" '+id);
  const idPos=a.indexOf(id);
  const endMarker='</div><!--/cc-archive-comparison-->';
  const end=a.indexOf(endMarker,pos);
  if(pos<0||end<0||idPos<pos||a.indexOf(id,idPos+id.length)>=0)continue;
  const articleEnd=/<\/article>\s*<\/main>/i;
  if(!articleEnd.test(g)) continue;
  const partId='id="cc-set-include-fondue"';
  const componentLink=components&&a.split(partId).length===2&&a.includes('class="archive-section cc-compare" '+partId)
    ?' · <a href="../archive/#cc-set-include-fondue">'+esc(components)+'</a>':'';
  files.set(guideRoute,g.replace(articleEnd,m=>block('../archive/#'+anchor,help,esc,componentLink)+m));
  files.set(archiveFile,a.slice(0,end)+block('../guides/'+guide,details,esc)+a.slice(end));
 }
 return files;
}
module.exports={connect};
