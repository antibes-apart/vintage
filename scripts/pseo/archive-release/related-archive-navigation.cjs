"use strict";

const owners = [
 {locale:"fr", guide:"pieces-service-fondue-le-creuset-vintage.html", anchor:"cc-fondue-configuration-compare",
  help:"Voir les configurations photographiées dans l’archive", details:"Chercher des pièces de fondue : le guide de vérification"},
 {locale:"en", guide:"vintage-le-creuset-fondue-sets.html", anchor:"cc-fondue-configuration-compare",
  help:"Compare photographed fondue configurations in the archive", details:"Buying a fondue set? Check the pieces in the buying guide"}
];
const marker = /<!--cc-owner-bridge-->[\s\S]*?<!--\/cc-owner-bridge-->/g;
function clear(html){return html.replace(marker,"");}
function block(href,label,esc){
 return '<!--cc-owner-bridge--><p class="guide-note-box"><a href="'+esc(href)+'">'+esc(label)+'</a></p><!--/cc-owner-bridge-->';
}
// Only connect two current, existing, indexable owners of different intents.
// Resolves relative URLs to the actual emitted archive anchor, not a new URL.
function connect({read,isOwner,esc,entries=owners}){
 const files=new Map();
 for(const {locale,guide,anchor,help,details} of entries){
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
  files.set(guideRoute,g.replace(articleEnd,m=>block('../archive/#'+anchor,help,esc)+m));
  files.set(archiveFile,a.slice(0,end)+block('../guides/'+guide,details,esc)+a.slice(end));
 }
 return files;
}
module.exports={connect};
