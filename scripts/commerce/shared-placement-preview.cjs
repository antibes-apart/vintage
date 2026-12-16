"use strict";
// Shared, opt-in post-render hook on real built PSEO owner HTML. Never writes
// to the site tree, rewrites canonicals or touches production Dating Guide.
const fs=require("node:fs"),path=require("node:path");
const profiles=require("./shared-placement-profiles.json");
const {publishedStockSnapshot}=require("./internal-ads.cjs");
const {placement}=require("./internal-ads-view.cjs");

const SITE="https://cookandcollect.eu";
const ROUTE=/^\/(fr|en)\/(guides|archive|shop)\/([a-z0-9][a-z0-9-]*)\.html$/;
const CATS=new Set(["Cocottes","Skillets & Pans","Saucepans & Casseroles","Baking & Serving Dishes","Terrines","Grill Pans","Fondues","Tea Light Holders","Copper","Spare Parts","Ice Buckets"]);
const MAKERS=new Set(["le-creuset","cousances","staub","mauviel","fontignac"]);
const PREVIEW='<meta name="cc-shared-placement-preview" content="1">';
const COPY={fr:{archive:"Pièces similaires disponibles en boutique",disclaimer:"Les pièces documentées dans l’archive ne sont pas à vendre."},
 en:{archive:"Similar pieces available in the shop",disclaimer:"The documented archive pieces are not for sale."}};

function resolve({route,kind,family,record,model},approvedRoutes){
 const m=typeof route==="string"&&ROUTE.exec(route);
 if(!m||!approvedRoutes?.has(route))return {status:"unknown-owner"};
 const [,locale,scope,slug]=m;
 if(slug==="le-creuset-dating-guide")return {status:"existing-pilot"};
 if(profiles.excludeExistingShop.includes(route))return {status:"existing-shop-grid"};
 const profile=(id)=>Object.hasOwn(profiles.families,id)?profiles.families[id]:null;
 if(scope==="guides"&&(kind==="editorial"||kind==="programmatic")){
  const id=Object.hasOwn(profiles.editorialOwners,route)?profiles.editorialOwners[route]:family;
  if(kind==="editorial"&&!Object.hasOwn(profiles.editorialOwners,route))return {status:"unconfigured-guide"};
  const cfg=profile(id);
  if(!cfg)return {status:"unconfigured-family"};
  if(model!==undefined&&(typeof model!=="string"||!/^[-a-z0-9]{1,60}$/.test(model)))return {status:"invalid-model"};
  return {status:"eligible",mode:"guide",locale,context:{category:cfg.category,...(cfg.maker?{maker:cfg.maker}:{}),...(model?{model,strictModel:true}:{})},heading:cfg.heading?.[locale], ...(Object.hasOwn(profiles.keepShopCta,route)?{keepShopCta:profiles.keepShopCta[route]}:{})};
 }
 if(scope==="archive"&&kind==="archive-theme"){
  const cfg=profile(Object.hasOwn(profiles.archiveThemes,slug)?profiles.archiveThemes[slug]:null);
  return cfg?{status:"eligible",mode:"archive",locale,context:{category:cfg.category},heading:COPY[locale].archive}:{status:"unconfigured-theme"};
 }
 if(scope==="archive"&&kind==="archive-specimen"){
  if(record?.schema_version!=="1"||record.slug!==slug||record.shop_item||!CATS.has(record.category))return {status:"insufficient-structured-evidence"};
  if(!MAKERS.has(record.brand)&&!(record.brand==="copper"&&record.category==="Copper"))return {status:"unresolved-maker"};
  return {status:"eligible",mode:"archive",locale,context:{category:record.category,...(record.brand!=="copper"?{maker:record.brand}:{})},heading:COPY[locale].archive};
 }
 return {status:"not-in-scope"};
}
function onlyOne(html,re,replace){
 if([...html.matchAll(new RegExp(re.source,"g"))].length!==1)throw Error("Preview boundary changed: "+re);
 return html.replace(re,replace);
}
// Preserve a just-reviewed editorial fallback and never put a second product
// grid next to it. Only a single regular category CTA is a valid boundary.
function atExistingShopCta(html, href, insert, mark=false) {
 if(!/^\.\.\/shop\/[a-z0-9-]+\.html$/.test(href))throw Error("Invalid existing shop CTA route");
 return onlyOne(html,/<section class="guide-section guide-shop guide-shop-empty"[^>]*>[\s\S]*?<\/section>/,old=>{
   const links=old.match(/<a\b[^>]*>/g)??[];
   if(links.length!==1||links[0].match(/\shref="([^"]+)"/)?.[1]!==href||/data-item-id=|data-cc-cro-/.test(old))
     throw Error("Existing CTA no longer matches approved fallback");
   return insert+(mark?old.replace(links[0],links[0].slice(0,-1)+" data-cc-cro-fallback>"):old);
 });
}
function compose({html,page,approvedRoutes,manifest,snapshot,now,visitSeed}){
 const result=resolve(page,approvedRoutes);
 if(result.status!=="eligible")return {...result,html:undefined,picks:[]};
 const {locale,context,mode,heading,keepShopCta}=result;
 if(typeof html!=="string"||!html.includes(`<html lang="${locale}"`)||
  !html.includes(`rel="canonical" href="${SITE}${page.route}"`)||html.includes(PREVIEW))
  return {status:"source-owner-mismatch",html:undefined,picks:[]};
 let picks=[],excludeIds=[];
 // Never place a second competing product grid; replace the old dedicated
 // guide/archive promo only in this offline output. Keep document specimens.
 let out=html;
 if(mode==="guide"){
   const old=/<section class="guide-section guide-shop[^"]*"[^>]*>[\s\S]*?<\/section>/;
   if(!keepShopCta&&old.test(out))out=onlyOne(out,old,block=>{
    if(!block.includes("data-mixed-piece-cards"))return "";
    excludeIds=[...block.matchAll(/href="\.\.\/collection\/([a-z0-9-]+)\.html"/g)].map(m=>m[1]);
    return block;
   });
 } else {
   const old=/<section class="archive-available"[^>]*>[\s\S]*?<\/section>/;
   if(old.test(out))out=onlyOne(out,old,()=>"");
   if(!/archive-(?:not-for-sale|hub-banner)/.test(out))return {status:"archive-label-missing",html:undefined,picks:[]};
 }
 const ads=placement(manifest,snapshot,{locale,context:{...context,excludeIds},format:"inline",heading,now,visitSeed,preview:true, shopLink:!keepShopCta,onProducts:v=>{picks=v.map(p=>p.id);}});
 out=keepShopCta?atExistingShopCta(out,keepShopCta,ads):onlyOne(out,/<\/main>/,()=>ads
   ? (mode==="archive"?`<p class="cc-shared-archive-note">${COPY[locale].disclaimer}</p>`:"")+ads+"\n</main>"
   : "</main>");
 // Remove the existing tracking script from a private file, rather than send
 // interactions to production. Preserve the actual site's SEO configuration.
 out=out.replace(/<script\b[^>]*\bsrc="[^"]*\/js\/track\.js[^"]*"[^>]*><\/script>/g,"");
 const robots=/<meta[^>]+name="robots"[^>]+noindex/i.test(out)?"":'<meta name="robots" content="noindex,nofollow">';
 out=onlyOne(out,/<\/head>/,()=>`${PREVIEW}${robots}<link rel="stylesheet" href="${SITE}/css/internal-ads.css"></head>`);
 out=out.replace(/(src|href)="\//g,`$1="${SITE}/`)
    .replace(/(src|href)="\.\.\/\.\.\/(img|css|items)\//g,`$1="${SITE}/$2/`);
 return {...result,status:picks.length?"stock-preview":"no-stock",html:out,picks};
}
function plan({siteRoot,recordsRoot,approvedRoutes}){
 const readRecord=(route)=>{
  const [, ,scope,slug]=ROUTE.exec(route)??[];
  if(scope!=="archive")return null;
  try {return JSON.parse(fs.readFileSync(path.join(recordsRoot,slug,"info.json"),"utf8"));} catch {return null;}
 };
 return [...approvedRoutes].sort().flatMap(route=>{
  const m=ROUTE.exec(route);
  if(!m)return [];
  const [, ,scope,slug]=m;
  if(scope==="shop"&&profiles.excludeExistingShop.includes(route))return [{route,kind:"editorial"}];
  if(scope==="guides"&&Object.hasOwn(profiles.editorialOwners,route))return [{route,kind:"editorial"}];
  if(scope==="archive"&&Object.hasOwn(profiles.archiveThemes,slug))return [{route,kind:"archive-theme"}];
  const record=readRecord(route);
  return record?[{route,kind:"archive-specimen",record}]:[];
 });
}
function run({siteRoot,recordsRoot,outRoot,mainXml,archiveXml,manifestPath,now=Date.now()}){
 for(const p of [siteRoot,recordsRoot])if(!fs.statSync(p).isDirectory())throw Error("Preview input must be a directory");
 outRoot=path.resolve(outRoot);const site=fs.realpathSync(siteRoot);
 if(outRoot===site||outRoot.startsWith(site+path.sep)||site.startsWith(outRoot+path.sep)||fs.existsSync(outRoot))throw Error("Use a new preview folder outside the built site");
 const approvedRoutes=new Set([mainXml,archiveXml].flatMap(f=>[...fs.readFileSync(f,"utf8").matchAll(/<loc>https:\/\/cookandcollect\.eu([^<]+)<\/loc>/g)].map(m=>m[1])));
 const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
 const snapshot=publishedStockSnapshot(manifest,Math.floor(fs.statSync(manifestPath).mtimeMs));
 const result=[];
 for(const page of plan({siteRoot,recordsRoot,approvedRoutes})){
  const decision=resolve(page,approvedRoutes);
  let html;
  if(decision.status==="eligible"){
   try{html=fs.readFileSync(path.join(site,page.route.slice(1)),"utf8");}catch{result.push({route:page.route,status:"missing-built-owner"});continue;}
  }
  const row=compose({html,page,approvedRoutes,manifest,snapshot,now,visitSeed:"shared-preview:"+page.route});
  if(row.html){const f=path.join(outRoot,page.route.slice(1));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,row.html);}
  result.push({route:page.route,status:row.status,productCount:row.picks.length});
 }
 fs.mkdirSync(outRoot,{recursive:true});
 fs.writeFileSync(path.join(outRoot,"review.json"),JSON.stringify(result,null,2)+"\n");
 return result;
}
if(require.main===module){
 const [siteRoot,recordsRoot,mainXml,archiveXml,manifestPath,outRoot]=process.argv.slice(2);
 if(!outRoot)throw Error("Use: node preview.cjs BUILT_SITE PUBLIC_RECORDS MAIN_XML ARCHIVE_XML CAPTURED_MANIFEST NEW_PREVIEW_DIR");
 const result=run({siteRoot,recordsRoot,outRoot,mainXml,archiveXml,manifestPath});
 console.log(JSON.stringify(result.reduce((counts,r)=>(counts[r.status]=(counts[r.status]??0)+1,counts),{})));
}
module.exports={resolve,compose,plan,run,atExistingShopCta};
