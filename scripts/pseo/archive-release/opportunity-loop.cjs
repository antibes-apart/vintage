"use strict";
const fs=require("node:fs");
const {decide}=require("./eligibility.cjs");
const {compile,readBundles}=require("./reviewed-cohorts.cjs");
function reevaluate(matrix,candidates,observations=[],querySignals=[]){
 if(!matrix||!Array.isArray(matrix.rows))throw Error("Invalid opportunity matrix");
 const candidateMap=new Map(), performance=new Map(observations.filter(o=>["observed","observed_historical_baseline_not_candidate"].includes(o.status)&&o.metrics).map(o=>[o.url,o]));
 for(const r of candidates)for(const k of r.matrixKeys??[]){
  candidateMap.set(k,[...(candidateMap.get(k)??[]),r]);
 }
 const result=matrix.rows.map(r=>{
  const linked=candidateMap.get(r.key)??[];
  const eligible=linked.filter(c=>decide(c).eligible);
  const owns=r.route?.owners??[];
  const state=eligible.some(x=>x.mode==="new")?"standalone-ready-for-build-review":
   eligible.some(x=>x.mode==="module")?"existing-owner-module-ready-for-build-review":
   r.route?.decision==="improve_existing"&&owns.length?"existing-intent-owner-no-new-claim":
   linked.length||r.support.lots>=2||r.demand_status!=="not_measured"?"evidence-enrichment":
   "insufficient-scoped-utility";
  const metric=owns.flatMap(q=>performance.has("https://cookandcollect.eu"+q)?[{url:q,metric:performance.get("https://cookandcollect.eu"+q).metrics}]:[]);
  // Only previously reviewed, exact scoped mappings enter this join; no fuzzy
  // matching of free search queries to pages, and no search row grants evidence.
  const signals=querySignals.filter(q=>q.source==="gsc"&&(q.candidate_key===r.key||Array.isArray(q.candidate_key)&&q.candidate_key.includes(r.key)))
   .filter(q=>typeof q.impressions==="number"&&typeof q.clicks==="number").map(q=>({scope:q.source_scope,window:q.window,impressions:q.impressions,clicks:q.clicks}));
  return {key:r.key,family:r.family,state,archiveLots:r.support.lots,scored:r.score,demand:r.demand_status,owners:owns,
   candidates:eligible.map(x=>x.route).sort(),metrics:metric.length?metric:null,queryEvidence:signals.length?signals:null};
 });
 const old=new Set(result.map(x=>x.key));
 for(const r of candidates.filter(x=>!(x.matrixKeys??[]).some(k=>old.has(k)))){
  if(!decide(r).eligible)continue;
  result.push({key:"reviewed/"+r.intentId,family:r.family,state:r.mode==="new"?"standalone-ready-for-build-review":"existing-owner-module-ready-for-build-review",
    archiveLots:null,scored:null,demand:"not-in-saved-matrix",owners:r.mode==="module"?[r.route]:[],candidates:[r.route],metrics:null});
 }
 result.sort((a,b)=>(b.scored??0)-(a.scored??0)||a.key.localeCompare(b.key,"en"));
 const summary={};
 for(const r of result)summary[r.state]=(summary[r.state]??0)+1;
 const unmatched=candidates.flatMap(r=>(r.matrixKeys??[]).filter(k=>!old.has(k)).map(k=>({intentId:r.intentId,key:k})));
 return {schema:"cc.reviewed-opportunity-loop/1",archiveMatrixRows:matrix.rows.length,summary,unmatchedMatrixKeys:unmatched,
  dataNotice:"Archive coverage and search data are contextual, not independent fact or approval. Only build validation and an approved scope can publish.",rows:result};
}
if(require.main===module){
 const [matrixPath,cohortDir,file,observationPath,signalsPath]=process.argv.slice(2);
 if(!matrixPath||!file)throw Error("usage: node opportunity-loop.cjs MATRIX COHORT_DIRECTORY OUTPUT [OBSERVATIONS]");
 const parse=p=>JSON.parse(fs.readFileSync(p,"utf8"));
 const o=reevaluate(parse(matrixPath),require("node:path").resolve(cohortDir)===require("node:path").join(__dirname,"cohorts")?require("./release-input.cjs").collect():compile(readBundles(cohortDir)),observationPath?parse(observationPath).page_observations??[]:[],signalsPath?parse(signalsPath).signals??[]:[]);
 fs.writeFileSync(file,JSON.stringify(o,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify(o.summary));
}
module.exports={reevaluate};
