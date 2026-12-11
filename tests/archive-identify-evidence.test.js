"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {createHash} = require("node:crypto");
const {buildArchive} = require("../build-archive.js");
const {SCHEMA, BUNDLE_FILE, enrichArchive, visualCacheKey} = require("../scripts/pseo/archive-release/identify-evidence.cjs");
const slug = "orange-lidded-cocotte-with-concentric-lid-ribs-cc0563cb2a";
const root = path.join(__dirname, "..");
const hash = data => createHash("sha256").update(data).digest("hex");
function setup(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),"cc-evidence-test-"));
  t.after(() => fs.rmSync(tmp,{recursive:true,force:true}));
  const sourceDir = path.join(tmp,"archive-source"), outRoot = path.join(tmp,"out");
  fs.mkdirSync(path.join(sourceDir,slug),{recursive:true});
  // Real already-published record and photo. Its existing text documents the
  // concentric pattern. This exercises the wire format, not a new verification.
  const source = fs.readFileSync(path.join(root,"archive",slug,"info.json"));
  fs.writeFileSync(path.join(sourceDir,slug,"info.json"),source);
  const rec = JSON.parse(source);
  const auth = JSON.parse(fs.readFileSync(path.join(root,"archive","public-photo-release.json"),"utf8"));
  const pinned = auth.objects[slug], pinObjects = {[slug]:pinned};
  fs.writeFileSync(path.join(sourceDir,"public-photo-release.json"),JSON.stringify({...auth,objects:pinObjects}));
  for (const asset of pinned.assets) {
    const dst = path.join(outRoot,asset.path);
    fs.mkdirSync(path.dirname(dst),{recursive:true});
    fs.copyFileSync(path.join(root,asset.path),dst);
  }
  const photo = rec.photos[0].key, photoSha256 = hash(fs.readFileSync(path.join(outRoot,photo))), extractionVersion = "fixture-v1";
  const claim = {
    id:"observed-lid-ribs", specimen:slug, basis:"identify-agent-visual",
    scope:"same-specimen-visible-only", review:"editor-approved-for-publication",
    extractionVersion, cacheKey:visualCacheKey(photoSha256, extractionVersion),
    photo, photoSha256,recordSha256:hash(source),kind:"visible-detail",value:"concentric-lid-ribs",location:null
  };
  return {
    tmp,sourceDir,outRoot,claim,pinned,photo,rec,
    write: (...claims) => fs.writeFileSync(path.join(sourceDir,BUNDLE_FILE),JSON.stringify({schema:SCHEMA,claims})),
    run: () => enrichArchive({sourceDir,outRoot,records:[rec],pinObjects}),
    build: () => buildArchive({sourceDir,outRoot,manifest:{items:[]}}),
    page: lang => fs.readFileSync(path.join(outRoot,lang,"archive",slug+".html"),"utf8")
  };
}
test("optional evidence feed never blocks baseline build; verified input enriches FR/EN without URL or sitemap change",t => {
  const f=setup(t);
  const facts=["The view shows concentric ribs on the lid.","La vue montre des nervures concentriques sur le couvercle."];
  const langs=["en","fr"];
  const xml=()=>fs.readFileSync(path.join(f.outRoot,"sitemap-archive.xml"),"utf8");
  assert.equal(f.run().applied,0);
  assert.equal(f.build().pages,1);
  const baseline=xml();
  for(const [i,l] of langs.entries()) assert.ok(!f.page(l).includes(facts[i]));
  f.write(f.claim);
  assert.equal(f.run().applied,1);
  assert.equal(f.rec.archive_findings.length,1,"pinned source record remains immutable");
  assert.equal(f.build().pages,1);
  for(const [i,l] of langs.entries()) {
    const page=f.page(l);
    assert.ok(page.includes(facts[i]));
    assert.ok(page.includes('rel="canonical" href="https://cookandcollect.eu/'+l+'/archive/'+slug+'.html"'));
    assert.ok(page.includes('class="archive-not-for-sale"')&&!page.includes('"@type":"Offer"'));
    assert.ok(!page.includes(f.claim.cacheKey));
  }
  assert.equal(xml(),baseline);
});
test("visual cache key depends on exact image digest and extraction version, not rights", t => {
  const f=setup(t);
  const c=f.claim;
  assert.notEqual(c.cacheKey, visualCacheKey(c.photoSha256,"fixture-v2"));
  assert.notEqual(c.cacheKey, visualCacheKey("0".repeat(64),c.extractionVersion));
  f.write({...c,review:"AI_EXTRACTED"});
  assert.throws(f.run,/not approved/);
  f.write({...c,extractionVersion:"fixture-v2"});
  assert.throws(f.run,/stale claim key/);
});
test("strict schema rejects unconfirmed scope, catalogue dimensions, and payload metadata",t=>{
 const f=setup(t);
 const c=f.claim;
 for(const [mutation, rx] of [
   [{kind:"measure",value:"33 cm"},/unsupported/],
   [{scope:"catalogue"},/not approved/],
   [{sourcePath:"private/raw"},/unknown or missing/],
   [{photo:"../third-party.webp"},/photo does not match/],
   [{kind:"literal-marking",value:"person@example.com",location:"body"},/invalid literal marking/],
   [{kind:"literal-marking",value:"06 12 34 56 78",location:"body"},/invalid literal marking/],
 ]) {
   f.write({...c,...mutation});
   assert.throws(f.run,rx);
 }
});
test("actual record and image bytes are rechecked, not only manifest keys",t=>{
 const f=setup(t);
 f.write(f.claim);
 fs.appendFileSync(path.join(f.sourceDir,slug,"info.json"),"\n");
 assert.throws(f.run,/record bytes differ/);
 fs.truncateSync(path.join(f.sourceDir,slug,"info.json"),fs.statSync(path.join(f.sourceDir,slug,"info.json")).size-1);
 fs.appendFileSync(path.join(f.outRoot,f.photo),"\n");
 assert.throws(f.run,/photo bytes differ/);
});
test("sorted deterministic projection de-duplicates matching observations from multiple reviews",t=>{
 const f=setup(t);
 f.write(f.claim,{...f.claim,id:"duplicate-observation"});
 const a=f.run();
 f.write({...f.claim,id:"duplicate-observation"},f.claim);
 const b=f.run();
 assert.equal(a.matched,2);
 assert.equal(a.applied,1);
 assert.deepEqual(a,b);
});
