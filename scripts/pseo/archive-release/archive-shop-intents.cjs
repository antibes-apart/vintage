'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {archiveAlternatives}=require('./commerce.cjs');
const configured=require('./archive-shop-intents.json');
const locales=['en','fr'],category='Saucepans & Casseroles';
const intents={
 'measure-saucepan-footprint':['individual-saucepan','long-handle-photographed'],
 'check-included-saucepan-lid':['individual-saucepan','lid-documented-included'],
 'complete-racked-set':['complete-saucepan-set','rack-documented-included']
};
const features=new Set(Object.values(intents).flat());
const title={
 'measure-saucepan-footprint':{en:'A shop example for checking the overall length',fr:'Un exemple en boutique pour vérifier la longueur hors tout'},
 'check-included-saucepan-lid':{en:'A shop example with its own pictured lid',fr:'Un exemple en boutique avec son couvercle photographié'},
 'complete-racked-set':{en:'Shop pieces documented with their own rack',fr:'Pièces en boutique documentées avec leur propre râtelier'}
};
const note={
 'measure-saucepan-footprint':{en:'This is a separate shop listing, not the archive specimen. Ask for the full handle-to-rim measurement before deciding whether it fits your space.',fr:'Il s’agit d’un article distinct en boutique, pas de l’exemplaire d’archive. Demandez la longueur totale, du bout du manche au bord opposé, avant de vérifier l’encombrement.'},
 'check-included-saucepan-lid':{en:'This is a separate shop listing, not the archive specimen. The photos and description do not establish that its lid fits any other pan.',fr:'Il s’agit d’un article distinct en boutique, pas de l’exemplaire d’archive. Les photos et la description ne prouvent pas que son couvercle s’adapte à une autre casserole.'},
 'complete-racked-set':{en:'This is a separate shop listing, not the archive specimen or a set of replacement parts. Confirm its separate contents with the seller.',fr:'Il s’agit d’un article distinct en boutique, pas de l’exemplaire d’archive ni de pièces de remplacement. Confirmez le contenu avec le vendeur.'}
};
const slug=s=>typeof s==='string'&&s.length<=96&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const hash=x=>createHash('sha256').update(x).digest('hex');
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const fields=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.slice().sort().join(',');
const plain=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=350&&!/[<>\x00-\x1f]/.test(s);
const localized=o=>fields(o,locales)&&locales.every(l=>plain(o[l]));
function bytes(root,file){
 try{return fs.readFileSync(path.join(root,file));}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
function currentCopy(item){
 const parts=[item.title,item.description,item.fr?.title,item.fr?.description];
 return parts.every(s=>typeof s==='string'&&s.trim())?hash(JSON.stringify(parts)):null;
}
function hasCanonicals(root,id){
 return locales.every(l=>{
  const file=l+'/collection/'+id+'.html';
  const page=bytes(root,file)?.toString()||'';
  const values=[...page.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  return values.length===1&&values[0][1]==='https://cookandcollect.eu/'+file;
 });
}
// Editorial fact pins are independent of stock/price. Price or state changes
// are governed by the ordinary catalogue, never by these documentary pins.
function prepare({root,catalog,data=configured}){
 if(!fields(data,['schema','archiveScopes','products'])||data.schema!=='cc.archive-shop-intents/1'||
    !data.archiveScopes||typeof data.archiveScopes!=='object'||Array.isArray(data.archiveScopes)||
    !Array.isArray(data.products)||data.products.length>40)
  throw Error('Invalid archive shop intent manifest');
 for(const [id,intent] of Object.entries(data.archiveScopes))
  if(!slug(id)||!Object.hasOwn(intents,intent))throw Error('Invalid archive shop intent scope');
 const proofs=new Map();
 for(const x of data.products){
  if(!fields(x,['id','category','features','copySha256','photo','title','evidence'])||
     !slug(x.id)||proofs.has(x.id)||x.category!==category||
     !Array.isArray(x.features)||!x.features.length||new Set(x.features).size!==x.features.length||x.features.some(f=>!features.has(f))||
     !digest(x.copySha256)||!fields(x.photo,['path','sha256'])||
     !new RegExp('^items/'+x.id+'/(?:cover|[1-9][0-9]*)\\.jpg$').test(x.photo.path)||!digest(x.photo.sha256)||
     !localized(x.title)||!localized(x.evidence))
   throw Error('Invalid or duplicate archive shop evidence');
  proofs.set(x.id,x);
 }
 const verified=new Map();
 for(const x of (Array.isArray(catalog?.items)?catalog.items:[])){
  const p=proofs.get(x?.id);
  if(!p||verified.has(p.id)||x.category!==p.category||currentCopy(x)!==p.copySha256||
     !Array.isArray(x.images)||!x.images.includes(p.photo.path)||!hasCanonicals(root,p.id))continue;
  const image=bytes(root,p.photo.path);
  if(!image||image.length<4||image[0]!==255||image[1]!==216||hash(image)!==p.photo.sha256)continue;
  verified.set(p.id,p);
 }
 return {
  scopeFor:object=>Object.hasOwn(data.archiveScopes,object?.slug)?data.archiveScopes[object.slug]:null,
  select(intent,object={category,brand:'other'},trustedBrand=()=>false,max=2){
   if(!Object.hasOwn(intents,intent)||object.category!==category)return [];
   return archiveAlternatives(object,catalog,trustedBrand,max,item=>{
    const p=verified.get(item.id);
    // Duplicate/conflicting snapshot facts must not benefit from another row's verification.
    return p&&currentCopy(item)===p.copySha256&&item.images?.includes(p.photo.path)&&intents[intent].every(f=>p.features.includes(f));
   }).map(item=>({item,proof:verified.get(item.id)}));
  },
 };
}
function render(intent,rows,l,esc,card,heading=3){
 if(!rows.length||!Object.hasOwn(intents,intent)||!locales.includes(l))return '';
 const id='cc-shop-intent-'+intent;
 return '<div role="region" class="archive-section archive-available" id="'+id+'" aria-labelledby="'+id+'-title">'+
 '<h'+heading+' id="'+id+'-title">'+esc(title[intent][l])+'</h'+heading+'><p>'+esc(note[intent][l])+'</p>'+
 '<div class="items-grid archive-grid">'+rows.map(({item,proof})=>
  '<article>'+card({...item,cover:proof.photo.path,title:proof.title.en,fr:{...item.fr,title:proof.title.fr}},l)+
  '<p>'+esc(proof.evidence[l])+'</p></article>').join('')+'</div></div><!--/cc-archive-shop-intent-->';
}
module.exports={prepare,render};
