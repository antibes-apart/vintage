"use strict";
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected.slice().sort().join(',');
const clean=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=340&&!/[<>\x00-\x1f]/.test(x);
function loadLinks(dir,themes,comparisons,pins){
 const file=path.join(dir,'specimen-comparison-links.json'),out=new Map();
 if(!fs.existsSync(file))return out;
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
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
  const route=theme.parent?themes.find(g=>g.id===theme.parent)?.landing?.route:theme.landing?.route??'index.html';
  if(!route||!/^([a-z0-9-]+)\.html$/.test(route))continue;
  const keep=out.get(x.specimen)||[];
  keep.push({context:x.context,route:route+'#'+block.id,title:{fr:block.copy.fr.title,en:block.copy.en.title}});
  out.set(x.specimen,keep);
 }
 return out;
}
function renderLinks(links,locale,escape){
 if(!links?.length)return '';
 return `<section class="archive-section archive-contextual-comparison" aria-labelledby="archive-contextual-comparison-title">
 <h2 id="archive-contextual-comparison-title">${locale==='fr'?'Comparer cette pièce':'Compare this piece'}</h2>
 <ul class="archive-findings">${links.map(x=>`<li>${escape(x.context[locale])} <a href="${escape(x.route)}">${escape(x.title[locale])}</a>.</li>`).join('')}</ul></section>`;
}
module.exports={loadLinks,renderLinks};
