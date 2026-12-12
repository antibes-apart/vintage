"use strict";
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
const key=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=80;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k.slice().sort().join(',');
const loc=['en','fr'];
function derive(dir,themes){
 const file=path.join(dir,'specimen-comparisons.json');
 if(!fs.existsSync(file))return [];
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!exact(data,['schema','groups'])||data.schema!=='cc.archive-specimen-comparison/1'||!Array.isArray(data.groups)||data.groups.length>10)
  throw Error('Invalid archive-derived comparison manifest');
 const pins=JSON.parse(fs.readFileSync(path.join(dir,'public-photo-release.json'),'utf8')).objects;
 return data.groups.map(g=>{
  if(!exact(g,['id','owner','copy','specimens'])||!key(g.id)||!key(g.owner)||!exact(g.copy,loc)||
      !Array.isArray(g.specimens)||g.specimens.length<3||g.specimens.length>6)throw Error('Invalid archive-derived comparison group');
  const owner=themes.find(x=>x.id===g.owner);
  if(!owner)throw Error('Archive-derived comparison owner missing');
  const group={owner:g.owner,id:g.id,copy:Object.fromEntries(loc.map(l=>[l,{...g.copy[l],cards:[]}])),cards:[]};
  const seen=new Set(),variants=new Set();
  for(const s of g.specimens){
   if(!exact(s,['slug','difference','finding','view','caption'])||!key(s.slug)||!key(s.difference)||seen.has(s.slug)||variants.has(s.difference)||
     !exact(s.caption,loc)||!Number.isInteger(s.finding)||s.finding<0||!Number.isInteger(s.view)||s.view<0)
    throw Error('Unscoped or repeated archive-derived comparison variant');
   seen.add(s.slug);variants.add(s.difference);
   const pin=pins[s.slug], bytes=fs.readFileSync(path.join(dir,s.slug,'info.json')), r=JSON.parse(bytes);
   if(pin?.gallery_owner||r.shop_item||hash(bytes)!==pin?.record_sha256||
     (owner.objects ? !owner.objects.some(x=>x.slug===s.slug) :
       r.category!==owner.match?.category||owner.match.editorialBucket&&r.brand!==owner.match.editorialBucket||owner.match.edges?.length))
    throw Error('Archive-derived comparison evidence not in verified owner');
   const p=r.photos[s.view]?.small, finding=r.archive_findings[s.finding];
   if(!p||!finding)throw Error('Archive-derived comparison evidence missing');
   const url='/'+p.key, a=pin.assets.find(x=>x.path===url);
   if(!a||!url.startsWith('/img/archive-specimens/'+s.slug+'/')||!/^view-[1-5]-small\.webp$/.test(url.split('/').pop()))
    throw Error('Archive-derived comparison thumbnail is not pinned');
   group.cards.push({views:[{path:url,sha256:a.sha256,width:p.width,height:p.height}],specimen:s.slug});
   for(const l of loc)group.copy[l].cards.push({title:r[l].title,body:finding[l],captions:[s.caption[l]]});
  }
  return group;
 });
}
module.exports={derive};
