(function(){
 'use strict';
 const PAGE=8;
 const normalize=s=>s.toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 function catalogue(locale, items, known, facets=new Map()){
  if(!['en','fr'].includes(locale)||!Array.isArray(items)||items.length>3000)return [];
  const seen=new Set(),out=[];
  for(const item of items){
   if(typeof item?.url!=='string'||typeof item.name!=='string'||!item.name.trim()||item.name.length>240)continue;
   try{
    const u=new URL(item.url);
    if(u.origin!=='https://cookandcollect.eu'||u.search||u.hash||u.username||u.password||
       !new RegExp('^/'+locale+'/archive/[a-z0-9]+(?:-[a-z0-9]+)*\\.html$').test(u.pathname)||
       /\/gallery-/.test(u.pathname)||!known.has(u.pathname)||seen.has(u.pathname))continue;
    const name=normalize(item.name), facet=facets.get(u.pathname);
    if(!name)continue;
    seen.add(u.pathname);
    out.push({href:u.pathname,title:item.name,name,terms:name.split(' '),type:facet?.type,group:facet?.group});
   }catch{/* malformed URL */}
  }
  return out;
 }
 function matches(items, query, {type='',group=''}={}){
  if(typeof query!=='string'||query.length>80)return [];
  const q=normalize(query),filtered=type||group;
  if((!q&&!filtered)||(q.length===1&&!filtered)||(query.trim()&&!q))return [];
  const tokens=q?q.split(' '):[];
  return items.filter(r=>(!type||r.type===type)&&(!group||r.group===group)).map((r,index)=>{
   let score=r.name===q&&q?100:0;
   for(const t of tokens){
    if(r.terms.includes(t))score+=3;
    else if(t.length>1&&!/^\d+$/.test(t)&&r.terms.some(w=>w.startsWith(t)))score++;
    else return null;
   }
   if(tokens.length>1&&r.name.startsWith(q+' '))score+=10;
   return {r,index,score};
  }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.r);
 }
 function find(items, query, filters){return matches(items,query,filters).slice(0,PAGE);}
 function readFacets(element, typeOptions, groupOptions, locale){
  const out=new Map();
  if(!element||!typeOptions||!groupOptions)return out;
  try{
   const data=JSON.parse(element.textContent);
   if(!Array.isArray(data)||data.length>3000)return out;
   const types=new Set([...typeOptions.options].map(x=>x.value)), groups=new Set([...groupOptions.options].map(x=>x.value));
   const seen=new Set();
   for(const row of data){
    if(!Array.isArray(row)||row.length!==3)continue;
    const [slug,type,group]=row;
    if(typeof slug!=='string'||slug.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))continue;
    const href='/'+locale+'/archive/'+slug+'.html';
    if(seen.has(href)){out.delete(href);continue;}
    seen.add(href);
    if(type&&group&&types.has(type)&&groups.has(group))out.set(href,{type,group});
   }
  }catch{/* facets unavailable; retain title-only browsing */}
  return out;
 }
 function mount(doc){
  const area=doc.querySelector('#cc-archive-finder');if(!area)return;
  const input=area.querySelector('input'), clear=area.querySelector('#cc-archive-clear'), status=area.querySelector('[role=status]'),
   results=area.querySelector('ul'), more=area.querySelector('#cc-archive-more'),
   type=area.querySelector('#cc-archive-type'), group=area.querySelector('#cc-archive-group');
  if(!input||!clear||!status||!results||!more||!type||!group)return;
  const locale=doc.documentElement.lang,known=new Set();
  for(const a of doc.querySelectorAll('main a[href]')){
   try{const u=new URL(a.getAttribute('href'),doc.location.href);if(u.origin===doc.location.origin&&!u.hash&&!u.search)known.add(u.pathname);}catch{/* invalid link */}
  }
  const facets=readFacets(doc.getElementById('cc-archive-finder-data'),type,group,locale);
  let items=[];
  for(const el of doc.querySelectorAll('script[type="application/ld+json"]')){
   try{
    const j=JSON.parse(el.textContent);
    if(j['@type']==='CollectionPage'&&j.mainEntity?.['@type']==='ItemList'){
     items=catalogue(locale,j.mainEntity.itemListElement,known,facets);break;
    }
   }catch{/* invalid data */}
  }
  if(!items.length)return;
  const fr=locale==='fr';
  if(items.some(r=>r.type&&r.group))area.querySelector('#cc-archive-facets').hidden=false;
  let hits=[],shown=0;
  const append=focusNew=>{
   let first;
   const end=Math.min(shown+PAGE,hits.length);
   for(const hit of hits.slice(shown,end)){
    const li=doc.createElement('li'), a=doc.createElement('a');
    a.href=hit.href;a.textContent=hit.title;li.append(a);results.append(li);first??=a;
   }
   shown=end;more.hidden=shown>=hits.length;
   if(shown)status.textContent=fr?shown+' sur '+hits.length+' fiches affichées.':shown+' of '+hits.length+' records shown.';
   if(focusNew&&first)first.focus();
  };
  const refresh=()=>{
   results.replaceChildren();more.hidden=true;shown=0;
   const filters={type:type.value,group:group.value};
   if(normalize(input.value).length<2&&!filters.type&&!filters.group){
    status.textContent=fr?'Saisissez au moins deux caractères ou choisissez un filtre.':'Enter at least two characters or choose a filter.';return;
   }
   hits=matches(items,input.value,filters);
   if(!hits.length){status.textContent=fr?'Aucun titre trouvé. Changez de mot ou élargissez les filtres.':'No title found. Try a different word or broaden the filters.';return;}
   append(false);
  };
  input.addEventListener('input',refresh);
  type.addEventListener('change',refresh);group.addEventListener('change',refresh);
  clear.addEventListener('click',()=>{input.value='';type.value='';group.value='';refresh();input.focus();});
  more.addEventListener('click',()=>append(true));
  area.hidden=false;
 }
 if(typeof module==='object')module.exports={normalize,catalogue,find,matches,readFacets};
 else mount(document);
}());
