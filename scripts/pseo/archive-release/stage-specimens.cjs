"use strict";
const fs=require("node:fs"), path=require("node:path"), {createHash}=require("node:crypto");
const SITE="https://cookandcollect.eu";
const prefix="/img/archive-specimens/";
const {galleryAssignments}=require("./archive-graph.cjs");
const sha=b=>createHash("sha256").update(b).digest("hex");
const {ownerRoute}=require("./archive-graph.cjs");
function stageSpecimens(root, files) {
  const policyPath=path.join(root,"archive/public-photo-release.json");
  const policy=fs.existsSync(policyPath)?JSON.parse(fs.readFileSync(policyPath,"utf8")):{schema:"cc.archive-public-release/1",objects:{}};
  if(policy.schema!=="cc.archive-public-release/1"||!policy.objects||Array.isArray(policy.objects))throw Error("Invalid archive specimen release policy");
  const assigned=galleryAssignments(path.join(root,"archive/relationship-graph.json"),policy.objects);
  const media=new Map(), pages=new Set(), bodies=new Map(), remaining=new Set(assigned.keys());
  const xmlPath=files.get("/sitemap-archive.xml");
  const xml=xmlPath?fs.readFileSync(path.join(root,xmlPath),"utf8"):"";
  const xmlLocs=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]));
  for(const [slug, spec] of Object.entries(policy.objects)){
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80||!spec||!Array.isArray(spec.assets)||!spec.assets.length||spec.assets.length>10)
      throw Error("Invalid approved archive specimen");
    const source=fs.readFileSync(path.join(root,"archive",slug,"info.json"));
    if(sha(source)!==spec.record_sha256)throw Error("Archive specimen requires renewed content review");
    const record=JSON.parse(source);
    if(!Array.isArray(record.photos)||!record.photos.every(a=>a.small))throw Error("Missing authorized responsive photo");
    const exact=new Set(record.photos.flatMap(a=>["/"+a.key,"/"+a.small.key]));
    if(exact.size!==spec.assets.length)throw Error("Wrong count of reviewed photo variants");
    for(const a of spec.assets){
      const asset=a&&a.path;
      if(typeof asset!=="string"||!new RegExp(`^${prefix}${slug}/view-[1-5](-small)?\\.webp$`).test(asset) || !exact.delete(asset)||media.has(asset)||!/^[a-f0-9]{64}$/.test(a.sha256))
        throw Error("Invalid approved archive asset");
      media.set(asset,a.sha256);
    }
    if(!xml)throw Error("No archive sitemap for approved specimens");
    for(const locale of ["en","fr"]){
      const stem=`/${locale}/archive/`, route=stem+slug+".html";
      if(assigned.has(slug)){
        if(files.has(route)||xmlLocs.has(SITE+route)||spec.assets.length!==2||
          spec.assets.some(a=>xml.includes(`<image:loc>${SITE+a.path}</image:loc>`)))
          throw Error("Gallery-only specimen must not have a standalone route or sitemap entry");
        continue;
      }
      pages.add(route);
      const hub=files.get(stem+"index.html"), made=files.get(route);
      if(!hub||!made||!fs.readFileSync(path.join(root,hub),"utf8").includes(`href="${slug}.html"`))throw Error("Orphan approved archive specimen");
      const html=fs.readFileSync(path.join(root,made),"utf8"); bodies.set(route,html);
      if(!html.includes(`name="cc-archive-specimen" content="${slug}"`)||
         !html.includes(`rel="canonical" href="${SITE+route}"`)||
         !html.includes('class="archive-not-for-sale"')||
         /(?:<meta name="robots"[^>]+noindex|\bcatawiki\.com\b|\b"@type"\s*:\s*"Offer")/i.test(html)||
         xml.split(`<loc>${SITE+route}</loc>`).length!==2)
        throw Error("Archive specimen is not an allowed non-sale page");
      for(const a of spec.assets){
        if(!a.path.endsWith("-small.webp")&&!xml.includes(`<image:loc>${SITE+a.path}</image:loc>`))throw Error("Approved image missing from archive sitemap");
        if(spec.assets.length>2 && !html.includes(SITE+a.path))throw Error("Approved photo absent from page");
      }
    }
  }
  const graphPath=path.join(root,"archive/relationship-graph.json");
  const owners=fs.existsSync(graphPath)?JSON.parse(fs.readFileSync(graphPath,"utf8")).owners:[];
  const display=new Set();
  for(const [name,rel] of files){
    if(name.startsWith(prefix)){
      if(!media.has(name)||sha(fs.readFileSync(path.join(root,rel)))!==media.get(name))throw Error("Unexpected or changed archive specimen media");
      media.delete(name);
    }
    if(/^\/(?:en|fr)\/archive\/.+\.html$/.test(name)&&!pages.has(name)){
      const html=fs.readFileSync(path.join(root,rel),"utf8");
      if(html.includes('name="cc-archive-specimen"'))throw Error("Unapproved archive specimen would enter Pages");
    }
    if(/^\/(?:en|fr)\/archive\/.+\.html$/.test(name)){
      const html=fs.readFileSync(path.join(root,rel),"utf8");
      for(const token of html.matchAll(/<figure class="item-card" data-archive-gallery-only="([a-z0-9-]+)" data-archive-owner="([a-z0-9-]+)">([\s\S]*?)<\/figure>/g)){
        const [,slug,owner,card]=token;
        const locale=name.split("/")[1];
        const stem=`/${locale}/archive/`;
        const key=slug+"/"+locale;
        const expected=stem+ownerRoute(owners,owner);
        const canonical=expected.endsWith("/index.html")?stem:expected;
        const scoped=expected.endsWith("/index.html")||owners.some(o=>o.id===owner&&o.parent);
        const ownerAt=scoped?html.lastIndexOf(` id="${owner}" aria-labelledby="archive-group-${owner}"`,token.index):-1;
        const wrongHubSection=scoped&&(ownerAt<0||html.indexOf("</section>",ownerAt)<token.index);
        if(assigned.get(slug)!==owner||name!==expected||wrongHubSection||display.has(key)||
            !html.includes(`rel="canonical" href="${SITE+canonical}"`)||
            !xmlLocs.has(SITE+canonical)||!card.includes('class="archive-gallery-status"')||
            /<a[\s>]|@type|catawiki\.com/i.test(card)||
            !policy.objects[slug].assets.every(a=>card.includes(SITE+a.path)))
          throw Error("Invalid gallery-only owner placement");
        display.add(key);
        if(display.has(slug+"/en")&&display.has(slug+"/fr"))remaining.delete(slug);
      }
    }
  }
  if(remaining.size)throw Error("Approved gallery-only specimen absent from its bilingual owner");
  if(media.size)throw Error("Approved archive media absent from Pages");
}
module.exports={stageSpecimens};
