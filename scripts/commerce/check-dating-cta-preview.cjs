"use strict";
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const [siteRoot, browserPath]=process.argv.slice(2);
if (!siteRoot || !browserPath) throw Error("Use: node check-dating-cta-preview.cjs BUILT_SITE CHROMIUM_BINARY");
const stage=path.resolve(siteRoot);
const origin="http://127.0.0.1:41851";
const widths=[320,390,430,768,1440];
const copy={fr:"Voir les pièces disponibles",en:"See available pieces"};
(async()=>{
 const browser=await chromium.launch({executablePath:path.resolve(browserPath),args:["--no-sandbox"]});
 let checks=0;
 try{
  for(const locale of ["fr","en"]){
   const route="/"+locale+"/guides/le-creuset-dating-guide.html",html=fs.readFileSync(path.join(stage,route.slice(1)),"utf8");
   const tag=/<a class="cc-cro-button" data-cc-cro-fallback href="([^"]+)">([^<]+)<\/a>/g;
   const hit=[...html.matchAll(tag)];assert.equal(hit.length,1);const [exact,href,label]=hit[0];
   assert.equal(href,locale==="fr"?"/fr/":"/");
   const alternate=exact.replace(">"+label+"<",">"+copy[locale]+"<");
   const variant=html.replace(exact,alternate);
   assert.equal(variant.replace(alternate,exact),html);
   for(const width of widths)for(const mode of ["control","variant"]){
     const browserPage=await browser.newPage({viewport:{width,height:900},javaScriptEnabled:false});
     await browserPage.route("**/*",r=>{
       const u=new URL(r.request().url());
       if(u.origin!==origin)return r.abort();
       if(u.pathname===route)return r.fulfill({contentType:"text/html",body:mode==="variant"?variant:html});
       if(/^\/css\/[a-z0-9.-]+$/.test(u.pathname)){
         const file=path.join(stage,u.pathname.slice(1));if(fs.existsSync(file))return r.fulfill({contentType:"text/css",body:fs.readFileSync(file)});
       }
       if(u.pathname===href)return r.fulfill({contentType:"text/html",body:"<h1>Shop destination fixture</h1>"});
       return r.fulfill({status:404,body:""});
     });
     await browserPage.goto(origin+route);
     const button=browserPage.getByRole("link",{name:mode==="variant"?copy[locale]:label,exact:true}).first();
     assert.equal(await button.getAttribute("href"),href);
     assert.equal(await browserPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
     const box=await button.boundingBox(); assert.ok(box.width>=44&&box.height>=24);assert.ok(box.x>=0&&box.x+box.width<=width+1);
     await button.focus();
     await Promise.all([browserPage.waitForURL(origin+href),browserPage.keyboard.press("Enter")]);
     await browserPage.close();checks++;
   }
  }
  console.log("Passed "+checks+" isolated Chromium checks (2 locales × 2 variants × 5 widths; keyboard and no-JS).");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
