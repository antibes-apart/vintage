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
function projection(file, all, linked, pinned, brands, categories, existing=[]) {
  if(!fs.existsSync(file)) return existing;
  const cfg=JSON.parse(fs.readFileSync(file,'utf8'));
  exact(cfg,['schema','typedEdges','owners']);
  if(cfg.schema!=='CC-ARCHIVE-GRAPH/1'||!Array.isArray(cfg.typedEdges)||!Array.isArray(cfg.owners)||cfg.owners.length>100)throw Error('Invalid archive graph');
  const current=new Set(all.map(x=>x.slug)), edges=new Map();
  for(const e of cfg.typedEdges){
    exact(e,['specimen','kind','value','basis']);
    if(!slug(e.specimen)||!KINDS.has(e.kind)||!slug(e.value)||e.basis!=='public-specimen-description-scoped')throw Error('Unscoped archive graph edge');
    if(!current.has(e.specimen)) continue;
    if(!edges.has(e.specimen))edges.set(e.specimen,new Set());
    edges.get(e.specimen).add(e.kind+':'+e.value);
  }
  const eligible=all.filter(x=>Object.hasOwn(pinned,x.slug)&&!linked.has(x.slug)&&!x.shop_item);
  const old=new Map(existing.map(x=>[x.id,x])),seen=new Set(brands);
  const landingSelectors = new Set();
  for(const o of cfg.owners){
    exact(o,['id','titles','match','min','guides','landing']);
    if(!slug(o.id)||seen.has(o.id)||!localized(o.titles)||!Number.isInteger(o.min)||o.min<2||o.min>100)throw Error('Invalid archive graph destination');
    seen.add(o.id); exact(o.match,['category','editorialBucket','edges']);
    if(!categories.includes(o.match.category)||o.match.editorialBucket!==undefined&&(!brands.includes(o.match.editorialBucket)||o.match.editorialBucket==='other'))throw Error('Invalid source category or maker bucket');
    const rules=o.match.edges??[];
    if(!Array.isArray(rules))throw Error('Invalid graph selector');
    for(const r of rules){
      exact(r,['kind','any']);
      if(!KINDS.has(r.kind)||!Array.isArray(r.any)||r.any.length<1||r.any.some(x=>!slug(x)))throw Error('Unsupported archive graph selector');
    }
    const guides=o.guides;
    if(guides!==undefined){exact(guides,['fr','en']);if(!['fr','en'].every(l=>typeof guides[l]==='string'&&FILENAME.test(guides[l])))throw Error('Invalid archive owner route');}
    const matches=eligible.filter(x=>x.category===o.match.category
      &&(!o.match.editorialBucket||x.brand===o.match.editorialBucket)
      &&rules.every(r=>r.any.some(v=>edges.get(x.slug)?.has(r.kind+':'+v))));
    let landing;
    if (o.landing !== undefined) {
      exact(o.landing,['scope','compare']);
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
    old.set(o.id,{id:o.id,brand:o.match.editorialBucket??null,category:o.match.category,titles:o.titles,memberSlugs:objects.map(x=>x.slug),objects,guides,landing});
  }
  return [...old.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
}
module.exports={projection};
