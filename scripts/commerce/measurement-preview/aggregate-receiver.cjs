"use strict";
// Staging memory model only: no HTTP, database, cookies, or browser hookup.
// Production needs an approved delivery and confirmation boundary.
const TTL = 15 * 60 * 1000;
const placement = new Set(["lead", "inline", "mobile", "desktop"]);
const keys = ["locale", "placement", "release", "measurementAllowed"].sort().join(",");
const empty = () => ({shown:0, clicked:0, productVisit:0, enquiryOrOffer:0});
function createStagingReceiver({readClock,makeToken,maxActive=1000}){
  if(typeof readClock!=="function"||typeof makeToken!=="function"||
     !Number.isSafeInteger(maxActive)||maxActive<1||maxActive>10000) throw TypeError("Invalid fixture settings");
  const pending=new Map(), buckets=new Map();
  const day=t=>new Date(t).toISOString().slice(0,10);
  const pivot=(date,locale,slot,version)=>[date,locale,slot,version].join(":");
  function sweep(now){
    for(const [key,row] of pending){
      if(row.expiry<=now)pending.delete(key);
    }
    const cutoff=day(now-28*86400000);
    for(const [key,row] of buckets){if(row.date<cutoff)buckets.delete(key);}
  }
  function show(c){
    const t=readClock();
    if(!c||Object.keys(c).sort().join(",")!==keys||c.measurementAllowed!==true||
       !["fr","en"].includes(c.locale)||!placement.has(c.placement)||!["pilot165","shared166"].includes(c.release))return null;
    sweep(t);
    if(pending.size>=maxActive)return null;
    const token=makeToken();
    if(typeof token!=="string"||!(/^[a-zA-Z0-9_-]{16,80}$/).test(token)||pending.has(token))return null;
    const date=day(t), k=pivot(date,c.locale,c.placement,c.release);
    if(!buckets.has(k))buckets.set(k,{date,totals:empty()});
    const {totals}=buckets.get(k);
    totals.shown++;
    pending.set(token,{expiry:t+TTL,stage:0,totals});
    return token;
  }
  function advance(token,required,next){
    sweep(readClock());
    const row=pending.get(token);
    if(!row||row.stage!==required)return false;
    row.stage++;
    row.totals[next]++;
    return true;
  }
  return {
    show,
    click:token=>advance(token,0,"clicked"),
    visit:token=>advance(token,1,"productVisit"),
    // Only the trusted simulated server callback calls this method, not the
    // browser event consumer. A production browser-supplied "ok" is not proof.
    confirmedByFixture:(token,{accepted,kind}={})=>
      accepted===true&&["enquiry","offer"].includes(kind)&&advance(token,2,"enquiryOrOffer"),
    revoke:token=>pending.delete(token),
    counts:({date,locale,slot,release})=>{
      sweep(readClock());
      const row=buckets.get(pivot(date,locale,slot,release));
      return row?{...row.totals}:null;
    }
  };
}
module.exports={createStagingReceiver};
