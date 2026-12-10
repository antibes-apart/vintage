"use strict";

// No network, filesystem, public stock assumptions, or rights inference at render time.
// Construct policy from an independently checked first-party route and media inventory.
const SITE = "https://cookandcollect.eu";
const CDN = "https://images.cookandcollect.eu";
const TTL_MS = 15 * 60 * 1000;
const SLUG = "[a-z0-9][a-z0-9-]{0,180}";
const ROUTE = new RegExp("^/(en|fr|nl|de|it|es|pt)/(archive|collection)/(" + SLUG + ")\\.html$");
const CATALOGUE_MEDIA = new RegExp("^/(items|selection)/" + SLUG + "/(?:[0-9]{1,3}|cover)(?:-[0-9]{2,4})?\\.(?:jpg|jpeg|webp|avif)$");
const ARCHIVE_MEDIA = new RegExp("^/archive/" + SLUG + "/[0-9]{1,3}-[a-f0-9]{8,64}-[0-9]{2,4}\\.(?:jpg|jpeg|webp|avif)$");
const SHA = /^[a-f0-9]{64}$/;
const PURPOSES = ["overview", "mark", "size", "profile", "detail", "colour"];
const STATES = ["available", "reserved", "sold", "unknown", "archive"];
const labels = {
  en:{available:"Available",reserved:"Reserved",sold:"Sold",unknown:"Status unconfirmed",archive:"Archived example",stockLink:"View product listing",archiveLink:"View archived object",gallery:"Photographic evidence",cards:"Documented objects",overview:"Overview",mark:"Mark detail",size:"Measurement detail",profile:"Shape profile",detail:"Construction detail",colour:"Colour detail"},
  fr:{available:"Disponible",reserved:"Réservée",sold:"Vendue",unknown:"Disponibilité non confirmée",archive:"Archive",stockLink:"Voir la fiche produit",archiveLink:"Voir la fiche d’archive",gallery:"Photos de référence",cards:"Objets documentés",overview:"Vue d’ensemble",mark:"Détail du marquage",size:"Détail des mesures",profile:"Profil de la pièce",detail:"Détail de fabrication",colour:"Détail de la couleur"}
};
const order = (a,b) => a === b ? 0 : a < b ? -1 : 1;
const own = (map,k) => map && Object.hasOwn(map,k) ? map[k] : undefined;
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clean = s => typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]+/g," ").trim().replace(/\s+/g," ").slice(0,200) : "";
const token = s => typeof s === "string" && s.length <= 180 && /^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(s);
const translated = opts => labels[opts.locale] || labels.en;
const limit = (candidate, fallback, max) => Number.isInteger(candidate) && candidate >= 0 ? Math.min(candidate,max) : fallback;

function siteRoute(value){
  if(typeof value !== "string") return null;
  let p = value;
  if(p.startsWith(SITE+"/")) p=p.slice(SITE.length);
  const m=ROUTE.exec(p);
  return m && m[3] !== "index" ? {path:p,locale:m[1],section:m[2],slug:m[3]} : null;
}
function mediaURL(value){
  if(typeof value !== "string") return null;
  const rel = value.startsWith(SITE+"/") ? value.slice(SITE.length) : value;
  if(CATALOGUE_MEDIA.test(rel)) return SITE+rel;
  if(value.startsWith(CDN+"/") && ARCHIVE_MEDIA.test(value.slice(CDN.length))) return value;
  return null;
}
function stockState(rec,row,opts){
  if(!rec || rec.verifiedStock!==true || !Number.isFinite(opts.now) || typeof rec.checkedAt!=="string" ||
     !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(rec.checkedAt)) return "unknown";
  const at=Date.parse(rec.checkedAt);
  if(!Number.isFinite(at)||opts.now<at||opts.now-at>TTL_MS) return "unknown";
  const normalized=rec.checkedAt.includes(".")?rec.checkedAt:rec.checkedAt.replace("Z",".000Z");
  if(new Date(at).toISOString()!==normalized || row.state!==rec.state) return "unknown";
  if(rec.state==="available") return rec.reservationState==="none" && rec.purchasable===true ? "available" : "unknown";
  if(rec.state==="reserved" || rec.state==="sold") return rec.purchasable===false ? rec.state : "unknown";
  return "unknown";
}
function getDestination(row, policy={}, opts={}){
  const route=siteRoute(row?.sourcePath);
  const locale=opts.locale||"en";
  const fallback=opts.fallbackLocale;
  let dest=route;
  if(route && route.locale!==locale){
    const same=siteRoute("/"+locale+"/"+route.section+"/"+route.slug+".html");
    const alt=same && own(policy.routes,same.path);
    dest=alt?.ownerId===row.id?same:route.locale===fallback?route:null;
  }
  const rec=dest && own(policy.routes,dest.path);
  const archive=row?.state==="archive" || route?.section==="archive";
  if(!rec || !token(row?.id) || rec.ownerId!==row.id || rec.verified===false)
    return {href:null,state:archive?"archive":"unknown"};
  if(archive){
    return {href:dest.section==="archive" && rec.kind==="archive"?SITE+dest.path:null,state:"archive"};
  }
  if(dest.section!=="collection" || rec.kind!=="product") return {href:null,state:"unknown"};
  return {href:SITE+dest.path,state:stockState(rec,row,opts)};
}
function availablePhoto(row, candidate, policy, opts){
  if(!candidate || !token(row.id)) return null;
  const url=mediaURL(candidate.path);
  if(!url) return null;
  const rel=url.startsWith(SITE+"/")?url.slice(SITE.length):url;
  const entry = own(policy.assets,rel)||own(policy.assets,url);
  if(!entry || entry.rights!=="cleared" || entry.ownerId!==row.id || entry.verified===false) return null;
  if(!PURPOSES.includes(candidate.purpose)) return null;
  if(Array.isArray(entry.purposes) && !entry.purposes.includes(candidate.purpose)) return null;
  const dimensions = Number.isInteger(entry.width) && Number.isInteger(entry.height) && entry.width>0 && entry.height>0 && entry.width<=12000 && entry.height<=12000 ? {width:entry.width,height:entry.height} : {};
  const siblings = new Map();
  const baseFolder = url.slice(0,url.lastIndexOf("/"));
  for(const v of Array.isArray(entry.variants)?entry.variants:[]){
    const u = mediaURL(v?.path);
    if(!u||v.verified!==true||!SHA.test(v.sha256??"")||u===url||u.slice(0,u.lastIndexOf("/"))!==baseFolder||
       !dimensions.width||!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width<=0||
       v.width>=dimensions.width||v.height<=0||Math.abs(v.height-dimensions.height*v.width/dimensions.width)>1) continue;
    if(!siblings.has(v.width)||order(u,siblings.get(v.width))<0) siblings.set(v.width,u);
  }
  const srcset = [...siblings].sort((a,b)=>a[0]-b[0]);
  if(srcset.length)srcset.push([dimensions.width,url]);
  const lang = translated(opts);
  const alt = clean(candidate.alt) || clean(row.label)+" — "+lang[candidate.purpose];
  return {rowId:row.id,purpose:candidate.purpose,url,...dimensions,srcset,alt};
}
function orderedRows(rows){
  const repeated = new Set(), found = new Map();
  for(const row of Array.isArray(rows)?rows:[]){
    if(!row||!token(row.id)||!clean(row.label)) continue;
    if(found.has(row.id)) repeated.add(row.id);
    else found.set(row.id,row);
  }
  // Conflicting records are not a safe place to select media or make stock claims.
  return [...found.values()].filter(r=>!repeated.has(r.id)).sort((a,b)=>order(a.id,b.id));
}
function photosFor(row, policy, opts){
  const purpose=PURPOSES.includes(opts.purpose)?opts.purpose:"overview";
  const list=(Array.isArray(row.photos)?row.photos:[]).map(p=>availablePhoto(row,p,policy,opts)).filter(Boolean);
  return list.sort((a,b)=> (a.purpose!==purpose)-(b.purpose!==purpose) ||
    PURPOSES.indexOf(a.purpose)-PURPOSES.indexOf(b.purpose) || order(a.url,b.url) || order(a.alt,b.alt));
}
function selectPhotos(rows,policy={},opts={}){
  const groups=orderedRows(rows).map(r=>photosFor(r,policy,opts));
  const result=[], used=new Set();
  const max=limit(opts.limit,6,24);
  // Prioritize relevant evidence globally, then diversify across documented objects.
  const purpose=PURPOSES.includes(opts.purpose)?opts.purpose:"overview";
  const rounds=phase=> {
    const subset=groups.map(g=>g.filter(x=>(x.purpose===purpose)===phase));
    const maxLength=Math.max(0,...subset.map(x=>x.length));
    for(let i=0;i<maxLength && result.length<max;i++){
      for(const row of subset){
        const p=row[i];
        if(!p||used.has(p.url)||result.length>=max)continue;
        used.add(p.url); result.push(p);
      }
    }
  };
  rounds(true); rounds(false);
  return result;
}
function img(photo,sizes){
  if(!photo) return "";
  const highest=photo.srcset.at(-1)?.[0];
  const fallback=photo.srcset.find(([w])=>w>=480 && w<highest)?.[1]||photo.srcset[0]?.[1]||photo.url;
  const responsive=photo.srcset.length?' srcset="'+esc(photo.srcset.map(([w,u])=>u+" "+w+"w").join(", "))+'" sizes="'+esc(sizes)+'"':"";
  const dim=photo.width?' width="'+photo.width+'" height="'+photo.height+'"':"";
  return '<img src="'+esc(fallback)+'"'+responsive+dim+' alt="'+esc(photo.alt)+'" loading="lazy" decoding="async">';
}
function renderGallery(rows,policy={},opts={}){
  const photo=selectPhotos(rows,policy,opts);
  if(!photo.length) return "";
  return '<section class="pseo-gallery" aria-label="'+esc(translated(opts).gallery)+'">'+photo
    .map(p=>'<figure class="pseo-gallery__item" data-purpose="'+esc(p.purpose)+'">'+img(p,"(max-width: 700px) 96vw, 36vw")+'</figure>').join("")+'</section>';
}
function renderCards(rows,policy={},opts={}){
  const label=translated(opts);
  const rank={available:0,reserved:1,unknown:2,sold:3,archive:4};
  const cards=orderedRows(rows).map(row=>({row,...getDestination(row,policy,opts)})).sort((a,b)=>rank[a.state]-rank[b.state]||order(a.row.id,b.row.id)).slice(0,limit(opts.limit,12,24));
  if(!cards.length) return "";
  return '<section class="pseo-object-cards" aria-label="'+esc(label.cards)+'">'+cards.map(({row,state,href})=>{
    if(!STATES.includes(state)) throw Error("Unexpected card state");
    const cover=photosFor(row,policy,{...opts,purpose:"overview"})[0];
    const visibleLink = href ? '<p><a href="'+esc(href)+'">'+esc(state==="archive"?label.archiveLink:label.stockLink)+'</a></p>' : "";
    return '<article class="pseo-object-card" data-state="'+state+'"><span class="pseo-object-card__status">'+esc(label[state])+'</span>'+
      img(cover,"(max-width: 700px) 96vw, 24vw")+'<h3>'+esc(clean(row.label))+'</h3>'+visibleLink+'</article>';
  }).join("")+'</section>';
}
module.exports={ renderCards,renderGallery,selectPhotos,getDestination,mediaURL,siteRoute,TTL_MS };
