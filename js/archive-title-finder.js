(function(){
 'use strict';
 const PAGE=8;
 const partLabels={
  en:{lid:'Lid',body:'Body',underside:'Underside'},
  fr:{lid:'Couvercle',body:'Corps',underside:'Dessous'}
 };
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
 function galleryCatalogue(locale, links, base, typeOptions, groupOptions){
  if(!['en','fr'].includes(locale)||links.length>3000)return [];
  const all=new Map(),seen=new Set(),root='/'+locale+'/archive/';
  for(const a of links){
   try{
    const rel=a.getAttribute('href');
    if(!/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\.html)?#cc-archive-gallery-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rel))continue;
    const u=new URL(rel,base);
    if(u.origin!==new URL(base).origin||!((rel.startsWith('#')&&[root,root+'index.html'].includes(u.pathname))||(!rel.startsWith('#')&&u.pathname===root+rel.split('#')[0])))continue;
    if(seen.has(u.hash)){all.delete(u.hash);continue;}
    seen.add(u.hash);
    const title=a.textContent.trim(),name=normalize(title);
    if(!name||title.length>240)continue;
    const type=a.dataset.ccGalleryType,group=a.dataset.ccGalleryGroup;
    all.set(u.hash,{href:(rel.startsWith('#')?root:u.pathname)+u.hash,title,name,terms:name.split(' '),gallery:true,
     type:typeOptions.has(type)?type:undefined,group:groupOptions.has(group)?group:undefined});
   }catch{/* malformed gallery link */}
  }
  return [...all.values()];
 }
 function markCatalogue(locale,links,items){
  if(!['en','fr'].includes(locale)||links.length>3000)return [];
  const byHref=new Map(items.map(item=>[item.href,item])), marks=new Map();
  for(const a of links){
   const relative=a.getAttribute('href');
   if(typeof relative!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*[.]html#cc-archive-recorded-markings$/.test(relative))continue;
   const href='/'+locale+'/archive/'+relative, item=byHref.get(href.split('#')[0]);
   const mark=a.dataset.ccMarkReading, location=a.dataset.ccMarkLocations;
   if(!item||typeof mark!=='string'||mark.length>120||!normalize(mark)||
      typeof location!=='string'||!location.trim()||location.length>30||a.textContent.trim()!==item.title)continue;
   if(!marks.has(href))marks.set(href,{...item,href,marks:[]});
   const list=marks.get(href).marks;
   if(!list.some(m=>m.mark===mark&&m.location===location)){
    const labels=location.split(' · ');
    const parts=Object.entries(partLabels[locale]).filter(([,label])=>labels.includes(label)).map(([part])=>part);
    list.push({mark,location,parts,normalized:normalize(mark)});
   }
  }
  return [...marks.values()];
 }
 function matchMarks(items,query,{type='',group='',part='',locale=''}={}){
  // Preserve uncertainty: « 3? » and replacement characters are not observations of « 3 ».
  if(typeof query!=='string'||query.length>80||/[?\[\]\uFFFD]/.test(query))return [];
  const q=normalize(query);
  if(part&&(!Object.hasOwn(partLabels,locale)||!Object.hasOwn(partLabels[locale],part)))return [];
  if(!q&&(!part||query.trim()))return [];
  return items.filter(r=>(!type||r.type===type)&&(!group||r.group===group)).map((r,index)=>{
   const marks=r.marks.filter(m=>(!part||m.parts.includes(part))&&
    (!q||m.normalized===q||((!/^[a-z]$/.test(q))&&(' '+m.normalized+' ').includes(' '+q+' '))))
    .map(m=>part?{...m,location:partLabels[locale][part]}:m);
   return {item:{...r,marks},exact:marks.some(m=>m.normalized===q),index};
  }).filter(x=>x.item.marks.length).sort((a,b)=>Number(b.exact)-Number(a.exact)||a.index-b.index).map(x=>x.item);
 }
 function mount(doc){
  const area=doc.querySelector('#cc-archive-finder');if(!area)return;
  const input=area.querySelector('#cc-archive-query'), clear=area.querySelector('#cc-archive-clear'), status=area.querySelector('[role=status]'),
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
  const photos=area.querySelector('#cc-archive-photos'), photoOption=area.querySelector('#cc-archive-photos-option');
  const gallery=galleryCatalogue(locale,doc.querySelectorAll('#cc-archive-gallery-directory [data-cc-gallery-index] a[href]'),
   doc.location.href,new Set([...type.options].map(x=>x.value)),new Set([...group.options].map(x=>x.value)));
  if(photos&&photoOption&&gallery.length)photoOption.hidden=false;
  const marksOption=area.querySelector('#cc-archive-marks-option'), markMode=area.querySelector('#cc-archive-marks'),
   queryLabel=area.querySelector('#cc-archive-query-label'), initialLabel=queryLabel?.textContent,
   part=area.querySelector('#cc-archive-mark-part'), partOption=area.querySelector('#cc-archive-part-option');
  const marks=markCatalogue(locale,doc.querySelectorAll('#cc-archive-mark-register a[data-cc-mark-reading]'),items);
  if(markMode&&marksOption&&marks.length)marksOption.hidden=false;
  const hasParts=marks.some(item=>item.marks.some(mark=>mark.parts.length));
  let hits=[],shown=0;
  const append=focusNew=>{
   let first;
   const end=Math.min(shown+PAGE,hits.length);
   for(const hit of hits.slice(shown,end)){
    const li=doc.createElement('li'), a=doc.createElement('a');
    a.href=hit.href;a.textContent=hit.title+(hit.gallery?(fr?' (en galerie)':' (gallery example)'):'');li.append(a);
    if(hit.marks?.length){
     const annotation=doc.createElement('span');
     annotation.textContent=' ('+hit.marks.map(m=>m.mark+' · '+m.location).join('; ')+')';
     li.append(annotation);
    }
    results.append(li);first??=a;
   }
   shown=end;more.hidden=shown>=hits.length;
   if(shown)status.textContent=fr?shown+' sur '+hits.length+' résultats affichés.':shown+' of '+hits.length+' results shown.';
   if(focusNew&&first)first.focus();
  };
  const refresh=()=>{
   results.replaceChildren();more.hidden=true;shown=0;
   const filters={type:type.value,group:group.value};
   if(markMode?.checked&&marks.length){
    const selectedPart=hasParts?part?.value||'':'';
    if(!input.value.trim()&&!selectedPart){status.textContent=fr?'Saisissez un marquage (31 ou FRANCE), ou choisissez où il est relevé.':'Enter a recorded mark (31 or FRANCE), or choose where it was recorded.';return;}
    hits=matchMarks(marks,input.value,{...filters,part:selectedPart,locale});
    if(!hits.length){status.textContent=fr?'Aucun marquage relevé ne correspond. Ce relevé est partiel.':'No recorded marking matches. This register is not exhaustive.';return;}
    append(false);return;
   }
   if(normalize(input.value).length<2&&!filters.type&&!filters.group){
    status.textContent=fr?'Saisissez au moins deux caractères ou choisissez un filtre.':'Enter at least two characters or choose a filter.';return;
   }
   hits=matches(photos?.checked?[...items,...gallery]:items,input.value,filters);
   if(!hits.length){status.textContent=fr?'Aucun titre trouvé. Changez de mot ou élargissez les filtres.':'No title found. Try a different word or broaden the filters.';return;}
   append(false);
  };
  input.addEventListener('input',refresh);
  type.addEventListener('change',refresh);group.addEventListener('change',refresh);
  photos?.addEventListener('change',refresh);
  part?.addEventListener('change',refresh);
  const setScope=()=>{
   const marked=Boolean(markMode?.checked&&marks.length);
   if(queryLabel)queryLabel.textContent=marked?(fr?'Inscription relevée sur la pièce':'Recorded marking on the piece'):initialLabel;
   if(photos){photos.disabled=marked;if(marked)photos.checked=false;}
   if(partOption&&part){
    partOption.hidden=!(marked&&hasParts);
    part.disabled=!(marked&&hasParts);
    if(!marked)part.value='';
   }
   refresh();
  };
  markMode?.addEventListener('change',setScope);
  clear.addEventListener('click',()=>{input.value='';type.value='';group.value='';if(photos)photos.checked=false;if(markMode)markMode.checked=false;setScope();input.focus();});
  more.addEventListener('click',()=>append(true));
  area.hidden=false;
 }
 if(typeof module==='object')module.exports={normalize,catalogue,find,matches,readFacets,galleryCatalogue,markCatalogue,matchMarks};
 else mount(document);
}());
