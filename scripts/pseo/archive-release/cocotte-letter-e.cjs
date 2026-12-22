'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const specimen='orange-oval-cocotte-e-marked-lid-and-ribbed-base';
const anchor='cc-cocotte-letter-e',guide='guides/european-enamelled-cast-iron-makers.html';
const begin='<!--letter-e-context-->',end='<!--/letter-e-context-->';
const pin={
  "assets": [
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-1-small.webp",
      "sha256": "8f93c4957ebd62b7dbc0aea73a9ff601789912cdadc281ca06a5c5d25ce338d9"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-1.webp",
      "sha256": "1d67e4c84efd49775eb8957e8f98951e5af11bc9d0179e655f876d4b41727323"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-2-small.webp",
      "sha256": "112546eb22c624db04879b5e8faf462a5e8a26a7dc2a2ea25c1f5a97796f39c0"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-2.webp",
      "sha256": "d0c6497414f56ba38e1d40b1c75de168f0c2337cb396c8d6defec3d6d357df96"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-3-small.webp",
      "sha256": "60f67bfa065dd917ee578836af2e3ee9c6280bcbb0b9dda49d2b27c6613340f4"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-3.webp",
      "sha256": "9abe3de07389ad20d87a1fb1993edb9bb2edc272563003c484cc8d114940cbb7"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-4-small.webp",
      "sha256": "7875a74a360a671c7699d03f6bbfd453cd251d6f2d21c8b13c4c4b1df9ef8b38"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-4.webp",
      "sha256": "63bbaf9460aa395f49749d0976409eba5ae947c559c708c67e05a1e442485aa7"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-5-small.webp",
      "sha256": "7c3fe4f1b6f5a609f8063afb33e76f982092ded3efe905ad823909e97efe7dfe"
    },
    {
      "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-5.webp",
      "sha256": "accd1ab70917a440660dd6233381c971a0d001b22e73207601581d1d1dc2b2eb"
    }
  ],
  "record_sha256": "441b55ae58d23dfb006fe76b9f4423d92857374c6c966f18300e77e6a738111f"
};
const sha=b=>createHash('sha256').update(b).digest('hex');
function evidence(root,reader=f=>fs.readFileSync(f)){
 try{
  const permission=JSON.parse(reader(path.join(root,'archive/public-photo-release.json'))).objects[specimen];
  if(!permission||permission.gallery_owner||permission.record_sha256!==pin.record_sha256||JSON.stringify(permission.assets)!==JSON.stringify(pin.assets))return false;
  return sha(reader(path.join(root,'archive',specimen,'info.json')))===pin.record_sha256&&pin.assets.every(a=>sha(reader(path.join(root,a.path.slice(1))))===a.sha256);
 }catch{return false;}
}
const pairedOwner='le-creuset-cocotte-ovale-vintage-fonte-maille-oran';
const pairedPins=[
 ['10.jpg','abc0db682679949fd49de4e08c40da74687662faee7e26fe6566d71ae4ef7816'],
 ['15.jpg','ad5197fd1fcc2266f8f0aab1ddf1726b0ab8bab963dfdbed6e10dd92c7272078']
];
function pairedEvidence(root,reader=f=>fs.readFileSync(f)){
 try{
  const catalog=JSON.parse(reader(path.join(root,'manifest.json')));
  const items=catalog.items.filter(i=>i.id===pairedOwner);
  if(items.length!==1||catalog.selection.some(i=>i.id===pairedOwner)||items[0].curated)return false;
  const item=items[0];
  return pairedPins.every(([file,hash])=>{
   const relative='items/'+pairedOwner+'/'+file;
   return item.images?.includes(relative)&&sha(reader(path.join(root,relative)))===hash;
  })&&['en','fr'].every(l=>reader(path.join(root,l,'collection',pairedOwner+'.html')).toString().includes('rel="canonical" href="https://cookandcollect.eu/'+l+'/collection/'+pairedOwner+'.html"'));
 }catch{return false;}
}
const pairedCopy={
 en:{note:'For contrast, a separately photographed orange oval example has G in the circular mark on its exterior base and G with LE CREUSET and MADE IN FRANCE under its lid. Two matching letters identify the marks on those photographed components, not their original factory pairing, fit or age.',link:'See the two G-marked components in the existing photographed listing'},
 fr:{note:'À titre de comparaison, un autre exemplaire ovale orange photographié présente G dans le marquage circulaire du fond extérieur et G avec LE CREUSET et MADE IN FRANCE sous le couvercle. Deux lettres identiques décrivent les inscriptions des pièces photographiées, non leur association d’origine, leur compatibilité ou leur âge.',link:'Voir les deux pièces marquées G sur la fiche photographiée'}
};

const c={
 en:{heading:'An E under a Le Creuset lid is a component mark',
  body:'This photographed orange oval archive example has E and LE CREUSET under the detached lid, and parallel ribs on the separate exterior base. The base symbol is not clear enough to read as a confirmed letter or number.',
  note:'Separate ruler photographs show the approximate opening in two axes. This does not make E a universal diameter, prove lid fit, establish original factory pairing or date the object.',
  alt:'Orange oval lid underside photographed separately, E above LE CREUSET',archive:'See the archive specimen and both ruler views (reference only)',back:'Read how the letter E on the lid differs from a measured opening'},
 fr:{heading:'Un E sous un couvercle Le Creuset est un marquage de pièce',
  body:'Cet exemplaire ovale orange des archives montre E et LE CREUSET sous le couvercle séparé, ainsi que des nervures parallèles sous le fond extérieur photographié à part. Le signe du fond n’est pas assez lisible pour confirmer une lettre ou un nombre.',
  note:'Des photos distinctes montrent les dimensions approximatives de l’ouverture dans les deux axes. Cela ne fait pas du E un diamètre universel et ne prouve ni la compatibilité des couvercles, ni l’association d’origine, ni la date de fabrication.',
  alt:'Dessous du couvercle ovale orange photographié séparément, E au-dessus de LE CREUSET',archive:'Voir l’exemplaire d’archive et les deux mesures en photo (pour référence)',back:'Lire comment distinguer le E sous le couvercle d’une mesure de l’ouverture'}
};

// A direct answer in the Dating Guide, without duplicating the full maker-guide
// comparison or loading more inline images. Each link points to a different
// exact view within the same pinned, reference-only evidence owner.
const datingCopy={
 en:{heading:'What does E mean under a Le Creuset lid?',intro:'On this photographed orange oval example, E appears with LE CREUSET under the detached lid. Treat it as a mark on that lid, not a decoded date or universal size.',lid:'Read E on the lid',base:'Compare the separate ribbed exterior base',baseNote:'The raised symbol on the base is not clear enough to read as E or any other character.',measure:'Check the actual opening: approximately 28–29 cm long and 23 cm wide in these two photos, not a factory size chart or a lid-fit test.',long:'Long-axis tape photo',short:'Short-axis tape photo',limit:'Matching letters do not establish original pairing. If your own mark is not visible or not legible, record that limitation and compare the shape, handles and other visible construction instead.',archive:'Open this reference-only archive record'},
 fr:{heading:'Que signifie le E sous un couvercle Le Creuset ?',intro:'Sur cet exemplaire ovale orange photographié, le E apparaît avec LE CREUSET sous le couvercle séparé. Relevez-le comme une inscription de ce couvercle, non comme une date décodée ou une taille universelle.',lid:'Lire le E sous le couvercle',base:'Comparer le fond extérieur strié photographié séparément',baseNote:'Le signe en relief sous le fond n’est pas assez lisible pour confirmer un E ni un autre caractère.',measure:'Vérifiez l’ouverture réelle : environ 28 à 29 cm en longueur et 23 cm en largeur sur ces deux photos, et non un tableau de tailles constructeur ou un test de compatibilité.',long:'Photo du mètre dans l’axe longitudinal',short:'Photo du mètre dans l’axe transversal',limit:'Des lettres identiques ne prouvent pas l’association d’origine. Si votre marquage n’est pas visible ou lisible, notez cette limite et comparez plutôt la forme, les anses et les autres éléments de construction visibles.',archive:'Voir cette fiche d’archive, pour référence uniquement'}
};
function renderDating(lang,esc){
 const d=datingCopy[lang],view='../../img/archive-specimens/'+specimen+'/view-';
 const photo=(number,label)=>'<a href="'+view+number+'.webp">'+esc(label)+'</a>';
 return '<aside class="guide-note" id="cc-dating-letter-e" aria-labelledby="cc-dating-letter-e-heading"><h3 id="cc-dating-letter-e-heading">'+esc(d.heading)+'</h3><p>'+esc(d.intro)+'</p><ul><li>'+photo(2,d.lid)+'</li><li>'+photo(3,d.base)+': '+esc(d.baseNote)+'</li><li>'+esc(d.measure)+' '+photo(4,d.long)+' · '+photo(5,d.short)+'</li></ul><p>'+esc(d.limit)+'</p><p><a href="../archive/'+specimen+'.html">'+esc(d.archive)+'</a> · <a href="../'+guide+'#'+anchor+'">'+esc(c[lang].back)+'</a></p></aside>';
}
const targets=[
 {route:guide,mount:/<section class="guide-section" aria-labelledby="maker-le-creuset">[\s\S]*?<\/section>/,kind:'guide'},
 {route:'guides/le-creuset-dating-guide.html',mount:/<h2 id="dating-step-3-heading">[^<]+<\/h2>/,kind:'dating'},
 {route:'archive/'+specimen+'.html',mount:/<p class="archive-not-for-sale">[^<]+<\/p>/,kind:'link'}
];
function render(lang,esc,paired=false){
 const t=c[lang],img='../../img/archive-specimens/'+specimen+'/view-2';
 const g=paired?'<p>'+esc(pairedCopy[lang].note)+' <a href="../collection/'+pairedOwner+'.html">'+esc(pairedCopy[lang].link)+'</a></p>':'';
 return '<section class="guide-section" id="'+anchor+'"><h3>'+esc(t.heading)+'</h3><p>'+esc(t.body)+'</p><figure><a href="'+img+'.webp"><img src="'+img+'-small.webp" width="315" height="420" loading="lazy" style="max-width:100%;height:auto" alt="'+esc(t.alt)+'"></a></figure><p>'+esc(t.note)+'</p><p><a href="../archive/'+specimen+'.html">'+esc(t.archive)+'</a></p>'+g+'</section>';
}
function update(root,esc){
 const pages=[];
 for(const lang of ['en','fr'])for(const t of targets){
  const file=path.join(root,lang,t.route);if(!fs.existsSync(file))continue;
  const original=fs.readFileSync(file,'utf8'),html=original.replace(/\n?<!--letter-e-context-->[\s\S]*?<!--\/letter-e-context-->/g,'');
  const canonical=html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/'+t.route+'"');
  pages.push({...t,lang,file,original,html,canonical});
 }
 const paired=pairedEvidence(root);
 const ready=pages.length===targets.length*2&&evidence(root)&&pages.every(p=>p.canonical&&p.html.split(p.mount).length===2);
 for(const p of pages){
  let next=p.html;
  if(ready){
   const block=p.kind==='guide'?render(p.lang,esc,paired):p.kind==='dating'?renderDating(p.lang,esc):
    '<p class="collection-related-links"><a href="../'+guide+'#'+anchor+'">'+esc(c[p.lang].back)+'</a></p>';
   next=next.replace(p.mount,m=>m+'\n'+begin+block+end);
  }
  if(next!==p.original)fs.writeFileSync(p.file,next);
 }
 return ready;
}
module.exports={specimen,pin,guide,anchor,evidence,pairedEvidence,pairedOwner,pairedPins,render,renderDating,update};
