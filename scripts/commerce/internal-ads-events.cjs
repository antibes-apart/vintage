"use strict";
// Preview-only contract. In-memory reducer; no endpoint, storage, network,
// user IDs, form data, address, referrer, prices or timestamps in the output.
const KIND=new Set(["impression","click","dismissal","product_visit","enquiry","offer"]);
const PLACE=new Set(["inline-shape","inline-lid","mobile","desktop"]);
function createPreviewEvents(onEvent=()=>{}){
  const seen=new Set(),clicked=new Set(),visited=new Set();
  return function record(input){
    if(!input||!KIND.has(input.kind)||!PLACE.has(input.placement)||
        !["fr","en"].includes(input.locale)||!["dating-guide"].includes(input.pageFamily))return false;
    const {kind,placement,locale,pageFamily}=input;
    const dismiss=kind==="dismissal";
    if(dismiss&&!["mobile","desktop"].includes(placement))return false;
    const id=input.productId;
    if(!dismiss&&(typeof id!=="string"||!(/^[a-z0-9][a-z0-9-]{0,119}$/).test(id)))return false;
    if(kind==="impression"&&!(Number.isFinite(input.visibleRatio)&&input.visibleRatio>=.5&&
      input.visibleRatio<=1&&Number.isFinite(input.visibleMs)&&input.visibleMs>=1000))return false;
    const journey=`${locale}:${pageFamily}:${placement}:${dismiss?"":id}`;
    if(kind==="product_visit"&&!clicked.has(journey))return false;
    if(["enquiry","offer"].includes(kind)&&(!visited.has(journey)||input.confirmed!==true))return false;
    const key=`${kind}:${journey}`;
    if(seen.has(key))return false;
    seen.add(key);
    if(kind==="click")clicked.add(journey);
    if(kind==="product_visit")visited.add(journey);
    onEvent(Object.freeze({kind,placement,locale,pageFamily,...(dismiss?{}:{productId:id})}));
    return true;
  };
}
module.exports={createPreviewEvents};
