'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const history=require('./history/load.cjs'),book=require('./history/evidence.json');
const configured=require('./grill-tostador-period.json');
const owner='vintage-grill-plates-and-pans',route='reference-vintage-grill-plates-and-pans.html',anchor='cc-grill-tostador-period';
const claims=['ad-kind-date','tostador-gpn-1962-claim','tostador-gpn-1963-claim','tostador-hg-1964-claim'];
const claimPins=['adfe71b2c305c2f596a10ac844f01adfd101cffe1c5335f51d878818039f50d7','9114a424c1dfb93969b7ea3ce9a8715b78e4045adcdffbb2522bea56d3b68d65','8fcdaa9893aa003b6c1ca8ba834a25a7bb0e45175e6c3fc2d439b81b5c855f7e','8b39e7436a7c5a497e54a0469f70097226789ae578ade0f7e7924f09f98c5225'];
const enLocators=['RE00001: date, object name and description','15 November 1962, p. 24','8 August 1963, p. 16','April 1964, physical PDF p. 28'];
const expected=[['grill-plate-with-curved-ribs-and-end-channel',2],['le-creuset-grill-plate-rectangular-black-5c15ff62ef',2],['le-creuset-grill-plate-listed-ref-33-0026e9feb7',1],['boxed-tabletop-grill-with-a-wire-cooking-rack-a6be75fb29',1]];
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const copy={
 en:{heading:'Tostador or another vintage grill plate? Compare construction before naming it',
 intro:'A 1959 European advertisement documents the Gril Tostador name. US period reports in November 1962 and August 1963 document retail promotion. House & Garden in April 1964 describes a specific enamelled cast-iron plate with deep ribs, a grease-catching well at one end, two plastic handles described as heat-resistant at the time, and nominal 11 × 9 in (about 27.9 × 22.9 cm). The indexed text is a period product description, not a certified drawing, present-day heat-source or safety claim.',
 labels:['Curved ribs and an end channel: compare the full rim and reverse; open loop grips differ from the documented handles.','A black plate with diagonal ribs and open corner grips: the raised LE CREUSET wording is visible near a grip, but it does not identify Tostador.','A plate with a folding wire handle and pouring feature: neither the exact model nor original set membership is established.','A separate raised tabletop receptacle and wire rack: a different construction from a solid ridged plate.'],
 source:'Period references',archive:'Open this archive record',back:'Compare this grill with the dated Tostador descriptions',note:'None of these four pictured objects is established as the exact Tostador described in 1964. Production date and earliest worldwide launch are not established by advertisements. Ask for the cooking face, complete underside, handles, end feature, marks and independent dimensions; do not infer maker, safety, fit or age from colour or a similar rib pattern.'},
 fr:{heading:'Tostador ou autre plaque-gril ancienne ? Comparer la construction avant de la nommer',
 intro:'Une publicité européenne de 1959 documente le nom Gril Tostador. Des publications américaines de novembre 1962 et d’août 1963 attestent de sa promotion commerciale. House & Garden d’avril 1964 décrit une plaque précise en fonte émaillée, à stries profondes et creux de récupération des graisses à une extrémité, deux poignées en plastique présentées à l’époque comme résistantes à la chaleur et un format nominal de 11 × 9 pouces (environ 27,9 × 22,9 cm). Le texte indexé est une description d’époque, pas un dessin certifié ni une affirmation de compatibilité ou de sécurité actuelle.',
 labels:['Stries courbes et canal d’extrémité : comparez le bord entier et le dessous ; les prises latérales ouvertes diffèrent des poignées documentées.','Plaque noire à stries diagonales et prises d’angle ouvertes : l’inscription LE CREUSET est visible près d’une prise, mais ne permet pas de confirmer le Tostador.','Plaque à prise métallique rabattable et bec latéral : ni le modèle exact ni la composition d’origine de l’ensemble ne sont établis.','Exemplaire de table surélevé avec grille métallique distincte : construction différente d’une plaque pleine à stries.'],
 source:'Références d’époque',archive:'Voir la fiche d’archive',back:'Comparer cette plaque aux descriptions datées du Tostador',note:'Aucun des quatre objets photographiés n’est établi comme le Tostador précis décrit en 1964. Les publicités ne fixent ni sa date de fabrication ni son premier lancement mondial. Demandez la face de cuisson, le dessous entier, les poignées, l’extrémité, les marques et les dimensions mesurées séparément ; ne déduisez ni fabricant, ni sécurité, ni compatibilité, ni âge de la couleur ou de stries ressemblantes.'}
};
function select(inputs,bundle=configured,registryBook=book){
 const {records,pins,linked,sourceDir,outRoot,themes}=inputs;
 const theme=themes.find(t=>t.id===owner&&t.landing?.route===route);
 if(!theme||bundle.version!==1||!Array.isArray(bundle.records)||bundle.records.length!==expected.length)return null;
 const registry=history.load(registryBook);
 const sources=claims.map((id,i)=>{
  const claim=registry.claims.get(id);if(!claim?.reviewed||claim.scope!=='document-only'||claim.type!==(i?'document-description':'document-date'))return null;
  const page=registry.pages.get(claim.pageId),source=registry.sources.get(page.sourceId);
  if(createHash('sha256').update(JSON.stringify([claim,page,source])).digest('hex')!==claimPins[i])return null;
  return {label:{en:source.publisher+' · '+enLocators[i],fr:source.publisher+' · '+page.locator},url:source.url};
 });
 if(sources.some(x=>!x))return null;
 const selected=[];
 for(const [i,row] of bundle.records.entries()){
  const [slug,n]=expected[i];if(row.specimen!==slug||!Array.isArray(row.assets)||row.assets.length!==n)return null;
  const object=records.find(o=>o.slug===slug),pin=pins[slug];
  if(!object||object.category!=='Grill Pans'||object.shop_item||linked.has(slug)||!theme.objects.some(x=>x.slug===slug)||!pin||pin.gallery_owner||pin.record_sha256!==row.recordSha256)return null;
  try {
   if(hash(path.join(sourceDir,slug,'info.json'))!==row.recordSha256)return null;
   const photos=[];
   for(const [j,view] of row.assets.entries()){
    if(view.index!==j+1)return null;
    const photo=object.photos[j];
    if(!photo||view.full.path!=='/'+photo.key||view.small.path!=='/'+photo.small?.key)return null;
    for(const a of [view.full,view.small])if(!pin.assets.some(p=>p.path===a.path&&p.sha256===a.sha256)||hash(path.join(outRoot,a.path.slice(1)))!==a.sha256)return null;
    const bytes=fs.readFileSync(path.join(outRoot,view.full.path.slice(1)));
    if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==view.reviewedGitBlob)return null;
    photos.push({full:view.full.path,small:view.small.path,width:photo.small.width,height:photo.small.height,alt:photo.alt});
   }
   selected.push({slug,photos});
  }catch(e){if(e.code==='ENOENT')return null;throw e;}
 }
 return {sources,selected};
}
function render(key,result,lang,esc){
 if(key!==owner||!result)return '';
 const c=copy[lang];return '<section class="archive-section cc-compare" id="'+anchor+'" aria-labelledby="'+anchor+'-title"><h2 id="'+anchor+'-title">'+esc(c.heading)+'</h2><p>'+esc(c.intro)+'</p><div class="cc-cards">'+result.selected.map((r,i)=>'<article data-tostador-comparator="'+esc(r.slug)+'"><p>'+esc(c.labels[i])+'</p><div class="items-grid archive-grid">'+r.photos.map(p=>'<figure><a href="'+esc(p.full)+'"><img src="'+esc(p.small)+'" width="'+p.width+'" height="'+p.height+'" loading="lazy" decoding="async" alt="'+esc(p.alt[lang])+'"></a></figure>').join('')+'</div><p><a href="'+esc(r.slug)+'.html">'+esc(c.archive)+'</a></p></article>').join('')+'</div><p>'+esc(c.note)+'</p><h3>'+esc(c.source)+'</h3><ul>'+result.sources.map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.label[lang])+'</a></li>').join('')+'</ul></section>';
}
function link(result,slug,lang,esc){return result?.selected.some(x=>x.slug===slug)?'<p class="archive-guide-link"><a href="'+route+'#'+anchor+'">'+esc(copy[lang].back)+'</a></p>':'';}
module.exports={select,render,link,owner,route,anchor};
