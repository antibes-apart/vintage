"use strict";
const path=require("node:path").posix;
const fs=require("node:fs");
const {renderCards,renderGallery}=require("./archive-media.cjs");
const BASE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const json=s=>JSON.stringify(s).replace(/[<>&\u2028\u2029]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
const copy={
 fr:{lab:"Aperçu privé",old:"Module proposé pour une page existante. Il ne remplace pas le guide ou la fiche publiée.",fresh:"Page candidate, non publiée. Les disponibilités sont à vérifier sur les fiches.",facts:"Repères sur les pièces",related:"Voir aussi",source:"Voir la fiche source",noStock:"Cette page reste utile même s’il n’y a aucune pièce actuellement confirmée en stock.",archive:"Pièce d’archive. Elle n’est pas à vendre.",entities:"Repères de classement",group:"Exemples documentés",attribute:"Comparer le même détail sur chaque pièce",identify:"Comparer la forme, puis vérifier les marquages et l’emplacement exact. Un marquage seul ne prouve ni l’âge ni la compatibilité des pièces.",archiveCaption:"Observations associées à cet exemplaire, pas à l’ensemble du modèle.",toIndex:"Tous les aperçus"},
 en:{lab:"Private preview",old:"Proposed module for an existing page. It does not replace the live guide or listing.",fresh:"Unpublished candidate. Check availability on each product listing.",facts:"Object evidence",related:"Related references",source:"View source record",noStock:"This reference remains available even when no object is confirmed in stock.",archive:"Archive example. Not for sale.",entities:"Classification",group:"Documented examples",attribute:"Compare the same detail on each object",identify:"Compare the form first, then inspect the marking and its exact location. A marking alone does not establish age or compatibility.",archiveCaption:"Observations about this specimen, not the whole model.",toIndex:"All previews"},
 nl:{lab:"Privévoorbeeld",old:"Voorgestelde module voor een bestaande pagina.",fresh:"Niet gepubliceerd. Controleer de beschikbaarheid bij de productfiche.",facts:"Kenmerken per stuk",related:"Meer lezen",source:"Bekijk de bron",noStock:"Deze gids blijft beschikbaar zonder bevestigde voorraad.",archive:"Archiefstuk, niet te koop.",entities:"Indeling",group:"Gedocumenteerde stukken",attribute:"Vergelijk hetzelfde kenmerk",identify:"Vergelijk de vorm en de plaats van het merk. Een markering bewijst geen leeftijd of compatibiliteit.",archiveCaption:"Waarnemingen gelden voor dit exemplaar.",toIndex:"Alle voorbeelden"}
};
const css=`*{box-sizing:border-box}body{margin:0;background:#f8f6f0;color:#242b28;font:1rem/1.58 system-ui,sans-serif;overflow-wrap:anywhere}main,nav.bread{width:min(68rem,100%);margin:auto;padding:1rem}a{color:#1b5949}a:focus-visible{outline:3px solid #9c3d0d;outline-offset:3px}h1{font-size:clamp(1.7rem,4vw,2.7rem);line-height:1.13;margin:1.1rem 0 .45rem}h2,h3{line-height:1.3}.preview,.status-note{background:#edf1e9;padding:.85rem 1rem;border-radius:.45rem}.properties,.pseo-gallery,.pseo-object-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:1rem}.properties article,.pseo-object-card, .pseo-gallery figure{background:white;border:1px solid #dfe1da;border-radius:.5rem;padding:1rem;margin:0}.pseo-object-card{position:relative}.pseo-object-card [class*="status"]{font-weight:650;font-size:.88rem}.pseo-gallery img,.pseo-object-card img{display:block;width:100%;height:auto;border-radius:.25rem;object-fit:contain;max-height:21rem}.pseo-gallery img{margin:auto}.term-list{display:flex;flex-wrap:wrap;gap:.45rem;list-style:none;padding-left:0}.term-list li{padding:.25rem .65rem;background:#edf1e9;border-radius:20px}dl{margin:0}dt{font-weight:650;margin-top:.7rem}dd{margin:0}.breadcrumb{display:inline-flex;gap:.55rem;flex-wrap:wrap;padding:0;list-style:none}.breadcrumb li+li:before{content:'›';margin-right:.5rem}.eyebrow{font-size:.86rem;text-transform:uppercase;letter-spacing:.07em;color:#3e5b4e}.source{font-size:.9rem}.archive-note{border-left:3px solid #607c6f;padding-left:.8rem}`+fs.readFileSync(require("node:path").join(__dirname,"archive-media.css"),"utf8");
function site(p){return p.startsWith(BASE+"/")?p:BASE+p;}
const rel=(here,to)=>path.relative(path.dirname("pages"+here), "pages"+to);
const hub=here=>path.relative(path.dirname("pages"+here),"index.html");
function heading(ctx,t,policy,now){
 const has=ctx.objects.some(o=>require("./archive-media.cjs").getDestination(o,policy,{locale:ctx.page.locale,now}).state==="available");
 return `<p class="eyebrow">${esc(t.lab)}</p><h1>${esc(ctx.page.title)}</h1><p>${esc(ctx.page.description)}</p><p class="preview">${esc(ctx.page.mode==="reuse"?t.old:t.fresh)}</p>`+
  (has||ctx.page.kind==="archive-object"?"":`<p class="status-note">${esc(t.noStock)}</p>`);
}
const facts=(objects,t)=>`<section class="evidence"><h2>${esc(t.facts)}</h2><div class="properties">`+objects.map(o=>`<article><h3>${esc(o.label)}</h3><dl>`+
 o.observations.map(v=>`<dt>${esc(v.label)}</dt><dd>${esc(v.value)} <a class="source" href="${esc(site(v.sourcePath))}">${esc(t.source)}</a></dd>`).join("")+`</dl></article>`).join("")+`</div></section>`;
function terms(e,t){return `<section><h2>${esc(t.entities)}</h2><ul class="term-list">`+e.map(x=>`<li>${esc(x.label)}</li>`).join("")+'</ul></section>';}
function entity(ctx,t,opts,p){return terms(ctx.entities,t)+`<h2>${esc(t.group)}</h2>`+renderCards(ctx.objects,p,opts)+facts(ctx.objects,t);}
function attribute(ctx,t,opts,p){return `<h2>${esc(t.attribute)}</h2>`+facts(ctx.objects,t)+renderCards(ctx.objects,p,opts)+terms(ctx.entities,t);}
function identify(ctx,t,opts,p){return `<p>${esc(t.identify)}</p>`+facts(ctx.objects,t)+`<h2>${esc(t.group)}</h2>`+renderCards(ctx.objects,p,opts)+terms(ctx.entities,t);}
function archiveObject(ctx,t,opts,p){
 const o=ctx.objects[0];return `<p class="archive-note">${esc(t.archive)}</p><p>${esc(t.archiveCaption)}</p>`+
 renderGallery([o],p,{...opts,purpose:"mark",limit:3})+facts([o],t)+renderCards([o],{...p,assets:{}},opts);
}
const renderers={entity,attribute,identification:identify,"archive-object":archiveObject};
function localizeMedia(fragment,here,variants){
 return fragment.replace(/<img src="([^"]+)"(?: srcset="[^"]+" sizes="[^"]+")?/g,(tag,src)=>{
  const rs=variants[src];
  if(!Array.isArray(rs)||!rs.length||rs.some(v=>!/^([a-z0-9-]+\/)+[a-z0-9-]+\.(webp|jpg)$/.test(v.path)||!Number.isSafeInteger(v.width)))return tag;
  const file=v=>path.relative(path.dirname("pages"+here),"assets/"+v.path);
  const x=[...rs].sort((a,b)=>a.width-b.width);
  return `<img src="${esc(file(x[0]))}"`+(x.length>1?` srcset="${esc(x.map(v=>file(v)+" "+v.width+"w").join(", "))}" sizes="(max-width: 700px) 90vw, 36vw"`:"");
 });
}
function renderFactory(policy,now=0,variants={}){return ctx=>{
 const {page,metadata,breadcrumbs,structuredData}=ctx;
 const lang=page.locale,t=copy[lang];if(!t||!renderers[page.kind])throw Error("unsupported locale/template");
 const tags=metadata.canonical?`<link rel="canonical" href="${esc(metadata.canonical)}">`:"";
 const section=localizeMedia(renderers[page.kind](ctx,t,{locale:lang,now,purpose:"overview"},policy),page.path,variants);
 const nav=`<nav class="bread" aria-label="Breadcrumb"><ol class="breadcrumb">`+breadcrumbs.map((b,i)=>i===breadcrumbs.length-1?`<li aria-current="page">${esc(b.label)}</li>`:`<li><a href="${esc(site(b.path))}">${esc(b.label)}</a></li>`).join("")+"</ol></nav>";
 const related=ctx.related.length?`<section><h2>${esc(t.related)}</h2><ul>`+ctx.related.map(l=>`<li><a href="${esc(l.kind==="preview"?rel(page.path,l.href):site(l.href))}">${esc(l.label)}</a></li>`).join("")+"</ul></section>":"";
 return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="${esc(metadata.description)}"><title>${esc(metadata.title)}</title>${tags}<script type="application/ld+json">${json(structuredData)}</script><style>${css}</style></head><body>${nav}<main><a href="${esc(hub(page.path))}">${esc(t.toIndex)}</a>${heading(ctx,t,policy,now)}${section}${related}</main></body></html>\n`;
};}
module.exports={renderFactory,css,esc};
