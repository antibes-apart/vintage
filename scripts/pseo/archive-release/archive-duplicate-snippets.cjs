'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
// Only duplicate headings with a visually distinct, pinned existing reference image.
const groups=[
 [
  ['le-creuset-cocotte-listed-ref-29-3b435fd82c','d84c4c4037f5525599cf0626739e3340c23dd635232d750d7a8fcef3d065143f','d7332d43a7d8e433498011013b86e00d972bc5b763656af7b2385eb6c7ab1ad5',3,'brown in the photo','brune sur la photo'],
  ['le-creuset-cocotte-listed-ref-29-86218b8f25','1ff6530f397ed857e712aa7a51b10ff42faa6ad01abdbd600d7bfce46579e5b7','a6ec538e5b86bbaf6efae6eaafbf471917187dec05ce42632f34be6b0e3a1d7c',3,'pink in the photo','rose sur la photo']
 ],
 [
  ['le-creuset-cocotte-oval-1932d00dd6','fcf6dacaa246d261aee6c49d5f1bf031a1862b5a8e8865ac37ec93eea3433f09','e9a9cd8eea9953eea7d7392093e3aba4a54915c69cf2e3ece7594f3464deb12b',3,'matte black in the photo','noir mat sur la photo'],
  ['le-creuset-cocotte-oval-4bdf4b6563','873fee4b2dc480b0cb67b1857798fa9d1d75c91858c584814fc93c0ef9350831','a5f0eb14da219ecccee134f966d17c7a4a01f86480d873563a7b2452ad14706b',3,'pale yellow in the photo','jaune pâle sur la photo'],
  ['le-creuset-cocotte-oval-eb1f2d5030','57a71d27526b864282db13743f459017cdd390f8b8b51183e0b1475fd385ddb4','1d420a1527aeb2bc4898fb4a64525ef125bad65db470419c6e3edd726a40eacb',3,'orange in the photo','orange sur la photo']
 ]
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function select({records,pins,sourceDir,outRoot,read=fs.readFileSync,cohorts=groups}){
 const known=new Map(records.map(r=>[r.slug,r])),result=new Map();
 for(const group of cohorts){
  const initial=Object.fromEntries(['en','fr'].map(l=>[l,new Set(group.map(([s])=>known.get(s)?.[l]?.title))]));
  if(Object.values(initial).some(x=>x.size!==1||x.has(undefined)))continue;
  const choices=[];
  for(const [slug,recordHash,photoHash,index,en,fr] of group){
   const r=known.get(slug), pin=Object.hasOwn(pins,slug)?pins[slug]:null;
   const key='img/archive-specimens/'+slug+'/view-1-small.webp';
   if(!r||r.shop_item||r.category!=='Cocottes'||r.brand!=='le-creuset'||pin?.gallery_owner||
      pin?.record_sha256!==recordHash||r.photos?.[0]?.small?.key!==key||
      !pin.assets.some(x=>x.path==='/'+key&&x.sha256===photoHash))break;
   try{
    const source=read(path.join(sourceDir,slug,'info.json'));
    if(sha(source)!==recordHash||sha(read(path.join(outRoot,key)))!==photoHash)break;
    const raw=JSON.parse(source),fact=raw.archive_findings[index];
    if(!fact||JSON.stringify(fact)!==JSON.stringify(r.archive_findings[index]))break;
    const localized={};
    for(const [lang,label] of [['en',en],['fr',fr]]){
     const title=r[lang].title+' · '+label;
     const meta_description=r[lang].meta_description+' '+fact[lang];
     if(title.length<=110&&meta_description.length<=160&&fact[lang])localized[lang]={title,meta_description};
    }
    if(!localized.en||!localized.fr)break;
    choices.push([slug,localized]);
   }catch{break;}
  }
  if(choices.length!==group.length||['en','fr'].some(l=>new Set(choices.map(x=>x[1][l].title)).size!==group.length))continue;
  for(const [slug,localized] of choices)result.set(slug,localized);
 }
 return result;
}
module.exports={groups,select};
