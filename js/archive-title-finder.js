(function(){
 'use strict';
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 function catalogue(locale, items, known){
  if(!['en','fr'].includes(locale)||!Array.isArray(items)||items.length>1000)return [];
  const seen=new Set(),out=[];
  for(const item of items){
   if(typeof item?.url!=='string'||typeof item.name!=='string'||!item.name.trim()||item.name.length>240)continue;
   try{
    const u=new URL(item.url);
    if(u.origin!=='https://cookandcollect.eu'||u.search||u.hash||u.username||u.password||
       !new RegExp('^/'+locale+'/archive/[a-z0-9]+(?:-[a-z0-9]+)*\\.html$').test(u.pathname)||
       /\/gallery-/.test(u.pathname)||!known.has(u.pathname)||seen.has(u.pathname))continue;
    seen.add(u.pathname);out.push({href:u.pathname,title:item.name,terms:normalize(item.name).split(' ')});
   }catch{/* malformed URL */}
  }
  return out;
 }
 function find(items, query){
  if(typeof query!=='string'||query.length>80)return [];
  const q=normalize(query);if(q.length<2)return [];
  return items.filter(r=>q.split(' ').every(t=>r.terms.some(w=>/^\d+$/.test(t)?w===t:w.startsWith(t)))).slice(0,8);
 }
 function mount(doc){
  const area=doc.querySelector('#cc-archive-finder');if(!area)return;
  const input=area.querySelector('input'), clear=area.querySelector('button'), status=area.querySelector('[role=status]'), results=area.querySelector('ul');
  if(!input||!clear||!status||!results)return;
  const locale=doc.documentElement.lang,known=new Set();
  for(const a of doc.querySelectorAll('main a[href]')){
   try{const u=new URL(a.getAttribute('href'),doc.location.href);if(u.origin===doc.location.origin&&!u.hash&&!u.search)known.add(u.pathname);}catch{/* invalid link */}
  }
  let items=[];
  for(const el of doc.querySelectorAll('script[type="application/ld+json"]')){
   try{
    const j=JSON.parse(el.textContent);
    if(j['@type']==='CollectionPage'&&j.mainEntity?.['@type']==='ItemList'){
     items=catalogue(locale,j.mainEntity.itemListElement,known);break;
    }
   }catch{/* invalid data */}
  }
  if(!items.length)return;
  const fr=locale==='fr';
  const refresh=()=>{
   results.replaceChildren();
   if(normalize(input.value).length<2){status.textContent=fr?'Saisissez au moins deux caractères.':'Enter at least two characters.';return;}
   const hits=find(items,input.value);
   status.textContent=hits.length?(fr?hits.length+' titre(s) affiché(s).':hits.length+' title result(s) shown.'):(fr?'Aucun titre trouvé. Essayez un autre mot.':'No title found. Try a different word.');
   for(const hit of hits){
    const li=doc.createElement('li'), a=doc.createElement('a');
    a.href=hit.href;a.textContent=hit.title;li.append(a);results.append(li);
   }
  };
  input.addEventListener('input',refresh);
  clear.addEventListener('click',()=>{input.value='';refresh();input.focus();});
  area.hidden=false;
 }
 if(typeof module==='object')module.exports={normalize,catalogue,find};
 else mount(document);
}());
