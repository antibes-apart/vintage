const fs=require("fs"),path=require("path"),assert=require("node:assert/strict");const {chromium}=require("playwright");
const [siteRoot,assetRoot,outputRoot,chromiumPath]=process.argv.slice(2);
if(!chromiumPath)throw Error("Supply built guide root, captured image directory, screenshot output directory, and Chromium path.");
const root=path.resolve(siteRoot), assets=path.resolve(assetRoot), output=path.resolve(outputRoot);
const origin="http://127.0.0.1:41851";
(async()=>{
 const browser=await chromium.launch({executablePath:path.resolve(chromiumPath),args:["--no-sandbox"]});
 fs.mkdirSync(output,{recursive:true});
 const results=[];
 try{
 for(const lang of ["fr","en"]){
  for(const [width,height] of [[320,740],[390,844],[430,932],[768,1024],[1440,900]]){
   const page=await browser.newPage({viewport:{width,height}});const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.route("**/*",route=>{
    const loc=new URL(route.request().url()),rel=loc.pathname.slice(1);
    if(loc.origin!==origin||!rel||rel.split("/").includes(".."))return route.abort();
    const isImage=/\.(?:png|webp|jpg|jpeg)$/i.test(rel);
    const file=path.join(isImage?assets:root,rel);
    if(!fs.existsSync(file))return route.fulfill({status:404,body:""});
    const mime=isImage?(/png$/i.test(rel)?"image/png":/webp$/i.test(rel)?"image/webp":"image/jpeg"):rel.endsWith(".json")?"application/json":rel.endsWith(".css")?"text/css":rel.endsWith(".js")?"text/javascript":"text/html";
    return route.fulfill({contentType:mime,body:fs.readFileSync(file)});
   });
   await page.goto(origin+`/${lang}/guides/le-creuset-dating-guide.html`);
   await page.locator(".cc-cro-lead").waitFor({state:"visible"});
   await page.waitForFunction(()=>document.querySelector(".cc-cro-lead img").naturalWidth>0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const lead=page.locator(".cc-cro-lead"),leadBox=await lead.boundingBox();
   assert.ok(leadBox.y<height,"The early photo starts on the first screen");
   assert.equal(await lead.locator('img').count(),1);
   const blocks=page.locator(".cc-cro-inline");
   assert.equal(await blocks.count(),2);
   if(width===390)await page.screenshot({path:path.join(output,`${lang}-mobile-intro.png`)});
   if(width===1440){
     await page.locator(".cc-cro-desktop").waitFor({state:"visible"});
     await page.waitForFunction(()=>[...document.querySelectorAll(".cc-cro-desktop img")].every(e=>e.naturalWidth>0));
     assert.equal(await page.locator(".cc-cro-desktop img").count(),2);
     await page.screenshot({path:path.join(output,`${lang}-desktop.png`)});
   }
   if(width===390){
     await blocks.first().scrollIntoViewIfNeeded();
     await page.waitForFunction(()=>[...document.querySelector(".cc-cro-inline").querySelectorAll('img')].every(e=>e.naturalWidth>0));
     await page.evaluate(async()=>{for(const photo of document.querySelector(".cc-cro-inline").querySelectorAll("img"))await photo.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
     await page.screenshot({path:path.join(output,`${lang}-mobile-cards.png`)});
     const panel=page.locator(".cc-cro-mobile");
     for(const frac of [.27,.32,.37,.42,.49,.59]){
       await page.evaluate(f=>{const a=document.querySelector(".guide"),r=a.getBoundingClientRect();scrollTo(0,r.top+scrollY+(r.height-innerHeight)*f);},frac);
       await page.waitForTimeout(100);
       if(await panel.isVisible())break;
     }
     await panel.waitFor({state:"visible",timeout:4000});
     await page.waitForFunction(()=>document.querySelector(".cc-cro-mobile img").naturalWidth>0);
     const box=await panel.boundingBox(),contact=await page.locator(".contact-buttons").boundingBox();
     if(contact) assert.ok(box.x+box.width<=contact.x+1 || box.y+box.height<=contact.y+1 || contact.y+contact.height<=box.y+1);
     await page.screenshot({path:path.join(output,`${lang}-mobile-banner.png`)});
     await panel.getByRole("button").click();
     assert.equal(await panel.isVisible(),false);
   }
   if(width===768)assert.equal(await page.locator(".cc-cro-desktop").isVisible(),false);
   assert.deepEqual(errors,[]);results.push([lang,width,"pass"]);
   await page.close();
  }
 }
 fs.writeFileSync(path.join(output,"checks.json"),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
