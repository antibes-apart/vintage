"use strict";

const fs=require("node:fs");
const path=require("node:path");
const {spawnSync}=require("node:child_process");
const {compactCatalogue}=require("../commerce/dating-guide-ads-release.cjs");

const root=path.resolve(__dirname,"../..");
// Workflows use a fresh checkout. Refuse stale artifacts rather than silently
// reading snapshots from an earlier build or publishing any generated files.
for (const name of ["manifest.json","internal-ads-catalogue.json"]) {
  if (fs.existsSync(path.join(root,name))) throw new Error("Expected clean catalogue build inputs");
}
const build=spawnSync(process.execPath,["build.js"],{cwd:root,stdio:"inherit"});
if (build.error || build.status!==0) throw new Error("Site app catalogue generation failed");
const manifest=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
if (!Array.isArray(manifest.items) || !Array.isArray(manifest.selection)) throw new Error("Invalid generated shop manifest");
const result=compactCatalogue(manifest);
if (!Array.isArray(result.items) || !Array.isArray(result.selection) || result.selection.length) {
  throw new Error("Invalid regular catalogue evidence projection");
}
fs.writeFileSync(path.join(root,"internal-ads-catalogue.json"),JSON.stringify(result),{flag:"wx"});
console.log("PASS: built regular catalogue evidence from checkout; no provider credentials.");
