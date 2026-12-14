"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const {attach}=require("./measurement-preview.cjs");
const path="/fr/collection/regular-cocotte.html";
const empty={shown:0,clicked:0,productVisit:0,enquiryOrOffer:0};
function fixture({host="localhost",mark=true,route=path,bodyId="regular-cocotte",row,fail=false}={}){
 let val=row?JSON.stringify(row):null;
 const win={location:{hostname:host,pathname:route},document:{querySelector:()=>mark?{}:null,
  body:{dataset:{purchasable:"true",itemId:bodyId}}}};
 Object.defineProperty(win,"sessionStorage",{get(){if(fail)throw Error();return {getItem:()=>val,
  removeItem:()=>{val=null;},setItem:(_,s)=>{val=s;}}}});
 return {win,stored:()=>val};
}
const row=(extra={})=>({path,placement:"lead",expiry:Date.now()+10000,shown:true,visited:false,action:false,...extra});
test("public host, missing preview marker, and blocked storage never attach",()=>{
 for(const data of [{host:"cookandcollect.eu"},{mark:false},{fail:true}])assert.equal(attach(fixture(data).win),null);
});
test("expired context, mismatched product or a different locale fail closed",()=>{
 for(const data of [{row:row({expiry:Date.now()-1})},{row:row({path:path.replace("regular-cocotte","other")})},{row:row({path:path.replace("/fr/","/en/")})}]){
  const k=fixture(data);assert.deepEqual(attach(k.win)(),empty);assert.equal(k.stored(),null);
 }
});
test("confirmation must name the exact visited listing; aggregate fields only",()=>{
 const k=fixture({row:row({email:"no",reference:"no"})});
 const report=attach(k.win);
 k.win.ccTrack("submit_make_offer",{item_id:"wrong"});
 k.win.ccTrack("begin_make_offer",{item_id:"regular-cocotte"});
 assert.deepEqual(report(),{shown:1,clicked:1,productVisit:1,enquiryOrOffer:0});
 for(const name of ["submit_make_offer","submit_purchase_enquiry"])k.win.ccTrack(name,{item_id:"regular-cocotte",reference:"omit"});
 assert.deepEqual(report(),{shown:1,clicked:1,productVisit:1,enquiryOrOffer:1});
 assert.doesNotMatch(k.stored(),/email|reference/);
});
