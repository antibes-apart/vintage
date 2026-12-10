"use strict";

// Step 62: policy for a candidate as supplied, NOT permission to publish.
// Reviewed evidence is deliberately distinct from images, offers and route ownership.
const EVIDENCE_KINDS=new Set(["first-party","archive-reviewed","institutional","manufacturer","external-reliable"]);
const MODES=new Set(["new","module"]);
function reference(source){
 if(typeof source!=="string"||source.length>1024||source.trim()!==source||!source||
   /[\u0000-\u0020\u007f<>]/.test(source))return false;
 if(/^https:\/\//.test(source)){
  try{
   const u=new URL(source);
   return u.protocol==="https:"&&!!u.hostname&&!u.username&&!u.password;
  }catch{return false;}
 }
 // Typed evidence IDs and pinned relative paths; no arbitrary executable schemes.
 return /^(?:(?:evidence|review|claim|vintage|catalogue|archive):)?(?:\/[a-zA-Z0-9]|[a-zA-Z0-9])[a-zA-Z0-9._:/#%+-]*$/.test(source)
  &&!source.startsWith("//")&&!source.includes("://")&&!source.split("/").includes("..")
  &&!(/^[a-zA-Z]+:/.test(source)&&!/^(?:evidence|review|claim|vintage|catalogue|archive):/.test(source));
}
function decide(row){
 const reasons=[];
 if(!row||typeof row!=="object"||Array.isArray(row))return {eligible:false,reasons:["INVALID_CANDIDATE"]};
 if(!MODES.has(row.mode))reasons.push("INVALID_MODE");
 if(row.hasUtility!==true)reasons.push("UTILITY_NOT_ESTABLISHED");
 if(row.mode==="new"&&row.distinctIntent!==true)reasons.push("DISTINCT_INTENT_NOT_ESTABLISHED");
 if(!Array.isArray(row.evidence)||!row.evidence.some(e=>e&&e.reviewed===true&&
     EVIDENCE_KINDS.has(e.kind)&&reference(e.source)))reasons.push("NO_SCOPED_REVIEWED_SOURCE");
 if(row.images!==undefined&&(!Array.isArray(row.images)||
    row.images.some(i=>!i||i.scope!=="public"||i.approved!==true)))reasons.push("NONPUBLIC_OR_UNAPPROVED_IMAGE_ATTACHED");
 return {eligible:reasons.length===0,reasons};
}
module.exports={decide};
