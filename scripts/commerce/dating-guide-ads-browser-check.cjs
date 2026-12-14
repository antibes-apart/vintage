"use strict";
// Opt-in rehearsal: local HTML only, exact script/style, no production events.
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"),http=require("node:http");
const { chromium }=require("playwright");
const [before,sample,empty,style,output,binary,assetRoot]=process.argv.slice(2);
if(![before,sample,empty,style,output,binary,assetRoot].every(Boolean))throw Error("Supply before, sample, empty, site stylesheet, artifact directory, Chromium path, and captured asset folder.");
const css=fs.readFileSync(style);
const maps={before,sample,empty};
const assetPath=relative=>/^(?:img|items)\/[a-zA-Z0-9._/-]+\.(?:jpg|jpeg|webp|png)$/i.test(relative)&&!relative.split("/").includes("..")
 ? path.join(assetRoot,relative) : null;
const mime=f=>/\.png$/i.test(f)?"image/png":/\.webp$/i.test(f)?"image/webp":"image/jpeg";
const server=http.createServer((req,res)=>{
 const [variant,...parts]=new URL(req.url,"http://127.0.0.1").pathname.split("/").filter(Boolean);
 const base=maps[variant],relative=parts.join("/");
 const localAsset=assetPath(relative);
 if(localAsset&&fs.existsSync(localAsset)){res.setHeader("Content-Type",mime(localAsset));return res.end(fs.readFileSync(localAsset));}
 if(relative==="css/style.css"){res.setHeader("Content-Type","text/css");return res.end(css);}
 if(!base||!(/^(?:fr|en)\/guides\/le-creuset-dating-guide\.html$|^css\/internal-ads\.css$|^js\/internal-ads\.js$/).test(relative)){res.statusCode=404;return res.end();}
 let bytes=fs.readFileSync(path.join(base,relative));
 if(variant==="before"&&relative.endsWith(".html"))
  bytes=bytes.toString().replace(/<script\b[^>]*\bsrc="[^"]*\/js\/track\.js[^"]*"[^>]*><\/script>/,"");
 res.setHeader("Content-Type",relative.endsWith(".css")?"text/css":relative.endsWith(".js")?"text/javascript":"text/html; charset=utf-8");
 res.end(bytes);
});
function snapshot(page){
 return page.evaluate(()=>({
  title:document.title,hero:document.querySelector(".guide-title")?.textContent,
  intro:document.querySelector(".guide-intro")?.textContent,
  seo:[...document.querySelectorAll('link[rel=canonical],link[hreflang],script[type="application/ld+json"]')].map(e=>e.outerHTML),
  sections:[...document.querySelectorAll('.guide-section[id^="dating-step-"]')].map(e=>[e.id,e.textContent]),
  overflow:document.documentElement.scrollWidth>innerWidth+1
 }));
}
async function setProgress(page,progress){
 await page.evaluate(r=>{
  const a=document.querySelector(".guide"); const box=a.getBoundingClientRect();
  window.scrollTo(0,box.top+scrollY+(box.height-innerHeight)*r);
 },progress);
 await page.waitForTimeout(100);
}
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:binary,headless:true,args:["--no-sandbox"]});
 fs.mkdirSync(output,{recursive:true});
 const results=[];
 try{
 for(const lang of ["fr","en"]){
  const route=`/${lang}/guides/le-creuset-dating-guide.html`;
  for(const [width,height] of [[320,740],[390,844],[430,932],[768,1024],[1440,900]]){
   const context=await browser.newContext({viewport:{width,height}});
   const errors=[];
   await context.route(/^https:\/\/cookandcollect\.eu\/(?:img|items)\//,r=>{const f=assetPath(new URL(r.request().url()).pathname.slice(1));return f&&fs.existsSync(f)?r.fulfill({contentType:mime(f),body:fs.readFileSync(f)}):r.abort();});
   await context.route("https://cookandcollect.eu/css/style.css*",r=>r.fulfill({contentType:"text/css",body:css}));
   // Block production scripts and cross-site assets, preserving source image references.
   await context.route(/^https?:\/\/(?!127\.0\.0\.1|cookandcollect\.eu)/,r=>r.abort());
   const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
   await page.goto(origin+"/before"+route,{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.querySelector(".guide-figure img")?.naturalWidth>0);
   const old=await snapshot(page);
   if([390,1440].includes(width))await page.screenshot({path:path.join(output,`${lang}-${width}-before.png`),timeout:12000});
   await page.goto(origin+"/sample"+route,{waitUntil:"domcontentloaded"});
   const now=await snapshot(page);
   assert.deepEqual({...now,overflow:old.overflow},old);
   assert.equal(now.overflow,false,`${lang} ${width} overflow`);
   assert.equal(await page.locator("[data-cc-cro-fallback]").getAttribute("href"),`https://cookandcollect.eu/${lang==="fr"?"fr/":""}`);
   assert.equal(await page.locator(".cc-cro-inline").count(),2);
   await page.locator(".cc-cro-inline").first().waitFor({state:"visible"});
   if([390,1440].includes(width))await page.screenshot({path:path.join(output,`${lang}-${width}-after.png`),timeout:12000});
   const floating=width<=430?page.locator(".cc-cro-mobile"):page.locator(".cc-cro-desktop");
   if(width<=430){
    await setProgress(page,.20); assert.equal(await floating.isVisible(),false);
    for(const fraction of [.26,.31,.36,.41]){
      await setProgress(page,fraction);
      if(await floating.isVisible())break;
    }
    await floating.waitFor({state:"visible",timeout:4000});
    const box=await floating.boundingBox(),close=floating.locator("button"),closeBox=await close.boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
    assert.ok(closeBox.width>=44&&closeBox.height>=44);
    const contact=await page.locator(".contact-buttons").boundingBox();
    if(contact) assert.ok(box.x+box.width<=contact.x+1 || box.y+box.height<=contact.y+1 || contact.y+contact.height<=box.y+1,`${lang} ${width}: banner overlaps contact controls`);
    await page.waitForFunction(()=>document.querySelector(".cc-cro-mobile img")?.naturalWidth>0);
    if(width===390)await page.screenshot({path:path.join(output,`${lang}-390-banner.png`),timeout:12000});
    await close.focus();await page.keyboard.press("Escape");assert.equal(await floating.isVisible(),false);
    assert.equal(await page.locator("[data-cc-cro-fallback]").evaluate(e=>e===document.activeElement),true);
    await page.reload({waitUntil:"domcontentloaded"});await setProgress(page,.34);
    assert.equal(await floating.isVisible(),false);
   } else if(width>=1320){
    await floating.waitFor({state:"visible",timeout:4000});
    await page.waitForFunction(()=>document.querySelector(".cc-cro-desktop img")?.naturalWidth>0);
    const rail=await floating.boundingBox(),article=await page.locator("main > .guide").boundingBox();
    assert.ok(rail.x>=article.x+article.width-1);
    await floating.getByRole("button").click();
    assert.equal(await floating.isVisible(),false);
    await page.reload({waitUntil:"domcontentloaded"});
    assert.equal(await floating.isVisible(),false);
   } else {
    assert.equal(await page.locator(".cc-cro-mobile").isVisible(),false);
    assert.equal(await floating.isVisible(),false);
   }
   await page.goto(origin+"/empty"+route,{waitUntil:"domcontentloaded"});
   assert.equal(await page.locator("[data-cc-cro-slot]").count(),0);
   assert.equal(await page.locator("[data-cc-cro-fallback]").count(),1);
   assert.deepEqual(errors,[]);
   results.push({lang,width,height,pass:true});
   await context.close();
  }
 }
 fs.writeFileSync(path.join(output,"responsive-results.json"),JSON.stringify(results,null,2)+"\n");
 console.log(JSON.stringify(results));
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
