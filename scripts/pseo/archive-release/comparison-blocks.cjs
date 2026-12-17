"use strict";
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
const locales=['en','fr'];
const warmerFit=require('./warmer-supported-area.cjs');
const key=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=80;
const plain=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[<>\x00-\x1f]/.test(s);
const assert=(flag,msg)=>{if(!flag)throw Error('Archive comparison: '+msg);};
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected.slice().sort().join(',');
const array=(a,min,max)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const css='.cc-compare{color:#29231f;padding:22px;border:1px solid #d6c6b7;border-radius:12px;background:#fcfaf5;box-sizing:border-box;line-height:1.55;margin:1.25rem 0}.cc-compare h3,.cc-compare h4{margin:0 0 .45rem}.cc-compare dt{font-weight:700;margin:1rem 0 .2rem}.cc-compare dd{margin:0}.cc-compare .cc-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:1.15rem}.cc-compare article{min-width:0;padding:14px;border:1px solid #e0d9ce;border-radius:8px;background:#fff}.cc-compare .cc-views{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px}.cc-compare figure{margin:0;min-width:0}.cc-compare img{width:100%;height:auto;max-height:290px;object-fit:contain;display:block;border-radius:6px;background:#f2eee7}.cc-compare figcaption,.cc-compare .cc-note{font-size:.9rem}@media(max-width:640px){.cc-compare .cc-cards{grid-template-columns:1fr}.cc-compare{padding:14px}}';
function loadComparisons(sourceDir,root,themes){
 const file=path.join(sourceDir,'comparisons.json'), out=new Map();
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{schema:'cc.archive-comparison/1',groups:[]};
 assert(keys(data,['schema','groups'])&&data.schema==='cc.archive-comparison/1'&&array(data.groups,0,20),'invalid schema');
 const derived=require('./specimen-comparison-derivation.cjs').derive(sourceDir,themes);
 const ids=new Set(), served=new Set();
 const existingOwners=new Set(themes.map(t=>t.id));
 for(const b of [...data.groups,...derived]){
  assert(keys(b,['owner','id','copy','cards'])&&key(b.owner)&&key(b.id)&&b.id.startsWith('cc-')&&existingOwners.has(b.owner),'invalid archive comparison owner');
  assert(!out.has(b.owner)&&!ids.has(b.id),'duplicate archive comparison');ids.add(b.id);
  assert(keys(b.copy,locales)&&array(b.cards,2,6),'invalid comparison cards or locales');
  for(const [i,c] of b.cards.entries()){
   const reused=c.specimen!==undefined;
   assert(keys(c,reused?['views','specimen']:['views'])&&array(c.views,1,reused?1:3),'invalid views');
   for(const a of c.views){
    const prefix=reused?'/img/archive-specimens/'+c.specimen+'/':'/img/archive-comparisons/'+b.owner+'/';
    assert(keys(a,['path','sha256','width','height'])&&typeof a.path==='string'&&
      a.path.startsWith(prefix)&&
      /^[a-z0-9-]+\.webp$/.test(a.path.slice(prefix.length)),'invalid comparison asset');
    assert((reused||!served.has(a.path))&&/^[a-f0-9]{64}$/.test(a.sha256)&&[a.width,a.height].every(n=>Number.isInteger(n)&&n>0&&n<=620),'invalid or duplicate photo');
    if(!reused)served.add(a.path);
    const bytes=fs.readFileSync(path.join(root,a.path.slice(1)));
    assert(bytes.length<=125000&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&hash(bytes)===a.sha256,'comparison asset bytes changed');
   }
   for(const l of locales){
    const t=b.copy[l];
    assert(keys(t,['title','intro','note','points','cards'])&&plain(t.title,140)&&plain(t.intro,460)&&plain(t.note,460)&&
      array(t.points,2,6)&&t.points.every(p=>array(p,2,2)&&plain(p[0],110)&&plain(p[1],720))&&
      array(t.cards,b.cards.length,b.cards.length),'invalid translated copy');
    const card=t.cards[i];
    assert(keys(card,['title','body','captions'])&&plain(card.title,130)&&plain(card.body,520)&&
      array(card.captions,c.views.length,c.views.length)&&card.captions.every(p=>plain(p,130)),'invalid translated card');
   }
  }
  out.set(b.owner,b.id==='cc-warmer-base-compare'?{...b,warmerFit:warmerFit.select(sourceDir,root)}:b);
 }
 return out;
}
function renderComparison(b,l,escape,level=3){
 if(!b)return '';
 const t=b.copy[l];
 return `<div role="region" class="cc-compare" id="${b.id}" aria-labelledby="${b.id}-title">
 <h${level} id="${b.id}-title">${escape(t.title)}</h${level}><p>${escape(t.intro)}</p>
 <dl>${t.points.map(([k,v])=>`<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`).join('')}</dl>
 <div class="cc-cards">${b.cards.map((row,i)=>{
  const c=t.cards[i];
  return `<article><h${level+1}>${escape(c.title)}</h${level+1}><p>${escape(c.body)}</p>${row.specimen?`<p><a href="${escape(row.specimen)}.html">${l==='fr'?'Voir la fiche d’archive':'View the archive specimen'}</a></p>`:''}<div class="cc-views">${row.views.map((a,j)=>`<figure><img src="${escape(a.path)}" width="${a.width}" height="${a.height}" loading="lazy" decoding="async" alt="${escape(c.title+' · '+c.captions[j])}"><figcaption>${escape(c.captions[j])}</figcaption></figure>`).join('')}</div></article>`;
 }).join('')}</div><p class="cc-note">${escape(t.note)}</p>${warmerFit.render(b.warmerFit||[],l,escape)}
 </div><!--/cc-archive-comparison-->`;
}
function stageComparisons(root, files){
 const expected=new Map();
 const manifest=path.join(root,'archive','comparisons.json');
 const graph=path.join(root,'archive','relationship-graph.json');
 const derivedFile=path.join(root,'archive','specimen-comparisons.json');
 const registry=(fs.existsSync(manifest)||fs.existsSync(derivedFile))&&fs.existsSync(graph)?JSON.parse(fs.readFileSync(graph,'utf8')).owners:[];
 const validated=loadComparisons(path.join(root,'archive'),root,registry);
 const {ownerRoute}=require("./archive-graph.cjs");
 const placement=new Map();
 for(const b of validated.values()){
  const target=ownerRoute(registry,b.owner);
  for(const l of locales){
   const route='/'+l+'/archive/'+target;
   const f=files.get(route);
   assert(f,'archive comparison owner missing from Pages');
   if(!placement.has(route))placement.set(route,new Set());
   placement.get(route).add(b.id);
   const body=fs.readFileSync(path.join(root,f),'utf8').split('<div role="region" class="cc-compare" id="'+b.id+'"');
   assert(body.length===2,'comparison is absent or repeated in Pages');
   const fragment=body[1].split('<!--/cc-archive-comparison-->')[0];
   assert(b.cards.every(c=>c.views.every(a=>fragment.includes('src="'+a.path+'"'))),'comparison view absent in Pages');
   for(const row of b.warmerFit||[]){
    assert(fragment.includes('id="cc-warmer-supported-area"')&&fragment.includes('href="'+row.slug+'.html"'),
      'supported area case absent in Pages');
    assert(files.has('/'+l+'/archive/'+row.slug+'.html'),'supported area record absent in Pages');
   }

  }
  for(const c of b.cards)for(const a of c.views){
   if(c.specimen){
    const staged=files.get(a.path);
    assert(staged&&hash(fs.readFileSync(path.join(root,staged)))===a.sha256,'pinned comparison thumbnail missing from Pages');
   }else expected.set(a.path,a.sha256);
  }
 }
 for(const [url,rel] of files)if(/^\/(en|fr)\/archive\/[^/]+\.html$/.test(url)){
  const content=fs.readFileSync(path.join(root,rel),'utf8');
  for(const [,id] of content.matchAll(/<div role="region" class="cc-compare" id="([a-z0-9-]+)"/g)){
   assert(placement.get(url)?.has(id),'comparison rendered outside its owner');
  }
 }
 for(const [url,rel] of files)if(url.startsWith('/img/archive-comparisons/')){
  assert(expected.has(url)&&hash(fs.readFileSync(path.join(root,rel)))===expected.get(url),'unexpected comparison photo in Pages');
  expected.delete(url);
 }
 assert(expected.size===0,'comparison photo missing from Pages');
}
module.exports={css,loadComparisons,renderComparison,stageComparisons};
