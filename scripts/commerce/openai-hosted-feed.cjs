'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {SITE,bytesHash,eur,mapDiscovery,serialize}=require('./openai-discovery-feed.cjs');
const rollout=require('./openai-hosted-rollout.json');
const {reviewedNewCondition,reviewedMixedUsedSet}=require('./reviewed-product-condition.cjs');
const approvedFacts=require('./openai-reviewed-product-facts.json');
const ROUTE='feeds/openai-products.csv';
const EUROPE_ROUTE='feeds/openai-products-europe.csv';
// Owner-requested destinations for the independently hosted candidate, not
// Business Hub permissions. France must remain exclusive to the connected feed.
const EUROPE_TARGETS=Object.freeze(['AT','BE','DE','ES','GB','IT','NL','PL','PT','RO']);
const previewMarket=Object.freeze({profile:'merchant-confirmed',storeCountry:'FR',currency:'EUR',locale:'en',approvedTargets:['FR']});
const unavailable=/^(?:sold|reserved|withdrawn|removed|draft|hidden|unavailable|out[_ -]of[_ -]stock)$/i;
const blockedCondition=/\b(?:never used|unused|brand new|new old stock|new in (?:the |its )?(?:original )?(?:box|packaging)|jamais utilis[ée]e?|neuf|neuve)\b/i;
const sourceFile=(x,lane)=>(lane?'selection':'items')+'/'+x.id+'/info.json';
const factBasis=(x,lane)=>bytesHash(Buffer.from(JSON.stringify([
 x.title,x.description,x.language??null,lane?.title??null,lane?.description??null,
 lane?.maker??null,lane?.marks??null,lane?.condition??null
])));
const isBlocked=x=>x.hidden===true||x.draft===true||x.published===false||x.sold===true||
 x.reserved===true||x.directSale===false||unavailable.test(x.status??'')||
 (x.sold!==undefined&&x.sold!==false)||(x.reserved!==undefined&&x.reserved!==false)||
 (x.status!==undefined&&x.status!=='Available');
function safeRead(root,rel){
 const full=path.join(root,rel);
 const stats=fs.lstatSync(full);
 const real=fs.realpathSync(full);
 if(!stats.isFile()||real!==full)throw Error('Non-canonical local public artifact');
 return fs.readFileSync(full);
}
const validImage=(rel,b)=>{
 if(/\.jpe?g$/i.test(rel))return b.length>3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
 if(/\.png$/i.test(rel))return b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));
 if(/\.webp$/i.test(rel))return b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 return /\.avif$/i.test(rel)&&b.toString('ascii',4,8)==='ftyp'&&/avif|avis/.test(b.toString('ascii',8,32));
};

function report(source,{preview=false,settings=rollout,facts=approvedFacts,staged=null}={}){
 const root=fs.realpathSync(source);
 if(!preview&&!settings.enabled)return {enabled:false,rows:[],csv:null};
 if(!preview&&(!settings.merchantProfile||settings.merchantProfile.profile!=='merchant-confirmed'||
  settings.merchantProfile.storeCountry!=='FR'||settings.merchantProfile.currency!=='EUR'||
  settings.merchantProfile.locale!=='en'||!Array.isArray(settings.merchantProfile.approvedTargets)||
  settings.merchantProfile.approvedTargets.length!==1||settings.merchantProfile.approvedTargets[0]!=='FR')) throw Error('Hosted product feed needs reviewed FR/EUR market settings');
 const targets=settings.supportedSalesTargets;
 if(!Array.isArray(targets)||targets.length!==1||targets[0]!=='FR')throw Error('Unexpected public shipping scope');
 const config=preview?previewMarket:settings.merchantProfile;
 const bytes=safeRead(root,'manifest.json');
 const stock=JSON.parse(bytes);
 const review=Object.create(null), rawItems=new Map(), reviewFailures=new Map(), excluded=[], selection=new Map(stock.selection.map(x=>[x.id,x]));
 for(const x of stock.items){
  if(typeof x?.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,119}$/.test(x.id))throw Error('Invalid public catalogue ID');
  const lane=selection.get(x.id),fact=Object.hasOwn(facts,x.id)?facts[x.id]:null;
  let raw;
  try{raw=JSON.parse(safeRead(root,sourceFile(x,lane)));}catch{reviewFailures.set(x.id,'unsafe_or_missing_source_artifact');continue;}
  if(!raw||typeof raw!=='object'||Array.isArray(raw)){reviewFailures.set(x.id,'unsafe_or_missing_source_artifact');continue;}
  rawItems.set(x.id,raw);
  const local=raw.openaiDiscovery;
  if(raw.recalled===true||raw.counterfeit===true){reviewFailures.set(x.id,'excluded_by_catalogue_policy');continue;}
  const reviewedUnused=!lane&&reviewedNewCondition(raw);
  if(!reviewedUnused&&!reviewedMixedUsedSet(raw,lane)&&blockedCondition.test([x.title,x.description,lane?.condition,x.fr?.title,lane?.fr?.condition,raw.condition].join('\n'))){reviewFailures.set(x.id,'contradictory_or_explicitly_not_used');continue;}
  // New items can be reviewed during normal editing of the existing item JSON.
  // An explicit opt-out or incomplete review does not fall back to legacy facts.
  const source=local===undefined?(fact?.basis===factBasis(x,lane)?fact:null):
    (local?.reviewed===true&&local.condition===(reviewedUnused?'new':'used')?local:null);
  if(!source)reviewFailures.set(x.id,local!==undefined?'explicit_review_missing_or_disabled':fact?'catalogue_evidence_changed':'unverified_brand_or_condition');
  if(source)review[x.id]={brand:source.brand,description:source.description,source:'reviewed-public-product-facts',condition:reviewedUnused?'new':'used',...(reviewedUnused?{conditionBasis:'verified-bilingual-new'}:{}),targetCountries:targets};
 }
 const diagnostics={omissions:Object.create(null)};
 const parityFailures=new Map();
 const deny=(id,reason)=>{parityFailures.set(id,reason);diagnostics.omissions[reason]=(diagnostics.omissions[reason]??0)+1;return false;};
 const publicArtifact=rel=>!staged||staged.get('/'+rel)===rel;
 const admit=(x,lane,{title,price,condition})=>{
  try{
   const raw=rawItems.get(x.id);
   if(!raw)return deny(x.id,'unsafe_or_missing_source_artifact');
   if(isBlocked(raw))return deny(x.id,'source_not_purchasable');
   if(typeof raw.price!=='string'||eur(raw.price)!==price)return deny(x.id,'source_price_mismatch');
   const rel='en/collection/'+x.id+'.html',url=SITE+'/'+rel;
   if(!publicArtifact(rel)||!x.images.every(publicArtifact))return deny(x.id,'not_in_deploy_artifact');
   const html=safeRead(root,rel).toString('utf8');
   if(/<meta[^>]+(?:noindex|cc-archive-specimen)/i.test(html)||[...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]).join(' ')!==url)
    return deny(x.id,'canonical_or_indexability_mismatch');
   const products=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])).filter(p=>p['@type']==='Product');
   const p=products[0],o=p?.offers;
   if(products.length!==1||p.sku!==x.id||p.url!==url||p.name!==title||o?.url!==url||
    o?.availability!=='https://schema.org/InStock'||o?.itemCondition!==(condition==='new'?'https://schema.org/NewCondition':'https://schema.org/UsedCondition')||
    o?.seller?.name!=='Cook & Collect'||o?.priceCurrency!=='EUR'||!/^\d+(?:\.\d{1,2})?$/.test(o?.price)||
    eur(o.price+'€')!==price||!Array.isArray(p.image)||p.image[0]!==SITE+'/'+x.cover||
    p.image.join('\n')!==x.images.map(s=>SITE+'/'+s).join('\n')||
    !html.includes('id="enquire" data-enquiry="purchase"')||!html.includes('id="offer" data-enquiry="offer"'))
    return deny(x.id,'product_offer_mismatch');
   if(condition==='new'){
    const frRel='fr/collection/'+x.id+'.html';
    const frUrl=SITE+'/'+frRel;
    if(!publicArtifact(frRel))return deny(x.id,'not_in_deploy_artifact');
    const frHtml=safeRead(root,frRel).toString('utf8');
    const frProducts=[...frHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])).filter(p=>p['@type']==='Product');
    if(frProducts.length!==1||frProducts[0].sku!==x.id||frProducts[0].url!==frUrl||
       frProducts[0].offers?.itemCondition!=='https://schema.org/NewCondition'||
       frProducts[0].offers?.availability!==o.availability||frProducts[0].offers?.price!==o.price||
       frProducts[0].offers?.priceCurrency!==o.priceCurrency||frProducts[0].offers?.url!==frUrl)
      return deny(x.id,'product_offer_mismatch');
   }
   for(const rel of x.images){const b=safeRead(root,rel);if(!validImage(rel,b))return deny(x.id,'image_format_mismatch');}
   return true;
  }catch{return deny(x.id,'unsafe_or_missing_source_artifact');}
 };
 const result=mapDiscovery(bytes,{config,facts:review,admit,onOmission:(id,code)=>excluded.push({
  item_id:id,lane:selection.has(id)?'curated':'regular',
  reason:code==='unverified_brand_or_condition'?(reviewFailures.get(id)??code):
    code==='page_source_or_media_parity'?(parityFailures.get(id)??code):code
 })});
 excluded.sort((a,b)=>a.item_id<b.item_id?-1:a.item_id>b.item_id?1:0);
 const lanes={regular:0,curated:0};
 for(const r of result.rows)lanes[selection.has(r.item_id)?'curated':'regular']++;
 return {enabled:!preview,rows:result.rows,excluded,csv:serialize(result.rows,'csv'),
    diagnostics:{previewOnly:preview,...result.diagnostics,marketProfileConfirmed:!preview&&result.diagnostics.marketProfileConfirmed,eligibleByLane:lanes,parityOmissions:diagnostics.omissions}};
}

function writeCsv(destination,route,csv){
 const filename=path.join(destination,route);
 fs.mkdirSync(path.dirname(filename),{recursive:true});
 fs.writeFileSync(filename,csv,{flag:'wx'});
}

function projectEurope(rows,targets=EUROPE_TARGETS){
 if(!Array.isArray(targets)||!targets.length||targets.some(c=>!EUROPE_TARGETS.includes(c))||
  new Set(targets).size!==targets.length)throw Error('Invalid non-France Europe candidate scope');
 const destination=[...targets].sort();
 return rows.map(row=>{
  if(row.store_country!=='FR'||!Array.isArray(row.target_countries)||
   row.target_countries.length!==1||row.target_countries[0]!=='FR')
   throw Error('Expected a validated France inventory row');
  return {...row,target_countries:destination};
 });
}

function writeToStage(root,destination,staged,settings=rollout){
 return writeFeedsToStage(root,destination,staged,settings,{europe:false})>0;
}

function writeFeedsToStage(root,destination,staged,settings=rollout,{europe=true}={}){
 const result=report(root,{staged,settings});
 if(!result.enabled)return 0;
 // An empty snapshot is header-only; stale rows are never copied.
 const candidate=europe?serialize(projectEurope(result.rows),'csv'):null;
 writeCsv(destination,ROUTE,result.csv);
 if(europe)writeCsv(destination,EUROPE_ROUTE,candidate);
 return europe?2:1;
}

if(require.main===module){
 if(process.argv[2]!=='--dry-run')throw Error('Only --dry-run is supported; nothing is written or sent');
 const result=report(process.argv.slice(3).find(s=>s!=='--excluded')||process.cwd(),{preview:true});
 console.log(JSON.stringify(process.argv.includes('--excluded')?{...result.diagnostics,excluded:result.excluded}:result.diagnostics,null,2));
}
module.exports={ROUTE,EUROPE_ROUTE,factBasis,report,projectEurope,writeToStage,writeFeedsToStage};
