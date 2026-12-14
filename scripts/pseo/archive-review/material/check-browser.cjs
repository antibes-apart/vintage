"use strict";
const fs=require("node:fs"),path=require("node:path"),a=require("node:assert/strict");
const { chromium }=require("playwright");
const [previewDir,cssDir,bin]=process.argv.slice(2);
if(!bin)throw Error("Provide preview, styles and Chromium executable");
(async()=>{
 const browser=await chromium.launch({executablePath:path.resolve(bin),args:["--no-sandbox"]});
 try {
  for(const lang of ["fr","en"])for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},javaScriptEnabled:false});
   const origin="http://127.0.0.1:41851";
   await page.route("**/*",route=>{
    const loc=new URL(route.request().url());
    if(loc.origin!==origin)return route.abort();
    if(loc.pathname==='/'+lang+'/archive/reference-archive-baking-serving-dishes.html')
      return route.fulfill({contentType:"text/html",body:fs.readFileSync(path.join(previewDir,"baking-material."+lang+".html"))});
    const p=path.join(cssDir,path.basename(loc.pathname));
    if(loc.pathname.startsWith("/css/") && fs.existsSync(p))return route.fulfill({contentType:"text/css",body:fs.readFileSync(p)});
    return route.fulfill({status:404,body:""});
   });
   await page.goto(origin+"/"+lang+"/archive/reference-archive-baking-serving-dishes.html");
   const panel=page.locator("#cc-material-evidence"),links=panel.getByRole("link");
   a.equal(await links.count(),2);a.equal(await panel.isVisible(),true);
   for(const l of await links.all()) a.match(await l.getAttribute("href"),new RegExp("^https://cookandcollect.eu/"+lang+"/archive/"));
   await links.first().focus();
   a.equal(await links.first().evaluate(e=>e===document.activeElement),true);
   const b=await panel.boundingBox();
   a.ok(b.x>=0&&b.x+b.width<=width+1);
   a.equal(await page.locator("#cc-terrine-lid-rim-compare").count(),1);
   await page.close();
  }
  console.log("4 local Chromium checks: 2 languages × 2 widths, no JS and no live requests.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
