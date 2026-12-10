"use strict";
const fs=require("node:fs"),path=require("node:path");
const {build}=require("./archive-extension.cjs");
const {renderFactory,css,esc}=require("./archive-render.cjs");
function read(f){return JSON.parse(fs.readFileSync(f,"utf8"));}
function compile(engine,source){
 return build(engine,source.payload,{occupied:source.occupied,render:renderFactory(source.policy,Number.isFinite(source.verifiedStockAsOf)?source.verifiedStockAsOf:0,source.local_variants)});
}
function write(engine,source){
 const result=compile(engine,source);
 const dir=require(path.resolve(engine)).writePreview(result);
 const items=result.manifest.archiveRoutes.map(r=>`<li><a href="pages${esc(r.route)}">${esc(r.metadata.title)}</a> · ${r.mode==="reuse"?"module sur page existante":"nouvelle page candidate"}</li>`).join("");
 fs.writeFileSync(path.join(dir,"index.html"),`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Cook &amp; Collect — Aperçus</title><style>${css}</style></head><body><main><p class="eyebrow">Aperçu privé</p><h1>Cook &amp; Collect : références et identification</h1><p>Prototype non publié. Les images et fiches liées sont celles qui figurent déjà sur le site. Aucune nouvelle URL n’est publiée.</p><ol>${items}</ol></main></body></html>\n`,{flag:"wx",mode:0o600});
 return {dir,manifest:result.manifest};
}
if(require.main===module){
 const [engine,source,assets]=process.argv.slice(2);
 if(!engine||!source)throw Error("Usage: node run-private-preview.cjs ENGINE.js PREVIEW-INPUT.json");
 const input=read(source);if(Object.keys(input.local_variants||{}).length&&!assets)throw Error("Local private asset directory required");
 const r=write(engine,input);if(assets)fs.cpSync(assets,path.join(r.dir,"assets"),{recursive:true,errorOnExist:true});console.log(JSON.stringify({dir:r.dir,routes:r.manifest.archiveRoutes.map(a=>[a.mode,a.route]),productionWrites:r.manifest.productionWrites}));
}
module.exports={compile,write};
