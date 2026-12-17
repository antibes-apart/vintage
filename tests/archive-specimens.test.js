"use strict";
const fs=require("node:fs"), os=require("node:os"), path=require("node:path"), assert=require("node:assert/strict");
const {test}=require("node:test");
const {stageSpecimens}=require("../scripts/pseo/archive-release/stage-specimens.cjs");
const {buildArchive}=require("../build-archive.js");
const root=path.join(__dirname,"..");
const policy=require("../archive/public-photo-release.json");
function projected(tree) {
  const files=new Map([["/sitemap-archive.xml","sitemap-archive.xml"]]);
  for (const locale of ["en","fr"]) for(const name of fs.readdirSync(path.join(tree,locale,"archive"))) files.set(`/${locale}/archive/${name}`,`${locale}/archive/${name}`);
  const assets=path.join(tree,"img/archive-specimens");
  if(fs.existsSync(assets))for(const slug of fs.readdirSync(assets))for(const f of fs.readdirSync(path.join(assets,slug)))
    files.set(`/img/archive-specimens/${slug}/${f}`,`img/archive-specimens/${slug}/${f}`);
  return files;
}
test("every approved specimen is staged with pinned photos, non-sale page and archive discovery",()=>{
  assert.ok(Object.keys(policy.objects).length>0);
  const files=projected(root);
  stageSpecimens(root,files);
  const rec=Object.keys(policy.objects).find(id=>!policy.objects[id].gallery_owner);
  const html=fs.readFileSync(path.join(root,"fr","archive",rec+".html"),"utf8");
  assert.match(html,new RegExp(`hreflang="en" href="https://cookandcollect.eu/en/archive/${rec}\\.html"`));
  assert.match(html,/archive-not-for-sale/);
  assert.doesNotMatch(html,/"@type":"Offer"/);
  const missing=new Map(files);missing.delete(policy.objects[rec].assets[0].path);
  assert.throws(()=>stageSpecimens(root,missing),/media absent/);
});
test("revoked specimen cannot leak through stale HTML or images; clean rebuild removes its pages",()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"cc-archive-revoke-"));
  try{
    fs.cpSync(path.join(root,"archive"),path.join(tmp,"archive"),{recursive:true});
    fs.cpSync(path.join(root,"img/archive-specimens"),path.join(tmp,"img/archive-specimens"),{recursive:true});
    fs.cpSync(path.join(root,"img/archive-comparisons"),path.join(tmp,"img/archive-comparisons"),{recursive:true});
    const manifest={items:[]}; const build=()=>buildArchive({sourceDir:path.join(tmp,"archive"),outRoot:tmp,manifest});
    build();
    const altered=structuredClone(policy), slug=Object.keys(altered.objects).find(id=>!altered.objects[id].gallery_owner);
    const old=fs.readFileSync(path.join(tmp,"en/archive",slug+".html"));
    build();assert.deepEqual(old,fs.readFileSync(path.join(tmp,"en/archive",slug+".html")));
    delete altered.objects[slug];
    fs.writeFileSync(path.join(tmp,"archive/public-photo-release.json"),JSON.stringify(altered));
    assert.throws(()=>stageSpecimens(tmp,projected(tmp)),/Unapproved archive specimen/);
    fs.rmSync(path.join(tmp,"archive",slug),{recursive:true});
    build();
    assert.throws(()=>stageSpecimens(tmp,projected(tmp)),/Unexpected or changed archive specimen media/);
    fs.rmSync(path.join(tmp,"img/archive-specimens",slug),{recursive:true});
    stageSpecimens(tmp,projected(tmp));
    for (const locale of ["en","fr"]){
      assert.equal(fs.existsSync(path.join(tmp,locale,"archive",slug+".html")),false);
      assert.ok(!fs.readFileSync(path.join(tmp,locale,"archive/index.html"),"utf8").includes(slug));
    }
    assert.ok(!fs.readFileSync(path.join(tmp,"sitemap-archive.xml"),"utf8").includes(slug));
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
});

test("gallery-only use is bilingual, pinned, owner-scoped and does not create an object route",t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"cc-archive-supporting-"));
 t.after(()=>fs.rmSync(tmp,{force:true,recursive:true}));
 fs.cpSync(path.join(root,"archive"),path.join(tmp,"archive"),{recursive:true});
 fs.cpSync(path.join(root,"img/archive-specimens"),path.join(tmp,"img/archive-specimens"),{recursive:true});
    fs.cpSync(path.join(root,"img/archive-comparisons"),path.join(tmp,"img/archive-comparisons"),{recursive:true});
 const sourceDir=path.join(tmp,"archive"), configPath=path.join(sourceDir,"relationship-graph.json");
 const policyPath=path.join(sourceDir,"public-photo-release.json"), cfg=JSON.parse(fs.readFileSync(configPath));
 const expanded=structuredClone(policy), {createHash}=require("node:crypto");
 const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
 const assetId=Object.keys(policy.objects).find(k=>!policy.objects[k].gallery_owner&&policy.objects[k].assets.length===2);
 const recordJson=slug=>path.join(sourceDir,slug,"info.json");
 const record=JSON.parse(fs.readFileSync(recordJson(assetId)));
 const owner="vintage-grill-plates-and-pans", slug="supporting-archive-regression-only";
 const pin=structuredClone(policy.objects[assetId]);
 pin.gallery_owner=owner;
 // This fixture borrows existing test bytes; no production assignment or identity claim.
 record.slug=slug;
 record.brand="other";
 record.category="Grill Pans";
 record.archive_findings=[{en:"Two broad handles bracket a ribbed surface.",fr:"Deux larges poignées entourent une surface striée."}];
 record.photos[0].key=record.photos[0].key.replace(assetId,slug);
 record.photos[0].small.key=record.photos[0].small.key.replace(assetId,slug);
 pin.assets=pin.assets.map(a=>({...a,path:a.path.replace(assetId,slug)}));
 const save=()=>{
   fs.writeFileSync(recordJson(slug),JSON.stringify(record));
   pin.record_sha256=hash(fs.readFileSync(recordJson(slug)));
   fs.writeFileSync(policyPath,JSON.stringify(expanded));
 };
 fs.mkdirSync(path.dirname(recordJson(slug)));
 fs.cpSync(path.join(tmp,"img/archive-specimens",assetId),path.join(tmp,"img/archive-specimens",slug),{recursive:true});
 expanded.objects[slug]=pin;save();
 const build=()=>buildArchive({sourceDir,outRoot:tmp,manifest:{items:[]}});
 // Existing guide-owner hooks remain intact.
 for (const locale of ["en","fr"]) {
  const dest=path.join(tmp,locale,"guides");
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,"vintage-french-champagne-buckets.html"),"<main></main>");
 }
 assert.throws(build,/pin requires matching owner assignment/);
 cfg.galleryOnly={...cfg.galleryOnly,[slug]:owner};
 fs.writeFileSync(configPath,JSON.stringify(cfg));
 build();
 const check=()=>stageSpecimens(tmp,projected(tmp));
 check();
 const htmlFile=locale=>path.join(tmp,locale,"archive","reference-"+owner+".html");
 for (const locale of ["en","fr"]){
  const html=fs.readFileSync(htmlFile(locale),"utf8");
  assert.ok(html.includes('data-archive-gallery-only="'+slug+'" data-archive-owner="'+owner+'"'));
  assert.ok(html.includes(record.archive_findings[0][locale]));
  assert.doesNotMatch(html,new RegExp('href="'+slug+'\\.html"'));
  assert.equal(fs.existsSync(path.join(tmp,locale,"archive",slug+".html")),false);
  const hub=fs.readFileSync(path.join(tmp,locale,"archive/index.html"),"utf8");
  const directoryLink='href="reference-'+owner+'.html#cc-archive-gallery-'+slug+'"';
  assert.equal(hub.split(directoryLink).length,2,'one exact photo-owner pointer in the directory');
  assert.doesNotMatch(hub,new RegExp('href="'+slug+'\\.html"'));
  assert.ok(!hub.includes('data-archive-gallery-only="'+slug+'"'),'the photo remains on its assigned owner');
 }
 assert.ok(!fs.readFileSync(path.join(tmp,"sitemap-archive.xml"),"utf8").includes(slug));
 const fr=fs.readFileSync(htmlFile("fr"),"utf8");
 fs.writeFileSync(htmlFile("fr"),fr.replace('data-archive-owner="'+owner+'"','data-archive-owner="wrong-owner"'));
 assert.throws(check,/Invalid gallery-only owner placement/);
 fs.writeFileSync(htmlFile("fr"),fr);
 fs.appendFileSync(path.join(tmp,pin.assets[0].path),"tampered");
 assert.throws(check,/Unexpected or changed archive specimen media/);
 record.category="Cocottes";save();
 assert.throws(build,/does not match scoped owner/);
});

test("reviewed copper-colour specimens keep the catalogue link without shop alternatives in both locales", () => {
  const linkOnly = [
    "nesting-group-of-copper-coloured-saucepans-09f6fad57f",
    "pair-of-copper-toned-round-pots-with-lids-a10839223d"
  ];
  const control = "shallow-pan-with-a-reflective-interior-and-long-handle-efd861986c";
  for (const locale of ["en", "fr"]) {
    for (const slug of [...linkOnly, control]) {
      const html = fs.readFileSync(path.join(root, locale, "archive", slug + ".html"), "utf8");
      assert.match(html, /class="archive-guide-link"><a href="\.\.\/index\.html">/);
      assert.match(html, /class="archive-not-for-sale"/);
      assert.doesNotMatch(html, /"@type":"Offer"/);
      if (slug === control) {
        assert.match(html, /<section class="archive-available"/);
      } else {
        assert.doesNotMatch(html, /<section class="archive-available"/);
      }
    }
  }
});
