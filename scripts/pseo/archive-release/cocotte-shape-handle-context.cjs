'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const pins=[
  {
    "slug": "round-chartreuse-cocotte-flat-ended-handles",
    "shape": "round",
    "views": [
      1,
      4
    ],
    "recordSha": "b6d1e293908dde289deed0984fe55f627d688bc8d93485d1e08421c66a526c85",
    "assets": [
      {
        "path": "/img/archive-specimens/round-chartreuse-cocotte-flat-ended-handles/view-1-small.webp",
        "sha256": "8810fefd26fbeb79a119bf529c24defc297c722c26ead2dd8e2789cd7a010a60"
      },
      {
        "path": "/img/archive-specimens/round-chartreuse-cocotte-flat-ended-handles/view-1.webp",
        "sha256": "9d1b7b6474ceb143df9c8a6dd22e281941afd569058a3b091f507f9319b0e0f4"
      },
      {
        "path": "/img/archive-specimens/round-chartreuse-cocotte-flat-ended-handles/view-4-small.webp",
        "sha256": "c39685857e4b1a86396f40be44bd63f82e1aa6109c25377a8e525e15429bed88"
      },
      {
        "path": "/img/archive-specimens/round-chartreuse-cocotte-flat-ended-handles/view-4.webp",
        "sha256": "892b1b5bbbb0f219b464f1137ac36f8a86cc924ffbf8a26ed4c03135a9516a16"
      }
    ]
  },
  {
    "slug": "orange-oval-cocotte-e-marked-lid-and-ribbed-base",
    "shape": "oval",
    "views": [
      1,
      4,
      5
    ],
    "recordSha": "441b55ae58d23dfb006fe76b9f4423d92857374c6c966f18300e77e6a738111f",
    "assets": [
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-1-small.webp",
        "sha256": "8f93c4957ebd62b7dbc0aea73a9ff601789912cdadc281ca06a5c5d25ce338d9"
      },
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-1.webp",
        "sha256": "1d67e4c84efd49775eb8957e8f98951e5af11bc9d0179e655f876d4b41727323"
      },
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-4-small.webp",
        "sha256": "7875a74a360a671c7699d03f6bbfd453cd251d6f2d21c8b13c4c4b1df9ef8b38"
      },
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-4.webp",
        "sha256": "63bbaf9460aa395f49749d0976409eba5ae947c559c708c67e05a1e442485aa7"
      },
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-5-small.webp",
        "sha256": "7c3fe4f1b6f5a609f8063afb33e76f982092ded3efe905ad823909e97efe7dfe"
      },
      {
        "path": "/img/archive-specimens/orange-oval-cocotte-e-marked-lid-and-ribbed-base/view-5.webp",
        "sha256": "accd1ab70917a440660dd6233381c971a0d001b22e73207601581d1d1dc2b2eb"
      }
    ]
  }
];
const marker='cc-cocotte-shape-handle-evidence';
const digest=b=>createHash('sha256').update(b).digest('hex');
const copy={
 en:{heading:'Compare the shape and the handle ends on real specimens',
  round:'Round example: short side handles spread into flattened ends. See the side profile, not only the colour.',
  oval:'Oval example: the orange body has loop handles; the two tape views record the opening along separate axes.',
  axes:'Long-axis tape photograph',cross:'Short-axis tape photograph',
  note:'Compare the opening itself, the full footprint including handles, and the lid-seating edge separately. Handle structure can help distinguish photographed forms, but does not establish a maker, original pairing, date or lid fit.',
  ref:'View this archive example'},
 fr:{heading:'Comparer la forme et les extrémités des anses sur des exemplaires réels',
  round:'Exemplaire rond : les petites poignées s’évasent en extrémités plates. Observez le profil plutôt que la seule couleur.',
  oval:'Exemplaire ovale : le corps orange possède des anses boucles ; les deux vues du mètre montrent l’ouverture dans deux axes distincts.',
  axes:'Mètre dans l’axe longitudinal',cross:'Mètre dans l’axe transversal',
  note:'Comparez séparément l’ouverture, l’encombrement total avec les anses et le rebord où repose le couvercle. La construction des poignées aide à distinguer les formes photographiées, mais ne prouve ni le fabricant, ni l’association d’origine, ni la date, ni la compatibilité des couvercles.',
  ref:'Voir cet exemplaire d’archive'}
};

function verifiedRecords(root,shapes){
 try{
  const read=p=>{
   const full=path.join(root,p);
   if(!fs.existsSync(full)||fs.lstatSync(full).isSymbolicLink()||!fs.statSync(full).isFile())throw Error('Missing evidence');
   return fs.readFileSync(full);
  };
  const manifest=JSON.parse(read('archive/public-photo-release.json')).objects;
  return pins.map(pin=>{
   const present=shapes.find(g=>g.shape===pin.shape)?.objects.filter(o=>o.slug===pin.slug&&o.category==='Cocottes');
   if(present?.length!==1)return null;
   const source=read('archive/'+pin.slug+'/info.json');
   if(digest(source)!==pin.recordSha||manifest[pin.slug]?.record_sha256!==pin.recordSha)return null;
   const record=JSON.parse(source);
   if(record.slug!==pin.slug||record.category!=='Cocottes'||record.shop_item)return null;
   if(!pin.assets.every(a=>manifest[pin.slug].assets.some(p=>p.path===a.path&&p.sha256===a.sha256)&&
      digest(read(a.path.slice(1)))===a.sha256))return null;
   const views=pin.views.map(i=>{
    const f=record.photos.find(x=>x.key==='img/archive-specimens/'+pin.slug+'/view-'+i+'.webp');
    if(!f||!pin.assets.some(a=>a.path==='/'+f.key)||!pin.assets.some(a=>a.path==='/'+f.small?.key)||
       !['en','fr'].every(l=>typeof f.alt?.[l]==='string'&&f.alt[l])||
       !Number.isInteger(f.small.width)||!Number.isInteger(f.small.height)||f.small.width<=0||f.small.height<=0)return null;
    return f;
   });
   return views.every(Boolean)?{pin,record,views}:null;
  });
 }catch{return [];}
}

function render(root,shapes,language,esc){
 if(!Object.hasOwn(copy,language)||!Array.isArray(shapes))return '';
 const records=verifiedRecords(root,shapes);
 if(records.length!==2||records.some(r=>!r))return '';
 const [round,oval]=records,t=copy[language];
 const photo=f=>'<a href="/'+esc(f.key)+'"><img loading="lazy" decoding="async" src="/'+esc(f.small.key)+'" width="'+f.small.width+'" height="'+f.small.height+'" alt="'+esc(f.alt[language])+'" style="max-width:210px;height:auto;width:100%"></a>';
 const ref=r=>'<a href="'+esc(r.pin.slug)+'.html">'+esc(t.ref+': '+r.record[language].title)+'</a>';
 const axes='<a href="/'+esc(oval.views[1].key)+'">'+esc(t.axes)+'</a> · <a href="/'+esc(oval.views[2].key)+'">'+esc(t.cross)+'</a>';
 return '<div id="'+marker+'" class="guide-note-box"><h3>'+esc(t.heading)+'</h3>'+
 '<p>'+esc(t.round)+'</p><p>'+photo(round.views[0])+' '+photo(round.views[1])+'</p><p>'+ref(round)+'</p>'+
 '<p>'+esc(t.oval)+'</p><p>'+photo(oval.views[0])+'</p><p>'+axes+'</p><p>'+ref(oval)+'</p><p>'+esc(t.note)+'</p></div>';
}
module.exports={pins,render,verifiedRecords,marker};
