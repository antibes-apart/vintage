"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),test=require("node:test");
const {integrate}=require("../scripts/pseo/public-guide-build.cjs");
const {renderSizePilot}=require("../scripts/render-size-pilot.js");
const {renderFondueGuide}=require("../scripts/render-fondue-guide.js");
const root=path.resolve(__dirname,"..");
const sizeConfig=require("../guide-size-pilot.json");
const fondueConfig=require("../guide-fondue-pilot.json");
const template=name=>fs.readFileSync(path.join(root,"templates","guides",name),"utf8");
const sizeTemplate=template("le-creuset-size-pilot.html");
const fondueTemplate=template("fondue-pilot.html");
const legacy=new Map([
 [sizeConfig.route,renderSizePilot(root,sizeConfig,sizeTemplate)],
 [fondueConfig.route,renderFondueGuide(root,fondueConfig,fondueTemplate)]
]);
const base={sizeConfig,fondueConfig,sizeTemplate,fondueTemplate,legacy};
test("shared engine outputs exactly the two approved guides and preserves every byte",()=>{
 const emitted=integrate(root,base);
 assert.equal(emitted.size,2);
 for(const [route,html] of emitted){
   assert.equal(html,legacy.get(route));
   assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
   assert.doesNotMatch(html,/<meta\b[^>]*\bnoindex\b/i);
 }
});
test("private mode adds only noindex, with no public markup drift",()=>{
 for(const [route,html] of integrate(root,{...base,mode:"preview"}))
   assert.equal(html.replace('  <meta name="robots" content="noindex">\n',''),legacy.get(route));
});
test("integrator rejects a new route and rejects unknown mode",()=>{
 assert.throws(()=>integrate(root,{...base,sizeConfig:{...sizeConfig,route:"en/guides/not-approved.html"}}),/outside reviewed/);
 assert.throws(()=>integrate(root,{...base,mode:"fixture"}),/Invalid integration/);
});
test("size grouping cannot promote changed measurement evidence",()=>{
 const changed=structuredClone(sizeConfig);
 changed.specimens[0].lengthText="Length approx. 500 cm handle to handle";
 assert.throws(()=>integrate(root,{...base,sizeConfig:changed}),/evidence changed/);
});
test("size grouping rejects unapproved photo bytes",()=>{
 const changed=structuredClone(sizeConfig);
 changed.specimens[0].mark.sha256="0".repeat(64);
 assert.throws(()=>integrate(root,{...base,sizeConfig:changed}),/Proof photo changed/);
});
test("existing approved page must remain unchanged, even if a candidate renderer succeeds",()=>{
 const altered=new Map(legacy);
 altered.set(fondueConfig.route,altered.get(fondueConfig.route)+"<!-- changed -->");
 assert.throws(()=>integrate(root,{...base,legacy:altered}),/differs from approved/);
});
