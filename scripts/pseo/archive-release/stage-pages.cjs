"use strict";
const fs=require("node:fs"),path=require("node:path");
const { stageSpecimens }=require("./stage-specimens.cjs");
const policy=require("./release-policy.json"), {catalog}=require("./release-input.cjs");
const topFile=/^(?:[a-zA-Z0-9-]+\.html|CNAME|robots\.txt|sitemap(?:-archive)?\.xml|manifest\.json|internal-ads-catalogue\.json|legacy-redirects\.json|[a-zA-Z0-9-]+\.(?:png|ico|svg))$/;
const basedirs={css:/\.css$/i,fonts:/\.(?:woff2?|ttf|otf)$/i,img:/\.(?:png|jpe?g|bmp|gif|webp|avif|svg|ico)$/i,js:/\.js$/i,items:/\.(?:png|jpe?g|bmp|gif|webp|avif|svg)$/i,selection:/\.(?:png|jpe?g|bmp|gif|webp|avif|svg)$/i};
const locale=/^(?:en|fr|nl|de|it|es|pt)$/;
function stage(source,destination,settings=policy){
 const root=fs.realpathSync(source),out=path.resolve(destination);
 if(out===root||out.startsWith(root+path.sep)||root.startsWith(out+path.sep)||fs.existsSync(out))throw Error("Pages staging needs a fresh directory outside the site tree");
 const approved=new Set(settings.approvedRoutes), p=new Map(), {standalone:candidates,modules}=catalog();
 const walk=(folder,filter)=>{
  for (const e of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
   const rel=path.join(folder,e.name);
   if(e.isDirectory())walk(rel,filter);
   else if(e.isFile()&&filter.test(e.name))p.set("/"+rel,rel);
  }
 };
 for(const e of fs.readdirSync(root,{withFileTypes:true})){
  if(e.isFile()&&topFile.test(e.name))p.set("/"+e.name,e.name);
  if(e.isDirectory()&&Object.hasOwn(basedirs,e.name))walk(e.name,basedirs[e.name]);
  if(e.isDirectory()&&locale.test(e.name))walk(e.name,/\.html$/i);
 }
 for(const rel of p.values()){
  if(/\.html$/i.test(rel)&&fs.readFileSync(path.join(root,rel),"utf8").includes('name="cc-shared-placement-preview"'))throw Error("Private commerce preview cannot enter Pages: "+rel);
 }
 stageSpecimens(root,p);
 require("./comparison-blocks.cjs").stageComparisons(root,p);
 const locPaths=[];
 for(const a of ["/sitemap.xml","/sitemap-archive.xml"]){
  if(!p.has(a)){if(a==="/sitemap.xml")throw Error("No built sitemap for Pages");continue;}
  for(const [,q] of fs.readFileSync(path.join(root,p.get(a)),"utf8").matchAll(/<loc>https:\/\/cookandcollect\.eu([^<]+)<\/loc>/g)){
   const serving=q.endsWith("/")?q+"index.html":q;
   if(!p.has(serving)&&!(!path.posix.extname(serving)&&(p.has(serving+".html")||p.has(serving+"/index.html"))))throw Error("Sitemap target missing from Pages staging: "+q);
   if(a==="/sitemap.xml")locPaths.push(q);
  }
 }
 // Reject even stale output from a reviewed bundle no longer in the registry.
 for(const [route,relative] of p){
  if(!/^\/(?:en|fr|nl|de|it|es|pt)\/guides\/.+\.html$/.test(route)||approved.has(route))continue;
  const html=fs.readFileSync(path.join(root,relative),"utf8");
  if(html.includes('name="cc-archive-guide"'))throw Error("Unapproved archive guide would enter Pages: "+route);
 }
 for(const r of candidates){
  const found=p.get(r.route);
  if(approved.has(r.route)&&!found)throw Error("Missing approved output: "+r.route);
  if(!found)continue;
  const html=fs.readFileSync(path.join(root,found),"utf8");
  const managed=html.includes('name="cc-archive-guide"');
  if(managed&&!approved.has(r.route))throw Error("Unapproved archive guide would enter Pages: "+r.route);
  if(approved.has(r.route)&&(!managed||!locPaths.includes(r.route)||/name="robots"[^>]*noindex/i.test(html)))
   throw Error("Archive guide is not an indexable approved artifact: "+r.route);
 }
 const localizedEngine=require("../localized-evidence-guides.cjs");
 const localized=new Set(localizedEngine.routes());
 for(const [route,f] of p){
  if(!/^\/(?:en|fr|nl|de|it|es|pt)\/guides\/.+\.html$/.test(route))continue;
  const html=fs.readFileSync(path.join(root,f),"utf8");
  const expectedAlternates=Object.entries(localizedEngine.alternatesFor(route)).map(([code,href])=>
   '<link rel="alternate" hreflang="'+code+'" href="https://cookandcollect.eu'+href+'">');
  const actualAlternates=html.match(/<link\b[^>]*\brel="alternate"[^>]*>/gi)||[];
  if((html.includes('name="cc-localized-guide"')||localized.has(route))&&(!localized.has(route)||!locPaths.includes(route)||
    !html.includes('name="cc-localized-guide" content="'+route+'"')||
    !html.includes('rel="canonical" href="https://cookandcollect.eu'+route+'"')||
    (/name="robots"[^>]*noindex/i.test(html)||actualAlternates.join("\n")!==expectedAlternates.join("\n")||
     Object.values(localizedEngine.alternatesFor(route)).some(peer=>!localized.has(peer)||!p.has(peer)||!locPaths.includes(peer)))))
   throw Error("Localized guide is not its registered standalone canonical: "+route);
 }
 const distinctModules=[...new Map([...modules].reverse().map(x=>[x.owner,x])).values()];
 for(const m of distinctModules){
  const f=p.get(m.owner);if(!f)continue;
  const html=fs.readFileSync(path.join(root,f),"utf8");
  if(html.includes('id="cc-archive-'+m.id+'"')!==approved.has(m.owner))throw Error("Archive module artifact does not match approval: "+m.owner);
 }
 for(const key of ["/en/guides/index.html","/fr/guides/index.html"]){
  if(!p.has(key))continue;
  const html=fs.readFileSync(path.join(root,p.get(key)),"utf8");
  const block=html.match(/<ul[^>]*id="cc-archive-index"[\s\S]*?<\/ul>/);
  if(block)for(const [,r] of block[0].matchAll(/href="([^"]+)"/g))if(!approved.has(r))throw Error("Unapproved archive discovery link: "+r);
 }
 require("./archive-anchor-policy.cjs").validateArchiveAnchors(root,p);
 fs.mkdirSync(out,{recursive:true});
 for(const rel of p.values()){
  const dest=path.join(out,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,rel),dest);
 }
 return p.size+(p.has("/manifest.json")?require("../../commerce/openai-hosted-feed.cjs").writeFeedsToStage(root,out,p):0);
}
if(require.main===module){
 if(!process.argv[2])throw Error("Provide a fresh Pages staging directory");
 if(!fs.existsSync(path.join(process.cwd(),"manifest.json")))throw Error("Build the public catalogue before staging Pages");
 console.log("Staged "+stage(process.cwd(),process.argv[2])+" public files.");
}
module.exports={stage};
