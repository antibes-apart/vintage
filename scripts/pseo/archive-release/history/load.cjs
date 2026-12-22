"use strict";
const fs = require("node:fs");
const path = require("node:path");
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ROUTE = /^\/(fr|en|nl)\/guides\/[a-z0-9-]+\.html$/;
const KINDS = new Set(["institution", "manufacturer", "first-party"]);
const PAGE_TYPES = new Set(["museum-object", "period-advertisement", "period-editorial", "trade-catalogue", "manufacturer-document", "first-party-specimen"]);
const SCOPES = {"document-date":"document-only","document-inscription":"document-only","document-description":"document-only","specimen-inscription":"specimen-only","specimen-measurement":"specimen-only"};
const CONFIDENCE = new Set(["high","moderate"]);
const isPlain = o=>!!o && typeof o==="object"&&!Array.isArray(o);
const string = x=>typeof x==="string"&&x.trim()===x&&x.length>0;
const reject = why=>{ throw Error(why); };
function fields(x, names, context) {
  if(!isPlain(x)||Object.keys(x).some(k=>!names.includes(k))) reject(context);
}
function index(list, label, check) {
  if(!Array.isArray(list)) reject("invalid "+label);
  const out = new Map();
  for(const record of list){
    if(!isPlain(record)||!ID.test(record.id??"")||out.has(record.id)) reject("invalid/duplicate "+label+" id");
    check(record); out.set(record.id,record);
  }
  return out;
}
function sourceURL(value){
  if(!string(value)||!/^(https:\/\/)[^\s\\<>]+$/.test(value)) return false;
  try {const u=new URL(value);return u.protocol==="https:"&&!!u.hostname&&!u.username&&!u.password&&!/\.(jpe?g|gif|png|svg|webp)$/i.test(u.pathname);}catch{return false;}
}
function load(bundle){
  fields(bundle,["version","sources","pages","claims"],"invalid registry");
  if(bundle.version!==1)reject("invalid schema");
  const sources=index(bundle.sources,"source",s=>{
    fields(s,["id","kind","publisher","url"],"unsafe source fields");
    if(!KINDS.has(s.kind)||!sourceURL(s.url)||!string(s.publisher)) reject("unsafe source");
    if(s.kind==="first-party"&&new URL(s.url).hostname!=="cookandcollect.eu") reject("invalid first-party source");
  });
  const pages=index(bundle.pages,"page",p=>{
    fields(p,["id","sourceId","type","locator"],"unsafe page fields");
    if(!sources.has(p.sourceId)||!PAGE_TYPES.has(p.type)||!string(p.locator)) reject("invalid page");
  });
  const claims=index(bundle.claims,"claim",c=>{
    fields(c,["id","pageId","type","scope","confidence","reviewed","text"],"unsafe claim fields");
    const page=pages.get(c.pageId);
    if(!page||!Object.hasOwn(SCOPES,c.type)||SCOPES[c.type]!==c.scope||!CONFIDENCE.has(c.confidence)||
       typeof c.reviewed!=="boolean"||!string(c.text))reject("invalid claim provenance");
    if(c.type==="document-description"&&!["period-advertisement","period-editorial"].includes(page.type))reject("description claim requires period source");
    if(c.scope==="specimen-only"&&!["museum-object","first-party-specimen"].includes(page.type))reject("specimen claim requires specimen document");
  });
  return {sources,pages,claims};
}
function generate(bundle, recipes, allowedMatrix){
  const registry=load(bundle), routes=new Set(), intents=new Set();
  if(!Array.isArray(recipes)) reject("invalid recipes");
  return recipes.map(r=>{
    const route=r?.route??"";
    if(!isPlain(r)||!ROUTE.test(route)||!route.startsWith("/"+r.locale+"/")||
       !["new","module"].includes(r.mode)||!ID.test(r.intentId??"")||intents.has(r.intentId)||
       (r.mode==="new"&&routes.has(route))||r.hasUtility!==true||
       (r.mode==="new"&&r.distinctIntent!==true)||!string(r.title)||!string(r.description)||
       !Array.isArray(r.sections)||r.sections.length===0||!Array.isArray(r.links)||
       !Array.isArray(r.matrixKeys)||new Set(r.matrixKeys).size!==r.matrixKeys.length||
       r.matrixKeys.some(k=>!allowedMatrix.has(k))||!Number.isInteger(r.step)||r.step<84||r.step>88)
       reject("invalid route or intent");
    if(r.mode==="new")routes.add(route);
    intents.add(r.intentId);
    const used=new Map();
    const sections=r.sections.map(s=>{
      fields(s,["title","claimIds","guidance"],"unsafe section fields");
      if(!string(s.title)||(s.claimIds!==undefined&&(!Array.isArray(s.claimIds)||new Set(s.claimIds).size!==s.claimIds.length))||
        (s.guidance!==undefined&&!string(s.guidance)))reject("invalid section");
      const content=(s.claimIds??[]).map(id=>{
        const claim=registry.claims.get(id);
        if(!claim||claim.reviewed!==true) reject("unreviewed or missing claim: "+id);
        const page=registry.pages.get(claim.pageId), source=registry.sources.get(page.sourceId);
        if(!used.has(source.id))used.set(source.id,{kind:source.kind==="institution"?"institutional":source.kind,source:source.url,reviewed:true});
        return claim.text;
      });
      if(s.guidance)content.push(s.guidance);
      if(!content.length)reject("empty section");
      return {title:s.title,body:content.join(" ")};
    });
    if(!used.size)reject("no reviewed claim");
    const links=r.links.map(l=>{
      fields(l,["label","path"],"unsafe link fields");
      if(!string(l.label)||!ROUTE.test(l.path))reject("invalid internal guide link");
      return l;
    });
    return {step:r.step,family:r.family,matrixKeys:r.matrixKeys,mode:r.mode,intentId:r.intentId,route,locale:r.locale,
      distinctIntent:r.distinctIntent,hasUtility:true,title:r.title,description:r.description,sections,links,evidence:[...used.values()]};
  });
}
module.exports={generate,load};
if(require.main===module){
  const get=p=>JSON.parse(fs.readFileSync(p,"utf8"));
  const base=__dirname, matrix=get(process.argv[2]??path.resolve(base,"../../batch03/payload/opportunities.json"));
  const rows=generate(get(path.join(base,"evidence.json")),get(path.join(base,"recipes.json")),new Set(matrix.rows.map(r=>r.key)));
  process.stdout.write(JSON.stringify(rows,null,2)+"\n");
}
