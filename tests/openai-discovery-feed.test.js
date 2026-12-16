"use strict";
const {test}=require("node:test");
const a=require("node:assert/strict");
const f=require("../scripts/commerce/openai-discovery-feed.cjs");
const time=Date.UTC(2026,11,14,21);
const config={profile:"merchant-confirmed",storeCountry:"FR",currency:"EUR",locale:"en", approvedTargets:["FR","BE"]};
const item=(id,lane="items",extra={})=>({id,title:"Reviewed product",description:'Plain "quoted" description, used.\nOne piece.',price:"49,95 €",
 directSale:true,sold:false, ...(lane==="selection"?{curated:true}:{}),
 cover:lane+"/"+id+"/cover.jpg",images:[lane+"/"+id+"/cover.jpg",lane+"/"+id+"/2.jpg"],...extra});
const byte=x=>Buffer.from(JSON.stringify(x));
const stock=(m,state={},checkedAt=time)=>({source:"authoritative-catalogue-lifecycle",catalogueSha256:f.bytesHash(m),checkedAt,byId:state});
const fact=(brand="Cousances",condition="used",targetCountries=["FR","IT"])=>({source:"reviewed-public-product-facts",brand,condition,targetCountries});
const two=()=>({items:[item("b","selection"),item("a")],selection:[{id:"b",status:"Available",forSale:true}]});
function run(m,s={a:"available",b:"available"},opts={}){
 const b=Buffer.isBuffer(m)?m:byte(m);
 return f.mapDiscovery(b,{config,facts:{a:fact(),b:fact("Le Creuset")},snapshot:stock(b,s),now:time,...opts});
}
test("Stable fields only; normal and Curated produce one deterministic row each with exact EUR and verified target intersection",()=>{
 const r=run(two());
 a.deepEqual(r.rows.map(x=>x.item_id),["a","b"]);a.deepEqual(r.diagnostics.counts,{regular:1,curated:1,eligible:2});
 for(const row of r.rows){
  a.deepEqual(Object.keys(row).sort(),[...f.COLUMNS].sort());a.deepEqual(row.target_countries,["FR"]);
  a.equal(row.price,"49.95 EUR");a.equal(row.condition,"used");a.equal(row.availability,"in_stock");a.equal(row.is_ads_eligible,false);a.equal(row.is_eligible_checkout,false);
  a.equal(row.url,f.SITE+"/en/collection/"+row.item_id+".html");a.ok(!("gtin" in row));a.ok(!("mpn" in row));
 }
 a.equal(r.rows[1].image_url,f.SITE+"/selection/b/cover.jpg");
 a.equal(f.serialize(r.rows,"jsonl"),f.serialize(run(two()).rows,"jsonl"));
 a.equal(JSON.parse(f.serialize(r.rows,"jsonl").split("\n")[0]).price,"49.95 EUR");
 a.match(f.serialize(r.rows,"csv"),/Plain ""quoted"" description, used\./);
});
test("market gating: standard, unconfirmed country, or other currency never produces submit-ready rows",()=>{
 for(const c of [{},{...config,profile:"standard"},{...config,storeCountry:"US"},{...config,currency:"USD"},{...config,approvedTargets:[]}])a.equal(run(two(),undefined,{config:c}).rows.length,0);
 const b=run(two(),undefined,{facts:{a:fact("Cousances","used",["JP"]),b:fact("Le Creuset","used",["JP"])}});
 a.equal(b.diagnostics.omitted.unconfirmed_delivery,2);a.throws(()=>f.serialize(b.rows,"jsonl"),/No eligible/);
});
test("price strictness; no price changes caused by conversion, rounding, ranges or separators",()=>{
 for(const [x,y] of [["€ 49","49.00 EUR"],["49,5 €","49.50 EUR"],["€12.34","12.34 EUR"],["€1,234",null],["€0.00",null],["€8–10",null],["100 USD",null],["€2.123",null],["€-0.01",null]])a.equal(f.eur(x),y);
});
test("unknown brand, made-up condition, foreign image and unrelated lane exclusions",()=>{
 for(const x of [fact("Unknown"),fact("Cousances","vintage"),{},null])a.equal(run(two(),undefined,{facts:{a:x}}).rows.length,0);
 let m=two();m.items[1].cover="https://other.invalid/cover.webp";a.equal(run(m).diagnostics.omitted.invalid_photo_source,1);
 m=two();m.items[1].images.push("selection/b/2.jpg");a.equal(run(m).diagnostics.omitted.invalid_photo_source,1);
 m=two();m.items[0].curated=false;a.equal(run(m).diagnostics.omitted.lane_mismatch,1);
});
test("private fields, archive paths and duplicate/conflicting IDs do not pass through",()=>{
 const m=two();m.items[1].buyer_email="do-not-export@example.invalid";m.items[1].acquisitionPrice=10;m.items[1].internalOrder="private";
 const json=f.serialize(run(m).rows,"jsonl");a.doesNotMatch(json,/example.invalid|acquisitionPrice|internalOrder|archive\//);
 m.items.push(m.items[1]);a.throws(()=>run(m),/duplicate/);
});
test("lifecycle: sale, reserve, cancel, repricing, edit, publish, and removal recompute full snapshot, preserve IDs",()=>{
 const m=two(), before=run(m);
 const reserved=run(m,{a:"reserved",b:"available"});a.deepEqual(reserved.rows.map(x=>x.item_id),["b"]);
 const restored=run(m,{a:"available",b:"available"});a.deepEqual(restored.rows,before.rows);
 m.items[1].price="€70";m.items[1].title="Updated item";const after=run(m);
 a.deepEqual(after.rows.map(x=>x.item_id),["a","b"]);a.equal(after.rows[0].price,"70.00 EUR");a.equal(after.rows[0].title,"Updated item");
 m.items[1].sold=true;a.deepEqual(run(m).rows.map(x=>x.item_id),["b"]);
 m.items.pop();a.deepEqual(run(m).rows.map(x=>x.item_id),["b"]);
 m.items.push(item("a-new"));a.deepEqual(run(m,{b:"available","a-new":"available"},{facts:{b:fact(),"a-new":fact()}}).rows.map(x=>x.item_id),["a-new","b"]);
});
test("stale, drifted, missing, or contradictory stock never becomes available",()=>{
 const m=byte(two());
 for(const s of [null,stock(m,{a:"available",b:"available"},time-f.MAX_AGE_MS-1),stock(m,{a:"available",b:"available"},time+1),{...stock(m,{a:"available",b:"available"}),catalogueSha256:"bad"}])
   a.equal(run(m,undefined,{snapshot:s}).rows.length,0);
 const x=two();x.items[1].reserved=true;x.selection[0].status="Sold";a.equal(run(x).rows.length,0);
 a.equal(run(m,{a:"unknown"}).rows.length,0);
});
test("French projection does not guess missing locale or export into an unverified e-commerce setting",()=>{
 const m=two();
 m.items[1].fr={title:"Pièce d’occasion",description:"Mesure vérifiée."};
 const r=run(m,undefined,{config:{...config,locale:"fr"}});
 a.equal(r.rows.length,1);a.equal(r.rows[0].url,f.SITE+"/fr/collection/a.html");
 a.equal(r.diagnostics.omitted.unverified_price_or_localized_copy,1);
});

test("build readiness reads generated catalogue, excludes default public rows, and emits no feed artifact",()=>{
 const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
 const {reviewPath}=require("../scripts/commerce/openai-feed-readiness.cjs");
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"cc-geo-feed-test-"));
 try{
  const manifest=path.join(tmp,"manifest.json");fs.writeFileSync(manifest,byte(two()));
  const r=reviewPath(manifest);a.equal(r.blocked,true);a.equal(r.counts.eligible,0);
  a.deepEqual(fs.readdirSync(tmp),["manifest.json"]);
  const generated=path.join(__dirname,"..","manifest.json");
  if(fs.existsSync(generated)){
   const current=reviewPath(generated);
   a.equal(current.marketProfileConfirmed,false);a.equal(current.counts.eligible,0);
   a.ok(current.counts.regular+current.counts.curated>0);
  }
  a.throws(()=>reviewPath(path.join(tmp,"orders.json")),/public manifest/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
