'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {archiveAlternatives}=require('./commerce.cjs');
const configured=require('./fondue-component-shopping.json');
const locales=['en','fr'], anchor='cc-fondue-shop-choices';
const kinds={set:'Fondues',vessel:'Saucepans & Casseroles'};
const copy={
 en:{title:'Looking for a set or just a fondue pot?',note:'These are separate regular shop listings, not the archive examples. The listings and photos do not establish original association, compatibility or a working burner. Confirm availability, the exact contents and condition with the seller.',
  set:'Photographed set listings',vessel:'A vessel listing',back:'Compare photographed rings, stands and loose accessories in the archive'},
 fr:{title:'Cherchez-vous un service ou seulement un poêlon à fondue ?',note:'Il s’agit de fiches distinctes de la boutique, pas des exemplaires d’archive. Les fiches et les photos ne prouvent ni l’association d’origine, ni la compatibilité, ni le fonctionnement du brûleur. Faites confirmer la disponibilité, les pièces comprises et leur état auprès du vendeur.',
  set:'Fiches de services photographiés',vessel:'Fiche d’un récipient',back:'Comparer les anneaux, supports et accessoires séparés dans les archives'}
};
const slug=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=96;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const hash=b=>createHash('sha256').update(b).digest('hex');
const fields=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===keys.slice().sort().join();
const plain=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=360&&!/[<>\x00-\x1f]/.test(s);
const read=(root,route)=>{try{return fs.readFileSync(path.join(root,route),'utf8');}catch(e){if(e.code==='ENOENT')return '';throw e;}};
const itemPath=(l,id)=>l+'/collection/'+id+'.html';
function canonical(html,route){
 return html.split('rel="canonical"').length===2&&html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"')&&
  !/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
}
function choicePages(root,id){
 return locales.every(l=>{
  const route=itemPath(l,id),html=read(root,route);
  return canonical(html,route)&&html.includes('data-purchasable="true"')&&html.includes('data-item-id="'+id+'"');
 });
}
function currentCopy(item){
 const bits=[item.title,item.description,item.fr?.title,item.fr?.description];
 return bits.every(plainOrLong)?hash(JSON.stringify(bits)):null;
}
function plainOrLong(s){return typeof s==='string'&&s.trim()!=='';}
function valid(bundle){
 if(!fields(bundle,['version','products'])||bundle.version!==1||!Array.isArray(bundle.products)||bundle.products.length>12)
  throw Error('Invalid fondue shopping evidence');
 const badges=new Map();
 for(const x of bundle.products){
  if(!fields(x,['id','category','kind','photo','copySha256','evidence','returnLink'])||!slug(x.id)||badges.has(x.id)||
   !Object.hasOwn(kinds,x.kind)||kinds[x.kind]!==x.category||!sha(x.copySha256)||typeof x.returnLink!=='boolean'||
   !fields(x.photo,['path','sha256'])||x.photo.path!=='items/'+x.id+'/cover.jpg'||!sha(x.photo.sha256)||
   !fields(x.evidence,locales)||!locales.every(l=>plain(x.evidence[l])))
   throw Error('Invalid or duplicate fondue product proof');
  badges.set(x.id,x);
 }
 return badges;
}
function prepare({root,catalog,bundle=configured}){
 const proofs=valid(bundle);
 const counts=new Map();
 for(const item of Array.isArray(catalog?.items)?catalog.items:[])counts.set(item?.id,(counts.get(item?.id)||0)+1);
 function qualifies(item,kind){
  const p=proofs.get(item.id);
  if(!p||p.kind!==kind||counts.get(item.id)!==1||item.category!==p.category||currentCopy(item)!==p.copySha256||
   item.cover!==p.photo.path||!Array.isArray(item.images)||!item.images.includes(p.photo.path)||!choicePages(root,item.id))return false;
  try {
   const bytes=fs.readFileSync(path.join(root,p.photo.path));
   return bytes.length>3&&bytes[0]===255&&bytes[1]===216&&hash(bytes)===p.photo.sha256;
  } catch(e){if(e.code==='ENOENT')return false;throw e;}
 }
 return Object.fromEntries(Object.entries(kinds).map(([kind,category])=>[kind,
  archiveAlternatives({category,brand:'other'},catalog,()=>false,12,item=>qualifies(item,kind))
   .map(item=>({item,proof:proofs.get(item.id)}))]));
}
function render(groups,l,esc,card){
 const c=copy[l];
 if(!c||!Object.keys(kinds).some(k=>groups[k]?.length))return '';
 return '<section class="archive-section archive-available" id="'+anchor+'" aria-labelledby="'+anchor+'-title"><h2 id="'+anchor+'-title">'+esc(c.title)+'</h2><p>'+esc(c.note)+'</p>'+
 Object.keys(kinds).map(k=>groups[k]?.length?'<div data-fondue-shop-kind="'+k+'"><h3>'+esc(c[k])+'</h3><div class="items-grid archive-grid">'+
 groups[k].map(({item,proof})=>'<article>'+card(item,l)+'<p>'+esc(proof.evidence[l])+'</p></article>').join('')+'</div></div>':'').join('')+'</section>';
}
const marker=/\n<!--cc-fondue-component-context-->[\s\S]*?<!--\/cc-fondue-component-context-->/g;
function updateLinks(root,groups,esc,bundle=configured){
 const proofs=valid(bundle);
 const selected=new Set(Object.keys(kinds).flatMap(k=>(groups[k]||[]).map(r=>r.item.id)));
 const mount=/\n        <div class="shipping-note">/;
 for(const proof of proofs.values()){
  if(!proof.returnLink)continue; // The boxed set already has its reviewed checklist and archive link.
  const pages=locales.map(l=>{
   const route=itemPath(l,proof.id),original=read(root,route);
   return {l,route,original,html:original.replace(marker,'')};
  });
  const ready=selected.has(proof.id)&&pages.every(p=>{
   const hub=read(root,p.l+'/archive/index.html');
   const region=hub.split('id="'+anchor+'"');
   return canonical(p.html,p.route)&&p.html.includes('data-purchasable="true"')&&p.html.split(mount).length===2&&
    canonical(hub,p.l+'/archive/')&&region.length===2&&region[1].split('</section>')[0].includes('href="../collection/'+proof.id+'.html"');
  });
  for(const p of pages){
   const next=ready?p.html.replace(mount,m=>'\n<!--cc-fondue-component-context--><p class="collection-related-links"><a href="../archive/#cc-set-include-fondue">'+esc(copy[p.l].back)+'</a></p><!--/cc-fondue-component-context-->'+m):p.html;
   if(next!==p.original)fs.writeFileSync(path.join(root,p.route),next);
  }
 }
}
module.exports={prepare,render,updateLinks,anchor};
