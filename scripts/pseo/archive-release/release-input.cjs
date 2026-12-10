"use strict";
const path=require("node:path"),fs=require("node:fs");
const reviewed=require("./reviewed-cohorts.cjs");
const baseStandalone=require("./standalone.json");
const baseModules=require("./batch-modules.json");
const authors=require("./history/load.cjs");
function collect(){
 const bundles=reviewed.readBundles();
 const first=path.join(__dirname,"history","active.json");
 if(fs.existsSync(first)){
  const use=JSON.parse(fs.readFileSync(first,"utf8"));
  if(use!==true)throw Error("Invalid historical cohort activation");
  const history=authors.generate(require("./history/evidence.json"),require("./history/recipes.json"),new Set(require("./history/known-keys.json")));
  for(const row of history)row.tags=row.family.includes("mark")?["maker-mark"]:["le-creuset","model-identification"];
  bundles.push({schema:"cc.reviewed-cohort/1",records:history,observations:[]});
 }
 return reviewed.compile(bundles);
}
function catalog(){
 const rows=collect();
 return {
  authored:rows,
  standalone:[...baseStandalone,...rows.filter(x=>x.mode==="new")],
  modules:[...baseModules,...rows.filter(x=>x.mode==="module").map(x=>({...x,owner:x.route,id:x.intentId}))]
 };
}
module.exports={catalog,collect};
