"use strict";
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL,fileURLToPath}=require("node:url"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
async function run(){
 const [dir,out]=process.argv.slice(2).map(p=>path.resolve(p));
 const binary=process.env.CC_CHROMIUM;
 if(!binary)throw Error("Supply an already installed Chromium via CC_CHROMIUM");
 const result=JSON.parse(fs.readFileSync(path.join(dir,"preview-manifest.json"),"utf8"));
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({executablePath:binary,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const checks=[];
 try{
 for(const width of [390,1280]){
  const context=await b.newContext({viewport:{width,height:860},deviceScaleFactor:1});
  await context.route(/^https?:\/\//,r=>r.abort());
  const page=await context.newPage();
  const index=path.join(dir,"index.html");
  await page.goto(pathToFileURL(index).href);
  assert.equal(await page.locator("main ol a").count(),result.archiveRoutes.length);
  for(const r of result.archiveRoutes){
   const f=path.join(dir,"pages",r.route);
   await page.goto(pathToFileURL(f).href,{waitUntil:"load"});
   const p=await page.evaluate(async()=>{
    const pictures=[...document.images];
    pictures.forEach(x=>x.loading="eager");
    const broken=await Promise.all(pictures.map(async x=>{try{await Promise.race([x.decode(),new Promise((_,no)=>setTimeout(no,4000))]);return !x.naturalWidth||!x.alt;}catch{return true;}}));
    return {overflow:document.documentElement.scrollWidth>innerWidth,h1:document.querySelectorAll("h1").length,
     robots:document.querySelector('meta[name=robots]').content,canonical:document.querySelector('link[rel=canonical]')?.href??null,
     photos:pictures.length,bad:broken.filter(Boolean).length,links:[...document.querySelectorAll("a[href]")].map(x=>x.href).filter(p=>p.startsWith("file:")),
     archive:[...document.querySelectorAll('[data-state=archive] a')].map(a=>a.href)};
   });
   assert(!p.overflow,r.route);assert.equal(p.h1,1);assert.equal(p.robots,"noindex,nofollow");assert.equal(p.canonical,r.metadata.canonical);
   assert(p.photos>0&&p.bad===0,r.route+" images "+p.bad+" / "+p.photos);
   assert(p.links.every(h=>fs.existsSync(fileURLToPath(h))),r.route+" missing local link");
   assert(p.archive.every(a=>a.startsWith("https://cookandcollect.eu/fr/archive/")));
   await page.keyboard.press("Tab");
   assert(["A","BUTTON"].includes(await page.evaluate(()=>document.activeElement.tagName)),r.route+" keyboard focus");
   if((width===390&&r.route.includes("cocotte-nomar"))||(width===1280&&r.route.includes("champagne-buckets"))){
    await page.screenshot({path:path.join(out,width===390?"Nomar-mobile.png":"Champagne-desktop.png"),fullPage:true,animations:"disabled"});
   }
   checks.push({width,route:r.route,photos:p.photos,keyboard:true,links:p.links.length,canonical:p.canonical});
  }
  await context.close();
 }
 }finally{await b.close();}
 fs.writeFileSync(path.join(out,"browser-checks.json"),JSON.stringify(checks,null,2)+"\n");
 console.log(JSON.stringify({passed:checks.length,viewports:[390,1280],screenshots:2,network:"blocked"}));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
