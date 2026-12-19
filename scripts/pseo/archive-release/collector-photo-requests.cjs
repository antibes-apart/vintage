'use strict';
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const configured=require('./collector-photo-requests.json');
const locales=['en','fr'];
const key=s=>typeof s==='string'&&s.length<=80&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const plain=(s,max=520)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[<>\x00-\x1f]/.test(s);
const fields=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===ks.slice().sort().join(',');
const both=v=>fields(v,locales)&&locales.every(l=>plain(v[l]));
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const kinds={
 handle:['body-attachment','rim-attachment','handle-end','grip-opening'],
 'dish-outline':['round','oval-and-rectangular','tapered'],
 'dish-wall':['shallow-basin','raised-wall'],
 'grip-form':['open-loop','flat-tab','end-ear','recessed-top'],
 'lid-anatomy':['central-knob','recessed-lid','inner-rim'],
 'serving-perimeter':['wire-side-grip','beaded-perimeter'],
 'pan-interior-transition':['visible-floor-break','rounded-wall-transition']
};

function select(inputs,data=configured){
 if(!fields(data,['schema','profiles'])||data.schema!=='cc.collector-photo-requests/1'||
    !Array.isArray(data.profiles)||data.profiles.length>10)
  throw Error('Invalid collector-photo project manifest');
 const seen=new Set(),projections=[];
 for(const p of data.profiles){
  if(!fields(p,['id','kind','copy','specimens'])||!key(p.id)||seen.has(p.id)||!Object.hasOwn(kinds,p.kind)||
     !fields(p.copy,locales)||!locales.every(l=>fields(p.copy[l],['title','intro','evidence','request','record','back','note'])&&Object.values(p.copy[l]).every(v=>plain(v)))||
     !Array.isArray(p.specimens)||p.specimens.length!==kinds[p.kind].length)
   throw Error('Invalid collector-photo profile');
  seen.add(p.id);
  const species=new Map(), locations=new Set();
  for(const s of p.specimens){
   if(!fields(s,['specimen','group','feature','category','brand','caption','observation','request','asset','recordSha256'])||
      !key(s.specimen)||!key(s.brand)||!plain(s.category,80)||s.group!==p.id||
      species.has(s.specimen)||locations.has(s.feature)||!kinds[p.kind].includes(s.feature)||
      !both(s.caption)||!both(s.observation)||!both(s.request)||!digest(s.recordSha256)||
      !fields(s.asset,['path','sha256'])||typeof s.asset.path!=='string'||!digest(s.asset.sha256))
    throw Error('Invalid or overlapping collector-photo edge');
   species.set(s.specimen,s); locations.add(s.feature);
  }
  const eligible=inputs.records.filter(r=>{
    const row=species.get(r.slug);
    return row?.category===r.category&&row.brand===r.brand;
  });
  const evidence=selectPhotoEvidence({...inputs,owners:[{objects:eligible}],specs:p.specimens,
    features:{[p.id]:kinds[p.kind]}});
  // No misleading partial comparison or orphan reciprocal route on stale/moved evidence.
  if(evidence.length!==p.specimens.length)continue;
  const id='cc-photo-'+p.id;
  projections.push({id,copy:p.copy,cards:evidence.map(row=>({...row,cardId:id+'-'+row.feature,
    caption:species.get(row.specimen).caption,observation:species.get(row.specimen).observation,
    request:species.get(row.specimen).request}))});
 }
 return projections;
}
function shortcuts(profiles,l,esc){
 return profiles.map(p=>'<p class="archive-guide-link"><a href="#'+p.id+'">'+esc(p.copy[l].title)+'</a></p>').join('');
}
function render(profiles,l,esc){
 return profiles.map(p=>{
  const c=p.copy[l];
  return '<section class="archive-section cc-compare" id="'+p.id+'" aria-labelledby="'+p.id+'-title">'+
   '<h2 id="'+p.id+'-title">'+esc(c.title)+'</h2><p>'+esc(c.intro)+'</p><div class="cc-cards">'+p.cards.map(r=>
    '<article id="'+r.cardId+'" aria-labelledby="'+r.cardId+'-title">'+
    '<h3 id="'+r.cardId+'-title">'+esc(r.caption[l])+'</h3>'+
    '<figure><img src="'+esc(r.image)+'" width="'+r.width+'" height="'+r.height+'" loading="lazy" decoding="async" alt="'+esc(r.alt[l])+'"></figure>'+
    '<dl><dt>'+esc(c.evidence)+'</dt><dd>'+esc(r.observation[l])+'</dd><dt>'+esc(c.request)+'</dt><dd>'+esc(r.request[l])+'</dd></dl>'+
    '<p><a href="'+esc(r.specimen)+'.html">'+esc(c.record)+' · '+esc(r.caption[l])+'</a></p></article>'
   ).join('')+'</div><p class="cc-note">'+esc(c.note)+'</p></section>';
 }).join('');
}
function backLinks(profiles,specimen,l,esc,route='./'){
 return profiles.flatMap(p=>p.cards.filter(r=>r.specimen===specimen).map(r=>
  '<p class="archive-guide-link"><a href="'+esc(route)+'#'+r.cardId+'">'+esc(p.copy[l].back)+'</a></p>')).join('');
}
module.exports={select,shortcuts,render,backLinks};
