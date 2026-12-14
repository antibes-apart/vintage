"use strict";
const fs=require("node:fs"),path=require("node:path"),test=require("node:test");
const assert=require("node:assert/strict");
const {releaseSharedShell}=require("../scripts/commerce/shared-placement-release.cjs");
const cohort=require("../scripts/commerce/shared-placement-rollout.json");
const root=path.join(__dirname,".."),SITE="https://cookandcollect.eu";
const routes=[...cohort.guides,...["fr","en"].flatMap(l=>[...cohort.archiveThemes,...cohort.archiveSpecimens].map(s=>`/${l}/archive/${s}.html`))];
test("real full build activates only the ten reviewed existing FR/EN routes",()=>{
 const pilot=new Set(["en","fr"].map(l=>`/${l}/guides/le-creuset-dating-guide.html`));
 for(const locale of ["fr","en"]){
  const sections=["guides","archive","shop"];
  for(const section of sections)for(const file of fs.readdirSync(path.join(root,locale,section))){
   if(!file.endsWith(".html"))continue;
   const route=`/${locale}/${section}/${file}`, html=fs.readFileSync(path.join(root,route.slice(1)),"utf8");
   assert.equal(html.includes("data-cc-cro-shared="),routes.includes(route)&&process.env.CC_CRO_SHARED_ROLLOUT!=="0",route);
   if(routes.includes(route)&&process.env.CC_CRO_SHARED_ROLLOUT!=="0"){
    assert.ok(html.includes(`rel="canonical" href="${SITE}${route}"`),route);
    assert.ok(html.includes(`data-cc-cro-owner="${route}"`),route);
    assert.equal((html.match(/data-cc-cro-mount="shared"/g)||[]).length,1,route);
    assert.doesNotMatch(html,/data-cc-cro-slot|cc-shared-placement-preview|name="robots"[^>]*noindex/,route);
    if(section==="archive"){
      assert.match(html,/archive-(?:not-for-sale|hub-banner)/,route);
      assert.doesNotMatch(html,/class="archive-available"/,route);
    }
   }
   if(pilot.has(route))assert.match(html,/data-cc-cro-pilot=/);
  }
 }
 for(const route of routes)assert.ok(fs.existsSync(path.join(root,route.slice(1))),route);
});
test("shared release shell refuses an unapproved or stale preview owner",()=>{
 const route=cohort.guides[0], page={route,kind:"editorial"}, ok=new Set([route]);
 assert.throws(()=>releaseSharedShell("",page,new Set()),/route not eligible/);
 assert.throws(()=>releaseSharedShell(`<html lang="fr"><head><link rel="canonical" href="${SITE}${route}"><meta name="cc-shared-placement-preview" content="1"></head></html>`,page,ok),/Unexpected/);
});
