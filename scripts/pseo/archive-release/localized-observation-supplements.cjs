'use strict';

const fs=require('node:fs'),path=require('node:path');
const registry=require('../localized-evidence-guides.cjs');
const {verifyMember,validate:validateBridge}=require('./archive-observation-bridges.cjs');
const configured=require('./localized-observation-supplements.json');
const standalone=require('./standalone.json');
const approvedRoutes=new Set(require('./release-policy.json').approvedRoutes);
const token=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const site='https://cookandcollect.eu';
const marker='cc-localized-observation';
const clean=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=600&&!/[<>\x00-\x1f\uFFFD]/.test(s);
const key=s=>typeof s==='string'&&s.length<=96&&token.test(s);
const fields=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k.slice().sort().join(',');
const count=(html,s)=>html.split(s).length-1;
const idCount=(html,id)=>[...html.matchAll(/\s+id\s*=\s*(["'])([^"']+)\1/g)].filter(m=>m[2]===id).length;
const article=(l,s)=>'/'+l+'/archive/'+s+'.html';
const locales=['en','fr'];
const pattern=/<!--cc-localized-observation:([a-z0-9-]+):(guide|anchor|back)-->[\s\S]*?<!--\/cc-localized-observation:\1:\2-->/g;
const strip=html=>html.replace(pattern,'');
const block=(g,type,h)=>'<!--'+marker+':'+g.id+':'+type+'-->'+h+'<!--/'+marker+':'+g.id+':'+type+'-->';
const nonSale=/<p class="archive-not-for-sale">[^<]*<\/p>/g;
// Preserve the previous archive-bridge order on repeated independent passes.
const backMount=/<p class="archive-not-for-sale">[^<]*<\/p>(?:<!--cc-observation-bridge:([a-z0-9-]+):back-->[\s\S]*?<!--\/cc-observation-bridge:\1:back-->)?/;
const altLink=(h,lang,route)=>{
 const hits=[...h.matchAll(/<link\b[^>]*>/gi)].map(([s])=>({lang:s.match(/\shreflang=["']([^"']+)["']/i)?.[1],href:s.match(/\shref=["']([^"']+)["']/i)?.[1],rel:s.match(/\srel=["']([^"']+)["']/i)?.[1]})).filter(x=>x.lang===lang&&x.rel==='alternate');
 return hits.length===1&&hits[0].href===site+route;
};
// Both existing native localized guides and approved standalone evidence guides
// can host a reviewed photo comparison. The guide identity remains exact;
// reject owners with equivalent-language peers rather than changing just one.
function ownerContract(g){
 const native=registry.registered().find(r=>r.locale===g.locale&&r.route===g.owner);
 if(native&&Object.keys(registry.alternatesFor(g.owner)).length===0)
  return {category:native.archiveCategory,marker:'name="cc-localized-guide" content="'+g.owner+'"',sourceLocale:'en'};
 const authored=standalone.find(r=>r.mode==='new'&&r.locale===g.locale&&r.route===g.owner&&!r.cluster&&approvedRoutes.has(r.route));
 if(!authored||!locales.includes(g.locale)||!Array.isArray(g.examples)||!g.examples.length)return null;
 const category=g.examples[0]?.source?.category;
 if(!category||!g.examples.every(e=>e.source?.category===category))return null;
 return {category,marker:'name="cc-archive-guide" content="'+authored.intentId+'"',sourceLocale:g.locale};
}
function validate(config){
 if(!fields(config,['schema','groups'])||config.schema!=='cc.localized-observation-supplements/1'||!Array.isArray(config.groups)||config.groups.length>12)throw Error('Invalid localized observation supplement configuration');
 const ids=new Set(),owners=new Set();
 for(const g of config.groups){
  if(!fields(g,['id','locale','owner','anchor','before','copy','examples'])||!key(g.id)||ids.has(g.id)||owners.has(g.owner)||!key(g.anchor)||!key(g.before)||g.anchor===g.before||
    !ownerContract(g)||
    !fields(g.copy,['title','intro','note','anchor','open','zoom','back'])||!fields(g.copy.back,locales)||
    !['title','intro','note','anchor','open','zoom'].every(x=>clean(g.copy[x]))||!locales.every(l=>clean(g.copy.back[l]))||
    !Array.isArray(g.examples)||g.examples.length<2||g.examples.length>4)
   throw Error('Invalid or non-standalone localized observation owner');
  ids.add(g.id);owners.add(g.owner);
  // Reuse the same closed exact-record and full/small-view validation contract
  // as the bilingual source archive bridge. Localized text is review-only copy.
  validateBridge({schema:'cc.archive-observation-bridges/1',groups:[{
   id:g.id,owner:'archive/index.html',anchor:g.anchor,title:{en:'Localized comparison',fr:'Comparaison localisée'},members:g.examples.map(e=>e.source)
  }]});
  for(const e of g.examples){
   if(!fields(e,['source','title','text','alt'])||!clean(e.title)||!clean(e.text)||
      !Array.isArray(e.alt)||e.alt.length!==e.source.observations.reduce((n,o)=>n+o.views.length,0)||e.alt.some(s=>!clean(s)))
    throw Error('Invalid localized observation translation or photo label');
  }
 }
}
function apply(root,{read,isOwner,esc,config=configured}){
 validate(config);
 const sourceDir=path.join(root,'archive');
 let pins;
 try{pins=JSON.parse(fs.readFileSync(path.join(sourceDir,'public-photo-release.json'),'utf8')).objects;}catch(e){if(e.code==='ENOENT')return new Map();throw e;}
 const originals=new Map(),output=new Map();
 const load=q=>{if(!originals.has(q)){const h=read(q);originals.set(q,h);if(h)output.set(q,strip(h));}return output.get(q);};
 const put=(q,h)=>output.set(q,h);
 for(const g of config.groups){
  const cfg=ownerContract(g),h=load(g.owner),id=marker+'-'+g.id;
  const pairs=g.examples.map(e=>({e,en:article('en',e.source.slug),fr:article('fr',e.source.slug)}));
  // Clean all configured sides before testing eligibility; a revoked/missing
  // proof removes the whole comparison, not just one of its two examples.
  for(const p of pairs){load(p.en);load(p.fr);}
  const heading=new RegExp('<h2\\b[^>]*\\sid=(["\'])'+g.anchor+'\\1[^>]*>[\\s\\S]*?<\\/h2>','g');
  const slot='<section class="guide-section" aria-labelledby="'+g.before+'">';
  if(!h||!isOwner(h,g.owner)||!h.includes('<html lang="'+g.locale+'">')||!h.includes(cfg.marker)||
     /<link\b[^>]*\brel=["']alternate["']/i.test(h)||idCount(h,g.anchor)!==1||idCount(h,g.before)!==1||idCount(h,id)||count(h,slot)!==1||
     [...h.matchAll(heading)].length!==1)continue;
  const verified=[];
  for(const p of pairs){
   const {e,en,fr}=p, a=load(en),b=load(fr);
   if(e.source.category!==cfg.category||!a||!b||!isOwner(a,en)||!isOwner(b,fr)||!altLink(a,'fr',fr)||!altLink(b,'en',en)||
      [a,b].some(s=>[...s.matchAll(nonSale)].length!==1||idCount(s,id+'-back')))break;
   const proof=verifyMember(root,sourceDir,pins,e.source);
   if(!proof||proof.views.length!==e.alt.length)break;
   verified.push({...p,proof});
  }
  if(verified.length!==pairs.length)continue;
  const c=g.copy;
  const prompt=block(g,'anchor','<p class="guide-note"><a href="#'+id+'">'+esc(c.anchor)+'</a></p>');
  const cards=verified.map(({e,proof:p,[cfg.sourceLocale]:sourceRoute})=>'<section class="guide-subsection"><h3>'+esc(e.title)+'</h3><p>'+esc(e.text)+'</p><div class="guide-figure-pair">'+
    p.views.map((v,i)=>'<figure class="guide-figure guide-figure-full"><a href="'+esc(v.full)+'" aria-label="'+esc(c.zoom+' : '+e.alt[i])+'"><img src="'+esc(v.image)+'" width="'+v.width+'" height="'+v.height+'" loading="lazy" decoding="async" alt="'+esc(e.alt[i])+'"></a><figcaption>'+esc(e.alt[i])+'</figcaption></figure>').join('')+
    '</div><p><a href="'+esc(sourceRoute)+'">'+esc(c.open)+'</a></p></section>').join('');
  const panel=block(g,'guide','<details class="guide-section" id="'+id+'" aria-labelledby="'+id+'-title"><summary id="'+id+'-title">'+esc(c.title)+'</summary><p>'+esc(c.intro)+'</p>'+cards+'<p class="guide-note">'+esc(c.note)+'</p></details>');
  put(g.owner,h.replace(heading,m=>m+prompt).replace(slot,panel+slot));
  for(const p of verified)for(const l of locales){
   const q=p[l],html=load(q),back=block(g,'back','<p class="archive-guide-link" id="'+id+'-back"><a href="'+esc(g.owner+'#'+id)+'">'+esc(c.back[l])+'</a></p>');
   put(q,html.replace(backMount,m=>m+back));
  }
 }
 return new Map([...output].filter(([q,h])=>h!==originals.get(q)));
}
module.exports={apply,validate,strip,configured};
