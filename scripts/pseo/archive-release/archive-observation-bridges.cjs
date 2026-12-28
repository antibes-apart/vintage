'use strict';

const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const configured=require('./archive-observation-bridges.json');
const locales=['en','fr'];
const token=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digest=/^[a-f0-9]{64}$/;
const ownerFile=/^(?:archive\/(?:index|reference-[a-z0-9-]+)|guides\/[a-z0-9-]+)\.html$/;
const marker='cc-observation-bridge';
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.slice().sort().join(',');
const key=s=>typeof s==='string'&&s.length<=96&&token.test(s);
const plain=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=500&&!/[<>\x00-\x1f\uFFFD]/.test(s);
const bi=x=>shape(x,locales)&&locales.every(l=>plain(x[l]));
const hash=b=>createHash('sha256').update(b).digest('hex');
const readBytes=(root,p)=>{try{return fs.readFileSync(path.join(root,p));}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e;}};
const file=(l,p)=>'/'+l+'/'+p;
const canonical=p=>p.endsWith('/archive/index.html')?p.slice(0,-10):p;
const specimen=(l,s)=>file(l,'archive/'+s+'.html');
const section=g=>marker+'-'+g.id;
const count=(html,s)=>html.split(s).length-1;
// The subsequent shared commerce pass appends its own block at the end of
// main. Preserve ordering if this projector is applied to an already built page.
function appendOwner(html,content){
 const end=html.indexOf('</main>'), wrap='<div class="cc-cro-shared-wrap"';
 const position=count(html,wrap)===1&&html.indexOf(wrap)<end?html.indexOf(wrap):end;
 return html.slice(0,position)+content+html.slice(position);
}
const nonSale=/<p class="archive-not-for-sale">[^<]*<\/p>/g;
const block=(id,kind,html)=>'<!--'+marker+':'+id+':'+kind+'-->'+html+'<!--/'+marker+':'+id+':'+kind+'-->';
const strip=html=>html.replace(/<!--cc-observation-bridge:([a-z0-9-]+):(anchor|owner|back)-->[\s\S]*?<!--\/cc-observation-bridge:\1:\2-->/g,'');
const idCount=(html,id)=>[...html.matchAll(/\s+id\s*=\s*(["'])([^"']+)\1/g)].filter(m=>m[2]===id).length;
const hrefs=(html,lang)=>[...html.matchAll(/<link\b[^>]*>/gi)].map(([s])=>({lang:s.match(/\shreflang=["']([^"']+)["']/i)?.[1],href:s.match(/\shref=["']([^"']+)["']/i)?.[1],rel:s.match(/\srel=["']([^"']+)["']/i)?.[1]})).filter(x=>x.lang===lang&&x.rel==='alternate').map(x=>x.href);
function paired(html,other,route,otherRoute,isOwner){
 return Boolean(html&&other&&isOwner(html,canonical(route))&&isOwner(other,canonical(otherRoute))&&
   hrefs(html,otherRoute.split('/')[1]).join('')==='https://cookandcollect.eu'+canonical(otherRoute)&&
   hrefs(other,route.split('/')[1]).join('')==='https://cookandcollect.eu'+canonical(route)&&
   hrefs(html,otherRoute.split('/')[1]).length===1&&hrefs(other,route.split('/')[1]).length===1);
}
function headingEnd(html,id){
 if(idCount(html,id)!==1)return -1;
 const re=new RegExp('<(?:section|div)\\b[^>]*\\bid=(["\'])'+id+'\\1[^>]*>','g');
 const matches=[...html.matchAll(re)];
 if(matches.length!==1)return -1;
 const start=matches[0].index+matches[0][0].length;
 const heading=html.slice(start,start+1000).match(/^\s*<h([234])\b[^>]*>[\s\S]*?<\/h\1>/);
 return heading?start+heading[0].length:-1;
}
function validate(config){
 if(!shape(config,['schema','groups'])||config.schema!=='cc.archive-observation-bridges/1'||!Array.isArray(config.groups)||config.groups.length>24)throw Error('Invalid archive observation bridge configuration');
 const ids=new Set(),owners=new Set(),slugs=new Set();
 for(const g of config.groups){
  if(!shape(g,['id','owner','anchor','title','members'])||!key(g.id)||ids.has(g.id)||typeof g.owner!=='string'||!ownerFile.test(g.owner)||!key(g.anchor)||!bi(g.title)||!Array.isArray(g.members)||!g.members.length||g.members.length>6)throw Error('Invalid archive observation bridge group');
  const owner=g.owner+'#'+g.anchor;
  if(owners.has(owner))throw Error('Duplicate archive observation owner/anchor');
  ids.add(g.id);owners.add(owner);
  for(const s of g.members){
   if(!shape(s,['slug','category','recordSha256','observations'])||!key(s.slug)||slugs.has(s.slug)||!plain(s.category)||!digest.test(s.recordSha256)||!Array.isArray(s.observations)||!s.observations.length||s.observations.length>2)throw Error('Invalid or duplicate archive observation member');
   const findings=new Set(),views=new Set();
   for(const o of s.observations){
    if(!shape(o,['finding','views'])||!Number.isInteger(o.finding)||o.finding<0||o.finding>20||findings.has(o.finding)||!Array.isArray(o.views)||!o.views.length||o.views.length>2)throw Error('Invalid archive observation binding');
    findings.add(o.finding);
    for(const v of o.views){
     if(!shape(v,['number','fullSha256','smallSha256'])||!Number.isInteger(v.number)||v.number<1||v.number>5||views.has(v.number)||!digest.test(v.fullSha256)||!digest.test(v.smallSha256))throw Error('Invalid archive observation media binding');
     views.add(v.number);
    }
   }
   if(views.size>2)throw Error('Too many media views for one discovery edge');
   slugs.add(s.slug);
  }
 }
}
function verifyMember(root,sourceDir,pins,s){
 const recordBytes=readBytes(sourceDir,s.slug+'/info.json');
 if(!recordBytes||hash(recordBytes)!==s.recordSha256)return null;
 const r=JSON.parse(recordBytes),pin=pins[s.slug];
 if(r.slug!==s.slug||r.category!==s.category||r.shop_item||pin?.gallery_owner||pin?.record_sha256!==s.recordSha256||!Array.isArray(pin.assets)||!Array.isArray(r.photos)||!Array.isArray(r.archive_findings)||!locales.every(l=>plain(r[l]?.title)))return null;
 const views=[],findings=[];
 for(const o of s.observations){
  const finding=r.archive_findings[o.finding];if(!bi(finding))return null;
  findings.push(finding);
  for(const v of o.views){
   const base='/img/archive-specimens/'+s.slug+'/view-'+v.number,full=base+'.webp',small=base+'-small.webp';
   const p=r.photos[v.number-1],raw=readBytes(root,full.slice(1));
   if(!p||'/'+p.key!==full||'/'+p.small?.key!==small||!raw||hash(raw)!==v.fullSha256||
      !pin.assets.some(a=>a.path===full&&a.sha256===v.fullSha256))return null;
   const photo=selectPhotoEvidence({specs:[{group:'bridge',feature:'view',specimen:s.slug,recordSha256:s.recordSha256,asset:{path:small,sha256:v.smallSha256}}],
    records:[r],owners:[{objects:[r]}],pins,linked:new Map(),sourceDir,outRoot:root,features:{bridge:['view']}})[0];
   if(!photo)return null;
   views.push({...photo,full});
  }
 }
 return {slug:s.slug,title:{en:r.en.title,fr:r.fr.title},findings,views};
}
function apply(root,{read,isOwner,esc,config=configured}){
 validate(config);
 const sourceDir=path.join(root,'archive'),pinFile=readBytes(sourceDir,'public-photo-release.json');
 // Missing inventory is normal for independent fixture/preview builds.
 if(!pinFile)return new Map();
 const pins=JSON.parse(pinFile).objects;
 const original=new Map(),output=new Map();
 const load=q=>{if(!original.has(q)){const h=read(q);original.set(q,h);if(h)output.set(q,strip(h));}return output.get(q);};
 const put=(q,h)=>output.set(q,h);
 const copy={
  en:{anchor:'Additional photographed examples for this comparison',intro:'Archive references only, not for sale. These photographed observations are comparison clues, not a confirmed identity, manufacturing date, compatibility or original set.',back:'Compare this photographed feature',open:'Open archive reference',zoom:'Open full photograph'},
  fr:{anchor:'Autres exemples photographiés pour cette comparaison',intro:'Références d’archive uniquement, non proposées à la vente. Ces observations photographiées sont des indices de comparaison, pas une confirmation de l’identité, de la date, de la compatibilité ou d’un ensemble d’origine.',back:'Comparer ce détail photographié',open:'Consulter la fiche d’archive',zoom:'Ouvrir la photo en grand'}
 };
 for(const g of config.groups){
  const en=file('en',g.owner),fr=file('fr',g.owner),ownerPair=[load(en),load(fr)];
  const members=g.members.map(s=>({s,en:specimen('en',s.slug),fr:specimen('fr',s.slug)}));
  // Load both sides even when owner fails; removes any stale managed blocks.
  for(const m of members){load(m.en);load(m.fr);}
  if(!paired(...ownerPair,en,fr,isOwner)||ownerPair.some(h=>count(h,'</main>')!==1||headingEnd(h,g.anchor)<0||idCount(h,section(g))||idCount(h,section(g)+'-title')))continue;
  const accepted=[];
  for(const m of members){
   const h=[load(m.en),load(m.fr)];
   if(!paired(...h,m.en,m.fr,isOwner)||h.some(x=>count(x,'</main>')!==1||[...x.matchAll(nonSale)].length!==1||idCount(x,section(g)+'-back')))continue;
   const proof=verifyMember(root,sourceDir,pins,m.s);
   if(proof)accepted.push({...m,proof});
  }
  if(!accepted.length)continue;
  for(const lang of locales){
   const owner=file(lang,g.owner),target=canonical(owner),id=section(g),c=copy[lang],ownerHtml=load(owner);
   const mount=headingEnd(ownerHtml,g.anchor);
   const bridge=block(g.id,'anchor','<p class="archive-guide-link"><a href="#'+id+'">'+esc(c.anchor)+'</a></p>');
   const cards=accepted.map(({proof:p})=>'<article><h3><a href="'+esc(specimen(lang,p.slug))+'">'+esc(p.title[lang])+'</a></h3>'+
    p.findings.map(f=>'<p>'+esc(f[lang])+'</p>').join('')+
    p.views.map(v=>'<figure><a href="'+esc(v.full)+'" aria-label="'+esc(c.zoom+' : '+v.alt[lang])+'"><img src="'+esc(v.image)+'" width="'+v.width+'" height="'+v.height+'" loading="lazy" decoding="async" alt="'+esc(v.alt[lang])+'"></a><figcaption>'+esc(v.alt[lang])+'</figcaption></figure>').join('')+
    '<p><a href="'+esc(specimen(lang,p.slug))+'">'+esc(c.open)+'</a></p></article>').join('');
   const ownerBlock=block(g.id,'owner','<details class="archive-section cc-compare" id="'+id+'" aria-labelledby="'+id+'-title"><summary id="'+id+'-title">'+esc(g.title[lang])+'</summary><p>'+esc(c.intro)+'</p><div class="cc-cards">'+cards+'</div></details>');
   put(owner,appendOwner(ownerHtml.slice(0,mount)+bridge+ownerHtml.slice(mount),ownerBlock));
   for(const {proof:p} of accepted){
    const q=specimen(lang,p.slug),h=load(q);
    const back=block(g.id,'back','<p class="archive-guide-link" id="'+id+'-back">'+esc(c.back)+' : <a href="'+esc(target+'#'+id)+'">'+esc(g.title[lang])+'</a></p>');
    put(q,h.replace(nonSale,m=>m+back));
   }
  }
 }
 return new Map([...output].filter(([q,h])=>h!==original.get(q)));
}
module.exports={apply,validate,verifyMember,strip,configured};
