"use strict";
const fs=require("node:fs"),path=require("node:path");
const h=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SAFE=/^[a-z0-9]+(?:-[a-z0-9]+)*-?$/;
const EXT=/\.(?:png|webp|jpe?g)$/i;
const copy={fr:{archive:"Archive",available:"Disponible",reserved:"Réservée",sold:"Vendue",off:"Hors vente",unknown:"Voir la fiche"},
 en:{archive:"Archive",available:"Available",reserved:"Reserved",sold:"Sold",off:"Not for sale",unknown:"View details"}};
const rank={available:5,reserved:4,sold:3,off:2,unknown:1,archive:0};
// Collection status and archive classification are independent. Never move a piece to the archive.
function stock(item){
 if(item.sold===true)return "sold";
 if(item.directSale===false)return "off";
 if(item.reserved===true)return "reserved";
 return item.sold===false&&item.directSale===true?"available":"unknown";
}
function safeImage(src,prefix){
 return typeof src==="string"&&src.startsWith(prefix)&&!src.includes("..")&&/^[a-z0-9_./-]+$/i.test(src)&&EXT.test(src);
}
function getRows(root,entries,locale,{manifest, archives}={}){
 if(!Object.hasOwn(copy,locale))throw Error("Unsupported card locale");
 if(!manifest)manifest=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
 const items=new Map(manifest.items.map(x=>[x.id,x])), out=[], seen=new Set();
 for(const e of entries){
   if(!SAFE.test(e.id)||!["item","archive"].includes(e.kind)||!e.title)throw Error("Invalid piece card data");
   const key=e.kind+":"+e.id;
   if(seen.has(key))continue;
   seen.add(key);
   if(e.kind==="item"){
     const item=items.get(e.id);
     // A hidden/deleted listing is absent from the generated manifest; no dead link.
     if(!item)continue;
     const cover=item.cover;
     const image=safeImage(cover,"items/"+e.id+"/")||safeImage(cover,"selection/"+e.id+"/")?"../../"+cover:null;
     out.push({...e,image,status:stock(item),href:"../collection/"+e.id+".html"});
   } else {
     const file=path.join(root,"archive",e.id,"info.json");
     const item=archives?archives[e.id]:fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):null;
     if(!item||item.slug!==e.id)continue;
     // Archive records already linked to a shop item don't generate their own route.
     if(item.shop_item&&items.has(item.shop_item))continue;
     const photo=item.photos?.[0], candidate=photo?.small?.key??photo?.key;
     const image=safeImage(candidate,"archive/"+e.id+"/")?"https://images.cookandcollect.eu/"+candidate:null;
     out.push({...e,image,status:"archive",href:"../archive/"+e.id+".html"});
   }
 }
 return out.sort((a,b)=>rank[b.status]-rank[a.status]);
}
function render(rows,locale){
 if(!Object.hasOwn(copy,locale))throw Error("Unsupported card locale");
 return rows.map(r=>{
   if(!Object.hasOwn(copy[locale],r.status)||!/^\.\.\/(?:archive|collection)\/[a-z0-9-]+\.html$/.test(r.href)||
      (r.status==="archive")!==r.href.startsWith("../archive/"))throw Error("Invalid card route/status");
   return '<a class="item-card guide-piece-card" href="'+h(r.href)+'"><div class="image-wrapper">'+
    (r.image?'<img src="'+h(r.image)+'" alt="" width="400" height="300" loading="lazy" decoding="async">':'')+
    '<span class="guide-piece-status" data-status="'+r.status+'">'+copy[locale][r.status]+
    '</span></div><div class="card-body"><h3 class="card-title">'+h(r.title)+'</h3>'+
    (r.detail?'<p>'+h(r.detail)+'</p>':'')+'</div></a>';
 }).join("\n");
}
function mode(){
 const m=process.env.CC_PSEO_MIXED_CARDS_MODE??"release";
 if(!["preview","release","off"].includes(m))throw Error("Invalid mixed cards mode");
 return m;
}
function mount(doc,rows,locale,{preview=false}={}){
 const pos='<section class="guide-section guide-shop"><h2>Dans la collection</h2>';
 if(locale!=="fr"||doc.split(pos).length!==2||doc.split("</head>").length!==2||doc.includes("data-mixed-piece-cards"))
  throw Error("Unexpected card pilot slot");
 const s=render(rows,locale);
 // Keep evidence photography/measurements; the single interactive card owns the specimen link.
 let ready=doc;
 if(s){
   for(const r of rows.filter(row=>row.href.startsWith("../collection/"))){
     const link='<p><a href="'+h(r.href)+'">Voir la fiche de la pièce photographiée</a></p>';
     if(ready.split(link).length>2)throw Error("Repeated specimen link");
     ready=ready.replace(link,"");
   }
   ready=ready.replace(pos,()=>'<section class="guide-section guide-shop"><h2>Voir les pièces</h2><div class="items-grid guide-shop-grid" data-mixed-piece-cards>'+s+'</div>');
 }
 const robots=preview?'  <meta name="robots" content="noindex,nofollow">\n':"";
 const style=s?'  <style>.guide-piece-status{position:absolute;z-index:1;right:.55rem;top:.55rem;padding:.2rem .55rem;border-radius:.35rem;font-size:.81rem;font-weight:650;background:#322721;color:#fff}.guide-piece-status[data-status=available]{background:#21543c}</style>\n':"";
 return ready.replace("</head>",robots+style+"</head>");
}
module.exports={stock,getRows,render,mount,mode};
