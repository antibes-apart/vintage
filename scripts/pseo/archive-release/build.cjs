"use strict";
const fs=require("node:fs"),path=require("node:path"),engine=require("../engine.cjs"),{projection}=require("../archive-preview/archive-extension.cjs");
const {decide}=require("./eligibility.cjs");
const {readFigures,resolveSharedFigures}=require("./standalone-figures.cjs");
const {BASE,insert,standalone,indexLinks,esc}=require("./view.cjs");
const policy=require("./release-policy.json"), specs=require("./batch-modules.json"), standaloneInputs=require("./standalone.json"), vetted=require("./reviewed-projection.json");
const {catalog}=require("./release-input.cjs");
const {combine,graph}=require("./reviewed-cohorts.cjs");
const {resolver}=require("./commerce.cjs");
const {connect:connectArchiveOwners}=require("./related-archive-navigation.cjs");
const ROUTE=/^\/(en|fr|nl|de|it|es|pt)\/guides\/[a-z0-9][a-z0-9-]*\.html$/;
const LINK=/^\/(en|fr|nl|de|it|es|pt)\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.html$/;
const ID=/^[a-z0-9][a-z0-9-]{0,100}$/;
const siteFile=(root,p)=>path.join(root,p.slice(1));
const managed=(h,id)=>Boolean(h&&h.includes('<meta name="cc-archive-guide" content="'+id+'">'));
const knownCanon=(html)=>[...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)].map(([tag])=>tag.match(/\shref=["']([^"']+)["']/i)?.[1]);
const robots=(html)=>/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
const onlyLocs=(s)=>[...s.matchAll(/<loc>https:\/\/cookandcollect\.eu([^<]+)<\/loc>/g)].map(a=>a[1]);
function readLocal(root,p){
 try{
   const f=siteFile(root,p);
   return fs.statSync(f).isFile()?fs.readFileSync(f,"utf8"):null;
 }catch(e){if(e.code==="ENOENT"||e.code==="ENOTDIR")return null;throw e;}
}
function freezeRows(rows){
 const ids=new Set(),routes=new Set();
 for(const x of rows){
  if(!ID.test(x.intentId)||!ROUTE.test(x.route)||x.route.split("/")[1]!==x.locale||ids.has(x.intentId)||routes.has(x.route))throw Error("Duplicate or invalid archive route/intent: "+x.route);
  ids.add(x.intentId);routes.add(x.route);
 }
 return rows.sort((a,b)=>a.route.localeCompare(b.route,"en"));
}
function verifiedRoutes(root,sitemapXml){
 const canonical=new Set([...onlyLocs(sitemapXml),...onlyLocs(readLocal(root,"/sitemap-archive.xml")??"")]);
 // Public guide owners and evidence may live outside a sitemap, but must be
 // original generated on-site HTML with one exact self-canonical (not a redirect).
 const verified=q=>{
  if(!LINK.test(q))return false;
  const h=readLocal(root,q), canon=h&&knownCanon(h);
  return Boolean(h&&canon.length===1&&canon[0]===BASE+q&&!robots(h));
 };
 const possible=new Set(canonical);
 const c=catalog();
 for(const row of c.authored){
  possible.add(row.route);for(const l of row.links)possible.add(l.path);
  for(const e of row.evidence)if(e.kind==="first-party"&&e.source.startsWith(BASE+"/"))possible.add(e.source.slice(BASE.length));
 }
 for(const o of vetted.objects)possible.add(o.sourcePath);
 for(const row of standaloneInputs)for(const l of row.links)possible.add(l.path);
 for(const row of specs){possible.add(row.owner);for(const l of row.references??[])possible.add(l);}
 return {canonical,verified,source:[...possible].filter(p=>p.includes(".html")&&verified(p))};
}
function engineJobs(usable){
 const copy=structuredClone(vetted);
 copy.objects=copy.objects.filter(x=>usable.includes(x.sourcePath));
 // Existing guide ownership is resolved by the authoritative build below.
 return projection(copy,usable.filter(p=>/^\/(en|fr|nl)\/(archive|guides|collection|shop)\//.test(p)),engine.defaults.owners);
}
function anchors(root,existing) {
 const set=new Set(existing);
 // Also check static outputs outside sitemap and explicit redirect mappings.
 for(const file of ["_redirects","redirects.txt"]){
  const txt=readLocal(root,"/"+file);
  for(const line of (txt??"").split(/\r?\n/)){
   const a=line.trim().split(/\s+/)[0];if(a?.startsWith("/"))set.add(a);
  }
 }
 const redirects=readLocal(root,"/legacy-redirects.json");
 if(redirects){
  const walk=x=>{if(typeof x==="string"&&x.startsWith("/"))set.add(x);else if(x&&typeof x==="object")for(const [k,v] of Object.entries(x)){if(k.startsWith("/"))set.add(k);walk(v);}};
  walk(JSON.parse(redirects));
 }
 return set;
}
function makeRows(root,registry,jobs){
 const make=new Map();
 for(const j of jobs)if(!j.errors.length)make.set(j.page.familyId,j);
 const guidance=(x)=>({title:x.label,body:x.observations.map(v=>v.value).join(" ")});
 const rows=[];
 for(const a of specs){
  const j=make.get(a.familyId), locale=a.owner.split("/")[1];
  if(a.familyId&&!j){rows.push({mode:"module",route:a.owner,locale,intentId:a.id,title:a.title,description:a.intro,sections:[],links:[],evidence:[],hasUtility:false});continue;}
  const paths=a.references??j?.objects.map(o=>o.sourcePath)??[];
  const toEnglish=p=>p.replace(/^\/fr\//,"/en/");
  const links=[...new Set(paths.map(p=>locale==="en"?toEnglish(p):p))].filter(registry.verified).map((p,i)=>({
    path:p,label:locale==="en"?["Veuve Clicquot","Taittinger","Laurent-Perrier"].find(k=>p.includes(k.toLowerCase().replace(" ","-")))??"Documented example":locale==="nl"?(p.includes("-brown-")?"Cousances Doufeu, bruine pan (EN)":"Le Creuset/Cousances Doufeu (EN)"):j?.objects.find(o=>o.sourcePath===p)?.label??"Voir la fiche"
  }));
  rows.push({mode:"module",intentId:a.id,route:a.owner,locale,title:a.title,description:a.intro,
   sections:a.compact||locale==="en"||!j?[]:j.objects.map(guidance),links,
   evidence:links.map(l=>({kind:"first-party",source:BASE+l.path,reviewed:true})),
   hasUtility:links.length>0,admission:j?.archiveAdmission??{basis:a.baseline,lots:0}});
 }
 for(const s of standaloneInputs){
  const admissions=jobs.filter(j=>!j.errors.length&&j.page.familyId===s.admissionFamily&&(!s.admissionKey||j.page.familyKey===s.admissionKey));
  rows.push({...resolveSharedFigures(s,standaloneInputs),admission:admissions[0]?.archiveAdmission,hasUtility:s.hasUtility&&admissions.length>0});
 }
 return freezeRows(combine(rows,catalog().authored));
}
function prepare(root,{mode="armed",settings=policy}={}){
 if(!["armed","verify","preview"].includes(mode)||settings.schema!=="cc.archive.release-policy/1"||!Array.isArray(settings.approvedRoutes)||!Array.isArray(settings.deferredLocales))throw Error("Invalid archive release configuration");
 const xml=readLocal(root,"/sitemap.xml");
 if(!xml||!xml.includes("</urlset>"))throw Error("Must complete the authoritative sitemap build first");
 const registry=verifiedRoutes(root,xml), proof=engineJobs(root?registry.source:[]);
 const tracked=anchors(root,registry.canonical);
 const rows=makeRows(root,registry,proof);
 const known=new Set(rows.map(r=>r.route));
 const approved=new Set(settings.approvedRoutes);
 if(approved.size!==settings.approvedRoutes.length||[...approved].some(r=>!known.has(r)))throw Error("Unknown or duplicate approved route");
 const roster=rows.map(r=>{
  const reasons=[...decide(r).reasons];
  if(r.mode==="module"&&!registry.verified(r.route))reasons.push("UNVERIFIED_OWNER");
  const old=readLocal(root,r.route), clean=r.route.replace(/\.html$/,"");
  if(r.mode==="new"&&(tracked.has(r.route)||tracked.has(clean)||tracked.has(clean+"/")||
     fs.existsSync(siteFile(root,clean))||(old!==null&&!(managed(old,r.intentId)&&knownCanon(old)[0]===BASE+r.route))))reasons.push("ROUTE_OCCUPIED_OR_ALIAS");
  if(r.links.some(x=>!registry.verified(x.path))||r.evidence.some(x=>x.kind==="first-party"&&(!x.source.startsWith(BASE+"/")||!registry.verified(x.source.slice(BASE.length)))))reasons.push("REFERENCE_NOT_VERIFIED");
  if(r.mode==="new"&&r.sections?.some(s=>Object.hasOwn(s,"figures"))&&!readFigures(root,r,registry.verified,q=>readLocal(root,q)))reasons.push("STANDALONE_PHOTO_EVIDENCE_CHANGED");
  if(r.mode==="new"&&(!Array.isArray(r.sections)||r.sections.length<2||new Set(r.sections.map(s=>s.title)).size!==r.sections.length))reasons.push("MISSING_DISTINCT_BUYER_GUIDANCE");
  const deferred=r.mode==="new"&&settings.deferredLocales.includes(r.locale)&&r.editorialReviewed!==true;
  const state=reasons.length?"blocked":deferred?"review-only":"eligible";
  const selected=mode==="preview" ? !reasons.length : state==="eligible"&&(mode==="verify"||approved.has(r.route));
  if(approved.has(r.route)&&state!=="eligible")throw Error("Approved candidate fails current policy: "+r.route+" "+reasons.join(","));
  return {...r,selected,state,reasons:deferred?[...reasons,"LOCALIZED_EDITORIAL_REVIEW_PENDING"]:reasons};
 });
 return {roster,xml,mode,registry};
}
function build(root,opts={}){
 const x=prepare(root,opts), {roster,xml,mode}=x;
 const publish=mode!=="preview";
 const mapStock=resolver(JSON.parse(readLocal(root,"/manifest.json")??"{}"));
 const annotate=r=>r.evidenceIds||r.linkedIntents?{...r,links:r.links.map(l=>({...l,stock:mapStock(l.path)}))}:r;
 const active=roster.filter(r=>r.selected).map(annotate), newRows=active.filter(r=>r.mode==="new");
 const related=graph(active);
 const config={...engine.defaults,extensions:[()=>newRows.map(r=>({page:{path:r.route,locale:r.locale,intentId:r.intentId,mode:"new",family:"archive-release"},result:{previewAccepted:true,releaseAllowed:false,sitemapWriteAllowed:false}}))],
  renderers:{"archive-release":({page})=>{
   const r=newRows.find(y=>y.route===page.path);
   const alts=publish&&r.cluster?newRows.filter(y=>y.cluster===r.cluster):[];
   const guide=x.registry.verified("/fr/guides/vintage-le-creuset.html")?readLocal(root,"/fr/guides/vintage-le-creuset.html"):null;
   const nav=guide?.match(/<body\b[^>]*>\s*(<nav>[\s\S]*?<\/nav>)/i)?.[1]?.replace(/href="index\.html"/g,'href="/fr/guides/"').replace(/<li class="lang-switch">[\s\S]*?<\/li>/i,"");
   const promo=!publish?opts.commercePreview:null;
   const hint=promo&&Object.hasOwn(promo.profilesByIntent??{},r.intentId)?promo.profilesByIntent[r.intentId]:null;
   const commercePreview=hint?{family:hint.family,model:hint.model,
    approvedRoutes:new Set([r.route]),manifest:promo.manifest,snapshot:promo.snapshot,now:promo.now,
    visitSeed:"pseo:"+r.route}:null;
   return standalone(r,alts,{index:publish,nativeNav:{fr:nav},related:publish&&r.evidenceIds?related[r.route]:[],commercePreview});
  }}};
 const generated=engine.build({version:"CC-PSEO/1",mode:"private-preview-input",specimens:[]},config);
 const artifacts=new Map(generated.files.map(f=>["/"+f.path.replace(/^pages\//,""),f.html]));
 for(const r of active.filter(r=>r.mode==="module")){
  const prev=readLocal(root,r.route);let next=insert(prev,r,publish?[...(r.intentId==="identify-staub-warmer"?newRows.filter(a=>a.admissionKey==="nomar"):[]),...(r.evidenceIds&&r.evidenceIds.length?related[r.route]:[])].filter((x,i,all)=>all.findIndex(q=>q.route===x.route)===i):[]);
  if(!publish)next=next.replace("</head>",'<meta name="robots" content="noindex,nofollow"></head>');
  artifacts.set(r.route,next);
 }
 if(publish&&newRows.length){
  for(const l of ["fr","en"]){
   const subset=newRows.filter(r=>l==="fr"?r.locale==="fr":r.locale!=="fr");
   const addr="/"+l+"/guides/index.html";
   if(subset.length)artifacts.set(addr,indexLinks(readLocal(root,addr),subset));
  }
  artifacts.set("/sitemap.xml",xml.replace("</urlset>",newRows.map(r=>"  <url><loc>"+BASE+esc(r.route)+"</loc></url>\n").join("")+"</urlset>"));
 }
 if(mode==="armed"){
  const links=connectArchiveOwners({
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>{const u=knownCanon(html);return u.length===1&&u[0]===BASE+route&&!robots(html);},
   esc
  });
  for(const [route,html] of links)artifacts.set(route,html);
  const journeys=require("./archive-buying-journeys.cjs").connect({
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>{const u=knownCanon(html);return u.length===1&&u[0]===BASE+route&&!robots(html);},
   esc
  });
  for(const [route,html] of journeys)artifacts.set(route,html);
  const paired=require("./localized-paired-photo-panels.cjs").apply(root,{
   active:newRows,read:q=>artifacts.get(q)??readLocal(root,q),verified:x.registry.verified
  });
  for(const [route,html] of paired)artifacts.set(route,html);
  const directory=require("./other-photo-directory.cjs").apply(root,{
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>Boolean(html)&&knownCanon(html).length===1&&knownCanon(html)[0]===BASE+route&&!robots(html),
   esc
  });
  for(const [route,html] of directory)artifacts.set(route,html);

  const collectorPaths=require("./collector-evidence-paths.cjs").apply({
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>Boolean(html)&&knownCanon(html).length===1&&knownCanon(html)[0]===BASE+route&&!robots(html),
   esc
  });
  for(const [route,html] of collectorPaths)artifacts.set(route,html);

  const purchaseDecisions=require("./archive-purchase-decisions.cjs").apply(root,{
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>Boolean(html)&&knownCanon(html).length===1&&knownCanon(html)[0]===BASE+route&&!robots(html),
   esc
  });
  for(const [route,html] of purchaseDecisions)artifacts.set(route,html);

  const observationBridges=require("./archive-observation-bridges.cjs").apply(root,{
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>Boolean(html)&&knownCanon(html).length===1&&knownCanon(html)[0]===BASE+route&&!robots(html),
   esc
  });
  for(const [route,html] of observationBridges)artifacts.set(route,html);

  const localizedObservations=require("./localized-observation-supplements.cjs").apply(root,{
   read:q=>artifacts.get(q)??readLocal(root,q),
   isOwner:(html,route)=>Boolean(html)&&knownCanon(html).length===1&&knownCanon(html)[0]===BASE+route&&!robots(html),
   esc
  });
  for(const [route,html] of localizedObservations)artifacts.set(route,html);

 }
 const manifest={schema:"cc.archive.release-manifest/2",mode,rows:roster.map(r=>({route:r.route,canonical:BASE+r.route,existingOwner:r.mode==="module"?r.route:null,locale:r.locale,mode:r.mode,state:r.state,reasons:r.reasons,
  plannedIndex:r.selected&&publish?(r.mode==="new"?"index":"preserve"):"not-in-release",selected:r.selected,coverage:r.admission??null,
  evidenceKinds:[...new Set(r.evidence.filter(e=>e.reviewed).map(e=>e.kind))].sort(),related:r.links.map(m=>m.path),linkedFromData:r.selected&&publish?(related[r.route]??[]).map(x=>x.route):[],intentId:r.intentId,family:r.family??r.admissionFamily??null,step:r.step??null,linkedIntents:r.linkedIntents??null,
  alternates:r.selected&&publish&&r.cluster?newRows.filter(a=>a.cluster===r.cluster).map(a=>({locale:a.locale,path:a.route})):[]}))};
 return {artifacts,manifest};
}
function save(root,result,manifestPath){
 // Configuration, evidence, ownership and HTML validation all precede any write.
 for(const [q,html] of result.artifacts){
  if(q!=="/sitemap.xml"&&!LINK.test(q))throw Error("output path outside public surface "+q);
  const p=siteFile(root,q);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,html);
 }
 if(manifestPath)fs.writeFileSync(manifestPath,JSON.stringify(result.manifest,null,2)+"\n");
}
if(require.main===module){
 const root=path.resolve(__dirname,"../../..");
 const mode=process.argv.includes("--verify")?"verify":process.argv.includes("--preview")?"preview":"armed";
 if(mode!=="armed"&&process.env.GITHUB_ACTIONS==="true")throw Error("Local verification modes cannot run in Pages pipelines");
 if(mode==="armed"){
  const approved=new Set(policy.approvedRoutes);
  for(const r of catalog().standalone)
   if(!approved.has(r.route)&&managed(readLocal(root,r.route),r.intentId))
    throw Error("Stale archive verification artifact must not enter production: "+r.route);
 }
 // No files at all from an unapproved release in a normal site build.
 if(mode==="armed"&&!policy.approvedRoutes.length)console.log("Archive-guides release off: no approved routes.");
 else {
  const r=build(root,{mode});
  const m=process.env.CC_ARCHIVE_MANIFEST;
  save(root,r,m?path.resolve(m):null);
  console.log("Archive-guides: "+r.manifest.rows.filter(v=>v.selected).length+" selected routes in "+mode+" mode.");
 }
}
module.exports={prepare,build,save,knownCanon};
