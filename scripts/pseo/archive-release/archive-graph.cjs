"use strict";
// Adapter from scoped graph edges to the existing archive gallery renderer.
// Public JSON only. No raw titles used for inference, no order or identity joins.
const fs=require('node:fs'),path=require('node:path');
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILENAME=/^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const KINDS=new Set(['model-reference','shape','champagne-house','marking','size','colour','finish','material','manufacturer']);
const slug=x=>typeof x==='string'&&x.length<=80&&SLUG.test(x);
const object=x=>x&&!Array.isArray(x)&&typeof x==='object';
function exact(x,keys){if(!object(x)||Object.keys(x).some(k=>!keys.includes(k)))throw Error('Unknown archive graph field');}
const localized=(x,max=120)=>object(x)&&Object.keys(x).length===2&&['fr','en'].every(l=>typeof x[l]==='string'&&x[l].trim()&&x[l].length<=max);
function galleryAssignments(file,pinned={}){
  const cfg=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
  const entries=cfg.galleryOnly??{};
  if(!object(entries))throw Error('Invalid archive gallery-only assignment');
  const assigned=new Map(Object.entries(entries));
  for(const [specimen,owner] of assigned){
    if(!slug(specimen)||!slug(owner)||!Object.hasOwn(pinned,specimen)||pinned[specimen]?.gallery_owner!==owner)
      throw Error('Archive gallery-only assignment requires matching photo pin');
  }
  for(const [specimen,pin] of Object.entries(pinned)){
    if(pin?.gallery_owner!==undefined&&assigned.get(specimen)!==pin.gallery_owner)
      throw Error('Archive gallery-only pin requires matching owner assignment');
  }
  return assigned;
}
function hasScopedPhoto(edge, pin, record) {
  const evidence = edge.evidence;
  exact(evidence, ['subject', 'recordSha256', 'asset']);
  exact(evidence.asset, ['path', 'sha256']);
  const valid = edge.basis === 'public-photo-inscription-scoped'
    ? edge.kind === 'champagne-house' && evidence.subject === 'one-visible-vessel'
    : edge.kind === 'shape' && evidence.subject === 'visible-vessel-profile';
  if (!valid) throw Error('Invalid photographed graph scope');
  const asset = evidence.asset;
  return pin?.record_sha256 === evidence.recordSha256 &&
    record.photos.some(photo => '/' + photo.key === asset.path) &&
    pin.assets.some(reviewed => reviewed.path === asset.path && reviewed.sha256 === asset.sha256);
}

function projection(file, all, linked, pinned, brands, categories, existing=[], assigned=galleryAssignments(file,pinned)) {
  if(!fs.existsSync(file)) return existing;
  const cfg=JSON.parse(fs.readFileSync(file,'utf8'));
  exact(cfg,['schema','typedEdges','owners','galleryOnly']);
  if(cfg.schema!=='CC-ARCHIVE-GRAPH/1'||!Array.isArray(cfg.typedEdges)||!Array.isArray(cfg.owners)||cfg.owners.length>100)throw Error('Invalid archive graph');
  const records = new Map(all.map(record => [record.slug, record]));
  const current = new Set(records.keys());
  const edges = new Map();
  for (const edge of cfg.typedEdges) {
    exact(edge, ['specimen', 'kind', 'value', 'basis', 'evidence']);
    if (!slug(edge.specimen) || !KINDS.has(edge.kind) || !slug(edge.value)) throw Error('Unscoped archive graph edge');
    const record = records.get(edge.specimen);
    if (['public-photo-inscription-scoped','public-photo-shape-scoped'].includes(edge.basis)) {
      if (!record || !hasScopedPhoto(edge, pinned[edge.specimen], record)) continue;
    } else if (edge.basis !== 'public-specimen-description-scoped' || edge.evidence !== undefined) {
      throw Error('Unscoped archive graph edge');
    }
    if (!record) continue;
    if (!edges.has(edge.specimen)) edges.set(edge.specimen, new Set());
    edges.get(edge.specimen).add(edge.kind + ':' + edge.value);
  }
  for(const specimen of assigned.keys()){
    const x=records.get(specimen);
    if(!x||!Object.hasOwn(pinned,x.slug)||linked.has(x.slug)||x.shop_item||
        x.photos?.length!==1||!x.photos[0].small||!localized(x.archive_findings?.[0],400))
      throw Error('Invalid gallery-only specimen');
  }
  const eligible=all.filter(x=>Object.hasOwn(pinned,x.slug)&&!linked.has(x.slug)&&!x.shop_item&&!assigned.has(x.slug));
  const pending=new Map(assigned);
  const old=new Map(existing.map(x=>[x.id,x])),seen=new Set(brands);
  const landingSelectors = new Set();
  for(const o of cfg.owners){
    exact(o,['id','titles','match','min','guides','landing','parent']);
    if(!slug(o.id)||seen.has(o.id)||!localized(o.titles)||!Number.isInteger(o.min)||o.min<2||o.min>100)throw Error('Invalid archive graph destination');
    seen.add(o.id); exact(o.match,['category','editorialBucket','edges']);
    if(!categories.includes(o.match.category)||o.match.editorialBucket!==undefined&&(!brands.includes(o.match.editorialBucket)||o.match.editorialBucket==='other'))throw Error('Invalid source category or maker bucket');
    const rules=o.match.edges??[];
    if(!Array.isArray(rules))throw Error('Invalid graph selector');
    for(const r of rules){
      exact(r,['kind','any']);
      if(!KINDS.has(r.kind)||!Array.isArray(r.any)||r.any.length<1||r.any.some(x=>!slug(x)))throw Error('Unsupported archive graph selector');
    }
    if(o.parent!==undefined&&(!slug(o.parent)||o.parent===o.id||o.landing||o.guides))
      throw Error('Invalid nested archive owner');
    const guides=o.guides;
    if(guides!==undefined){exact(guides,['fr','en']);if(!['fr','en'].every(l=>typeof guides[l]==='string'&&FILENAME.test(guides[l])))throw Error('Invalid archive owner route');}
    const matchesOwner=x=>x.category===o.match.category
      &&(!o.match.editorialBucket||x.brand===o.match.editorialBucket)
      &&rules.every(r=>r.any.some(v=>edges.get(x.slug)?.has(r.kind+':'+v)));
    const matches=eligible.filter(matchesOwner);
    let landing;
    if (o.landing !== undefined) {
      exact(o.landing,['scope','compare','archiveOnly']);
      if (o.landing.archiveOnly !== undefined && typeof o.landing.archiveOnly !== 'boolean')
        throw Error('Invalid archive-only setting');
      if (!(localized(o.landing.scope,420)&&localized(o.landing.compare,480))||o.min<3)throw Error('Invalid archive landing intent');
      // A reviewed existing guide takes precedence over a new canonical route.
      if (!guides && !old.has(o.id)) {
        const route = 'reference-' + o.id + '.html';
        if (current.has('reference-' + o.id)) throw Error('Archive landing collides with specimen route');
        const signature = JSON.stringify([o.match.category,o.match.editorialBucket??null,
          rules.map(r=>r.kind+':'+[...new Set(r.any)].sort().join(',')).sort()]);
        if(landingSelectors.has(signature))throw Error('Duplicate archive landing selector');
        landingSelectors.add(signature);
        const distinctFacts = new Set(matches.flatMap(x=>[x.archive_findings?.[0]?.en]).filter(Boolean));
        if(distinctFacts.size>=o.min)landing={...o.landing,route};
      }
    }
    const legacy=old.get(o.id);
    // Keep an established theme anchor and all of its still-valid configured members.
    // Unknown-make records do not become known makers merely by entering a category group.
    const objects=[...new Map([...(legacy?.objects??[]),...matches].map(x=>[x.slug,x])).values()].sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
    if(!legacy&&objects.length<o.min)continue;
    const galleryOnly=[...assigned].filter(([,owner])=>owner===o.id).map(([specimen])=>{
      const x=records.get(specimen);
      if(!matchesOwner(x))throw Error('Gallery-only specimen does not match scoped owner');
      pending.delete(specimen);
      return x;
    }).sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
    old.set(o.id,{id:o.id,brand:o.match.editorialBucket??null,category:o.match.category,titles:o.titles,memberSlugs:objects.map(x=>x.slug),objects,guides,landing,galleryOnly,parent:o.parent});
  }
  if(pending.size)throw Error('Gallery-only specimen lacks an active archive owner');
  for(const g of old.values())if(g.parent){
    const parent=old.get(g.parent);
    if(!parent?.landing||g.category!==parent.category||g.objects.some(got=>!parent.memberSlugs.includes(got.slug)))
      throw Error('Nested archive owner must be contained in an active category landing');
  }
  return [...old.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
}
function ownerRoute(owners,id){
  const owner=owners.find(o=>o.id===id);
  if(owner?.parent)return 'reference-'+owner.parent+'.html';
  return owner?.landing&&!owner.guides?'reference-'+id+'.html':'index.html';
}
module.exports={projection,galleryAssignments,ownerRoute};
