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
  const rec=Object.keys(policy.objects)[0];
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
    const manifest={items:[]}; const build=()=>buildArchive({sourceDir:path.join(tmp,"archive"),outRoot:tmp,manifest});
    build();
    const altered=structuredClone(policy), slug=Object.keys(altered.objects)[0];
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
