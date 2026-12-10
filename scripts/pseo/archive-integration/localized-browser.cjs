"use strict";
const path=require("node:path"),fs=require("node:fs"),{pathToFileURL,fileURLToPath}=require("node:url"),{chromium}=require("playwright"),assert=require("node:assert/strict");
async function run(){
 const [dir,out]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(out,{recursive:true});
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,"preview-manifest.json"))), report=[];
 const b=await chromium.launch({executablePath:process.env.CC_CHROMIUM,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{for(const width of [390,1280]){
  const context=await b.newContext({viewport:{width,height:860}});await context.route(/^https?:\/\//,r=>r.abort());
  const page=await context.newPage();
  for(const record of manifest.routes){
   await page.goto(pathToFileURL(path.join(dir,record.relativeOutput)).href);
   const v=await page.evaluate(async()=>{
    const pictures=[...document.images];pictures.forEach(x=>x.loading="eager");const broken=(await Promise.all(pictures.map(async x=>{try{await x.decode();return !(x.alt&&x.naturalWidth);}catch{return true;}}))).filter(Boolean).length;
    return {lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth>innerWidth,heading:document.querySelectorAll("h1").length,
     robots:document.querySelector('meta[name=robots]').content,broken,links:[...document.querySelectorAll('nav a')].map(x=>x.href)};
   });
   assert.equal(v.lang,record.locale);assert(!v.overflow);assert.equal(v.heading,1);assert.equal(v.robots,"noindex,nofollow");assert.equal(v.broken,0);
   assert(v.links.every(x=>fs.existsSync(fileURLToPath(x))));await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>document.activeElement.tagName),"A");report.push([record.route,width,"pass"]);
   if(width===390&&["nl","de","it"].includes(record.locale))await page.screenshot({path:path.join(out,record.locale+"-mobile.png"),fullPage:true});
  }
  await context.close();
 }} finally {await b.close();}
 fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(report,null,2));console.log(report.length+" passing viewport checks");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
