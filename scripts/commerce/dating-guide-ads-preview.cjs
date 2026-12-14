"use strict";
const fs=require("node:fs"),path=require("node:path");
const {placement,shopCTA,shop,localized}=require("./internal-ads-view.cjs");
const {publishedStockSnapshot}=require("./internal-ads.cjs");
const HOST="https://cookandcollect.eu";
function one(html,pattern,replace) {
  const re=new RegExp(pattern.source,pattern.flags.includes("g")?pattern.flags:pattern.flags+"g");
  if([...html.matchAll(re)].length!==1) throw Error("Dating Guide preview boundary changed: "+pattern);
  return html.replace(re,replace);
}
const PROFILES=Object.freeze({
  lead:{maker:"le-creuset",category:"Cocottes"},
  shape:{maker:"le-creuset",category:"Cocottes"},
  lid:{maker:"le-creuset",category:"Cocottes"},
  rail:{maker:"le-creuset",category:"Cocottes"}
});
function renderPreview(html,{locale,manifest,snapshot,visitSeed,now}) {
  const x=localized(locale);
  if(typeof visitSeed!=="string"||!visitSeed||visitSeed.length>110) throw Error("Invalid preview visit seed");
  const target=`${HOST}/${locale}/guides/le-creuset-dating-guide.html`;
  if(!html.includes(`<link rel="canonical" href="${target}">`)||!html.includes(`<html lang="${locale}"`))
    throw Error("Unexpected guide locale or canonical");
  if (html.includes("data-cc-cro-slot") || html.includes('content="noindex')) throw Error("Expected live baseline HTML");
  const block=(format,slot)=>placement(manifest,snapshot,{locale,now,visitSeed:visitSeed+":"+slot,context:PROFILES[slot],format,section:slot,preview:true})
    .replace(/(href|src)="\//g,`$1="${HOST}/`);
  let result=one(html,/<p class="guide-shop-links" data-dating-quick-links>[\s\S]*?<\/p>/,()=>shopCTA(locale).replace(/href="\//g,`href="${HOST}/`));
  result=one(result,/<p class="guide-intro">/,m=>block("lead","lead")+m);
  for (const [step,slot] of [[2,"shape"],[6,"lid"]]) {
    const marker=new RegExp(`<section class="guide-section" id="dating-step-${step}"`);
    result=one(result,marker,m=>block("inline",slot)+"\n      "+m);
  }
  // Existing shared guide footer is a commerce surface. Don't retain a stale
  // listing item/availability grid or premium promotional CTA in this preview.
  // Editorial text, archive links and global navigation are not modified.
  const replaceHref=m=>m.replace(/href="\.\.\/(?:curatedselection|curated-selection\.html)"/,`href="${HOST}${shop(locale)}"`).replace(/(<a[^>]*>).*?(<\/a>)/,(_,a,b)=>a+x.store+b);
  result=one(result,/<p class="guide-cta"><a href="\.\.\/(?:curatedselection|curated-selection\.html)">[^<]*<\/a><\/p>/,replaceHref);
  result=one(result,/<section class="guide-section guide-shop" aria-labelledby="guide-shop-heading">[\s\S]*?<\/section>/,existing=>{
    const heading=existing.match(/<h2 id="guide-shop-heading">[^<]*<\/h2>/)?.[0];
    if(!heading)throw Error("Missing existing guide shop heading");
    return `<section class="guide-section guide-shop" aria-labelledby="guide-shop-heading">${heading}<p class="guide-shop-links"><a href="${HOST}${shop(locale)}">${x.store}</a></p></section>`;
  });
  result=one(result,/<main>/,()=>'<main class="cc-cro-main">');
  result=one(result,/<\/article>\s*<\/main>/,()=>`</article>\n${block("mobile","rail")}\n${block("desktop","rail")}\n</main>`);
  // Preview is offline/shareable: original relative imagery and styles resolve
  // to public source, while the feature CSS and JS travel with the preview.
  result=result.replace(/(src|href)="\.\.\/\.\.\/(img|css|items)\//g,`$1="${HOST}/$2/`);
  result=one(result,/<script\b[^>]*\bsrc="[^"]*\/js\/track\.js[^"]*"[^>]*><\/script>/,()=>"<!-- Analytics intentionally disabled in private preview. -->");
  result=one(result,/<\/head>/,()=>'<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="../../css/internal-ads.css"><script defer src="../../js/internal-ads.js"></script>\n</head>');
  return result;
}
if(require.main===module){
  const [inputs,catalogPath,output,mode]=process.argv.slice(2);
  if(!inputs||!catalogPath||!output||!["sample","empty"].includes(mode)||!path.resolve(output).startsWith(require("node:os").tmpdir()+path.sep))
    throw Error("Usage: node script INPUT_DIR PUBLIC_MANIFEST /tmp/output sample|empty. Never use for site build.");
  const manifest=JSON.parse(fs.readFileSync(catalogPath,"utf8"));
  const now=Date.now();
  // The review file is not a fetch-at-visit adapter. Use the actual capture time
  // of this local manifest and age out old review inputs rather than laundering them.
  const snapshot=mode==="sample"?publishedStockSnapshot(manifest,Math.floor(fs.statSync(catalogPath).mtimeMs)):null;
  const seed=require("node:crypto").randomUUID();
  for(const locale of ["en","fr"]){
    const file=path.join(locale,"guides","le-creuset-dating-guide.html");
    const html=fs.readFileSync(path.join(inputs,file),"utf8");
    fs.mkdirSync(path.join(output,path.dirname(file)),{recursive:true});
    fs.writeFileSync(path.join(output,file),renderPreview(html,{locale,manifest,snapshot,visitSeed:seed,now}));
  }
  for(const asset of ["css/internal-ads.css","js/internal-ads.js"]){fs.mkdirSync(path.join(output,path.dirname(asset)),{recursive:true});fs.copyFileSync(path.resolve(__dirname,"../..",asset),path.join(output,asset));}
}
module.exports={renderPreview};
