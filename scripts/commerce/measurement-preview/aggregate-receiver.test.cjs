"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const {createStagingReceiver}=require("./aggregate-receiver.cjs");
const base=Date.parse("2026-12-14T23:59:30Z");
const cfg={locale:"fr",placement:"lead",release:"pilot165",measurementAllowed:true};
const query={date:"2026-12-14",locale:"fr",slot:"lead",release:"pilot165"};
const onlyShown={shown:1,clicked:0,productVisit:0,enquiryOrOffer:0};
function fixture(maxActive=2){
  let now=base,n=0;
  const r=createStagingReceiver({readClock:()=>now,makeToken:()=>("fixture-token-"+(++n)).padEnd(20,"_"),maxActive});
  return {r,move:ms=>now+=ms};
}
test("consent off, unknown locale, extra fields and other release rejected",()=>{
  const {r}=fixture();
  for(const x of [{measurementAllowed:false},{locale:"xx"},{email:"omit"},{release:"unknown"}])assert.equal(r.show({...cfg,...x}),null);
  assert.equal(r.counts(query),null);
});
test("reject out of order actions, replay and unsuccessful confirmation",()=>{
  const {r}=fixture();
  const t=r.show(cfg);
  assert.equal(r.visit(t),false);
  assert.equal(r.confirmedByFixture(t,{accepted:true,kind:"offer"}),false);
  assert.deepEqual(r.counts(query),onlyShown);
  assert.equal(r.click(t),true);
  assert.equal(r.click(t),false);
  assert.equal(r.visit(t),true);
  assert.equal(r.confirmedByFixture(t,{accepted:false,kind:"enquiry"}),false);
  assert.equal(r.confirmedByFixture(t,{accepted:true,kind:"sale"}),false);
  assert.equal(r.confirmedByFixture(t,{accepted:true,kind:"enquiry"}),true);
  assert.equal(r.confirmedByFixture(t,{accepted:true,kind:"offer"}),false);
  assert.deepEqual(r.counts(query),{shown:1,clicked:1,productVisit:1,enquiryOrOffer:1});
});
test("midnight attribution stays in the impression cohort; locales do not blend",()=>{
  const {r,move}=fixture();
  const t=r.show(cfg);
  move(60000);
  r.click(t);r.visit(t);
  assert.equal(r.confirmedByFixture(t,{accepted:true,kind:"offer"}),true);
  r.show({...cfg,locale:"en"});
  assert.deepEqual(r.counts(query),{shown:1,clicked:1,productVisit:1,enquiryOrOffer:1});
  assert.equal(r.counts({...query,date:"2026-12-15"}),null);
  assert.deepEqual(r.counts({...query,date:"2026-12-15",locale:"en"}),onlyShown);
});
test("opaque context expires, revocation prevents more steps, cap bounds memory",()=>{
  const {r,move}=fixture(1);
  const t=r.show(cfg);assert.equal(r.show(cfg),null);
  move(15*60000);
  assert.equal(r.click(t),false);
  const t2=r.show(cfg);assert.ok(t2);
  assert.equal(r.revoke(t2),true);assert.equal(r.click(t2),false);
  assert.equal(r.counts(query).shown,1);
  assert.equal(r.counts({...query,date:"2026-12-15"}).shown,1);
});
test("aggregate is a copy and is purged when retention window ends",()=>{
  const {r,move}=fixture();
  const t=r.show(cfg);
  const snapshot=r.counts(query);
  assert.deepEqual(Object.keys(snapshot),["shown","clicked","productVisit","enquiryOrOffer"]);
  assert.ok(!JSON.stringify(snapshot).includes(t));
  snapshot.shown=100;
  assert.equal(r.counts(query).shown,1);
  move(29*86400000);
  assert.equal(r.counts(query),null);
});
