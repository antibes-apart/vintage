'use strict';
// Existing canonical archive evidence and buying method pages have different jobs.
const paths=[
 {id:'cocotte-inspection',archive:'reference-archive-cocottes.html',
  archiveAnchor:'cc-cocotte-photo-lookup',guide:'vintage-cocotte-photo-checklist.html',
  guideAnchor:'cc-cocotte-photo-message',
  en:['Ask the seller for the missing photos using this checklist','See how these views look on photographed archive cocottes'],
  fr:['Demander les photos manquantes avec le message prêt à copier','Voir ces angles sur des cocottes photographiées dans l’archive']},
 {id:'champagne-identification',archive:'index.html',
  archiveAnchor:'cc-pommery-bucket-basin',guide:'vintage-french-champagne-buckets.html',
  guideAnchor:'guide-s5',
  en:['Continue with the guide to identifying vintage Champagne buckets','Compare the shapes in the photographed Pommery archive examples'],
  fr:['Continuer avec le guide d’identification des seaux à champagne vintage','Comparer les formes des exemplaires Pommery photographiés']}
];
const anchor=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const file=/^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
function remove(text,id){
 const matcher=new RegExp('<!--cc-archive-journey:'+id+'-->[\\s\\S]*?<!--/cc-archive-journey:'+id+'-->','g');
 return text.replace(matcher,'');
}
function insert(html,at,id,href,label,esc){
 const key='id="'+at+'"';
 if(html.split(key).length!==2)return null;
 const p=html.indexOf(key),start=html.lastIndexOf('<',p),end=html.indexOf('>',p);
 if(start<0||end<0||!/^<(?:section|div|h[1-6])\b/i.test(html.slice(start,end)))return null;
 const block='<!--cc-archive-journey:'+id+'--><p class="guide-note-box"><a href="'+esc(href)+'">'+esc(label)+'</a></p><!--/cc-archive-journey:'+id+'-->';
 return html.slice(0,start)+block+html.slice(start);
}
function connect({read,isOwner,esc,entries=paths}){
 const result=new Map();
 for(const row of entries){
  if(!anchor.test(row.id)||![row.archiveAnchor,row.guideAnchor].every(x=>anchor.test(x))||
    ![row.archive,row.guide].every(x=>file.test(x)))throw Error('Unreviewed archive buying-journey route');
  const pair=[];
  for(const lang of ['en','fr']){
   const p='/'+lang, a=p+'/archive/'+row.archive,g=p+'/guides/'+row.guide;
   const archiveCanon=row.archive==='index.html'?p+'/archive/':a;
   const x=result.get(a)??read(a),y=result.get(g)??read(g);
   if(!x||!y||!isOwner(x,archiveCanon)||!isOwner(y,g))break;
   const arc=insert(remove(x,row.id),row.archiveAnchor,row.id,'../guides/'+row.guide+'#'+row.guideAnchor,row[lang][0],esc);
   const guide=insert(remove(y,row.id),row.guideAnchor,row.id,'../archive/'+(row.archive==='index.html'?'':row.archive)+'#'+row.archiveAnchor,row[lang][1],esc);
   if(!arc||!guide)break;
   pair.push([a,arc],[g,guide]);
  }
  if(pair.length===4)for(const [route,html] of pair)result.set(route,html);
 }
 return result;
}
module.exports={connect,paths};
