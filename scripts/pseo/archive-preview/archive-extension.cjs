"use strict";
const path=require("node:path");
const BASE="https://cookandcollect.eu";
const VERSION="CC-ARCHIVE-PREVIEW/1";
const ID=/^[a-z0-9][a-z0-9-]{0,95}$/;
const LOCALES=new Set(["en","fr","nl"]);
const KINDS=new Set(["entity","attribute","identification","archive-object"]);
const STATES=new Set(["archive","archived","sold","available","reserved","unavailable","unverified"]);
const GUIDE=/^\/(en|fr|nl)\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const LINK=/^\/(en|fr|nl)\/(?:archive|guides|collection|shop)\/[a-z0-9]+(?:-[a-z0-9]+)*-?\.html(?:#[a-z0-9-]+)?$/;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sort=(s,k)=>[...s].sort((a,b)=>cmp(k(a),k(b)));
const clean=(s,n=180)=>typeof s==="string"&&s.trim().length>0&&s.length<=n&&!/[\x00-\x1f<>@€$£]|https?:\/\//i.test(s);
function id(s) {return typeof s==="string"&&ID.test(s);}
function cleanPath(s) {
 if(typeof s!=="string")return null;
 const bare=s.startsWith(BASE+"/")?s.slice(BASE.length):s;
 return LINK.test(bare)?bare:null;
}
function canonical(s){return cleanPath(s)?.split("#")[0]??null;}
function assert(ok,s) {if(!ok)throw Error(s);}
function byId(xs,name){
 assert(Array.isArray(xs),name+" array required");
 const map=new Map();
 for(const x of xs){assert(x&&id(x.id)&&!map.has(x.id),"Invalid or duplicate "+name+" ID");map.set(x.id,x);}
 return map;
}
function profile(input) {
 assert(input?.version===VERSION,"Unsupported archive preview version");
 const entities=byId(input.entities,"entity"), objects=byId(input.objects,"object"), families=byId(input.families,"family");
 for(const e of entities.values())assert(id(e.kind)&&clean(e.label),"Invalid entity");
 const vetObjects=[];
 for(const o of objects.values()) {
  assert(clean(o.label)&&Array.isArray(o.entityIds)&&o.entityIds.length>0&&
   new Set(o.entityIds).size===o.entityIds.length&&o.entityIds.every(i=>entities.has(i)),"Invalid object entities");
  const sourcePath=cleanPath(o.sourcePath);
  assert(sourcePath&&STATES.has(o.state)&&Array.isArray(o.photos)&&Array.isArray(o.observations),"Object source or state unverified");
  // Object source type constrains commerce independently of mutable stock flags.
  assert(!sourcePath.includes("/archive/")||["archive","archived"].includes(o.state),"Archive object cannot masquerade as an offer");
  assert(sourcePath.includes("/archive/")||!["archive","archived"].includes(o.state),"Archive state requires archive source");
  const observations=o.observations.map(v=>{
   const ref=cleanPath(v.sourcePath);
   const value=typeof v.value==="number"&&Number.isFinite(v.value)?String(v.value):v.value;
   assert(ref&&clean(v.label)&&clean(value,280),"Observation has no safe first-party provenance");
   return {label:v.label,value,sourcePath:ref};
  });
  vetObjects.push({id:o.id,label:o.label,sourcePath,state:o.state,entityIds:[...o.entityIds].sort(cmp),photos:o.photos,observations});
 }
 const defs=sort(families.values(),x=>x.id);
 for(const f of defs){
  assert(KINDS.has(f.kind)&&LOCALES.has(f.locale),"Unsupported family or locale");
  assert(f.entityKind===undefined||id(f.entityKind),"Invalid entity kind");
  assert(f.requiredEntityIds===undefined||Array.isArray(f.requiredEntityIds)&&
   new Set(f.requiredEntityIds).size===f.requiredEntityIds.length&&f.requiredEntityIds.every(x=>entities.has(x)),"Invalid required entities");
  assert(f.minObjects===undefined||Number.isSafeInteger(f.minObjects)&&f.minObjects>=1&&f.minObjects<=50,"Invalid evidence floor");
  assert(typeof f.pathPrefix==="string"&&
   new RegExp("^/"+f.locale+"/guides/[a-z0-9]+(?:-[a-z0-9]+)*-?$").test(f.pathPrefix),"Unsafe route prefix");
  assert(f.pathSuffix===undefined||typeof f.pathSuffix==="string"&&/^-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.pathSuffix),"Unsafe route suffix");
  for(const field of ["title","description"])if(f[field]!==undefined)assert(clean(f[field],280)&&!/[{}]/.test(f[field].replace(/\{(?:entity|count)\}/g,"")),"Invalid copy template");
  if(f.archiveRule!==undefined){
   const r=f.archiveRule;
   assert(r&&Number.isSafeInteger(r.minimumLots)&&r.minimumLots>=1&&r.minimumLots<=1218,"Invalid archived-support floor");
   assert(r.firstPartyFallback===undefined||Array.isArray(r.firstPartyFallback)&&r.firstPartyFallback.every(id),"Invalid first-party fallback");
  }
  if(f.ownerPath!==undefined){
   assert(canonical(f.ownerPath)?.startsWith("/"+f.locale+"/"),"Unsafe or cross-locale owner path");
  }
 }
 return {entities,families:defs,objects:sort(vetObjects,x=>x.id)};
}
function titleFor(f,labels){
 const label=labels.join(" · ");
 const headings={
  en:{identification:" identification guide",attribute:" reference",entity:" collector’s reference","archive-object":" documented object"},
  fr:{identification:" : guide d’identification",attribute:" : repères",entity:" : repères de collection","archive-object":" : pièce documentée"},
  nl:{identification:" herkennen",attribute:" : referentie",entity:" : verzamelaarsgids","archive-object":" : gedocumenteerd object"}
 };
 return label+headings[f.locale][f.kind];
}
function descriptionFor(f,count){
 return {fr:"Examinez "+count+" exemples documentés, comparez les indices et distinguez les pièces d’archive des offres.",
 en:"Compare "+count+" documented examples and their identification clues. Archive examples are not current offers.",
 nl:"Vergelijk "+count+" gedocumenteerde voorbeelden en herkenningskenmerken. Archiefstukken zijn niet te koop."}[f.locale];
}
function projection(input,occupied=[],engineOwners=[]) {
 const data=profile(input), jobs=[];
 const occ=new Set(occupied.map(x=>{const p=canonical(x);assert(p,"Unsafe occupied path");return p;}));
 const builtIn=new Set(engineOwners.map(x=>x.path));
 for(const o of data.objects){
  assert(occ.has(canonical(o.sourcePath)),"Source not in verified route registry");
  assert(o.observations.every(v=>canonical(v.sourcePath)===canonical(o.sourcePath)),"Observation not bound to the reviewed object's source");
 }
 for(const f of data.families){
  const required=f.requiredEntityIds??[];
  const eligible=data.objects.filter(o=>required.every(q=>o.entityIds.includes(q)));
  const groups=new Map();
  const add=(key,objects,display)=>groups.set(key,{objects,display});
  if(f.kind==="archive-object"){
   for(const o of eligible)if(o.sourcePath.includes("/archive/"))add(o.id,[o],[o.label]);
  }else if(f.entityKind){
   for(const e of sort(data.entities.values(),x=>x.id)){
    if(e.kind!==f.entityKind)continue;
    const matches=eligible.filter(o=>o.entityIds.includes(e.id));
    if(matches.length)add(e.id,matches,[...required.filter(i=>i!==e.id).map(i=>data.entities.get(i).label),e.label]);
   }
  }else if(required.length){
   // The required set defines an atomic multi-attribute intent; permutations don't create extra routes.
   add([...required].sort(cmp).join("-"),eligible,sort(required,x=>x).map(i=>data.entities.get(i).label));
  }else throw Error("Family needs typed entity or required IDs: "+f.id);
  for(const [key,g] of groups){
   const generated=f.pathPrefix.replace(/-?$/,"-")+key+(f.pathSuffix??"")+".html";
   assert(GUIDE.test(generated),"Generated route violates shared guide boundary");
   const owner=canonical(f.ownerPath);
   const archiveTarget=f.kind==="archive-object"?canonical(g.objects[0].sourcePath):null;
   const canonicalPath=owner??archiveTarget??generated;
   // For own existing /guides routes the shared preview writes only a local mirror. All other
   // owner locations keep original canonical, and have a disposable private guide preview route.
   const route=owner&&GUIDE.test(owner)?owner:generated;
   const tokens={entity:g.display.join(" · "),count:String(g.objects.length)};
   const copy=(template,fallback)=>template?.replace(/\{(entity|count)\}/g,(_,k)=>tokens[k])??fallback;
   const title=copy(f.title,titleFor(f,g.display));
   const description=copy(f.description,descriptionFor(f,g.objects.length));
   const ids=new Set(g.objects.flatMap(x=>x.entityIds));
   const errors=[];
   const supportMap=Object.hasOwn(input.archiveSupport??{},f.id)?input.archiveSupport[f.id]:{};
   const support=Object.hasOwn(supportMap,key)?supportMap[key]:0;
   assert(Number.isSafeInteger(support)&&support>=0,"Invalid archive support count");
   const eligibleVia=f.archiveRule?(support>=f.archiveRule.minimumLots?"normalized-archive-support":f.archiveRule.firstPartyFallback?.includes(key)?"first-party-anchor-only":"blocked-by-source-coverage"):"reviewed-first-party-only";
   if(eligibleVia==="blocked-by-source-coverage")errors.push("NO_NORMALIZED_ARCHIVE_SUPPORT");
   if(g.objects.length<(f.minObjects??1))errors.push("INSUFFICIENT_REVIEWED_OBJECTS");
   if(!g.objects.some(o=>o.observations.length))errors.push("NO_FIRST_PARTY_OBSERVATION");
   if(f.kind==="archive-object"&&!archiveTarget)errors.push("NO_REVIEWED_ARCHIVE_OWNER");
   if(archiveTarget&&!archiveTarget.startsWith("/"+f.locale+"/"))errors.push("ARCHIVE_OWNER_WRONG_LOCALE");
   if(archiveTarget&&f.ownerPath&&archiveTarget!==owner)errors.push("ARCHIVE_OWNER_MISMATCH");
   if(archiveTarget&&!occ.has(archiveTarget))errors.push("ARCHIVE_SOURCE_NOT_IN_REVIEWED_ROUTE_REGISTRY");
   if(f.ownerPath&&groups.size>1)errors.push("AMBIGUOUS_EXISTING_OWNER");
   if(owner&&!occ.has(owner))errors.push("OWNER_NOT_IN_REVIEWED_ROUTE_REGISTRY");
   if(builtIn.has(canonicalPath)||builtIn.has(route))errors.push("EXISTING_ENGINE_OWNER");
   if((occ.has(route)&&route!==owner)||(!owner&&!archiveTarget&&occ.has(canonicalPath)))errors.push("OCCUPIED_ROUTE");
   const page={path:route,locale:f.locale,intentId:"archive:"+f.id+":"+key,
    family:"archive-preview",familyId:f.id,kind:f.kind,mode:owner||archiveTarget?"reuse":"new",
    title,description,ownerPath:owner??archiveTarget,canonicalPath,familyKey:key};
   jobs.push({page,objects:g.objects,entities:sort([...ids].map(i=>data.entities.get(i)),e=>e.id),errors,archiveAdmission:{lots:support,basis:eligibleVia}});
  }
 }
 // Deny every ambiguous candidate instead of resolving a collision by input order.
 const count=new Map(), intent=new Map();
 for(const j of jobs.filter(j=>!j.errors.length)){
  for(const p of new Set([j.page.path,j.page.canonicalPath]))count.set(p,(count.get(p)??0)+1);
  // A distinct slug does not make the same specimen scope and family intent distinct.
  const signature=[j.page.locale,j.page.kind,j.objects.map(x=>x.id).join(","),j.page.familyKey].join("|");
  j.signature=signature;intent.set(signature,(intent.get(signature)??0)+1);
 }
 for(const j of jobs.filter(j=>!j.errors.length)){
  if([j.page.path,j.page.canonicalPath].some(p=>count.get(p)>1))j.errors.push("ROUTE_OR_CANONICAL_COLLISION");
  if(intent.get(j.signature)>1)j.errors.push("DUPLICATE_INTENT_EVIDENCE");
 }
 const accepted=jobs.filter(j=>!j.errors.length);
 for(const j of accepted){
  const p=j.page;
  const estate=new Set(j.entities.map(e=>e.id));
  const links=accepted.filter(q=>q!==j&&q.page.locale===p.locale&&q.page.canonicalPath!==p.canonicalPath)
   .map(q=>({q,score:q.entities.filter(e=>estate.has(e.id)).length}))
   .filter(x=>x.score).sort((a,b)=>b.score-a.score||cmp(a.q.page.canonicalPath,b.q.page.canonicalPath))
   .slice(0,4).map(({q})=>({label:q.page.title,href:q.page.path,kind:"preview",proposedCanonicalPath:q.page.canonicalPath}));
  const seen=new Set(links.map(x=>x.href));
  for(const o of j.objects){
   if(seen.has(o.sourcePath)||o.sourcePath===p.path||links.length>=8)continue;
   seen.add(o.sourcePath);links.push({label:o.label,href:o.sourcePath,kind:"first-party-source"});
  }
  j.related=links;
  j.metadata={title:p.title,description:p.description,robots:"noindex,nofollow",
   canonical:p.ownerPath?BASE+p.ownerPath:null,proposedCanonical:BASE+p.canonicalPath,locale:p.locale};
  const home={en:"Home",fr:"Accueil",nl:"Start"}[p.locale];
  const guides={en:"Guides",fr:"Guides",nl:"Gidsen"}[p.locale];
  j.breadcrumbs=[{label:home,path:"/"+p.locale+"/"},{label:guides,path:"/"+p.locale+"/guides/"},{label:p.title,path:p.canonicalPath}];
  j.structuredData={"@context":"https://schema.org","@graph":[
   {"@type":p.kind==="archive-object"?"WebPage":"CollectionPage",name:p.title,url:BASE+p.canonicalPath,inLanguage:p.locale,description:p.description},
   {"@type":"BreadcrumbList",itemListElement:j.breadcrumbs.map((b,i)=>({"@type":"ListItem",position:i+1,name:b.label,item:BASE+b.path}))}
  ]};
  // This is a review proposal, not indexing authorization. Approved existing URLs need no added sitemap row.
  j.sitemapEligible=p.mode==="new";
  j.sitemapDecision=p.mode==="new"?"proposed-review-only":"preserve-existing-entry";
 }
 return jobs;
}
function build(enginePath,input,{render,occupied=[]}={}) {
 assert(typeof render==="function","Shared archive renderer required");
 const engine=require(path.resolve(enginePath));
 const jobs=projection(input,occupied,engine.defaults?.owners??[]);
 const accepted=jobs.filter(j=>!j.errors.length), lookup=new Map(accepted.map(j=>[j.page.intentId,j]));
 const reuse=new Set(accepted.filter(j=>j.page.mode==="reuse"&&j.page.path===j.page.ownerPath).map(j=>j.page.path));
 const cfg={...engine.defaults,occupied:occupied.map(canonical).filter(p=>!reuse.has(p)),
  extensions:[()=>jobs.map(j=>({page:j.page,specimens:[],result:{previewAccepted:!j.errors.length,errors:j.errors,
   releaseAllowed:false,sitemapWriteAllowed:false,keepPublicPathAtZeroStock:true,ctaOfferIds:[]}}))],
  renderers:{"archive-preview":({page})=>{
    const j=lookup.get(page.intentId);
    const html=render({page,objects:j.objects,entities:j.entities,related:j.related,metadata:j.metadata,breadcrumbs:j.breadcrumbs,
     structuredData:j.structuredData,sitemapEligible:j.sitemapEligible,sitemapDecision:j.sitemapDecision});
    assert(typeof html==="string"&&/<meta\s+name=["']robots["']\s+content=["']noindex(?:\s*,\s*nofollow)?["']/i.test(html),
     "Renderer must provide a noindex preview");
    return html;
  }}};
 const result=engine.build({version:"CC-PSEO/1",mode:"private-preview-input",specimens:[]},cfg);
 result.manifest.archiveRoutes=accepted.map(j=>({intentId:j.page.intentId,route:j.page.path,canonicalPath:j.page.canonicalPath,
  mode:j.page.mode,sitemapEligibility:j.sitemapDecision,keepPublicPathAtZeroStock:true,metadata:j.metadata,breadcrumbs:j.breadcrumbs,
  structuredData:j.structuredData,related:j.related,archiveAdmission:j.archiveAdmission}));
 assert(!result.manifest.productionWrites.length&&!result.manifest.productionSitemapRoutes.length,"Preview cannot publish");
 return result;
}
module.exports={build,projection,VERSION};
