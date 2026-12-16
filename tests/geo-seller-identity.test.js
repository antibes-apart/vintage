"use strict";
const {test}=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const SITE="https://cookandcollect.eu";
function structured(file){
 return [...fs.readFileSync(file,"utf8").matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
}
test("every sampled generated Offer uses the existing homepage Organization ID and retains stock, currency and canonical offer URL",()=>{
 const items=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8")).items;
 const home=structured(path.join(root,"index.html")).flatMap(x=>x["@graph"]??[x]);
 const org=home.find(x=>x["@type"]==="Organization");
 a.equal(org?.["@id"],SITE+"/#organization");
 a.equal(org.name,"Cook & Collect");
 const offerBound=items.filter(x=>/€/.test(x.price)&&(x.directSale===true||x.sold===true));
 const pairs=[offerBound.find(x=>x.sold===false),offerBound.find(x=>x.sold===true)];
 a.ok(pairs.every(Boolean),"current build has both stock cases");
 for(const item of pairs)for(const locale of ["fr","en"]){
  const file=locale+"/collection/"+item.id+".html";
  const product=structured(path.join(root,file)).find(x=>x["@type"]==="Product");
  a.equal(product.sku,item.id);
  a.equal(product.url,SITE+"/"+file);
  a.equal(product.offers.url,product.url);
  a.equal(product.offers.seller["@id"],org["@id"]);
  a.equal(product.offers.seller.name,org.name);
  a.equal(product.offers.priceCurrency,"EUR");
  a.equal(product.offers.availability,"https://schema.org/"+(item.sold?"SoldOut":"InStock"));
 }
});
