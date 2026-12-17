"use strict";
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected.slice().sort().join(',');
// The comparison loader has already verified the reviewed cards and photo bytes.
function targetRoute(themes,theme){
 const route=theme.parent?themes.find(g=>g.id===theme.parent)?.landing?.route:theme.landing?.route??'index.html';
 return typeof route==='string'&&/^[a-z0-9-]+[.]html$/.test(route)?route:null;
}
function append(out,specimen,route,block,context){
 const keep=out.get(specimen)||[];
 keep.push({context,route:route+'#'+block.id,title:{fr:block.copy.fr.title,en:block.copy.en.title}});
 out.set(specimen,keep);
}
const documentedOutsideOwner=new Set([
 'wide-blue-champagne-basin-with-pommery-lettering-d3c087c5bd',
 'reflective-bucket-with-a-raised-interior-partition-0e61442058',
 'reflective-bucket-with-arched-handle-and-gold-tone-cartouche-9ad8154e2d'
]);
function derivedLinks(out,seen,themes,comparisons,pins,dir,canonical){
 for(const [owner,block] of comparisons){
  const theme=themes.find(g=>g.id===owner);
  if(!theme||!Array.isArray(block.cards)||!/^cc-[a-z0-9-]+$/.test(block.id))continue;
  const route=targetRoute(themes,theme);
  if(!route||!['en','fr'].every(l=>clean(block.copy?.[l]?.title)))continue;
  for(const [i,card] of block.cards.entries()){
   const slug=card.specimen;
   if(typeof slug!=='string'||!SLUG.test(slug)||seen.has(slug+':'+owner))continue;
   const pin=pins[slug],asset=card.views?.[0];
   let o=theme.objects.find(r=>r.slug===slug);
   // Exact pictured examples may cross house taxonomy without inventing
   // membership. These three have their own archive canonicals and exact pins.
   if(!o&&owner==='archive-champagne-buckets'&&block.id==='cc-pommery-bucket-basin'&&documentedOutsideOwner.has(slug)){
     const candidate=canonical.find(r=>r.slug===slug&&r.category==='Ice Buckets');
     if(candidate&&!pin?.gallery_owner&&hash(fs.readFileSync(path.join(dir,slug,'info.json')))===pin?.record_sha256)o=candidate;
   }
   if(!o||o.shop_item||!pin?.record_sha256||pin.gallery_owner||card.views?.length!==1||
       !asset?.path?.startsWith('/img/archive-specimens/'+slug+'/')||
       !pin.assets?.some(a=>a.path===asset.path&&a.sha256===asset.sha256))continue;
   const captions=Object.fromEntries(['en','fr'].map(l=>[l,block.copy[l].cards?.[i]?.captions?.[0]]));
   if(!Object.values(captions).every(clean))continue;
   append(out,slug,route,block,{en:captions.en+':',fr:captions.fr+' :'});
   seen.add(slug+':'+owner);
  }
 }
}
const clean=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=340&&!/[<>\x00-\x1f]/.test(x);
function loadLinks(dir,themes,comparisons,pins,canonical=[]){
 const file=path.join(dir,'specimen-comparison-links.json'),out=new Map();
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{schema:'cc.archive-specimen-context/1',links:[]};
 if(!keys(data,['schema','links'])||data.schema!=='cc.archive-specimen-context/1'||!Array.isArray(data.links)||data.links.length>300)
  throw Error('Invalid specimen comparison link manifest');
 const seen=new Set();
 for(const x of data.links){
  if(!keys(x,['specimen','owner','evidenceFinding','context','sourceSha256'])||[x.specimen,x.owner].some(s=>typeof s!=='string'||s.length>80||!SLUG.test(s))||
    typeof x.sourceSha256!=='string'||!/^([a-f0-9]{64})$/.test(x.sourceSha256)||!Number.isInteger(x.evidenceFinding)||x.evidenceFinding<0||!keys(x.context,['en','fr'])||!Object.values(x.context).every(clean))
   throw Error('Malformed specimen comparison link');
  const id=x.specimen+':'+x.owner;
  if(seen.has(id))throw Error('Duplicate specimen comparison link');
  seen.add(id);
  const theme=themes.find(g=>g.id===x.owner),block=comparisons.get(x.owner);
  const o=theme?.objects.find(r=>r.slug===x.specimen);
  if(!o||!block||o.shop_item||pins[x.specimen]?.gallery_owner||!o.archive_findings?.[x.evidenceFinding]||
      x.sourceSha256!==pins[x.specimen]?.record_sha256||hash(fs.readFileSync(path.join(dir,x.specimen,'info.json')))!==x.sourceSha256){
   // A revoked/moved/evidence-aged object is never given a misleading link.
   continue;
  }
  const route=targetRoute(themes,theme);
  if(!route)continue;
  append(out,x.specimen,route,block,x.context);
 }
 derivedLinks(out,seen,themes,comparisons,pins,dir,canonical);
 return out;
}
function renderLinks(links,locale,escape){
 if(!links?.length)return '';
 return `<section class="archive-section archive-contextual-comparison" aria-labelledby="archive-contextual-comparison-title">
 <h2 id="archive-contextual-comparison-title">${locale==='fr'?'Comparer cette pièce':'Compare this piece'}</h2>
 <ul class="archive-findings">${links.map(x=>`<li>${escape(x.context[locale])} <a href="${escape(x.route)}">${escape(x.title[locale])}</a>.</li>`).join('')}</ul></section>`;
}
module.exports={loadLinks,renderLinks};
