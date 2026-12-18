"use strict";
const BASE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const json=s=>JSON.stringify(s).replace(/[<>&]/g,x=>"\\u"+x.charCodeAt(0).toString(16).padStart(4,"0"));
const language={
 fr:{guide:"Guides",sources:"Pièces et fiches de référence",alternate:"Autres langues",shop:"Voir la collection",catalogue:"Guides français",home:"Accueil",privacy:"Confidentialité"},
 en:{guide:"Guides",sources:"Source items",alternate:"Other languages",shop:"View collection",catalogue:"English guides",home:"Home",privacy:"Privacy"},
 nl:{guide:"Gidsen",sources:"Voorbeelden (EN)",alternate:"Andere talen",shop:"Bekijk de collectie",catalogue:"Engelse gidsen",home:"Start",privacy:"Privacy"},
 de:{guide:"Ratgeber",sources:"Dokumentierte Beispiele",alternate:"Weitere Sprachen",shop:"Kollektion ansehen (EN)",catalogue:"Ratgeber auf Englisch",home:"Startseite",privacy:"Datenschutz (EN)"},
 it:{guide:"Guide",sources:"Esemplari e schede di riferimento",alternate:"Altre lingue",shop:"Vedi la collezione (EN)",catalogue:"Guide in inglese",home:"Home",privacy:"Privacy (EN)"},
 es:{guide:"Guías",sources:"Piezas y fichas de referencia",alternate:"Otros idiomas",shop:"Ver colección (EN)",catalogue:"Guías en inglés",home:"Inicio",privacy:"Privacidad (EN)"},
 pt:{guide:"Guias",sources:"Peças e fichas de referência",alternate:"Outros idiomas",shop:"Ver coleção (EN)",catalogue:"Guias em inglês",home:"Início",privacy:"Privacidade (EN)"}
};
const states={fr:["Fiche d’archive, pas à vendre","Disponibilité à vérifier"],en:["Archive reference, not for sale","Check availability"],nl:["Archiefstuk, niet te koop","Controleer beschikbaarheid"],de:["Archivstück, nicht im Verkauf","Verfügbarkeit prüfen"],it:["Scheda d’archivio, non in vendita","Verifica la disponibilità"],es:["Ficha de archivo, no está a la venta","Consulta disponibilidad"],pt:["Ficha de arquivo, não está à venda","Confirma a disponibilidade"]};
const special={
 fr:{"sold":"Vendu","reserved":"Réservé","not-for-sale":"Pas en vente directe"},
 en:{"sold":"Sold","reserved":"Reserved","not-for-sale":"Not for direct sale"},
 nl:{"sold":"Verkocht","reserved":"Gereserveerd","not-for-sale":"Niet rechtstreeks te koop"},
 de:{"sold":"Verkauft","reserved":"Reserviert","not-for-sale":"Nicht direkt erhältlich"},
 it:{"sold":"Venduto","reserved":"Riservato","not-for-sale":"Non in vendita diretta"},
 es:{"sold":"Vendido","reserved":"Reservado","not-for-sale":"No está a la venta directa"},
 pt:{"sold":"Vendido","reserved":"Reservado","not-for-sale":"Não está à venda direta"}
};
const link=(r,locale)=>'<a href="'+esc(r.path)+'"'+(r.path.includes('/archive/')?' data-cc-stock="archive"':r.path.includes('/collection/')?' data-cc-stock="'+esc(r.stock||"unconfirmed")+'"':'')+'>'+esc(r.label)+'</a>'+(r.path.includes('/archive/')?' <small>'+esc(states[locale][0])+'</small>':r.path.includes('/collection/')?' <small>'+esc(special[locale][r.stock]??states[locale][1])+'</small>':'');
function body(row){
 const t=language[row.locale];
 const sourceRefs=Array.from(new Map((row.evidence??[]).filter(e=>e.reviewed&&e.kind!=="first-party"&&/^https:\/\//.test(e.source)).map(e=>[e.source,e])).values());
 const citations=sourceRefs.map(e=>{const u=new URL(e.source);if(u.username||u.password||u.protocol!=="https:")return "";
  return '<li><a href="'+esc(u.href)+'">'+esc(e.label||u.hostname)+'</a></li>';
 }).join("");
 const li=row.links.map(r=>'<li>'+link(r,row.locale)+'</li>').join('')+citations;
 const blocks=row.sections.map((s,i)=>'<section class="guide-section" aria-labelledby="'+row.intentId+'-part-'+i+'"><h'+(row.mode==="module"?"3":"2")+' id="'+row.intentId+'-part-'+i+'">'+esc(s.title)+'</h'+(row.mode==="module"?"3":"2")+'><p>'+esc(s.body)+'</p>'+figures(s,row.mode)+'</section>').join('');
 if(!li)return blocks;
 const refs='<p>'+esc(t.sources)+'</p><ul>'+li+'</ul>';
 return blocks+(row.mode==="new"?'<section class="guide-references" aria-label="'+esc(t.sources)+'">'+refs+'</section>':refs);
}
function figures(s,mode){
 if(mode!=="new"||!s.figures?.length)return "";
 return '<div class="guide-figure-pair">'+s.figures.map(f=>'<figure class="guide-figure guide-figure-full">'+
  '<img src="'+esc(f.path)+'" width="'+f.width+'" height="'+f.height+'" loading="lazy" decoding="async" alt="'+esc(f.caption)+'">'+
  '<figcaption>'+esc(f.caption)+'</figcaption></figure>').join('')+'</div>';
}
function standalone(row,alts,opts){
 const {locale}=row, t=language[locale],native=locale==="fr"?"fr":"en";
 const guide="/"+native+"/guides/",home="/"+native+"/";
 const nav=opts.nativeNav?.[locale]??'<nav><div class="nav-inner"><a href="'+home+'" class="logo">Cook &amp; Collect</a><ul class="nav-links"><li><a href="'+home+'">'+esc(t.shop)+'</a></li><li><a href="'+guide+'">'+esc(t.catalogue)+'</a></li></ul></div></nav>';
 const canonical=BASE+row.route;
 const crumbs=[{'@type':'ListItem',position:1,name:t.home,item:BASE+home},{'@type':'ListItem',position:2,name:t.catalogue,item:BASE+guide},{'@type':'ListItem',position:3,name:row.title,item:canonical}];
 const related=alts.filter(x=>x.route!==row.route);
 const heads=related.length?alts.map(x=>'<link rel="alternate" hreflang="'+x.locale+'" href="'+BASE+x.route+'">').join(''):'';
 const also=related.length?'<aside><h2>'+esc(t.alternate)+'</h2><ul>'+related.map(x=>'<li><a href="'+x.route+'" lang="'+x.locale+'" hreflang="'+x.locale+'">'+esc(x.title)+'</a></li>').join('')+'</ul></aside>':'';
 const html='<!doctype html><html lang="'+locale+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<meta name="description" content="'+esc(row.description)+'"><title>'+esc(row.title)+' | Cook &amp; Collect</title>'+
 (opts.index?'':'<meta name="robots" content="noindex,nofollow">')+'<meta name="cc-archive-guide" content="'+row.intentId+'">'+
 '<link rel="canonical" href="'+canonical+'">'+heads+'<link rel="stylesheet" href="/css/style.css"><link rel="icon" href="/favicon.svg">'+
 '<script type="application/ld+json">'+json({'@context':'https://schema.org','@graph':[{'@type':'WebPage',url:canonical,name:row.title,inLanguage:locale,description:row.description},{'@type':'BreadcrumbList',itemListElement:crumbs}]})+'</script></head><body data-page="guide" class="guide-page">'+
 nav+'<main><article class="guide"><header class="guide-header"><nav class="guide-breadcrumb" aria-label="'+esc(t.guide)+'"><ol><li><a href="'+guide+'">'+esc(t.catalogue)+'</a></li><li aria-current="page">'+esc(row.title)+'</li></ol></nav>'+
 '<h1 class="guide-title">'+esc(row.title)+'</h1><p class="guide-subtitle">'+esc(row.description)+'</p></header>'+body(row)+also+(opts.related?.length?'<aside class="guide-references"><ul>'+opts.related.map(x=>'<li>'+link({path:x.route,label:x.title},locale)+'</li>').join('')+'</ul></aside>':'')+
 '<section class="guide-section guide-shop guide-shop-empty" aria-labelledby="archive-shop-heading"><h2 id="archive-shop-heading">'+esc(t.shop)+'</h2><p class="guide-shop-links"><a href="'+home+'" hreflang="'+native+'">'+esc(t.shop)+'</a></p></section></article></main>'+
 '<footer><p>Cook &amp; Collect · <a href="/'+native+'/privacy.html">'+esc(t.privacy)+'</a></p></footer></body></html>\n';
 // Standalone PSEO previews can use the same regular-catalogue placement.
 // Existing public renderer is unchanged; this option is never used in armed mode.
 if(opts.index||!opts.commercePreview)return html;
 const {family,model,approvedRoutes,manifest,snapshot,now,visitSeed}=opts.commercePreview;
 return require("../../commerce/shared-placement-preview.cjs").compose({html,
  page:{route:row.route,kind:"programmatic",family,model},approvedRoutes,manifest,snapshot,now,visitSeed}).html??html;
}
function insert(html,row,childLinks=[]){
 const lead='<p>'+esc(row.description)+'</p>';
 const c=childLinks.length?'<ul>'+childLinks.map(x=>'<li>'+link({label:x.title,path:x.route},row.locale)+'</li>').join('')+'</ul>':'';
 const module='<section class="guide-section" id="cc-archive-'+row.intentId+'" aria-labelledby="cc-archive-'+row.intentId+'-title"><h2 id="cc-archive-'+row.intentId+'-title">'+esc(row.title)+'</h2>'+lead+body(row)+c+'</section>';
 const end=/<\/article\s*>\s*<\/main\s*>/i;
 if(!/<\/main\s*>/i.test(html)||html.includes('id="cc-archive-'+row.intentId+'"'))throw Error("Invalid or duplicate guide insertion: "+row.route);
 return end.test(html)?html.replace(end,x=>module+x):html.replace(/<\/main\s*>/i,x=>module+x);
}
function indexLinks(html,rows){
 if(!/<\/main\s*>/i.test(html)||html.includes('id="cc-archive-index"'))throw Error('Missing or duplicated discovery insertion');
 return html.replace(/<\/main\s*>/i,x=>'<ul class="guide-index-intro" id="cc-archive-index">'+rows.map(r=>'<li><a href="'+r.route+'" hreflang="'+r.locale+'" lang="'+r.locale+'">'+esc(r.title)+'</a></li>').join('')+'</ul>'+x);
}
module.exports={BASE,esc,insert,standalone,indexLinks};
