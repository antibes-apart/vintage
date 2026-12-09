"use strict";
const fs=require("node:fs"),path=require("node:path"),a=require("node:assert/strict"),test=require("node:test");
const {prepare,render,routesForSitemap}=require("../scripts/pseo/size-guides-fr.cjs");
const cfg=require("../scripts/pseo/size-guides-fr.json");
const root=path.resolve(__dirname,".."),template=fs.readFileSync(path.join(root,"templates/guides/programmatic-size.fr.html"),"utf8");
const nav="<nav>Guides</nav>", footer="<footer>Cook &amp; Collect</footer>";
const renderMode=(preview=false)=>render(prepare(root)[0],template,{nav,footer,preview});
test("approved reusable profile emits only the French Cousances 24 route",()=>{
 const rows=prepare(root);a.equal(rows.length,1);a.equal(rows[0].route,"fr/guides/cocotte-cousances-24-dimensions.html");
});
test("release has one self canonical and four linked evidence images, without indexing restriction or fictitious translations",()=>{
 const html=renderMode();
 a.match(html,/<html lang="fr"/);a.match(html,/rel="canonical" href="https:\/\/cookandcollect\.eu\/fr\/guides\/cocotte-cousances-24-dimensions\.html"/);
 a.equal((html.match(/<img /g)||[]).length,4);a.equal((html.match(/<article>/g)||[]).length,2);
 a.match(html,/sous le couvercle/);a.match(html,/sous la cuve/);a.match(html,/environ 24 à 25 cm/);
 a.doesNotMatch(html,/noindex|hreflang|itemprop="availability"|data-price|Aperçu privé/);
});
test("preview includes noindex and does not add a sitemap route",()=>{
 a.match(renderMode(true),/content="noindex,nofollow"/);
 const previous=process.env.CC_PSEO_FR_SIZE_MODE;
 try{process.env.CC_PSEO_FR_SIZE_MODE="preview";a.deepEqual(routesForSitemap(root),[]);}
 finally{if(previous===undefined)delete process.env.CC_PSEO_FR_SIZE_MODE;else process.env.CC_PSEO_FR_SIZE_MODE=previous;}
});
test("a single photographed specimen does not permit publication",()=>{
 const c=structuredClone(cfg);c[0].specimens.pop();a.throws(()=>prepare(root,c),/evidence rejected/);
});
test("reversed ranges and invalid photos fail the gate",()=>{
 const a1=structuredClone(cfg);a1[0].specimens[0].range=[25,24];a.throws(()=>prepare(root,a1),/evidence rejected/);
 const a2=structuredClone(cfg);a2[0].specimens[0].markPhoto[1]="0".repeat(64);a.throws(()=>prepare(root,a2),/photograph changed/);
});
test("product identity drift cannot silently change the article",()=>{
 const c=structuredClone(cfg);c[0].specimens[0].issue=999;a.throws(()=>prepare(root,c),/identity changed/);
});
