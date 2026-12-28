'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {galleryAssignments} = require('./archive-release/archive-graph.cjs');
const registry = require('./localized-guides.json');
const sourcePins = require('./localized-guide-photo-evidence.json');
const domain = 'https://cookandcollect.eu';
const cdn = 'https://images.cookandcollect.eu/';
const localeMeta = {
  nl: { navigation:'Hoofdnavigatie', discoveryLabel: {en:'in Dutch',fr:'en néerlandais'} },
  de: { navigation:'Hauptnavigation', discoveryLabel: {en:'in German',fr:'en allemand'} },
  es: { navigation:'Navegación principal', discoveryLabel: {en:'in Spanish',fr:'en espagnol'} },
  it: { navigation:'Navigazione principale', discoveryLabel: {en:'in Italian',fr:'en italien'} },
  pt: { navigation:'Navegação principal', discoveryLabel: {en:'in Portuguese',fr:'en portugais'} }
};
const slugRE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hex = /^[a-f0-9]{64}$/;
const categories = new Set(['Cocottes','Skillets & Pans','Saucepans & Casseroles','Baking & Serving Dishes','Terrines','Grill Pans','Fondues','Tea Light Holders','Copper','Spare Parts','Ice Buckets']);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const internal = /^\/(en|fr|nl|de|es|pt|it)\/(?:guides\/|archive\/|shop\/)?[a-z0-9-]+\.html$/;
const sideEvidence = {
 body: /(?:underside of (?:the )?base|exterior (?:ribbed )?base|underside of (?:the )?(?:pan|body))/i,
 lid: /(?:lid underside|underside of (?:the )?lid)/i
};
const references = {
 nl:/^https:\/\/www\.lecreuset\.nl\/nl_NL\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.html$/,
 de:/^https:\/\/www\.lecreuset\.de\/de_DE\/p\/[a-z0-9-]+\/[a-zA-Z0-9-]+\.html$/,
 es:/^https:\/\/www\.lecreuset\.es\/es_ES\/p\/[a-z0-9-]+\/[a-zA-Z0-9-]+\.html$/,
 it:/^https:\/\/www\.lecreuset\.it\/it_IT\/faq\/cop001\.html$/,
 pt:/^https:\/\/www\.lecreuset\.pt\/pt_PT\/p\/cacarola-com-interior-negro-de-ferro-fundido\/CI1109a\.html$/
};
const fitRoles = {
 round:['round-overhead'],
 oval:['oval-short-axis-view','oval-long-axis-view'],
 seat:['inside-rim-view','detached-lid-view','side-profile-view']
};

const lidFitPeers=Object.freeze({de:'gusseisenbraeter-ersatzdeckel-richtig-messen',nl:'vervangend-deksel-gietijzeren-braadpan-opmeten'});
const clusterRoutes=slugs=>Object.freeze(Object.fromEntries(Object.entries(slugs).map(([code,slug])=>[code,`/${code}/guides/${slug}.html`])));
const lidFitAlternates=clusterRoutes(lidFitPeers);

// This reviewed pair uses the same three photo readings, scope and buyer task.
const copperPair=Object.freeze({
 it:'punzoni-pentole-rame-francese',
 es:'sellos-utensilios-cobre-frances-antiguo'
});
const copperAltEs=Object.freeze({
 'name-place':'Sello ovalado E. Dehillerin Paris en la pared exterior junto al mango',
 'name-origin':'Inscripción Mauviel Made in France en la pared exterior junto al mango',
 'one-clear-second-faint':'Inscripción Mauviel Made in France a la izquierda de la unión y marca poco legible a la derecha'
});
const copperMarkRoles = ['name-place','name-origin','one-clear-second-faint'];
const copperMarkAsset = /^img\/guides\/copper-cookware\/[a-z0-9-]+\/2-mark\.jpeg$/;
const editorialGuide = /^\/en\/guides\/[a-z0-9-]+\.html$/;
const workflows = {
 'copper-mark-reading':{},
 'lid-fit':fitRoles,
 'pan-handle-inspection':{connection:['side-overview','joint-detail'], grip:['contrasting-grip'], set:['two-pans']},
 'enamel-photo-inspection':{interior:['inside-floor'], distinction:['inside-with-lid','outside-base'], rim:['rim-overhead','rim-close-up']},
 'fondue-parts':{
  separated:['assembled','pot-underside','empty-support'],
  side:['side-assembled'],
  upper:['upper-assembled']
 }
};

function registered(settings=registry) {
 const entries=settings.map(row=>{
  if(!Object.hasOwn(localeMeta,row.locale)||(row.workflow!==undefined&&!Object.hasOwn(workflows,row.workflow))||!categories.has(row.archiveCategory)||!slugRE.test(row.slug)||typeof row.title!=='string'||!row.title.trim()) throw Error('Invalid localized guide');
  return {...row,route:`/${row.locale}/guides/${row.slug}.html`};
 });
 if(new Set(entries.map(r=>r.route)).size!==entries.length)throw Error('Duplicate localized guide canonical');
 const copper=entries.filter(row=>row.workflow==='copper-mark-reading');
 if(copper.length){
  const pair=Object.entries(copperPair).map(([locale,slug])=>copper.find(row=>row.locale===locale&&row.slug===slug));
  if(copper.length!==pair.length||pair.some(row=>!row)||
     JSON.stringify(pair[0].cases.map(c=>[c.id,c.kind,c.views,c.related]))!==
     JSON.stringify(pair[1].cases.map(c=>[c.id,c.kind,c.views,c.related])))
   throw Error('Copper guide alternates need the same reviewed evidence coverage');
 }
 const lid=entries.filter(row=>row.workflow==='lid-fit');
 if(lid.length){
  const peers=Object.entries(lidFitPeers).map(([locale,slug])=>lid.find(row=>row.locale===locale&&row.slug===slug));
  const coverage=row=>JSON.stringify(row.cases.map(c=>[c.kind,c.views]));
  if(lid.length!==peers.length||peers.some(row=>!row||row.archiveCategory!=='Cocottes')||coverage(peers[0])!==coverage(peers[1]))
   throw Error('Lid-fit alternate owners need the same reviewed evidence coverage');
  const viewKeys=peers[0].cases.flatMap(c=>c.views);
  const localized=peers[1].viewAlt;
  if(!localized||Object.keys(localized).length!==viewKeys.length||viewKeys.some(key=>typeof localized[key]!=='string'||!localized[key].trim()))
   throw Error('Missing Dutch lid-fit photo alt');
 }
 return entries;
}
const routes = (settings=registry) => registered(settings).map(({route})=>route);

function copperMarks(root,guide,pins) {
 const cases=guide.cases;
 if(copperPair[guide.locale]!==guide.slug||guide.archiveCategory!=='Copper'||cases.length!==copperMarkRoles.length||
   new Set(cases.map(c=>c.id)).size!==cases.length) throw Error('Invalid copper mark guide scope');
 const seen=new Set();
 return cases.map((c,i)=>{
  const pin=pins[c.views?.[0]],role=copperMarkRoles[i];
  if(!slugRE.test(c.id)||c.kind!==role||c.views?.length!==1||pin?.role!==role||!copperMarkAsset.test(pin.assetPath)||
    !hex.test(pin.photoSha256)||seen.has(pin.assetPath)||!guide.roleLabels[role]||!editorialGuide.test(c.related)||
    !['height','width'].every(d=>Number.isInteger(pin[d])&&pin[d]>0)||typeof pin.alt!=='string'||!pin.alt.trim())
   throw Error('Invalid copper mark photograph or evidence link');
  if(sha(fs.readFileSync(path.join(root,pin.assetPath)))!==pin.photoSha256) throw Error('Copper mark photograph changed');
  if(!fs.existsSync(path.join(root,c.related.slice(1)))) throw Error('Missing published copper evidence guide');
  seen.add(pin.assetPath);
  return {...c,views:[{src:'/'+pin.assetPath,width:pin.width,height:pin.height,alt:guide.locale==='es'?copperAltEs[role]:pin.alt,side:role}]};
 });
}

function evidence(root, guide, pins=sourcePins) {
 if(guide.workflow==='copper-mark-reading')return copperMarks(root,guide,pins);
 const config=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
 const gallery=galleryAssignments(path.join(root,'archive/relationship-graph.json'),config);
 const photos=new Set();
 const typed=Object.hasOwn(workflows,guide.workflow)?workflows[guide.workflow]:null;
 const cases = guide.cases.map(c=>{
  if(!slugRE.test(c.id)||c.views.length<1||c.views.length>3)throw Error('Invalid localized evidence case');
  const expected=typed&&Object.hasOwn(typed,c.kind)?typed[c.kind]:null;
  if(typed&&(!expected||expected.length!==c.views.length))throw Error('Missing matched measuring views or component views: '+c.id);
  const views=c.views.map((key,i)=>{
   const {specimen,recordSha256,index,photoSha256,side,role,alt,assetPath}=pins[key]||{};
   if(!slugRE.test(specimen)||!hex.test(recordSha256)||!hex.test(photoSha256)||!Number.isInteger(index)||index<1||gallery.has(specimen)||
     (typed?(role!==expected[i]||!guide.roleLabels[role]):(!Object.hasOwn(sideEvidence,side)||!guide.sideLabels[side]))||typeof alt!=='string'||!alt.trim())
      throw Error('Invalid localized evidence pin: '+key);
   const raw=fs.readFileSync(path.join(root,'archive',specimen,'info.json'));
   if(sha(raw)!==recordSha256)throw Error('Localized archive evidence record changed: '+key);
   const row=JSON.parse(raw), photo=row.photos[index-1];
   const local=assetPath!==undefined;
   const asset=local?`img/archive-specimens/${specimen}/view-${index}.webp`:`archive/${specimen}/${index}-${photoSha256.slice(0,8)}-800.jpg`;
   const item=local?photo:photo?.small;
   if(row.slug!==specimen||row.shop_item||row.category!==guide.archiveCategory||item?.key!==asset||(!typed&&!sideEvidence[side].test(photo.alt?.en??''))||
      !['height','width'].every(d=>Number.isInteger(item[d])&&item[d]>0)||photos.has(asset))
       throw Error('Localized archive evidence photo mismatch: '+key);
   if(local){
    const pin=config[specimen];
    if(assetPath!==asset||pin?.record_sha256!==recordSha256||
      !pin.assets.some(a=>a.path==='/'+asset&&a.sha256===photoSha256)||
      sha(fs.readFileSync(path.join(root,asset)))!==photoSha256)
     throw Error('Localized public-site photo pin changed: '+key);
   }
   photos.add(asset);
   return {specimen,src:(local?'/':cdn)+asset,width:item.width,height:item.height,side:typed?role:side,alt:guide.viewAlt?.[key]??alt};
  });
  const specimen = views[0].specimen;
  if(views.some(v=>v.specimen!==specimen)||new Set(views.map(v=>v.side)).size!==views.length)
   throw Error('Localized comparison must separate lid and body of same specimen: '+c.id);
  return {...c,specimen,views};
 });
 if(guide.workflow==='lid-fit'&&(cases.length!==3||Object.keys(fitRoles).some(k=>!cases.some(c=>c.kind===k))))
  throw Error('Lid-fit comparison requires round, oval, and seat views');
 if(guide.workflow==='enamel-photo-inspection'&&(cases.length!==3||Object.keys(typed).some(k=>!cases.some(c=>c.kind===k))||
     new Set(cases.map(c=>c.specimen)).size!==3))
  throw Error('Enamel photo inspection requires three distinct archive specimens');
 if(guide.workflow==='fondue-parts'&&(cases.length!==3||Object.keys(typed).some(k=>!cases.some(c=>c.kind===k))))
  throw Error('Fondue parts comparison requires separated, side and upper views');
 if(new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Duplicate localized evidence case');
 return cases;
}

function guideLinks(links) {
 return '<ul>'+links.map(({href,label})=>{
  if(!internal.test(href))throw Error('Invalid related guide link');
  return `<li><a href="${esc(href)}">${esc(label)}</a></li>`;
 }).join('')+'</ul>';
}

const copperAlternates=Object.freeze(Object.fromEntries(Object.entries(copperPair).map(([code,slug])=>
 [code,`/${code}/guides/${slug}.html`])));
const enamelSlugs=Object.freeze({"pt":"cacarola-ferro-fundido-usada-verificar-esmalte","es":"cazuela-hierro-fundido-usada-revisar-esmalte","it":"cocotte-ghisa-usata-controllare-smalto","nl":"gebruikte-gietijzeren-braadpan-emaille-controleren","de":"gebrauchten-gusseisenbraeter-emaille-pruefen"});
const enamelAlternates=Object.freeze(Object.fromEntries(Object.entries(enamelSlugs).map(([code,slug])=>[code,'/'+code+'/guides/'+slug+'.html'])));
for(const [code,slug] of Object.entries(enamelSlugs))
 if(!registry.some(x=>x.locale===code&&x.slug===slug&&x.workflow==='enamel-photo-inspection'))
  throw Error('Missing enamel alternate owner: '+code);
const alternatesFor=route=>[copperAlternates,enamelAlternates,lidFitAlternates].find(group=>Object.values(group).includes(route))||{};
const alternateTags=route=>Object.entries(alternatesFor(route)).map(([code,href])=>
 `<link rel="alternate" hreflang="${code}" href="${domain+href}">\n`).join('');
function render(root, guide, template, pins=sourcePins) {
 const canonical=domain+guide.route, locale=guide.locale, view=evidence(root,guide,pins);
 const copper=guide.workflow==='copper-mark-reading';
 const noteOnly=copper||(guide.workflow==='lid-fit'&&locale==='nl')||guide.workflow==='pan-handle-inspection'||(guide.workflow==='enamel-photo-inspection'&&['nl','de'].includes(locale));
 if(noteOnly ? typeof guide.methodNote!=='string'||!guide.methodNote.trim() : !references[locale]?.test(guide.modern.url))
  throw Error('Invalid maker reference or observation note');
 const captions=guide.workflow?guide.roleLabels:guide.sideLabels;
 const cards=view.map(c=>`<section class="guide-subsection" aria-labelledby="${esc(c.id)}-title">
 <h3 id="${esc(c.id)}-title">${esc(c.title)}</h3>
 <p>${esc(c.text)}</p>
 <div class="guide-figure-pair">${c.views.map(v=>`<figure class="guide-figure guide-figure-full"${guide.workflow==='lid-fit'?` data-measurement-view="${esc(v.side)}"`:guide.workflow==='fondue-parts'?` data-component-view="${esc(v.side)}"`:copper?` data-copper-mark="${esc(v.side)}"`:''}>
 <img src="${esc(v.src)}" width="${v.width}" height="${v.height}" loading="lazy" decoding="async" alt="${esc(v.alt)}">
 <figcaption>${esc(captions[v.side])}</figcaption></figure>`).join('')}</div>
 <p>${copper?`<a href="${esc(c.related)}">${esc(guide.readCase)}</a>`:`<a href="/en/archive/${esc(c.specimen)}.html">${esc(guide.readCase)}</a>`}</p>
 </section>`).join('\n');
 const modern=noteOnly?esc(guide.methodNote):`${esc(guide.modern.before)} <a href="${esc(guide.modern.url)}">${esc(guide.modern.label)}</a> ${esc(guide.modern.after)}`;
 const alternates=alternateTags(guide.route);
 const fields={
  alternates,locale,route:esc(guide.route),title:esc(guide.title),description:esc(guide.description),canonical:esc(canonical),
  navLabel:esc(localeMeta[locale].navigation),intro:esc(guide.intro),caseHeading:esc(guide.caseHeading),
  caseDisclaimer:esc(guide.caseDisclaimer),methodHeading:esc(guide.methodHeading),
  cards,steps:'<ol>'+guide.steps.map(step=>`<li>${esc(step)}</li>`).join('')+'</ol>',
  modern,moreHeading:esc(guide.moreHeading),links:guideLinks(copper?[...guide.links,
   locale==='es'?{href:copperAlternates.it,label:'Leer esta guía en italiano'}:
     {href:copperAlternates.es,label:'Leggi questa guida in spagnolo'}
  ]:guide.workflow==='lid-fit'?[...guide.links,locale==='nl'
    ?{href:lidFitAlternates.de,label:'Lees deze gids in het Duits'}
    :{href:lidFitAlternates.nl,label:'Diesen Ratgeber auf Niederländisch lesen'}]:guide.links),last:esc(guide.last),
  structuredArticle:JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:guide.title,description:guide.description,
   inLanguage:locale,mainEntityOfPage:canonical,publisher:{'@type':'Organization',name:'Cook & Collect'}}).replace(/</g,'\\u003c')
 };
 return template.replace(/{{(\w+)}}/g,(_match,k)=>{
  if(!Object.hasOwn(fields,k)) throw Error('Unknown localized guide template field: '+k);
  return fields[k];
 });
}

function discovery(locale) {
 return registered().map(guide=>{
  const label=localeMeta[guide.locale].discoveryLabel[locale];
  return `<p class="guide-index-intro" data-localized-guide-link><a href="${esc(guide.route)}" lang="${esc(guide.locale)}">${esc(guide.title)}</a> (${esc(label)})</p>`;
 }).join('');
}
// Exact, editorially related donor pages already observed in Search Console.
// These are links to separate guides, not new hreflang relationships or routes.
const contextualLinks = Object.freeze({
  '/en/guides/vintage-le-creuset.html': [
    {href:'/en/guides/vintage-cocotte-photo-checklist.html', lang:'en', label:'Before buying, ask the seller for these four cocotte photographs.'}
  ],
  '/fr/guides/vintage-le-creuset.html': [
    {href:'/fr/guides/vintage-cocotte-photo-checklist.html', lang:'fr', label:'Avant d’acheter, demandez ces quatre photographies de la cocotte.'},
    {href:'/pt/guides/cacarola-ferro-fundido-usada-verificar-esmalte.html', lang:'pt', label:'Vérifier l’état de l’émail sur les photos : guide en portugais.'}
  ],
  '/en/guides/le-creuset-dating-guide.html': [
    {href:'/nl/guides/vintage-le-creuset-braadpan-markeringen.html', lang:'nl', label:'Compare marks on three vintage archive examples in our Dutch-language guide.'}
  ],
  '/fr/guides/european-enamelled-cast-iron-makers.html': [
    {href:'/de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html', lang:'de', label:'Mesurer une cocotte pour un couvercle de remplacement : guide en allemand.'}
  ],
  '/en/guides/vintage-le-creuset-fondue-sets.html': [
    {href:'/es/guides/fondue-vintage-soporte-quemador.html', lang:'es', label:'Distinguish the stand and burner with our Spanish-language fondue guide.'}
  ]
});
function contextualDiscovery(html, owner) {
 const links=contextualLinks[owner];
 if (!links) return html;
 if (!html.includes('<link rel="canonical" href="'+domain+owner+'">'))
  throw Error('Contextual guide donor canonical changed: '+owner);
 const targets=new Set([...registered().map(g=>g.route),'/en/guides/vintage-cocotte-photo-checklist.html','/fr/guides/vintage-cocotte-photo-checklist.html']);
 const mainEnd=/<\/main>/g;
 if ((html.match(mainEnd)||[]).length!==1) throw Error('Contextual guide donor main boundary changed: '+owner);
 const existing=[...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map(m=>{
  try {return new URL(m[1],domain+owner).href;} catch {return null;}
 });
 const additions=links.map(link=>{
  if(!targets.has(link.href)||!link.href.startsWith('/'+link.lang+'/')||link.href===owner)
   throw Error('Unregistered contextual discovery target: '+link.href);
  if(existing.includes(domain+link.href))return '';
  // The text is the language of the donor, not the language of the destination.
  return '<p class="guide-index-intro" data-contextual-guide-link><a href="'+esc(link.href)+'" data-target-language="'+esc(link.lang)+'">'+esc(link.label)+'</a></p>';
 }).filter(Boolean);
 if (!additions.length) return html;
 // The downstream archive-owner navigation pass requires the article/main
 // closing boundary to remain intact. Insert inside the article when present.
 const articleEnd=/<\/article>\s*<\/main>/i;
 const insertion=additions.join('\n')+'\n';
 if(articleEnd.test(html))return html.replace(articleEnd,m=>insertion+m);
 return html.replace('</main>',()=>insertion+'</main>');
}

function write(root) {
 const template=fs.readFileSync(path.join(root,'templates/guides/localized-evidence-guide.html'),'utf8');
 const output=registered().map(guide=>[guide.route,render(root,guide,template)]);
 for(const [route, html] of output){
  const dest=path.join(root,route.slice(1));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,html);
 }
 return output.map(x=>x[0]);
}
module.exports={registered,routes,evidence,render,discovery,write,alternatesFor,contextualDiscovery};
