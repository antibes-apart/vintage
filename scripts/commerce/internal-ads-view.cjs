"use strict";
const {recommend}=require("./internal-ads.cjs");
const I18N={
  en:{store:"Browse the regular shop",label:"From the Cook & Collect shop",read:"Compare vintage cocotte lids",dismiss:"Close shop recommendation",demo:"Preview only — catalogue snapshot",
      lead:"A piece from the shop",shape:"Explore different cocotte shapes",lid:"Explore lidded cocottes",available:"Available",view:"View piece",rail:"Our shop"},
  fr:{store:"Voir la boutique",label:"Dans la boutique Cook & Collect",read:"Comparer les couvercles de cocottes vintage",dismiss:"Fermer la recommandation boutique",demo:"Aperçu : catalogue à la date du test",
      lead:"Une pièce de la boutique",shape:"Explorer les formes de cocottes",lid:"Découvrir les cocottes avec couvercle",available:"Disponible",view:"Voir la pièce",rail:"Notre boutique"}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function localized(locale) {
  if (!Object.hasOwn(I18N,locale)) throw Error("Unsupported locale");
  return I18N[locale];
}
const shop=locale=>locale==="fr"?"/fr/":"/";
function shopCTA(locale) {
  const x=localized(locale);
  const archive=`/${locale}/archive/reference-archive-cocottes.html#cc-cocotte-lid-compare`;
  return `<p class="cc-cro-actions" data-dating-quick-links><a class="cc-cro-button" data-cc-cro-fallback href="${shop(locale)}">${x.store}</a><a href="${archive}">${x.read}</a></p>`;
}
function placement(manifest,snapshot,{locale,now,visitSeed,context,format,section,heading:override,preview=false,onProducts,shopLink=true,selectItem=false}) {
  const x=localized(locale);
  if (!["lead","inline","mobile","desktop"].includes(format)) throw Error("Unsupported placement");
  const items=recommend(manifest,snapshot,context,{locale,now,visitSeed,limit:["inline","desktop"].includes(format)?2:1});
  if (!items.length) return "";
  onProducts?.(items);
  const floating=format==="mobile"||format==="desktop";
  const heading=typeof override==="string"&&override.trim()?esc(override):format==="lead"?x.lead:format==="inline"?(section==="lid"?x.lid:x.shape):x.rail;
  const cards=items.map(p=>`<li><a class="cc-cro-card" href="${esc(p.href)}"${selectItem?` data-select-item data-item-id="${esc(p.id)}"`:""}><img src="${esc(p.image)}" width="${format==="mobile"?64:320}" height="${format==="mobile"?64:240}" loading="lazy" decoding="async" alt=""><span class="cc-cro-card-copy"><span class="cc-cro-card-name" lang="${p.titleLanguage}">${esc(p.title)}</span><strong>${esc(p.price)}</strong>${floating?"":`<span class="cc-cro-availability">${x.available}</span>`}<span class="cc-cro-card-link">${x.view} <span aria-hidden="true">→</span></span></span></a></li>`).join("");
  return `<aside class="cc-cro-slot cc-cro-${format}" data-cc-cro-slot="${format}" aria-label="${heading}"${floating?" hidden":""}><div class="cc-cro-slot-heading"><span>${heading}</span>${floating?`<button type="button" class="cc-cro-close" data-cc-cro-dismiss aria-label="${x.dismiss}">×</button>`:""}</div>${preview?`<p class="cc-cro-demo">${x.demo}</p>`:""}<ul>${cards}</ul>${shopLink&&(format==="inline"||format==="desktop")?`<a class="cc-cro-shop-link" href="${shop(locale)}">${x.store} <span aria-hidden="true">→</span></a>`:""}</aside>`;
}
module.exports={placement,shopCTA,shop,localized};
