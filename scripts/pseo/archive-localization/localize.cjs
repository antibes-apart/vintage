"use strict";
const fs=require("node:fs"),path=require("node:path"),P=path.posix;
const BASE="https://cookandcollect.eu", cms=require("./markets.json");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safe=/^\/(fr|en|nl|de|it|es|pt)\/(?:[a-z0-9-]+\/)*[a-z0-9][a-z0-9-]*\.html$/;
const badge={fr:"Disponibilité non confirmée",en:"Availability not confirmed",nl:"Beschikbaarheid niet bevestigd",de:"Verfügbarkeit nicht bestätigt",it:"Disponibilità da verificare",es:"Disponibilidad sin confirmar",pt:"Disponibilidade por confirmar"};
const privateBanner={fr:"Aperçu privé",en:"Private preview",nl:"Privévoorbeeld",de:"Private Vorschau",it:"Anteprima privata",es:"Vista previa privada",pt:"Pré-visualização privada"};
const statuses={
 fr:{available:"Disponible",reserved:"Réservée",sold:"Vendue"},en:{available:"Available",reserved:"Reserved",sold:"Sold"},
 nl:{available:"Beschikbaar",reserved:"Gereserveerd",sold:"Verkocht"},de:{available:"Verfügbar",reserved:"Reserviert",sold:"Verkauft"},
 it:{available:"Disponibile",reserved:"Riservato",sold:"Venduto"},es:{available:"Disponible",reserved:"Reservada",sold:"Vendida"},
 pt:{available:"Disponível",reserved:"Reservado",sold:"Vendido"}
};
const checks={fr:"Comparez une photo du logo avec une vue nette du dessous. Si vous achetez pour une bouteille précise, demandez la largeur intérieure au point le plus étroit.",en:"Ask for a clear photo of the base as well as the logo. To check a particular bottle, compare its widest point with the narrowest inside width of the bucket.",nl:"Controleer de pasrand van pan en deksel, niet alleen de opgegeven lengte. Vraag bij een los deksel ook om de binnenmaat van de rand.",de:"Für eine bestimmte Flasche die engste Innenbreite des Kühlers mit der breitesten Stelle der Flasche vergleichen. Für die Zuordnung ein Foto der Unterseite verlangen.",it:"Per una bottiglia specifica, confronta il suo diametro massimo con la larghezza minima interna del secchiello. Chiedi una foto nitida della base.",es:"Para una botella concreta, compara su parte más ancha con la anchura interior mínima de la cubitera. Pide una foto legible de la base.",pt:"Se tem uma garrafa específica, compare a sua largura máxima com a largura interior mínima do balde. Peça uma fotografia nítida da base."};
const statusNote={fr:"Fiche",en:"Item record",nl:"Productfiche",de:"Objektseite",it:"Scheda",es:"Ficha",pt:"Ficha"};
const layout="*{box-sizing:border-box}body{margin:auto;max-width:62rem;background:#f8f6f0;color:#242b28;font:1rem/1.53 system-ui;padding:1rem}a{color:#175747}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}article,aside{background:white;border:1px solid #dfe1da;border-radius:.5rem;padding:1rem}h1{line-height:1.15}img{width:100%;height:auto}.badge{display:block;color:#4d523e;font-size:.86rem}nav{display:flex;flex-wrap:wrap;gap:1rem}";
const lang=q=>q.split("/")[1];
const a=(q,label)=>`<a href="${BASE+esc(q)}" hreflang="${lang(q)}">${esc(label)}</a>`;
function chooseSource(p,locale,occupied){
 const from=p.replace(/^\/(fr|en)\//,"/"+locale+"/");
 const english=p.replace(/^\/fr\//,"/en/");
 return occupied.has(from)?from:occupied.has(english)?english:p;
}
function render(job,jobs){
 const {page,profile,copy,items,cta}=job;
 const [slug,title,desc,owner,label,stamp,unknown,caveat,header]=copy;
 const siblings=jobs.filter(j=>j.topic===job.topic&&j!==job);
 const imgs=items.map(o=>{
   const f=o.image;
   const photo=f?`<img src="${esc(P.relative(P.dirname("pages"+page.path),"assets/"+f.path))}" width="${f.width}" height="${f.height}" alt="${esc(o.label)}" loading="lazy">`:"";
   return `<article><span class="badge">${esc(statuses[page.locale][o.state]??badge[page.locale])}</span><h3>${esc(o.label)}</h3>${photo}<p>${esc(label)} : ${esc(o.house??o.label)}.</p><p>${esc(o.stamp?stamp+": "+o.stamp:unknown)}</p>${a(o.source,statusNote[page.locale]+" ("+lang(o.source).toUpperCase()+")")}</article>`;
 }).join("");
 const nav=siblings.map(j=>`<a href="${esc(P.relative(P.dirname("pages"+page.path),"pages"+j.page.path))}" lang="${j.page.locale}">${esc(j.profile.market)}</a>`).join("");
 return `<!doctype html><html lang="${page.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="${esc(desc)}"><title>${esc(title)}</title>${owner?`<link rel="canonical" href="${BASE+owner}">`:""}<style>${layout}</style></head><body><main><p>${esc(privateBanner[page.locale])} · ${esc(profile.market)}</p><h1>${esc(title)}</h1><p>${esc(desc)}</p><p>${esc(caveat)}</p><h2>${esc(header)}</h2><div class="grid">${imgs}</div><aside><p>${esc(checks[page.locale])}</p><p>${esc(profile.buyer)}</p><ul><li>${a(cta,profile.cta)}</li><li>${a(profile.shipping,profile.shippingLabel)}</li></ul></aside><nav>${nav}</nav></main></body></html>\n`;
}
function plan(source,stockReader,now=0){
 const occupied=new Set(source.occupied), jobs=[];
 for(const [topic,t] of Object.entries(cms.topics)){
  const sourceObjects=source.payload.objects.filter(o=>o.entityIds.includes(topic));
  if(t.supportedBy&&(!Object.values(source.payload.archiveSupport[t.supportedBy]??{}).some(x=>x>0)||sourceObjects.length<2))continue;
  for(const [locale,copy] of Object.entries(t.locales)){
   const [slug,,,owner]=copy,profile=cms.profiles[locale];
   const p=owner??`/${locale}/guides/${slug}.html`,cta=t.commerce[locale]??t.commerce.default;
   if(!safe.test(p)||Boolean(owner)!==occupied.has(p)||!occupied.has(profile.shipping)||!occupied.has(cta))throw Error("Unverified locale path or CTA: "+p);
   const itemSource=t.sources?t.sources.map(x=>({sourcePath:x,label:(x.includes("-brown-")?"Cousances Doufeu, bruin geëmailleerd":"Le Creuset/Cousances Doufeu"),id:x,photos:[]})):sourceObjects;
   const items=itemSource.map((o)=>{
    if(!occupied.has(o.sourcePath)||o.state==="archive"||o.sourcePath.includes("/archive/"))throw Error("Locale source commerce state not supported");
    const variants=source.local_variants?.[o.photos[0]?.path]??source.local_variants?.[BASE+o.photos[0]?.path]??[];
    const chosen=variants.find(x=>/^(?:[a-z0-9-]+\/)+[a-z0-9-]+\.(webp|jpg)$/.test(x.path)&&Number.isSafeInteger(x.width));
    const original=source.policy.assets[o.photos[0]?.path];
    const image=chosen&&original?.rights==="cleared"&&original.ownerId===o.id&&original.width>0&&original.height>0?{...chosen,height:Math.round(chosen.width*original.height/original.width)}:null;
    const house=o.entityIds?.map(k=>source.payload.entities.find(e=>e.id===k)).find(e=>e?.kind==="house")?.label;
    const stamp=o.entityIds?.includes("guy-degrenne")&&o.observations?.some(x=>x.sourcePath===o.sourcePath&&x.value.includes("Guy Degrenne"))?"Guy Degrenne":null;
    const route=chooseSource(o.sourcePath,locale,occupied);
    const state=stockReader?.(o,source.policy,{locale:lang(route),fallbackLocale:lang(o.sourcePath),now});
    return {source:route,state:state?.href===BASE+route?state.state:"unknown",label:house??o.label,house,stamp,image};
   });
   const page={path:p,locale,mode:owner?"reuse":"new",intentId:`localized:${topic}:${locale}`,family:"localized-archive"};
   jobs.push({page,profile,copy,topic,items,cta,result:{previewAccepted:true,releaseAllowed:false,sitemapWriteAllowed:false}});
  }
 }
 if(new Set(jobs.map(x=>x.page.path)).size!==jobs.length)throw Error("Localized route collision");
 return jobs;
}
function compile(engine,source,stockReader,now=0){
 const jobs=plan(source,stockReader,now), lookup=new Map(jobs.map(j=>[j.page.intentId,j]));
 const reuse=new Set(jobs.filter(j=>j.page.mode==="reuse").map(j=>j.page.path));
 const output=engine.build({version:"CC-PSEO/1",mode:"private-preview-input",specimens:[]},{...engine.defaults,
  occupied:source.occupied.filter(x=>!reuse.has(x)),extensions:[()=>jobs],renderers:{"localized-archive":({page})=>render(lookup.get(page.intentId),jobs)}});
 output.manifest.localized=jobs.map(j=>({route:j.page.path,topic:j.topic,mode:j.page.mode,countries:j.profile.countries,sourceLocale:j.page.locale==="nl"?"en":"fr",
  alternatives:jobs.filter(k=>j.topic===k.topic).map(k=>({locale:k.page.locale,path:k.page.path})),emitLiveAlternates:false,publication:"private-only"}));
 return output;
}
if(require.main===module){
 const [enginePath,input,assets,mediaPath=path.join(__dirname,"../archive-preview/archive-media.cjs")]=process.argv.slice(2);
 if(!assets)throw Error("usage: node localize.cjs ENGINE CHECKPOINT ASSETS");
 const engine=require(path.resolve(enginePath));const output=compile(engine,JSON.parse(fs.readFileSync(input,"utf8")),require(path.resolve(mediaPath)).getDestination,Date.now());const dir=engine.writePreview(output);
 fs.cpSync(assets,path.join(dir,"assets"),{recursive:true,errorOnExist:true});
 fs.writeFileSync(path.join(dir,"index.html"),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name=viewport content="width=device-width,initial-scale=1"><title>Cook &amp; Collect — Localized previews</title><style>${layout}</style><h1>Private localization previews</h1><ul>${output.manifest.localized.map(j=>`<li><a href="pages${j.route}">${esc(j.route)}</a> · ${j.mode}</li>`).join("")}</ul></html>`);
 console.log(dir);
}
module.exports={plan,compile};
