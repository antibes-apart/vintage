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
  de: { navigation:'Hauptnavigation', discoveryLabel: {en:'in German',fr:'en allemand'} }
};
const slugRE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hex = /^[a-f0-9]{64}$/;
const categories = new Set(['Cocottes','Skillets & Pans','Saucepans & Casseroles','Baking & Serving Dishes','Terrines','Grill Pans','Fondues','Tea Light Holders','Copper','Spare Parts','Ice Buckets']);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const internal = /^\/(en|fr|nl)\/(?:guides\/|archive\/|shop\/)?[a-z0-9-]+\.html$/;
const sideEvidence = {
 body: /(?:underside of (?:the )?base|exterior (?:ribbed )?base|underside of (?:the )?(?:pan|body))/i,
 lid: /(?:lid underside|underside of (?:the )?lid)/i
};
const references = {
 nl:/^https:\/\/www\.lecreuset\.nl\/nl_NL\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.html$/,
 de:/^https:\/\/www\.lecreuset\.de\/de_DE\/p\/[a-z0-9-]+\/[a-zA-Z0-9-]+\.html$/
};
const fitRoles = {
 round:['round-overhead'],
 oval:['oval-short-axis-view','oval-long-axis-view'],
 seat:['inside-rim-view','detached-lid-view','side-profile-view']
};

function registered(settings=registry) {
 const entries=settings.map(row=>{
  if(!Object.hasOwn(localeMeta,row.locale)||(row.workflow!==undefined&&row.workflow!=='lid-fit')||!categories.has(row.archiveCategory)||!slugRE.test(row.slug)||typeof row.title!=='string'||!row.title.trim()) throw Error('Invalid localized guide');
  return {...row,route:`/${row.locale}/guides/${row.slug}.html`};
 });
 if(new Set(entries.map(r=>r.route)).size!==entries.length)throw Error('Duplicate localized guide canonical');
 return entries;
}
const routes = (settings=registry) => registered(settings).map(({route})=>route);

function evidence(root, guide, pins=sourcePins) {
 const config=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
 const gallery=galleryAssignments(path.join(root,'archive/relationship-graph.json'),config);
 const photos=new Set();
 const cases = guide.cases.map(c=>{
  if(!slugRE.test(c.id)||c.views.length<1||c.views.length>3)throw Error('Invalid localized evidence case');
  const fit=guide.workflow==='lid-fit', expected=fit&&Object.hasOwn(fitRoles,c.kind)?fitRoles[c.kind]:null;
  if(fit&&(!expected||expected.length!==c.views.length))throw Error('Missing matched measuring views: '+c.id);
  const views=c.views.map((key,i)=>{
   const {specimen,recordSha256,index,photoSha256,side,role,alt}=pins[key]||{};
   if(!slugRE.test(specimen)||!hex.test(recordSha256)||!hex.test(photoSha256)||!Number.isInteger(index)||index<1||gallery.has(specimen)||
     (fit?(role!==expected[i]||!guide.roleLabels[role]):(!Object.hasOwn(sideEvidence,side)||!guide.sideLabels[side]))||typeof alt!=='string'||!alt.trim())
      throw Error('Invalid localized evidence pin: '+key);
   const raw=fs.readFileSync(path.join(root,'archive',specimen,'info.json'));
   if(sha(raw)!==recordSha256)throw Error('Localized archive evidence record changed: '+key);
   const row=JSON.parse(raw), photo=row.photos[index-1], thumb=photo?.small;
   const asset=`archive/${specimen}/${index}-${photoSha256.slice(0,8)}-800.jpg`;
   if(row.slug!==specimen||row.shop_item||row.category!==guide.archiveCategory||thumb?.key!==asset||(!fit&&!sideEvidence[side].test(photo.alt?.en??''))||
      !['height','width'].every(d=>Number.isInteger(thumb[d])&&thumb[d]>0)||photos.has(asset))
       throw Error('Localized archive evidence photo mismatch: '+key);
   photos.add(asset);
   return {specimen,src:cdn+asset,width:thumb.width,height:thumb.height,side:fit?role:side,alt};
  });
  const specimen = views[0].specimen;
  if(views.some(v=>v.specimen!==specimen)||new Set(views.map(v=>v.side)).size!==views.length)
   throw Error('Localized comparison must separate lid and body of same specimen: '+c.id);
  return {...c,specimen,views};
 });
 if(guide.workflow==='lid-fit'&&(cases.length!==3||Object.keys(fitRoles).some(k=>!cases.some(c=>c.kind===k))))
  throw Error('Lid-fit comparison requires round, oval, and seat views');
 if(new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Duplicate localized evidence case');
 return cases;
}

function guideLinks(links) {
 return '<ul>'+links.map(({href,label})=>{
  if(!internal.test(href))throw Error('Invalid related guide link');
  return `<li><a href="${esc(href)}">${esc(label)}</a></li>`;
 }).join('')+'</ul>';
}

function render(root, guide, template, pins=sourcePins) {
 const canonical=domain+guide.route, locale=guide.locale, view=evidence(root,guide,pins);
 if(!references[locale]?.test(guide.modern.url)) throw Error('Invalid maker reference link');
 const captions=guide.workflow==='lid-fit'?guide.roleLabels:guide.sideLabels;
 const cards=view.map(c=>`<section class="guide-subsection" aria-labelledby="${esc(c.id)}-title">
 <h3 id="${esc(c.id)}-title">${esc(c.title)}</h3>
 <p>${esc(c.text)}</p>
 <div class="guide-figure-pair">${c.views.map(v=>`<figure class="guide-figure guide-figure-full"${guide.workflow==='lid-fit'?` data-measurement-view="${esc(v.side)}"`:''}>
 <img src="${esc(v.src)}" width="${v.width}" height="${v.height}" loading="lazy" decoding="async" alt="${esc(v.alt)}">
 <figcaption>${esc(captions[v.side])}</figcaption></figure>`).join('')}</div>
 <p><a href="/en/archive/${esc(c.specimen)}.html">${esc(guide.readCase)}</a></p>
 </section>`).join('\n');
 const modern=`${esc(guide.modern.before)} <a href="${esc(guide.modern.url)}">${esc(guide.modern.label)}</a> ${esc(guide.modern.after)}`;
 const fields={
  locale,route:esc(guide.route),title:esc(guide.title),description:esc(guide.description),canonical:esc(canonical),
  navLabel:esc(localeMeta[locale].navigation),intro:esc(guide.intro),caseHeading:esc(guide.caseHeading),
  caseDisclaimer:esc(guide.caseDisclaimer),methodHeading:esc(guide.methodHeading),
  cards,steps:'<ol>'+guide.steps.map(step=>`<li>${esc(step)}</li>`).join('')+'</ol>',
  modern,moreHeading:esc(guide.moreHeading),links:guideLinks(guide.links),last:esc(guide.last),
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
module.exports={registered,routes,evidence,render,discovery,write};
