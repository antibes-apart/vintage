"use strict";
// Preview / release preparation only. Reads reviewed, public-photo observations and
// projects them into the existing archive record. Does not read the private archive.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const cryptoHash = input => createHash("sha256").update(input).digest("hex");
const formatRecord = record => JSON.stringify(record,null,2)+"\n";
const {validateObject} = require("../../../build-archive.js");
const fact = (group,en,fr) => Object.freeze({group,en,fr});
const facts = Object.freeze({
  "pale-yellow": fact("bodyColour","The exterior looks pale yellow in this photograph.","L’extérieur paraît jaune pâle sur cette photo."),
  "matte-black": fact("bodyColour","The exterior looks matte black in this photograph.","L’extérieur paraît noir mat sur cette photo."),
  "gloss-brown": fact("bodyColour","The exterior looks glossy brown in this photograph.","L’extérieur paraît brun brillant sur cette photo."),
  "yellow": fact("bodyColour","The exterior looks yellow in this photograph.","L’extérieur paraît jaune sur cette photo."),
  "turquoise": fact("bodyColour","The exterior looks turquoise blue in this photograph.","L’extérieur paraît bleu turquoise sur cette photo."),
  "bright-red": fact("bodyColour","The exterior looks bright red in this photograph.","L’extérieur paraît rouge vif sur cette photo."),
  "golden-yellow": fact("bodyColour","The exterior looks golden yellow in this photograph.","L’extérieur paraît jaune doré sur cette photo."),
  "pale-green": fact("bodyColour","The exterior looks pale green in this photograph.","L’extérieur paraît vert pâle sur cette photo."),
  "orange": fact("bodyColour","The exterior looks orange in this photograph.","L’extérieur paraît orange sur cette photo."),
  "pink": fact("bodyColour","The exterior looks pink in this photograph.","L’extérieur paraît rose sur cette photo."),
  "ochre": fact("bodyColour","The exterior looks ochre in this photograph.","L’extérieur paraît ocre sur cette photo."),
  "copper-toned-lid": fact("lidColour","The lid is copper-coloured in the photo; colour alone does not establish its material.","Le couvercle paraît cuivré sur la photo ; sa couleur ne permet pas d’en identifier le matériau."),
  "gradient-finish": fact("finish","The pink exterior is darker near the lid and paler towards the bottom.","Le rose de l’extérieur est plus foncé près du couvercle et plus clair vers le bas."),
  "angular-body": fact("bodyForm","The body has sloping, angular sides rather than a smoothly rounded profile.","Le corps a des parois inclinées et anguleuses plutôt qu’un profil arrondi."),
  "concentric-lid": fact("lidProfile","The raised rings on the lid share the same centre.","Le couvercle présente des anneaux concentriques en relief."),
  "smooth-domed-lid": fact("lidProfile","The lid is domed with a smooth top surface.","Le couvercle est bombé et sa surface supérieure est lisse."),
  "flush-lid": fact("lidProfile","The lid sits low inside the outline of the body.","Le couvercle bas s’inscrit dans le contour du corps."),
  "moulded-lid-grip": fact("lidProfile","The top of the lid rises into a central grip housing.","Le dessus du couvercle remonte pour former le logement de la prise centrale."),
  "open-side-grips": fact("bodyGrip","The two side handles have open centres.","Les deux anses latérales sont ajourées."),
  "shaped-side-grips": fact("bodyGrip","The side handles have a shaped outer edge rather than a round loop.","Le bord extérieur des anses est découpé plutôt qu’en forme de boucle ronde."),
  "pale-side-grips": fact("bodyGrip","The pale side handles contrast with the darker lid.","Les anses latérales claires contrastent avec le couvercle plus foncé."),
  "dark-knob": fact("lidGrip","The lid has a dark knob.","Le couvercle est surmonté d’un bouton sombre."),
  "dark-recessed-grip": fact("lidGrip","A dark grip sits in a central recess at the top.","Une prise sombre est logée dans un creux au centre du dessus."),
  "dark-open-grip": fact("lidGrip","The dark top grip has a visible opening.","La prise sombre du couvercle est manifestement ajourée."),
  "pale-pointed-knob": fact("lidGrip","The lid has a pale, pointed knob.","Le couvercle est surmonté d’un bouton clair et pointu.")
});
const knownLids = new Set(["lidProfile","lidGrip"]);
const groupOrder = ["bodyForm", "lidProfile", "bodyGrip", "lidGrip", "finish", "lidColour", "bodyColour"];
function exact(value,keys){
  return value && typeof value==="object"&&!Array.isArray(value)&&
    Object.keys(value).sort().join("|")===[...keys].sort().join("|");
}
function check(flag,message){if(!flag)throw Error(message);}
function project(record,tokens){
  check(Array.isArray(tokens)&&tokens.length>=2&&tokens.length<=6&&new Set(tokens).size===tokens.length,"Observations must be a distinct, bounded list");
  check(tokens.every(token=>typeof token==="string"&&Object.hasOwn(facts,token)),"Unknown observation");
  const reviewed=tokens.map(token=>facts[token]).sort((a,b)=>groupOrder.indexOf(a.group)-groupOrder.indexOf(b.group));
  check(new Set(reviewed.map(c=>c.group)).size===reviewed.length,"Conflicting observations");
  check(reviewed.some(c=>knownLids.has(c.group))&&reviewed.some(c=>["bodyGrip","bodyForm","lidProfile"].includes(c.group)),
    "Add physical comparison evidence, not colour alone");
  const copy=structuredClone(record);
  const added=[];
  for(const {en,fr} of reviewed){
    if(copy.archive_findings.some(f=>f.en===en&&f.fr===fr))continue;
    added.push({en,fr});
  }
  copy.archive_findings=[...added,...copy.archive_findings];
  return {record:validateObject(copy,record.slug),added:added.length};
}
function run(root,review,{write=false}={}){
  check(exact(review,["schema","rows"])&&review.schema==="cc.archive-photo-observations/1"&&Array.isArray(review.rows),"Invalid review");
  const manifestPath=path.join(root,"archive","public-photo-release.json");
  const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
  const {galleryAssignments}=require("./archive-graph.cjs");
  const gallery=galleryAssignments(path.join(root,"archive","relationship-graph.json"),manifest.objects);
  const changes=[],seen=new Set(),signatures=new Set();
  for(const row of review.rows){
    check(exact(row,["slug","baseRecordSha256","asset","tokens"])&&typeof row.slug==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)&&row.slug.length<=80,"Unsafe specimen identity");
    const {slug,asset}=row;
    check(!seen.has(slug)&&!gallery.has(slug),"Repeated or non-standalone record");
    seen.add(slug);
    const pin=Object.hasOwn(manifest.objects,slug)&&manifest.objects[slug];
    check(exact(asset,["path","sha256"])&&pin?.assets?.some(a=>a.path===asset.path&&a.sha256===asset.sha256)&&
      typeof asset.path==="string"&&new RegExp("^/img/archive-specimens/"+slug+"/view-[1-5]\\.webp$").test(asset.path),"Unreviewed or out-of-scope photo");
    check(cryptoHash(fs.readFileSync(path.join(root,asset.path.slice(1))))===asset.sha256,"Photo changed after review");
    const file=path.join(root,"archive",slug,"info.json"), data=fs.readFileSync(file), liveHash=cryptoHash(data);
    check(pin.record_sha256===liveHash,"Record file not pinned");
    const current=validateObject(JSON.parse(data),slug);
    check(!current.shop_item&&current.photos.some(photo=>"/"+photo.key===asset.path),"Photo is not used by this archive specimen");
    const out=project(current,row.tokens);
    const sig=[current.brand,current.category,...row.tokens.slice().sort()].join("|");
    check(!signatures.has(sig),"Repeated comparison signature");
    signatures.add(sig);
    if(out.added===0)continue;
    check(liveHash===row.baseRecordSha256,"Base record changed after review");
    const next=formatRecord(out.record);
    changes.push({slug,file,bytes:next,observations:out.added,newHash:cryptoHash(next)});
  }
  if(write&&changes.length){
    for(const c of changes){
      fs.writeFileSync(c.file,c.bytes);
      manifest.objects[c.slug].record_sha256=c.newHash;
    }
    fs.writeFileSync(manifestPath,formatRecord(manifest));
  }
  return changes.map(({slug,observations})=>({slug,observations}));
}
module.exports={run,project};
if(require.main===module){
  const [file,flag,...extra]=process.argv.slice(2);
  if(!file||extra.length||(flag!==undefined&&flag!=="--write"))throw Error("Usage: node scripts/pseo/archive-release/apply-photo-observations.cjs review.json [--write]");
  const rows=run(path.resolve(__dirname,"../../.."),JSON.parse(fs.readFileSync(file,"utf8")),{write:flag==="--write"});
  console.log(JSON.stringify({written:flag==="--write",rows},null,2));
}
