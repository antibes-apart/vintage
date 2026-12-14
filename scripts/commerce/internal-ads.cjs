"use strict";

// No I/O: callers must fetch/revalidate the authoritative public build manifest.
// Owner stock states are Available and Sold; there is no reservation service.
const ID = /^[a-z0-9][a-z0-9-]{0,119}$/;
const COVER = /^(?:[\w][\w.-]*)\.(?:jpg|jpeg|png|webp|avif)$/i;
const PRICE = /^(?:€\s*[1-9]\d*(?:[.,]\d{1,2})?|[1-9]\d*(?:[.,]\d{1,2})?\s*€)$/;
const DAY = 86_400_000;
const SNAPSHOT_MAX_AGE_MS = 5 * 60_000;
const SHAPES = new Set(["round","oval","rectangular"]);
const CATEGORIES = new Set([
  "Cocottes","Skillets & Pans","Saucepans & Casseroles","Baking & Serving Dishes",
  "Terrines","Grill Pans","Fondues","Tea Light Holders","Copper","Spare Parts","Ice Buckets"
]);

function freshInventory(snapshot, now) {
  if (snapshot?.source !== "published-catalogue" || !Array.isArray(snapshot.records) ||
      !Number.isSafeInteger(snapshot.checkedAt) ||
      snapshot.checkedAt > now || now - snapshot.checkedAt > SNAPSHOT_MAX_AGE_MS) return null;
  const stock = new Map();
  for (const row of snapshot.records) {
    if (typeof row?.id !== "string" || !ID.test(row.id)) continue;
    // Duplicate status rows are ambiguous, even if they agree.
    stock.set(row.id, stock.has(row.id) ? null : row);
  }
  return stock;
}

function publishedStockSnapshot(manifest, checkedAt) {
  // Call with the completed response's verified fetch/revalidation time, not
  // a persisted manifest read back or a timestamp reset during rendering.
  if (!Array.isArray(manifest?.items) || !Number.isSafeInteger(checkedAt)) return null;
  return {source:"published-catalogue",checkedAt,records:manifest.items
    .filter(x=>typeof x?.id==="string"&&ID.test(x.id))
    .map(x=>({id:x.id,availability:x.sold===true?"sold":x.sold===false?"available":"unknown"}))};
}

function eligibleProducts(manifest, snapshot, {locale, now=Date.now()}={}) {
  if (!["fr","en"].includes(locale) || !Number.isSafeInteger(now) ||
      !Array.isArray(manifest?.items) || !Array.isArray(manifest.selection) ||
      manifest.selection.some(row => typeof row?.id !== "string" || !ID.test(row.id))) return [];
  const stock = freshInventory(snapshot, now);
  if (!stock) return [];
  const curated = new Set(manifest.selection.map(row=>row.id));
  const counts = new Map();
  for (const row of manifest.items) counts.set(row?.id, (counts.get(row?.id) ?? 0) + 1);
  const output = [];
  for (const item of manifest.items) {
    const id = item?.id;
    if (typeof id !== "string" || !ID.test(id) || counts.get(id) !== 1 || curated.has(id)) continue;
    const status = stock.get(id);
    if (status?.availability !== "available" ||
        (item.curated !== undefined && item.curated !== false) || item.sold !== false || item.directSale !== true ||
        (item.reserved !== undefined && item.reserved !== false) ||
        (item.hidden !== undefined && item.hidden !== false) ||
        (item.forSale !== undefined && item.forSale !== true) ||
        (item.status !== undefined && item.status !== "Available")) continue;
    // Items use distinct assets under items/<id>; this cannot accept selection media,
    // a remote host, or an archive URL. Do not copy URLs out of arbitrary input.
    const cover = item.cover;
    const prefix = `items/${id}/`;
    if (typeof cover !== "string" || !cover.startsWith(prefix) ||
        !COVER.test(cover.slice(prefix.length)) || !Array.isArray(item.images) ||
        !item.images.includes(cover) || typeof item.price !== "string" ||
        !PRICE.test(item.price.trim()) || typeof item.title !== "string" || !item.title.trim()) continue;
    const frTitle = locale === "fr" && typeof item.fr?.title === "string" && item.fr.title.trim();
    const title = frTitle || item.title.trim();
    output.push({
      id, title, titleLanguage: frTitle ? "fr" : (item.language === "fr" ? "fr" : "en"),
      price: item.price.trim(), href: `/${locale}/collection/${id}.html`, image: `/${cover}`,
      ...categorize(item), ...(SHAPES.has(item.catalogShape)?{shape:item.catalogShape}:{}), addedAt: Number.isSafeInteger(status.addedAt) && status.addedAt >= 0 &&
        status.addedAt <= snapshot.checkedAt ? status.addedAt : null
    });
  }
  return output;
}

// Product categorization is independent of page copy. No historical claims are
// generated. When both names occur, keep the separate Cousances catalogue lane.
function categorize(item) {
  const title = typeof item?.title === "string" ? item.title.toLowerCase() : "";
  const category = CATEGORIES.has(item?.category) ? item.category : null;
  // A maker on a lid is not a maker attribution for the vessel, even if its
  // shop routing label groups it with that brand. No change to the listing.
  const partOnly = /\bwith (?:a )?le[ -]+creuset lid\b|\bcouvercle le[ -]+creuset\b/i.test(title);
  if(partOnly) return {maker:null,category,model:null};
  let maker = typeof item?.catalogBrand === "string" && ID.test(item.catalogBrand) ? item.catalogBrand : null;
  if (!maker && !/\b(?:style|unmarked|unconfirmed|unknown|uncertain|non attribu|sans marque|labeled as|labelled as)\b/i.test(title)) {
    if (/\bcousances\b/.test(title)) maker="cousances";
    else if (/\ble[ -]+creuset\b/.test(title) && !/\b(?:lid|couvercle)\s+(?:only|le[ -]+creuset)|\bwith le[ -]+creuset lid\b/.test(title)) maker="le-creuset";
    else if (/\bmauviel\b/.test(title)) maker="mauviel";
    else if (/\bstaub\b/.test(title)) maker="staub";
    else if (/\bfontignac\b/.test(title)) maker="fontignac";
  }
  const model = typeof item?.catalogModel === "string" && ID.test(item.catalogModel) ? item.catalogModel : null;
  return {maker,category,model};
}

function contextScore(product, context={}) {
  if (!context || typeof context !== "object") return 0;
  const shape = SHAPES.has(context.shape) ? context.shape : null;
  const maker = typeof context.maker === "string" && ID.test(context.maker) ? context.maker : null;
  const category = CATEGORIES.has(context.category) ? context.category : null;
  const model = typeof context.model === "string" && ID.test(context.model) ? context.model : null;
  if ((context.maker != null && !maker) || (context.category != null && !category) ||
      (context.model != null && !model) || (context.shape != null && !shape) || (!maker && !category && !shape) ||
      (shape && product.shape !== shape) ||
      (maker && product.maker !== maker) || (category && product.category !== category) ||
      (context.strictModel === true && (!model || product.model !== model)) ||
      (context.excludeId === product.id || (Array.isArray(context.excludeIds)&&context.excludeIds.includes(product.id)))) return 0;
  return (shape ? 2 : 0) + (maker ? 4 : 0) + (category ? 2 : 0) + (model && product.model === model ? 8 : 0);
}

// A small deterministic uniform value keyed by ephemeral visit seed and product.
// Each equal-relevance tier uses a weighted draw without replacement; all items
// still rotate. Nothing is persisted or sent over the network by this module.
function visitRandom(key) {
  let n=2166136261;
  for (const ch of key) n=Math.imul(n ^ ch.codePointAt(0),16777619);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (((n^(n>>>16))>>>0)+1)/4294967297;
}
function recommend(manifest, snapshot, context={}, options={}) {
  const {locale,now=Date.now(),visitSeed,limit=3} = options;
  if (typeof visitSeed !== "string" || !visitSeed || visitSeed.length > 128 ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 12) return [];
  return eligibleProducts(manifest,snapshot,{locale,now}).map(product=>{
    const score=contextScore(product,context);
    const age=product.addedAt===null ? 0 : Math.min(1,(now-product.addedAt)/(180*DAY));
    return {product,score,draw:-Math.log(visitRandom(visitSeed+"\0"+product.id))/(1+age)};
  }).filter(row=>row.score>0)
    .sort((a,b)=>b.score-a.score || a.draw-b.draw || a.product.id.localeCompare(b.product.id))
    .slice(0,limit).map(row=>row.product);
}
module.exports={eligibleProducts,categorize,contextScore,recommend,publishedStockSnapshot,SNAPSHOT_MAX_AGE_MS};
