"use strict";
// Reviewed inputs only: archive descriptions and transaction exports cannot feed this adapter.
const fs=require("node:fs"),path=require("node:path"),hash=require("node:crypto");
const {decide}=require("./eligibility.cjs");
const ID=/^[a-z0-9][a-z0-9-]{0,105}$/;
const GUIDES=/^\/(fr|en|nl|de|it|es|pt)\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const LINK=/^\/(?:fr|en|nl|de|it|es|pt)\/(?:[a-z0-9-]+\/)*[a-z0-9][a-z0-9-]*\.html$/;
const locales=new Set(["en","fr","nl","de","it","es","pt"]);
const uniq=(v,k)=>[...new Map(v.map(x=>[k(x),x])).values()];
function expect(ok,what){if(!ok)throw Error(what);}
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sorted=(v,key)=>[...v].sort((a,b)=>compare(key(a),key(b)));
function readBundles(directory=path.join(__dirname,"cohorts")){
 return fs.readdirSync(directory).filter(n=>/^[a-z0-9-]+\.json$/.test(n)).sort()
   .map(n=>JSON.parse(fs.readFileSync(path.join(directory,n),"utf8")));
}
function slug(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");}
function compile(bundles){
 const seeds=[], observations=[];
 for(const b of bundles){
  expect(b&&b.schema==="cc.reviewed-cohort/1"&&Array.isArray(b.records)&&(!b.observations||Array.isArray(b.observations)), "Invalid reviewed cohort input");
  seeds.push(...b.records);
  observations.push(...(b.observations??[]));
 }
 const ids=new Set();
 const observed=new Map();
 for(const x of sorted(observations,a=>a.id??"")){
  expect(ID.test(x.id)&&!ids.has(x.id)&&ID.test(x.entityKey)&&locales.has(x.locale),"Invalid or duplicate observation ID");
  ids.add(x.id);
  if(x.reviewed!==true||decide({mode:"module",hasUtility:true,evidence:[x.source]}).eligible!==true)continue;
  expect(typeof x.title==="string"&&x.title.trim()&&typeof x.body==="string"&&x.body.trim(),"Invalid reviewed observation");
  const key=x.locale+":"+x.entityKey;
  observed.set(key,[...(observed.get(key)??[]),x]);
 }
 const seen=new Set(),semantic=new Set();
 return sorted(seeds,x=>x.intentId??"").map(s=>{
  expect(s&&typeof s.intentId==="string"&&ID.test(s.intentId)&&!seen.has(s.intentId),"Invalid or duplicate reviewed intent");
  expect(ID.test(s.family)&&locales.has(s.locale)&&["new","module"].includes(s.mode),"Invalid reviewed family, mode or locale");
  const key=s.entityKey??s.intentId, decision=s.decisionKey??s.intentId;
  expect(ID.test(key)&&ID.test(decision),"Invalid typed keys");
  const dedup=s.locale+":"+s.family+":"+key+":"+decision;
  expect(!semantic.has(dedup),"Duplicate reviewed decision");
  semantic.add(dedup);seen.add(s.intentId);
  // Deterministic new route from reviewed type/decision; existing owner is pinned.
  const route=s.route??("/"+s.locale+"/guides/"+slug(key+"-"+decision)+".html");
  expect(GUIDES.test(route)&&route.startsWith("/"+s.locale+"/"),"Invalid reviewed route "+route);
  expect(s.mode!=="module"||s.route,"An owner module must name the existing route");
  const terms=observed.get(s.locale+":"+key)??[];
  const observationsForRow=terms.filter(x=>!x.family||x.family===s.family);
  const links=uniq([...(s.links??[]),...observationsForRow.flatMap(x=>x.links??[])],l=>l.path);
  expect(links.every(l=>LINK.test(l.path)&&typeof l.label==="string"&&l.label.trim()),"Invalid reviewed internal link");
  const sections=uniq([...(s.sections??[]),...observationsForRow.map(x=>({title:x.title,body:x.body}))],x=>x.title);
  const evidence=uniq([...(s.evidence??[]),...observationsForRow.map(x=>x.source)],x=>x.kind+":"+x.source);
  expect(sections.every(x=>typeof x.title==="string"&&x.title.trim()&&typeof x.body==="string"&&x.body.trim()),"Invalid reviewed section");
  expect((s.tags??[]).every(k=>ID.test(k)),"Invalid typed relationship key");
  return {'status':"reviewed",...s,entityKey:key,decisionKey:decision,locale:s.locale,route,evidence,sections,links,
   evidenceIds:observationsForRow.map(x=>x.id),hasUtility:s.hasUtility===true && !!s.title && !!s.description && (s.requiresReviewedObservation!==true||observationsForRow.length>0)};
 });
}
function combine(base,extra){
 const rows=new Map(base.map(r=>[r.route,r]));
 for(const r of extra){
  const cur=rows.get(r.route);
  if(!cur){rows.set(r.route,r);continue;}
  expect(cur.mode==="module"&&r.mode==="module"&&cur.locale===r.locale,"Duplicate canonical route: "+r.route);
  // Add reviewed sections to the original owner module, preserving its old intent ID,
  // introduction and body, and not emitting a second module or duplicate link.
  const check=decide(r);
  expect(check.eligible,"An unqualified record cannot extend an existing owner: "+r.intentId);
  rows.set(r.route,{...cur,sections:uniq([...cur.sections,{title:r.title,body:r.description},...r.sections],x=>x.title),
    links:uniq([...cur.links,...r.links],x=>x.path),evidence:uniq([...cur.evidence,...r.evidence],x=>x.kind+":"+x.source),
    matrixKeys:uniq([...(cur.matrixKeys??[]),...(r.matrixKeys??[])],x=>x),
    linkedIntents:[...(cur.linkedIntents??[cur.intentId]),r.intentId], tags:uniq([...(cur.tags??[]),...(r.tags??[])],x=>x),
    evidenceIds:[...(cur.evidenceIds??[]),...r.evidenceIds]});
 }
 return sorted(rows.values(),x=>x.route);
}
function graph(rows){
 const keys=r=>new Set([r.admissionFamily,r.cluster,r.family,r.entityKey,...r.tags??[]].filter(Boolean));
 return Object.fromEntries(rows.map(r=>{
  const own=keys(r);
  const neighbors=rows.filter(q=>q.locale===r.locale&&q.route!==r.route)
   .map(q=>({q,score:[...keys(q)].filter(k=>own.has(k)).length}))
   .filter(x=>x.score).sort((a,b)=>b.score-a.score||compare(a.q.route,b.q.route)).slice(0,4)
   .map(x=>({route:x.q.route,title:x.q.title}));
  return [r.route,neighbors];
 }));
}
const digest=v=>hash.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function cohortChanges(before,after){
 const map=(v)=>new Map(v.map(r=>[r.route,digest(r)]));
 const a=map(before),b=map(after);
 const keys=[...new Set([...a.keys(),...b.keys()])].sort(compare);
 return {created:keys.filter(k=>!a.has(k)),updated:keys.filter(k=>a.has(k)&&b.has(k)&&a.get(k)!==b.get(k)),removed:keys.filter(k=>!b.has(k)),unchanged:keys.filter(k=>a.has(k)&&a.get(k)===b.get(k))};
}
module.exports={compile,readBundles,combine,graph,cohortChanges};
