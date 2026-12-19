'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');

// Exact versions of canonical records already present on the public archive.
// Any changed source must be reviewed before its entries return to this register.
const evidence=Object.freeze({
 'baking-dish-listed-ref-25-64df806c39':'fe6803821fd1a44c826f73e8c88fb5ca9ee73b49d567c1f773791b6f342d81cd',
 'baking-dish-listed-ref-32-91956b9a2f':'f1e0a4869ec3517ab42e47347812c381e3b7b1a576489e912db96d1d13bd1bb6',
 'le-creuset-baking-dish-listed-ref-32-oval-red-12212e1bcb':'485f91c970d48909d5f08a35ddd159415f8f7d91bedd14fc1994ba0a15454dd3',
 'oval-le-creuset-oven-dish-with-a-32-base-mark-a80a62ad5e':'2870a669c7984e89089345d9386d4a77e544eb965eebbafdd6adbb63811440aa',
 'cousances-oval-black-cast-iron-cocotte-with-bridge-handle-9a2f28':'355c66fef0aac24b8534eedac885222d757f8cd864a10bb9a4c8c0f536d4d3b7',
 'cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f':'3a715cd1e28466a1a9d54c5ba783cb011f08081be9ac86f27770beb164749f47',
 'cousances-vintage-oval-matte-black-cast-iron-cocotte-b6cc32':'7a64ad6609049553ae315b92651af7a4a16ae98050e68ef0c8211e49a2689f4a',
 'french-cast-iron-round-cocotte-in-green-marked-24-and-france-b5986b':'fd68e8ec32bcff547a178a78bf04def725735e2910e85bef5bf093cd9242b5ea',
 'le-creuset-round-casserole-with-integrated-bridge-handle-e67c3e':'e260ecc7112bee87f84895bff4a4407038bfa9e12d22b9bbde0fa5351555c753',
 'le-creuset-vintage-oval-cocotte-in-shaded-brown-and-tan-0164f6':'8c13bed0bf386a5bd5e3fcc704a36efaf370ef52423f85a2f3ed52e41878227c',
 'nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad':'8ed612e0ff509bc8693c93cf6a7f25fc3e0d0d3ca98997ce43f57b2b40878bbe'
});
const hub='cc-archive-mark-register', fragment='cc-archive-recorded-markings';
// Locale-independent, stable anchors derived from exact literal readings, not slugs.
const markAnchor=text=>'cc-archive-mark-'+Buffer.from(text,'utf8').toString('hex');
const places=new Map([['Lid','Couvercle'],['Body','Corps'],['Underside','Dessous']]);
function derive(sourceDir,records,{pins=evidence,read=fs.readFileSync,photoEvidence=[]}={}){
 const byMark=new Map(), slugs=new Set();
 function add(record,text,en,fr){
  if(typeof text!=='string'||!text.trim()||text.length>120||!places.has(en)||places.get(en)!==fr)return;
  if(!byMark.has(text))byMark.set(text,new Map());
  const byObject=byMark.get(text);
  if(!byObject.has(record.slug))byObject.set(record.slug,{slug:record.slug,en:record.en.title,fr:record.fr.title,locations:[]});
  const locations=byObject.get(record.slug).locations;
  if(!locations.some(l=>l.en===en))locations.push({en,fr});
  slugs.add(record.slug);
 }

 for(const record of records){
  if(!record||typeof record.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug)||
   !Object.hasOwn(pins,record.slug)||record.shop_item||slugs.has(record.slug))continue;
  const file=path.join(sourceDir,record.slug,'info.json');
  let original;
  try {
   const bytes=read(file);
   if(createHash('sha256').update(bytes).digest('hex')!==pins[record.slug])continue;
   original=JSON.parse(bytes);
  } catch {continue;}
  // Use only identical published pairs, never an added enrichment or an inferred label.
  if(original.slug!==record.slug||!Array.isArray(original.markings)||
   JSON.stringify(original.markings)!==JSON.stringify(record.markings)||
   original.en?.title!==record.en?.title||original.fr?.title!==record.fr?.title)continue;
  for(const entry of original.markings){
   const text=entry?.text,en=entry?.where?.en,fr=entry?.where?.fr;
   add(record,text,en,fr);
  }
 }
 const current=new Map(records.filter(o=>o&&!o.shop_item&&o.en?.title&&o.fr?.title).map(o=>[o.slug,o]));
 // The caller supplies only observations projected through exact archive and image pins.
 for(const row of photoEvidence)if(current.has(row.specimen))add(current.get(row.specimen),row.text,row.part.en,row.part.fr);
 const groups={symbols:[],inscriptions:[]};
 const sort=(a,b)=>a.localeCompare(b,'en',{numeric:true});
 for(const [text,byObject] of byMark){
  const group=/^(?:[0-9]{1,8}|[A-Z])$/.test(text)?'symbols':'inscriptions';
  groups[group].push({text,sources:[...byObject.values()].sort((a,b)=>sort(a.slug,b.slug))});
 }
 for(const items of Object.values(groups))items.sort((a,b)=>sort(a.text,b.text));
 return {groups,slugs};
}
function render(model,code,esc){
 if(!model.slugs.size)return '';
 const fr=code==='fr';
 const title=fr?'Relevés de marquages sur les pièces d’archive':'Markings recorded on archive pieces';
 const intro=fr?'Les inscriptions ci-dessous sont reprises telles qu’elles figurent sur nos fiches. Le même caractère peut être relevé sur le corps, le couvercle ou le dessous. Ni le numéro ni le nom relevé sur un couvercle ne suffisent à dater la pièce, attribuer le corps ou garantir la compatibilité.':'These readings come from the reference records. The same mark may be recorded on the body, the lid, or the underside. A number or name on a lid alone cannot date the piece, identify the body, or establish fit.';
 return '<section id="'+hub+'" class="archive-section" aria-labelledby="'+hub+'-title"><h2 id="'+hub+'-title">'+title+'</h2><p>'+intro+'</p>'+
 Object.entries(model.groups).map(([group,items])=>items.length?
  '<details data-cc-mark-group="'+group+'"><summary>'+(group==='symbols'?(fr?'Nombres et lettres isolées':'Individual numbers and letters'):(fr?'Inscriptions plus longues':'Longer inscriptions'))+
  '</summary><dl>'+items.map(x=>'<dt id="'+markAnchor(x.text)+'"><strong>'+esc(x.text)+'</strong></dt><dd><ul>'+
  x.sources.map(r=>'<li><a href="'+esc(r.slug)+'.html#'+fragment+'" data-cc-mark-reading="'+esc(x.text)+'" data-cc-mark-locations="'+esc(r.locations.map(l=>l[code]).join(' · '))+'">'+esc(r[code])+'</a> ('+r.locations.map(l=>esc(l[code])).join(' · ')+')</li>').join('')+
  '</ul></dd>').join('')+'</dl></details>':'').join('')+'</section>';
}
function link(model,slug,code,esc){
 if(!model.slugs.has(slug))return '';
 const fr=code==='fr';
 const shared=Object.values(model.groups).flat().filter(group=>group.sources.length>1&&group.sources.some(r=>r.slug===slug));
 const comparison=shared.length?'<p class="archive-guide-link">'+(fr?'Comparer la même inscription sur d’autres pièces : ':'Compare the same inscription on other pieces: ')+
  shared.map(group=>'<a href="index.html#'+markAnchor(group.text)+'">'+esc(group.text)+'</a>').join(' · ')+'</p>':'';
 return comparison+'<p class="archive-guide-link"><a href="index.html#'+hub+'">'+(fr?'Consulter les autres relevés de marquages':'Browse other recorded markings')+'</a></p>';
}
module.exports={evidence,derive,render,link,hub,fragment};
