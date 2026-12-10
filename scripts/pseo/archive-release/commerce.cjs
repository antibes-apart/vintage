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
module.exports={resolver};
