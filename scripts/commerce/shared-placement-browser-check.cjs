"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const cohort=require("./shared-placement-rollout.json");
const [root,binary]=process.argv.slice(2);
if(!binary)throw Error("Supply built release-candidate site root and Chromium path.");
const origin="http://127.0.0.1:41852";
const feed=JSON.parse(fs.readFileSync(path.join(root,"internal-ads-catalogue.json"),"utf8"));
const paths=[...cohort.guides,...["fr","en"].flatMap(l=>[...cohort.archiveThemes,...cohort.archiveSpecimens].map(s=>`/${l}/archive/${s}.html`))];
(async()=>{
 const browser=await chromium.launch({executablePath:binary,args:["--no-sandbox"]});
 try {
  for(const [width,height] of [[390,844],[1440,900]]){
   const context=await browser.newContext({viewport:{width,height}});
   let state="current";
   await context.route("**/*",route=>{
    const loc=new URL(route.request().url()),rel=loc.pathname.slice(1);
    if(loc.origin!==origin)return route.abort();
    if(rel==="internal-ads-catalogue.json"){
      const body=state==="empty"?{version:1,items:[],selection:[]}:feed;
      return route.fulfill({contentType:"application/json",headers:state==="stale"?{age:"400"}:{},body:JSON.stringify(body)});
    }
    if(!/^(?:[a-z]{2}\/(?:guides|archive)\/[a-z0-9-]+\.html|css\/(?:style|internal-ads)\.css|js\/cc-cro-dating-pilot\.js)$/.test(rel))return route.abort();
    const f=path.join(root,rel);if(!fs.existsSync(f))return route.abort();
    return route.fulfill({contentType:rel.endsWith(".js")?"text/javascript":rel.endsWith(".css")?"text/css":"text/html",body:fs.readFileSync(f)});
   });
   const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
   for(const route of paths){
     await page.goto(origin+route,{waitUntil:"load"});
     const host=page.locator("[data-cc-cro-shared]");
     await host.locator(".cc-cro-card").first().waitFor({state:"visible",timeout:6000});
     const data=await host.evaluate(e=>({cat:e.dataset.ccCroCategory,maker:e.dataset.ccCroMaker,
       excluded:(e.dataset.ccCroExclude??"").split(","),links:[...e.querySelectorAll(".cc-cro-card")].map(a=>a.getAttribute("href"))}));
     assert.equal(data.links.length,2,route);
     for(const link of data.links){
      assert.ok(link.startsWith(route.slice(0,4)+"collection/"),route);
      const id=link.split("/").at(-1).replace(/\.html$/,""),p=feed.items.find(i=>i.id===id);
      assert.ok(p&&!p.sold&&p.directSale&&!p.curated&&!data.excluded.includes(id),route);
      assert.equal(p.category,data.cat,route);
      if(data.maker)assert.equal(p.catalogBrand,data.maker,route);
     }
     assert.equal(await host.locator(".cc-cro-mobile,.cc-cro-desktop").count(),0);
     if(route.includes("/archive/"))assert.ok(await page.locator(".archive-not-for-sale,.archive-hub-banner").count());
     if(route.includes("cocotte-cousances-24"))assert.equal(await page.locator("[data-mixed-piece-cards]").count(),1);
   }
   for(state of ["empty","stale"]){
     const result=page.waitForResponse(r=>r.url().endsWith("/internal-ads-catalogue.json"));
     await page.goto(origin+paths[0],{waitUntil:"load"});await result;
     await page.waitForTimeout(100);
     assert.equal(await page.locator("[data-cc-cro-shared] .cc-cro-card").count(),0,state);
   }
   assert.deepEqual(errors,[]);
   await context.close();
  }
  console.log("24/24 scoped Chromium cases passed: ten routes at two viewports, plus zero and stale per viewport.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
