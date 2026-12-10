"use strict";
// Batch 01 Step 04: pure, read-only mapping; no publishing, D1, downloads or archive mutation.
const ID=/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,159}$/;
const LABEL=/^[^<>\p{Cc}]{1,160}$/u;
const WPULL=/^vintage:selection:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COMPONENTS=new Map([["base","body"],["body","body"],["lid","lid"],["knob","knob"],["handle","handle"],["packaging","packaging"]]);
const SURFACES=new Set(["base","lid","handle","other"]);
const AXES=new Map([
 ["length-including-handles",["LENGTH","including_handles"]],
 ["body-length",["LENGTH","excluding_handles"]],
 ["body-width",["WIDTH","unknown"]],
 ["body-diameter",["DIAMETER","unknown"]],
 ["inner-rim-width",["WIDTH","unknown"]],
 ["lid-seat-width",["WIDTH","unknown"]],
 ["usable-depth",["DEPTH","unknown"]],
 ["height",["HEIGHT","unknown"]],
 ["capacity",["CAPACITY","unknown"]],
 ["weight",["WEIGHT","unknown"]],
]);
const PREVIEW_AXES=new Set(["body-length","length-including-handles","inner-rim-width","lid-seat-width","usable-depth"]);
const UNIT=new Map([["mm",0.1],["cm",1],["m",100],["in",2.54],["inch",2.54],["inches",2.54]]);
const OBS_ID=/^[a-zA-Z0-9_-]{1,40}$/;
const obsId=x=>typeof x==="string"&&OBS_ID.test(x);
const evidenceRef=x=>typeof x==="string"&&/^(?:evidence|vintage|review):[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,149}$/.test(x);
const confidence="reviewed-direct-observation";
const typedRef=value=>typeof value==="string"&&ID.test(value);
const safeLabel=s=>typeof s==="string"&&LABEL.test(s)&&!/[€£$]|@|https?:\/\//i.test(s);
function candidateIndex(lots){
 const index=new Map(), seen=new Set();
 for(const lot of lots) {
  if(lot?.publication!=="private-only"||!typedRef(lot.lot_id)||seen.has(lot.lot_id))throw Error("Invalid private lot identity");
  seen.add(lot.lot_id);
  for(const item of lot.units?.physical_objects??[]){
   if(!typedRef(item.id)||index.has(item.id))throw Error("Duplicate or invalid physical-object ID");
   index.set(item.id,{lot,item});
  }
 }
 return index;
}
function convertMeasurement(m,ref){
 const axis=AXES.get(m.axis), numeric=typeof m.value==="number"&&Number.isFinite(m.value)&&m.value>0;
 if(!axis||!numeric||!obsId(m.id)||typeof m.unit!=="string"||typeof m.approximate!=="boolean")throw Error("Unresolved measurement");
 const [property_name,extent]=axis, component=COMPONENTS.get(m.component);
 const unit=m.unit.toLowerCase();
 const unitOK=property_name==="CAPACITY"?["ml","cl","l","litre","liter","litres","liters"].includes(unit):property_name==="WEIGHT"?["g","kg"].includes(unit):UNIT.has(unit);
 if(!unitOK||!component)throw Error("Ambiguous measurement unit or component");
 const observation={id:m.id,origin:"FIXTURE",certainty:"clear",kind:"measurement",property_name,value:m.value,unit,approximate:m.approximate,extent,component};
 const factor=UNIT.get(unit), value=factor*m.value;
 const comparison=PREVIEW_AXES.has(m.axis)&&Number.isFinite(value)&&value>0?
   {kind:m.axis,value,unit:"cm",approximate:m.approximate,sourceRef:ref}:null;
 return {observation,comparison};
}
function project(lots,reviews,registry) {
 const index=candidateIndex(lots), previews=[], observations=[], held=[];
 const known=new Map();
 for(const item of registry) {
  if(typeof item.id!=="string"||!WPULL.test(item.id)||known.has(item.id)||!safeLabel(item.label)||!typedRef(item.makerId)||!typedRef(item.objectId))
   throw Error("Invalid independently reviewed vintage listing identity");
  known.set(item.id,item);
 }
 const objects=new Set(), links=new Set();
 for(const r of reviews) {
  if(!r||!typedRef(r.objectId)||objects.has(r.objectId))throw Error("Invalid or duplicate review object identity");
  objects.add(r.objectId);
  if(!index.has(r.objectId)||r.status!==confidence||!evidenceRef(r.sourceRef)) {held.push({id:r.objectId,reason:"REVIEW_NOT_ELIGIBLE"});continue}
  const marks=[], measures=[], obs=[], ids=new Set();
  for(const mark of r.marks??[]) {
   if(!obsId(mark.id)||ids.has(mark.id)||!SURFACES.has(mark.surface)||!safeLabel(mark.text))throw Error("Unreviewable marking");
   ids.add(mark.id);marks.push({text:mark.text,surface:mark.surface,sourceRef:r.sourceRef});
   obs.push({id:mark.id,origin:"FIXTURE",certainty:"clear",kind:"marking",value:mark.text,component:COMPONENTS.get(mark.surface)??"unknown"});
  }
  for(const m of r.measurements??[]) {
   if(ids.has(m.id))throw Error("Duplicate observation ID");
   ids.add(m.id);
   const v=convertMeasurement(m,r.sourceRef);obs.push(v.observation);
   if(v.comparison)measures.push(v.comparison);
  }
  if(obs.length>12)throw Error("Identify Agent max observations is 12");
  if(obs.length)observations.push({objectId:r.objectId,sourceRef:r.sourceRef,transport:"offline-fixture-only",input:{schema_version:"1",observations:obs}});
  const ref=known.get(r.vintageId);
  if(!ref||ref.objectId!==r.objectId) {held.push({id:r.objectId,reason:"NO_VERIFIED_VINTAGE_LINK"});continue}
  if(links.has(ref.id))throw Error("Duplicate linked vintage listing");
  links.add(ref.id);
  if(marks.length&&measures.length)previews.push({id:ref.id,label:ref.label,makerId:ref.makerId,marks,measurements:measures});
  else held.push({id:r.objectId,reason:"NO_COMPARABLE_MARK_AND_MEASUREMENT"});
 }
 return {version:"CC-BATCH01-ADAPTER/1",privateOnly:true,
   vintageInput:{version:"CC-PSEO/1",mode:"private-preview-input",specimens:previews.sort((a,b)=>a.id.localeCompare(b.id))},
   identifyOfflineObservations:observations,held,productionWrites:[],publicMedia:[],offers:[]};
}
// Consume read-only documentary claim exports, not writable database rows. A vetted allowlist
// is necessary in addition to EXPERT_VALIDATED because claims are not automatically publishable.
function documentaryRefs(claims,reviewedIds) {
 const known=new Set(reviewedIds);const accepted=new Map();
 for(const c of claims)
  if(known.has(c.id)&&c.validation_status==="EXPERT_VALIDATED"&&typedRef(c.id)&&typedRef(c.source_id)&&
   (c.page_id==null||typedRef(c.page_id))){
    if(accepted.has(c.id))throw Error("Duplicate documentary claim");
    accepted.set(c.id,{claimId:c.id,sourceId:c.source_id,pageId:c.page_id??null});
   }
 return [...accepted.values()].sort((a,b)=>a.claimId.localeCompare(b.claimId));
}
module.exports={project,documentaryRefs};
