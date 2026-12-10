"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs");
const root=path.join(__dirname,"../scripts/pseo/archive-release"),{compile,combine,graph,cohortChanges}=require(path.join(root,"reviewed-cohorts.cjs"));
const {refresh}=require(path.join(root,"refresh-reviewed.cjs")),{decide}=require(path.join(root,"eligibility.cjs"));
const {resolver}=require(path.join(root,"commerce.cjs"));
const {reevaluate}=require(path.join(root,"opportunity-loop.cjs"));
const b=require(path.join(root,"cohorts/batch-08.json"));
const h=()=>structuredClone(require(path.join(root,"history/evidence.json")));
const recipes=require(path.join(root,"history/recipes.json"));
const known=new Set(require(path.join(root,"history/known-keys.json")));
const {generate}=require(path.join(root,"history/load.cjs"));
const published=x=>compile([x]).filter(r=>decide(r).eligible);
const data=routes=>Object.fromEntries(routes.map(r=>[r.route,JSON.stringify(r)]));
test("actual reviewed 6420 source admits the component guide without reconfiguring its route; repeat is byte-identical",()=>{
 const before={...b,observations:[]};
 const built=refresh(before,b.observations);
 assert.deepEqual(built.next,b);
 assert.deepEqual(built.impact.eligible.created,["/fr/guides/pieces-service-fondue-le-creuset-vintage.html"]);
 assert.deepEqual(built.impact.content.updated,built.impact.eligible.created);
 assert.equal(built.impact.content.unchanged.length,4);
 const replay=refresh(built.next,b.observations);
 assert.deepEqual(replay.next,built.next);
 assert.equal(replay.impact.nextDigest,replay.impact.previousDigest);
 assert.equal(replay.impact.eligible.created.length,0);
});
test("updating the same reviewed evidence enriches one eligible page; revocation blocks it",()=>{
 const current=published(b),modified=structuredClone(b);
 modified.observations[0].body+=" La fiche reste un exemple documenté de coffret.";
 const a=cohortChanges(current,published(modified));
 assert.equal(a.updated.length,1);assert.equal(a.unchanged.length,4);
 modified.observations[0].reviewed=false;
 assert.deepEqual(cohortChanges(current,published(modified)).removed,a.updated);
 assert.throws(()=>refresh(b,[{...b.observations[0],entityKey:"replacement-identity"}]),/cannot change/);
});
test("typed decision group rejects duplication and graph only connects same locale",()=>{
 const all=compile([b]);const r=all.find(x=>x.mode==="new");
 const bDup={...b,records:[...b.records,{...r,intentId:"duplicate-candidate",route:"/fr/guides/duplicate.html"}]};
 assert.throws(()=>compile([bDup]),/Duplicate reviewed decision/);
 assert.throws(()=>combine(all,[r]),/Duplicate canonical/);
 const peer={...r,route:"/fr/guides/related.html"}, different={...r,locale:"de",route:"/de/guides/related.html"};
 assert.deepEqual(graph([r,peer,different])[r.route].map(x=>x.route),[peer.route]);
});
test("statements with removed or wrong historical provenance cannot enter a release",()=>{
 assert.equal(generate(h(),recipes,known).length,3);
 const b=h();b.claims[0].reviewed=false;
 assert.throws(()=>generate(b,recipes,known),/unreviewed or missing/);
 const b2=h();b2.claims[0].scope="specimen-only";
 assert.throws(()=>generate(b2,recipes,known),/invalid claim provenance/);
 const b3=h();b3.sources[0].image="https://invalid.org/untested.jpg";
 assert.throws(()=>generate(b3,recipes,known),/unsafe source/);
});
test("the public inventory cannot invent live reservations or promote archive records to sale",()=>{
 const stock=resolver({items:[{id:"pot-sold",sold:true},{id:"pot-unknown",sold:false,directSale:true},{id:"pot-no-sale",sold:false,directSale:false}],selection:[{id:"pot-reserved",status:"Reserved"}]});
 assert.equal(stock("/fr/collection/pot-sold.html"),"sold");
 assert.equal(stock("/en/collection/pot-unknown.html"),"unconfirmed");
 assert.equal(stock("/fr/collection/pot-no-sale.html"),"not-for-sale");
 assert.equal(stock("/fr/collection/pot-reserved.html"),"reserved");
 assert.equal(stock("/fr/archive/pot-unknown.html"),"archive");
});
test("missing metrics and irrelevant queries never qualify a held key by themselves",()=>{
 const key="maker-type/test/cocotte",m={rows:[{key,family:"maker-type",support:{lots:2},route:{owners:[]},demand_status:"not_measured"}]};
 const r=reevaluate(m,[],[{url:"https://cookandcollect.eu/fr/guides/not-live.html",status:"unreleased",metrics:null}],[{source:"gsc",candidate_key:key,impressions:100,clicks:0}]).rows[0];
 assert.equal(r.state,"evidence-enrichment");assert.equal(r.metrics,null);assert.equal(r.queryEvidence[0].impressions,100);
});
