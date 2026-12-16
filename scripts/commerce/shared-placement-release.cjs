"use strict";

const fs=require("node:fs"),path=require("node:path");
const {resolve,atExistingShopCta}=require("./shared-placement-preview.cjs");
const {shop,localized}=require("./internal-ads-view.cjs");
const cohort=require("./shared-placement-rollout.json");
const SITE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function exactly(html,re,fn){
 if([...html.matchAll(new RegExp(re.source,"g"))].length!==1)throw Error("Shared placement boundary changed: "+re);
 return html.replace(re,fn);
}
function releaseSharedShell(html,page,approvedRoutes){
 const profile=resolve(page,approvedRoutes);
 if(profile.status!=="eligible")throw Error("Shared placement route not eligible: "+page.route+" "+profile.status);
 const {locale,mode,context,heading,keepShopCta}=profile;
 if(!html.includes(`<html lang="${locale}"`)||
    !html.includes(`rel="canonical" href="${SITE}${page.route}"`)||
    /cc-shared-placement-preview|data-cc-cro-pilot|data-cc-cro-shared|name="robots"[^>]*noindex/i.test(html))
   throw Error("Unexpected shared placement owner: "+page.route);
 let result=html;
 let excludeIds=[];
 // Replace only the old commercial strip; never remove archive evidence or
 // gallery markup. Keep the existing headings and a progressive shop fallback.
 if(mode==="guide"&&!keepShopCta){
   result=exactly(result,/<section class="guide-section guide-shop[^"]*"[^>]*>[\s\S]*?<\/section>/,old=>{
    if(old.includes("data-mixed-piece-cards")){
      // These item cards document markings alongside an archive specimen.
      // Keep that evidence; do not recommend the same physical pieces twice.
      excludeIds=[...old.matchAll(/href="\.\.\/collection\/([a-z0-9-]+)\.html"/g)].map(m=>m[1]);
      return old;
    }
    const title=old.match(/<h2\b[^>]*>[^<]*<\/h2>/)?.[0];
    const id=old.match(/aria-labelledby="([^"]+)"/)?.[1];
    if(!title||!id)throw Error("Legacy guide shop heading missing");
    const makerCollection = "../shop/vintage-le-creuset.html";
    const hasMakerCollection = locale === "en" && old.includes(`href="${makerCollection}"`);
    const target = hasMakerCollection ? makerCollection : shop(locale);
    const label = hasMakerCollection ? "Explore the Le Creuset collection" : localized(locale).store;
    return `<section class="guide-section guide-shop guide-shop-empty" aria-labelledby="${esc(id)}">${title}<p class="guide-shop-links"><a href="${esc(target)}" data-cc-cro-fallback>${esc(label)}</a></p></section>`;
   });
 }else if(mode==="archive"){
   if(!/archive-(?:not-for-sale|hub-banner)/.test(result))throw Error("Missing archive-only label");
   const old=/<section class="archive-available"[^>]*>[\s\S]*?<\/section>/;
   if(old.test(result))result=exactly(result,old,()=>"");
 }
 const htmlAttrs=`data-cc-cro-shared="${locale}" data-cc-cro-owner="${esc(page.route)}" data-cc-cro-category="${esc(context.category)}" data-cc-cro-heading="${esc(heading??localized(locale).label)}"`+
  (excludeIds.length?` data-cc-cro-exclude="${excludeIds.map(esc).join(",")}"`:"")+
  (context.maker?` data-cc-cro-maker="${esc(context.maker)}"`:"")+
  (context.model?` data-cc-cro-model="${esc(context.model)}"`:"")+
  (keepShopCta?` data-cc-cro-keep-shop="1" data-list="guide:${esc(path.basename(page.route,".html"))}"`:"");
 const content=`<div class="cc-cro-shared-wrap" ${htmlAttrs}><template data-cc-cro-mount="shared"></template></div>`;
 result=keepShopCta?atExistingShopCta(result,keepShopCta,content+"\n",true):exactly(result,/<\/main>/,()=>content+"\n</main>");
 return exactly(result,/<\/head>/,()=>'<link rel="stylesheet" href="/css/internal-ads.css"><script defer src="/js/cc-cro-dating-pilot.js"></script>\n</head>');
}
function rollout(root,settings=cohort){
 const urls=(file)=>[...fs.readFileSync(path.join(root,file),"utf8").matchAll(/<loc>https:\/\/cookandcollect\.eu([^<]+)<\/loc>/g)].map(m=>m[1]);
 const sitemap=new Set([...urls("sitemap.xml"),...urls("sitemap-archive.xml")]);
 const pages=settings.guides.map(route=>({route,kind:"editorial"}));
 for(const locale of ["fr","en"]){
  for(const slug of settings.archiveThemes)pages.push({route:`/${locale}/archive/${slug}.html`,kind:"archive-theme"});
  for(const slug of settings.archiveSpecimens){
   if(!/^[a-z0-9][a-z0-9-]+$/.test(slug))throw Error("Invalid specimen slug");
   const record=JSON.parse(fs.readFileSync(path.join(root,"archive",slug,"info.json"),"utf8"));
   pages.push({route:`/${locale}/archive/${slug}.html`,kind:"archive-specimen",record});
  }
 }
 if(new Set(pages.map(p=>p.route)).size!==pages.length)throw Error("Duplicate shared release owner");
 // Validate all selected owners before any writes. Keep the sitemap unchanged.
 const outputs=pages.map(page=>{
  if(!sitemap.has(page.route)||!/^\/(fr|en)\/(guides|archive)\/[a-z0-9-]+\.html$/.test(page.route))
   throw Error("Owner route missing or invalid: "+page.route);
  const target=path.join(root,page.route.slice(1));
  return [target,releaseSharedShell(fs.readFileSync(target,"utf8"),page,sitemap)];
 });
 for(const [target,html] of outputs)fs.writeFileSync(target,html);
 return pages.map(p=>p.route);
}
if(require.main===module&&process.env.CC_CRO_SHARED_ROLLOUT!=="0")
 console.log("Shared catalogue release owners: "+rollout(process.cwd()).length);
module.exports={releaseSharedShell,rollout};
