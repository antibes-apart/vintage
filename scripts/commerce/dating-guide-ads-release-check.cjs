"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright");
const [root,chromiumPath]=process.argv.slice(2);
if(!root||!chromiumPath)throw Error("Supply release-candidate site root and Chromium path.");
const allowed=/^(?:\/(?:fr|en)\/guides\/le-creuset-dating-guide\.html|\/css\/(?:style|internal-ads)\.css|\/js\/cc-cro-dating-pilot\.js)$/;
const feed=JSON.parse(fs.readFileSync(path.join(root,"internal-ads-catalogue.json"),"utf8"));
let variant="live",requestCount=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1");
 if(url.pathname==="/internal-ads-catalogue.json"){
  requestCount++;
  const empty={version:1,items:[],selection:[]};
  const item=feed.items.find(i=>i.catalogBrand==="le-creuset"&&i.category==="Cocottes");
  let reply=feed;
  if(variant==="empty")reply=empty;
  if(variant==="sold")reply={...empty,items:[{...item,sold:true}]};
  if(variant==="curated")reply={...empty,items:[item],selection:[{id:item.id}]};
  if(variant==="stale")res.setHeader("Age","400");
  if(variant==="offline")res.statusCode=503;
  res.setHeader("Content-Type","application/json");
  return res.end(JSON.stringify(reply));
 }
 if(!allowed.test(url.pathname)){res.statusCode=404;return res.end();}
 res.setHeader("Content-Type",url.pathname.endsWith(".js")?"text/javascript":url.pathname.endsWith(".css")?"text/css":"text/html");
 res.end(fs.readFileSync(path.join(root,url.pathname.slice(1))));
});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:chromiumPath,args:["--no-sandbox"]});
 try{
 for(const lang of ["fr","en"]){
  const route=origin+`/${lang}/guides/le-creuset-dating-guide.html`;
  const context=await browser.newContext({viewport:{width:390,height:844}});
  // No real analytics/network requests: this is a local release rehearsal.
  await context.route("**/*",route=>{
    const url=new URL(route.request().url());
    return url.origin===origin&&allowed.test(url.pathname)||url.origin===origin&&url.pathname==="/internal-ads-catalogue.json"?route.continue():route.abort();
  });
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  for(variant of ["live","sold","curated","stale","offline","empty"]){
   const before=requestCount;
   await page.goto(route,{waitUntil:"load"});
   const response=await page.waitForResponse(r=>r.url().endsWith("/internal-ads-catalogue.json"),{timeout:5000});
   await response.finished();
   await page.waitForTimeout(100);
   assert.equal(requestCount,before+1);
   assert.equal(await page.locator("[data-cc-cro-fallback]").count(),1);
   assert.equal(await page.locator("meta[name=robots][content*=noindex]").count(),0);
   if(variant==="live"){
    assert.equal(await page.locator("[data-cc-cro-slot]").count(),5);
    const lead=page.locator('.cc-cro-lead');
    assert.equal(await lead.locator('img').count(),1);
    assert.ok(await lead.evaluate(e=>Boolean(e.previousElementSibling.matches('[data-cc-cro-mount="lead"]')&&e.nextElementSibling.matches('.guide-intro'))));
    const links=await page.locator(".cc-cro-lead .cc-cro-card,.cc-cro-inline .cc-cro-card").evaluateAll(a=>a.map(e=>e.getAttribute("href")));
    assert.equal(links.length,new Set(links).size);
    assert.ok((await page.locator(".cc-cro-slot a.cc-cro-card").evaluateAll(els=>els.map(e=>e.getAttribute("href")))).every(x=>x.startsWith(`/${lang}/collection/`)));
    for(const slot of await page.locator(".cc-cro-inline").all()) assert.ok(await slot.locator('.cc-cro-card').count()<=2);
   }else assert.equal(await page.locator("[data-cc-cro-slot]").count(),0,`${lang}: ${variant}`);
   assert.equal(await page.locator(".cc-cro-demo").count(),0);
  }
  assert.deepEqual(errors,[]);
  await context.close();
  const nojs=await browser.newContext({javaScriptEnabled:false});
  await nojs.route("**/*",r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const staticPage=await nojs.newPage();variant="live";await staticPage.goto(route);
  assert.equal(await staticPage.locator("[data-cc-cro-fallback]").count(),1);
  assert.equal(await staticPage.locator("[data-cc-cro-slot]").count(),0);
  await nojs.close();
 }
 console.log("14/14 Chromium release scenarios: FR/EN current, sold, curated, stale, offline, zero, no-JS.");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
