"use strict";
const fs = require("node:fs"), path = require("node:path"), {createHash} = require("node:crypto");
const OWNER = "archive-baking-serving-dishes";
const CATEGORY = "Baking & Serving Dishes";
const profiles = [
  {slug: "baking-dish-round-98d35c86a8", material: "Material stated in the archive: ceramic.",
   shape: "The archive describes a round shape.", fr: "Céramique", en: "Ceramic"},
  {slug: "le-creuset-baking-dish-listed-ref-18-round-orange-concentric-u-469444550a",
   material: "Material stated in the archive: cast iron.", shape: "Visible in the selected photographs: round light basin with two grips; orange underside with concentric outline.",
   fr: "Fonte", en: "Cast iron"},
];
const copy = {
  fr: ["Deux plats ronds, deux matières", "La forme ronde ne suffit pas à reconnaître la matière. Pour comparer une pièce, demandez la matière indiquée et une photo du dessous.", "Deux exemples d’archive, non disponibles à la vente."],
  en: ["Two round dishes, two materials", "A round shape does not identify the material. To compare a piece, ask what material is recorded and request an underside photo.", "Two documented archive examples, not for sale."],
};
function selectMaterialEvidence(sourceDir, themes, pinObjects, linked) {
  const owner = themes.find(x => x.id === OWNER && x.landing);
  if (!owner || !Array.isArray(owner.objects)) return [];
  const selected = [];
  for (const p of profiles) {
    const found = owner.objects.filter(o=>o.slug === p.slug);
    if (found.length !== 1 || found[0].category !== CATEGORY || found[0].shop_item || linked.has(p.slug)) return [];
    const pin = pinObjects?.[p.slug]?.record_sha256;
    if (!/^[a-f0-9]{64}$/.test(pin ?? "")) return [];
    // Only the pinned, already released specimen and its exact public observation.
    const bytes=fs.readFileSync(path.join(sourceDir,p.slug,"info.json"));
    if (createHash("sha256").update(bytes).digest("hex") !== pin) return [];
    const facts=JSON.parse(bytes).archive_findings?.map(f=>f.en) ?? [];
    const materials=facts.filter(f=>f.startsWith("Material stated in the archive:"));
    if(materials.length !== 1 || materials[0] !== p.material || !facts.includes(p.shape)) return [];
    selected.push(p);
  }
  return selected;
}
function renderMaterialEvidence(id, results, locale, escape) {
  if (id !== OWNER || results?.length !== profiles.length || !Object.hasOwn(copy,locale)) return "";
  const [title, body, note] = copy[locale];
  return '<section id="cc-material-evidence" aria-labelledby="cc-material-title"><h3 id="cc-material-title">'+escape(title)+
    '</h3><p>'+escape(body)+'</p><ul>'+results.map(r=>'<li><a href="'+escape(r.slug)+'.html">'+escape(r[locale])+
    '</a></li>').join("")+'</ul><p>'+escape(note)+'</p></section>';
}
module.exports = {selectMaterialEvidence,renderMaterialEvidence};
