"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {decide}=require("../scripts/pseo/archive-release/eligibility.cjs");
const e=(kind="first-party",source="https://cookandcollect.eu/fr/archive/exemple.html",reviewed=true)=>({kind,source,reviewed});
const base={mode:"new",intentId:"cocotte-identification",locale:"fr",route:"/fr/guides/cocotte-identification.html",
 distinctIntent:true,hasUtility:true,evidence:[e()]};
test("useful no-stock, no-photo candidate admitted with one scoped reviewed source",()=>{
 assert.deepEqual(decide({...base,images:[],stock:0}),{eligible:true,reasons:[]});
 assert.deepEqual(decide(base),{eligible:true,reasons:[]});
 for(const kind of ["archive-reviewed","institutional","manufacturer","external-reliable"]){
  assert.equal(decide({...base,evidence:[e(kind,"review:doc-pinned")]}).eligible,true);
 }
});
test("reject unsupported archive or seller-only signals and unsafe source references",()=>{
 for(const bad of [[],[e("seller-only")],[e("first-party","",true)],[e("first-party","https://cookandcollect.eu/example",false)],
    [e("first-party","https://user:password@example.com/example")],[e("first-party","javascript:payload")],
    [e("archive-reviewed","../../private/unknown")],[e("first-party","https://")]]){
   assert.deepEqual(decide({...base,evidence:bad}),{eligible:false,reasons:["NO_SCOPED_REVIEWED_SOURCE"]});
 }
});
test("new requires distinct utility, owner module does not claim another intent",()=>{
 assert.deepEqual(decide({...base,distinctIntent:false,hasUtility:false}),
   {eligible:false,reasons:["UTILITY_NOT_ESTABLISHED","DISTINCT_INTENT_NOT_ESTABLISHED"]});
 assert.equal(decide({...base,mode:"module",distinctIntent:false}).eligible,true);
 assert.equal(decide({...base,mode:"module",hasUtility:false}).eligible,false);
});
test("photos are optional and cannot substitute for evidence; preview-only images must be removed",()=>{
 assert.equal(decide({...base,evidence:[],images:[{scope:"public",approved:true}]}).eligible,false);
 assert.equal(decide({...base,images:[{scope:"public",approved:true}]}).eligible,true);
 for(const images of [[{scope:"preview",approved:true}],[{scope:"public",approved:false}],null]){
  assert.deepEqual(decide({...base,images}),{eligible:false,reasons:["NONPUBLIC_OR_UNAPPROVED_IMAGE_ATTACHED"]});
 }
});
test("route/identity collisions and live release remain independent decisions",()=>{
 const a=decide(base), b=decide({...base,route:base.route,intentId:"other"});
 assert.deepEqual(a,b);assert.equal(decide(null).eligible,false);
});
