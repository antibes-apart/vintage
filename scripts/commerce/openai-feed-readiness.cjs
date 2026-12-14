"use strict";
// Build/CI opt-in diagnostic. Reads generated public manifest only.
// Never writes, stages, serves or sends a feed.
const fs=require("node:fs"),path=require("node:path");
const {mapDiscovery}=require("./openai-discovery-feed.cjs");
function reviewPath(file){
 const filename=path.resolve(file);
 if(path.basename(filename)!=="manifest.json")throw Error("Expected the generated public manifest.json");
 return mapDiscovery(fs.readFileSync(filename)).diagnostics;
}
if(require.main===module)console.log(JSON.stringify(reviewPath(process.argv[2]||"manifest.json"),null,2));
module.exports={reviewPath};
