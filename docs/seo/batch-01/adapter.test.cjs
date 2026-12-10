"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {project,documentaryRefs}=require("./adapter.cjs");
const {build,groupSize}=require(process.env.CC_VINTAGE_ENGINE || require("node:path").resolve(__dirname, "../../../scripts/pseo/engine.cjs"));
const lot=(id,...objects)=>({lot_id:id,source_ref:"https://www.catawiki.com/en/l/"+id,brand:{id:"le-creuset"},category:{id:"pot"},units:{kind:"one",declared_count:1,physical_objects:objects.map(id=>({id}))},gallery:[{path:"private.webp"}],publication:"private-only"});
const rv=(objectId,vintageId,unit,value)=>{
 const sourceRef="review:"+objectId;return {objectId,vintageId,sourceRef,status:"reviewed-direct-observation",
 marks:[{id:"mark",text:"25",surface:"base"}],
 measurements:[{id:"m1",axis:"length-including-handles",component:"body",unit,value,approximate:false}]};
};
const x="vintage:selection:fixture-one", y="vintage:selection:fixture-two";
const r=[{id:x,objectId:"object-1",label:"Fixture One",makerId:"le-creuset"},{id:y,objectId:"object-2",label:"Fixture Two",makerId:"le-creuset"}];
test("projected data exercises existing preview engine; does not store raw auction URLs or images",()=>{
 const a=project([lot("lot-1","object-1"),lot("lot-2","object-2")],[rv("object-1",x,"mm",300),rv("object-2",y,"cm",32)],r);
 assert.deepEqual(groupSize(a.vintageInput.specimens).get("25").map(s=>s.measurements[0].value),[30,32]);
 const result=build(a.vintageInput);
 assert.equal(result.files.length,1);assert.match(result.files[0].html,/noindex,nofollow/);
 assert.deepEqual(result.manifest.productionWrites,[]);assert.deepEqual(a.publicMedia,[]);assert.deepEqual(a.offers,[]);
 assert.doesNotMatch(JSON.stringify(a),/www\.catawiki\.com|private\.webp/);
 assert.deepEqual(a.identifyOfflineObservations[0].input.observations[0],
   {id:"mark",origin:"FIXTURE",certainty:"clear",kind:"marking",value:"25",component:"body"});
 const m=a.identifyOfflineObservations[0].input.observations[1];
 assert.equal(m.property_name,"LENGTH");assert.equal(m.extent,"including_handles");assert.equal(m.unit,"mm");
});
test("raw claims and unverified or mismatched links are held",()=>{
 const a=project([lot("lot-1","object-1")],[{...rv("object-1",x,"cm",30),status:"seller-text"}],r);
 assert.deepEqual(a.vintageInput.specimens,[]);assert.deepEqual(a.identifyOfflineObservations,[]);assert.equal(a.held[0].reason,"REVIEW_NOT_ELIGIBLE");
 const b=project([lot("lot-1","object-1")],[rv("object-1",y,"cm",30)],r);
 assert.equal(b.held[0].reason,"NO_VERIFIED_VINTAGE_LINK");assert.deepEqual(b.vintageInput.specimens,[]);
});
test("axes stay distinct and ambiguous input cannot pass",()=>{
 const a=rv("object-1",x,"cm",30);a.measurements[0].axis="inner-rim-width";
 const out=project([lot("lot-1","object-1")],[a],r);assert.equal(groupSize(out.vintageInput.specimens).size,0);
 a.measurements[0].axis="size-25";assert.throws(()=>project([lot("lot-1","object-1")],[a],r),/Unresolved measurement/);
});
test("only vetted expert validated documentary references, not source text or inferred facts",()=>{
 const a={id:"claim-1",source_id:"s1",page_id:"p1",validation_status:"EXPERT_VALIDATED",raw_value:"not exposed"};
 const b={id:"claim-2",source_id:"s1",page_id:"p1",validation_status:"AI_EXTRACTED"};
 const c={id:"claim-3",source_id:"s1",page_id:"p1",validation_status:"EXPERT_VALIDATED"};
 assert.deepEqual(documentaryRefs([a,b,c],["claim-1","claim-2"]),[{claimId:"claim-1",sourceId:"s1",pageId:"p1"}]);
});
