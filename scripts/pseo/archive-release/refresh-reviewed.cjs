"use strict";
const fs=require("node:fs");
const {compile,cohortChanges}=require("./reviewed-cohorts.cjs");
const {decide}=require("./eligibility.cjs");
const {createHash}=require("node:crypto");
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
function refresh(bundle,delta){
 if(!Array.isArray(delta)||delta.some(x=>x.reviewed!==true||!x.source||x.source.reviewed!==true))throw Error("Review all incoming observations before refresh");
 const before=compile([bundle]);
 const previous=new Map((bundle.observations??[]).map(o=>[o.id,o]));
 const batchIds=new Set();
 for(const x of delta){
  if(batchIds.has(x.id))throw Error("Duplicate incoming reviewed observation");
  batchIds.add(x.id);
  const old=previous.get(x.id);
  if(old&&(old.entityKey!==x.entityKey||old.locale!==x.locale||old.family!==x.family))throw Error("Observation identity cannot change across replay");
  previous.set(x.id,x);
 }
 const next={...bundle,observations:[...previous.values()].sort((a,b)=>a.id.localeCompare(b.id,"en"))};
 const after=compile([next]);
 const approved=x=>x.filter(r=>decide(r).eligible);
 return {next,impact:{schema:"cc.reviewed-cohort-impact/1",previousDigest:hash(bundle),nextDigest:hash(next),
    content:cohortChanges(before,after),eligible:cohortChanges(approved(before),approved(after))}};
}
if(require.main===module){
 const [before,delta,nextFile,impactFile]=process.argv.slice(2);
 if(!before||!delta||!nextFile||!impactFile)throw Error("Usage: node refresh-reviewed.cjs CURRENT_BUNDLE REVIEWED_DELTA NEXT_BUNDLE IMPACT");
 if(fs.existsSync(nextFile)||fs.existsSync(impactFile))throw Error("Use fresh working outputs");
 const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
 const out=refresh(read(before),read(delta));
 fs.writeFileSync(nextFile,JSON.stringify(out.next,null,2)+"\n",{flag:"wx"});
 fs.writeFileSync(impactFile,JSON.stringify(out.impact,null,2)+"\n",{flag:"wx"});
}
module.exports={refresh};
