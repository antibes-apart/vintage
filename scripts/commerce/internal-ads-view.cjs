"use strict";
const {recommend}=require("./internal-ads.cjs");
const I18N={
  en:{store:"Browse the regular shop",label:"From the Cook & Collect shop",read:"Compare vintage cocotte lids",dismiss:"Close shop recommendation",demo:"Preview only — stock not confirmed"},
  fr:{store:"Voir la boutique",label:"Dans la boutique Cook & Collect",read:"Comparer les couvercles de cocottes vintage",dismiss:"Fermer la recommandation boutique",demo:"Aperçu uniquement : stock non confirmé"}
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
function placement(manifest,snapshot,{locale,now,visitSeed,context,format,preview=false}) {
  const x=localized(locale);
  if (!["inline","mobile","desktop"].includes(format)) throw Error("Unsupported placement");
  const items=recommend(manifest,snapshot,context,{locale,now,visitSeed,limit:format==="inline"?2:1});
  if (!items.length) return "";
  const floating=format!=="inline";
  const cards=items.map(p=>`<li><a class="cc-cro-card" href="${esc(p.href)}"><img src="${esc(p.image)}" width="64" height="64" loading="lazy" decoding="async" alt=""><span class="cc-cro-card-copy"><span class="cc-cro-card-name" lang="${p.titleLanguage}">${esc(p.title)}</span><strong>${esc(p.price)}</strong></span></a></li>`).join("");
  return `<aside class="cc-cro-slot cc-cro-${format}" data-cc-cro-slot="${format}" aria-label="${x.label}"${floating?" hidden":""}><div class="cc-cro-slot-heading"><span>${x.label}</span>${floating?`<button type="button" class="cc-cro-close" data-cc-cro-dismiss aria-label="${x.dismiss}">×</button>`:""}</div>${preview?`<p class="cc-cro-demo">${x.demo}</p>`:""}<ul>${cards}</ul></aside>`;
}
module.exports={placement,shopCTA,shop,localized};
