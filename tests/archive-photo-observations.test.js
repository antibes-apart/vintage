"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {createHash}=require("node:crypto");
const {project,run}=require("../scripts/pseo/archive-release/apply-photo-observations.cjs");
const hash=x=>createHash("sha256").update(x).digest("hex");
const slug="le-creuset-cocotte-listed-ref-33-955c9533ea";
const underTest=JSON.parse(fs.readFileSync(path.join(__dirname,"..","archive",slug,"info.json"),"utf8"));
const tokens=["angular-body","dark-recessed-grip","pale-green"];
test("one reviewed set projects bilingual observations, not dimensions or claims of sale",()=>{
  const {record,added}=project(underTest,tokens);
  assert.equal(added,3);
  assert.deepEqual(record.photos,underTest.photos);
  assert.deepEqual(record.dimensions,underTest.dimensions);
  assert.deepEqual(record.markings,underTest.markings);
  assert.deepEqual(record.en,underTest.en);
  assert.ok(record.archive_findings[0].en.includes("angular"));
  assert.ok(record.archive_findings[0].fr.includes("anguleuses"));
  assert.deepEqual(project(record,tokens),{record,added:0});
});
test("rejects unknown, conflicting or colour-only observations",()=>{
  for(const tokens of [["yellow","pale-yellow","angular-body","flush-lid"],["yellow","fake-cm"],["yellow","dark-knob"],["yellow","yellow"]])
    assert.throws(()=>project(underTest,tokens));
});
test("rejects unapproved payloads, stale records and changed evidence without writing",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"cc-photo-observations-"));
  try{
    const current=structuredClone(underTest);
    const photoPath="/"+current.photos[0].key;
    const diskPhoto=path.join(root,photoPath.slice(1)), diskRecord=path.join(root,"archive",slug,"info.json");
    for(const f of [diskPhoto,diskRecord])fs.mkdirSync(path.dirname(f),{recursive:true});
    const bytes=JSON.stringify(current), photo="test-photo-bytes";
    fs.writeFileSync(diskPhoto,photo);fs.writeFileSync(diskRecord,bytes);
    const asset={path:photoPath,sha256:hash(photo)};
    fs.writeFileSync(path.join(root,"archive","public-photo-release.json"),JSON.stringify({objects:{[slug]:{record_sha256:hash(bytes),assets:[asset]}}}));
    const row={slug,baseRecordSha256:hash(bytes),asset,tokens};
    const review=rows=>({schema:"cc.archive-photo-observations/1",rows});
    assert.deepEqual(run(root,review([row])),[{slug,observations:3}]);
    assert.throws(()=>run(root,review([{...row,private_field:"unexpected"}]),{write:true}),/Unsafe/);
    assert.throws(()=>run(root,review([{...row,baseRecordSha256:"x"}]),{write:true}),/Base record changed/);
    fs.writeFileSync(diskPhoto,"different");
    assert.throws(()=>run(root,review([row]),{write:true}),/Photo changed/);
    assert.equal(fs.readFileSync(diskRecord,"utf8"),bytes);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
