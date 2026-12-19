"use strict";
// The local authoritative listing snapshot is not the live reservation service.
const ROUTE=/^\/(fr|en)\/collection\/([a-z0-9][a-z0-9-]*)\.html$/;
function resolver(catalog={}){
 const positions={};
 for(const a of [...(catalog.items??[]),...(catalog.selection??[])]){
  if(typeof a.id!=="string")continue;
  const prior=positions[a.id];
  if(a.sold===true||String(a.status).toLowerCase()==="sold"){positions[a.id]="sold";continue;}
  if(prior==="sold")continue;
  if(a.reserved===true||String(a.status).toLowerCase()==="reserved"){positions[a.id]="reserved";continue;}
  if(prior==="reserved")continue;
  if(a.directSale===false||a.hidden===true||a.forSale===false){positions[a.id]="not-for-sale";continue;}
  // Do not announce live stock without a recent reservation-aware source. Preserve factual listing links.
  positions[a.id]=positions[a.id]??"unconfirmed";
 }
 return p=>p.includes("/archive/")?"archive":ROUTE.test(p)?positions[p.match(ROUTE)[2]]??"unconfirmed":null;
}
// Match only the same documented category and explicitly available regular stock.
function archiveAlternatives(object,catalog={},matchesTrustedBrand=()=>false,max=4,matchesEvidence=()=>true){
 if(typeof object?.category!=="string"||object.category==="Other"||!Array.isArray(catalog.items)||
   (catalog.selection!==undefined&&!Array.isArray(catalog.selection)))return [];
 const curated=new Set((catalog.selection??[]).map(x=>x?.id).filter(x=>typeof x==="string"));
 const unique=new Map();
 for(const x of catalog.items){
  if(typeof x?.id!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x.id))continue;
  const r=unique.get(x.id)||{x,blocked:false};
  const status=typeof x.status==='string'?x.status.toLowerCase():x.status;
  const eligible=x.directSale===true&&
   (x.sold===false&&(status===undefined||status==='available')||x.sold===undefined&&status==='available')&&
   (x.curated===undefined||x.curated===false)&&!curated.has(x.id)&&
   (x.reserved===undefined||x.reserved===false)&&
   (x.hidden===undefined||x.hidden===false)&&
   (x.forSale===undefined||x.forSale===true);
  r.blocked=r.blocked||!eligible||r.x.category!==x.category||!matchesEvidence(x);
  unique.set(x.id,r);
 }
 return [...unique.values()].filter(r=>!r.blocked&&r.x.id!==object.shop_item&&r.x.category===object.category)
 .map(({x},i)=>({x,i,s:object.brand!=="other"&&matchesTrustedBrand(x)?1:0}))
 .sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,max).map(a=>a.x);
}
module.exports={resolver,archiveAlternatives};
