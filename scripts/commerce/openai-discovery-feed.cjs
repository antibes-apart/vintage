"use strict";

// OpenAI Stable discovery format only. Pure format/readiness functions.
// No request handlers, upload, file publication, credentials or side effects.
const {createHash}=require("node:crypto");
const SITE="https://cookandcollect.eu";
const ID=/^[a-z0-9][a-z0-9-]{0,119}$/;
const COUNTRY=/^[A-Z]{2}$/;
const MEDIA=/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:png|jpe?g|webp|avif)$/i;
const MAX_AGE_MS=5*60*1000;
const COLUMNS=[
  "item_id","title","description","url","brand","seller_name","image_url","availability","price",
  "target_countries","store_country","condition","seller_url","additional_image_urls",
  "is_eligible_search","is_ads_eligible","is_eligible_checkout"
];
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const text=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.trim().length<=max&&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(x) ? x.trim().replace(/\r\n?/g,"\n"):null;
const bytesHash=b=>createHash("sha256").update(b).digest("hex");
function eur(s){
 if(typeof s!=="string")return null;
 const m=s.trim().match(/^(?:€\s*(\d{1,8})(?:[.,](\d{1,2}))?|(\d{1,8})(?:[.,](\d{1,2}))?\s*€)$/);
 if(!m)return null;
 const major=Number(m[1]??m[3]), minor=(m[2]??m[4]??"").padEnd(2,"0");
 return major||Number(minor) ? major+"."+minor+" EUR" : null;
}
function market(config){
 // A portal-confirmed profile is needed for FR/EUR. No standard US fallback.
 return object(config)&&config.profile==="merchant-confirmed"&&config.storeCountry==="FR"&&
   config.currency==="EUR"&&["fr","en"].includes(config.locale)&&
   Array.isArray(config.approvedTargets)&&config.approvedTargets.length&&
   config.approvedTargets.every(c=>typeof c==="string"&&COUNTRY.test(c))&&
   new Set(config.approvedTargets).size===config.approvedTargets.length;
}
function estate(entry, curatedLane, now, digest, snapshot){
 if(entry.sold===true||entry.status==="Sold"||curatedLane?.status==="Sold")return "out_of_stock";
 if(entry.reserved===true||entry.status==="Reserved"||curatedLane?.status==="Reserved")return "out_of_stock";
 if(entry.sold!==false||entry.directSale!==true||entry.hidden===true||
    (entry.status!==undefined&&entry.status!=="Available")||
    (curatedLane&&(curatedLane.status!=="Available"||curatedLane.forSale!==true)))return "unknown";
 if(!object(snapshot)||snapshot.source!=="authoritative-catalogue-lifecycle"||
    snapshot.catalogueSha256!==digest||!Number.isSafeInteger(snapshot.checkedAt)||
    snapshot.checkedAt>now||now-snapshot.checkedAt>MAX_AGE_MS||
    !object(snapshot.byId)||!Object.hasOwn(snapshot.byId,entry.id))return "unknown";
 const state=snapshot.byId[entry.id];
 if(state==="sold"||state==="reserved"||state==="withdrawn")return "out_of_stock";
 return state==="available"?"in_stock":"unknown";
}
function mapDiscovery(manifestBytes,{config={},facts={},snapshot=null,now=Date.now()}={}){
 if(!Buffer.isBuffer(manifestBytes))throw Error("Read the exact generated public catalogue bytes");
 const parsed=JSON.parse(manifestBytes.toString("utf8"));
 if(!object(parsed)||!Array.isArray(parsed.items)||!Array.isArray(parsed.selection)||!Number.isSafeInteger(now))throw Error("Invalid catalogue envelope");
 const digest=bytesHash(manifestBytes), allow=market(config);
 const counts={regular:0,curated:0,eligible:0}, omitted=Object.create(null), rows=[];
 const deny=key=>{omitted[key]=(omitted[key]??0)+1;};
 const selection=new Map();
 for(const x of parsed.selection){
   if(!object(x)||!ID.test(x.id??"")||typeof x.id!=="string"||selection.has(x.id))throw Error("Invalid or duplicate curated catalogue ID");
   selection.set(x.id,x);
 }
 const unique=new Set();
 for(const x of parsed.items){
   if(!object(x)||!ID.test(x.id??"")||typeof x.id!=="string"||unique.has(x.id))throw Error("Invalid or duplicate public product ID");
   unique.add(x.id);
   const curated=x.curated===true, lane=selection.get(x.id);
   counts[curated?"curated":"regular"]++;
   if(curated!==!!lane){deny("lane_mismatch");continue;}
   const availability=estate(x,lane,now,digest,snapshot);
   if(availability!=="in_stock"){deny(availability);continue;}
   const f=object(facts)&&Object.hasOwn(facts,x.id)?facts[x.id]:null;
   const brand=f?.source==="reviewed-public-product-facts"?text(f.brand,120):null;
   if(!brand||/^(?:unknown|unbranded|n\/a|null|generic)$/i.test(brand)||
      !["used","new","refurbished"].includes(f.condition)){deny("unverified_brand_or_condition");continue;}
   // Do not export prose, stock, price or photos from the evidence metadata.
   const copy=config.locale==="fr"?x.fr:(x.language==="fr"?null:x);
   const title=text(copy?.title,150),description=text(copy?.description,5000),price=eur(x.price);
   if(!title||!description||!price){deny("unverified_price_or_localized_copy");continue;}
   const prefix=(curated?"selection":"items")+"/"+x.id+"/";
   const image=s=>typeof s==="string"&&s.startsWith(prefix)&&MEDIA.test(s.slice(prefix.length));
   if(!image(x.cover)||!Array.isArray(x.images)||!x.images.includes(x.cover)||!x.images.every(image)){deny("invalid_photo_source");continue;}
   if(!allow||!Array.isArray(f.targetCountries)||f.targetCountries.some(c=>typeof c!=="string"||!COUNTRY.test(c))){
     deny("unconfirmed_market");continue;
   }
   const countries=[...new Set(f.targetCountries)].filter(c=>config.approvedTargets.includes(c)).sort();
   if(!countries.length){deny("unconfirmed_delivery");continue;}
   rows.push({item_id:x.id,title,description,url:SITE+"/"+config.locale+"/collection/"+x.id+".html",
     brand,seller_name:"Cook & Collect",image_url:SITE+"/"+x.cover,availability,price,
     target_countries:countries,store_country:"FR",condition:f.condition,seller_url:SITE+"/",
     additional_image_urls:[...new Set(x.images)].filter(s=>s!==x.cover).map(s=>SITE+"/"+s),
     is_eligible_search:true,is_ads_eligible:false,is_eligible_checkout:false});
 }
 rows.sort((a,b)=>a.item_id<b.item_id?-1:a.item_id>b.item_id?1:0);
 counts.eligible=rows.length;
 return {rows,diagnostics:{catalogueSha256:digest,marketProfileConfirmed:!!allow,counts,omitted,
   blocked:!allow||!rows.length}};
}
function serialize(rows,format){
 if(!rows.length)throw Error("No eligible rows; verify gates or removal behavior before exposing any snapshot");
 if(format==="jsonl")return rows.map(r=>JSON.stringify(r)).join("\n")+"\n";
 if(format!=="csv")throw Error("Unsupported discovery format");
 const cell=x=>'"'+(Array.isArray(x)?x.join(","):String(x??"")).replace(/"/g,'""')+'"';
 return [COLUMNS.join(","),...rows.map(r=>COLUMNS.map(k=>cell(r[k])).join(","))].join("\r\n")+"\r\n";
}
module.exports={COLUMNS,MAX_AGE_MS,SITE,bytesHash,eur,mapDiscovery,serialize};
