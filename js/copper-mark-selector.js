(() => {
"use strict";
const base="https://cookandcollect.eu";
const records=[
 {name:"Mauviel",medium:"stamp",role:"maker",aliases:["mauviel","mauviel made in france"],photo:"mauviel-saute/2-mark.jpeg",guide:"mauviel-vintage-copper-cookware"},
 {name:"L. Lecellier / Cuivralec",medium:"stamp",role:"maker-and-line",aliases:["l lecellier","lecellier","cuivralec","l lecellier cuivralec villedieu","l lecellier cuivralec villedieu 20"],photo:"lecellier-cuivralec/2-mark.jpeg",guide:"lecellier-cuivralec"},
 {name:"Cuivralec",medium:"label",role:"line",aliases:["cuivralec","cuivralec marque deposee"],photo:"lecellier-cuivralec/3-label.jpeg",guide:"lecellier-cuivralec"}
];
function lookup(text,medium="any"){
 if (!["any","stamp","label"].includes(medium)) return {status:"invalid_medium",matches:[]};
 if (typeof text!=="string" || text.length>120) return {status:"invalid_text",matches:[]};
 const q=text.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase()
   .replace(/[^a-z0-9]+/g," ").trim();
 if (!q) return {status:"empty",matches:[]};
 if (q==="made in france") return {status:"country_only",matches:[]};
 if (/^\d+$/.test(q)) return {status:"number_only",matches:[]};
 const matches=records.filter(r=>(medium==="any"||r.medium===medium)&&r.aliases.includes(q))
   .map(({name,medium,photo,guide})=>({name,medium,
    photo:base+"/img/guides/copper-cookware/"+photo,
    guide:base+"/en/guides/"+guide+".html"}));
 return {status:matches.length?"reference_example":"not_documented",matches};
}
const messages={"reference_example":["A photographed reference","Compare the lettering and where it appears with the photo. A matching inscription does not confirm the maker or date of your pan."],"country_only":["Country mark only","“Made in France” tells you the country indicated on the piece. It does not name a workshop or tell you when the pan was made."],"number_only":["Number only","An isolated number is not enough to name a maker, date the pan or tell you its size. Ask for a photo of the number and measure across the rim."],"not_documented":["No reference in this guide yet","Keep the text as it appears. Ask for a close-up and a wider photo showing where the mark sits. No match here does not mean the pan is fake."],"empty":["Enter the visible inscription","Try the exact letters you can read, for example “Mauviel” or “Cuivralec”."],"invalid_text":["Shorten the inscription","Enter up to 120 characters from one mark."],"invalid_medium":["Choose how the mark appears","Select stamped in metal, on a paper label, or not sure."]};
const section = document.getElementById("copper-mark-check");
if (!section) return;
const form = section.querySelector(".copper-selector-form");
const text = section.querySelector("#copper-mark-text");
const medium = section.querySelector("#copper-mark-medium");
const result = section.querySelector(".copper-selector-result");
const status = result.querySelector('[role="status"]');
const list = result.querySelector(".copper-selector-matches");

function link(label, url) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.textContent = label;
  return anchor;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const answer = lookup(text.value, medium.value);
  const [heading, description] = messages[answer.status];
  status.textContent = heading + ". " + description;
  list.replaceChildren();
  for (const match of answer.matches) {
    const item = document.createElement("li");
    const type = match.medium === "stamp" ? "Metal stamp" : "Paper label";
    // Use same-tab, same-site navigation to the documented source.
    item.append(link(match.name + " " + type.toLowerCase() + " photo", new URL(match.photo).pathname),
      document.createTextNode(" · "), link("Read about " + match.name, new URL(match.guide).pathname));
    list.append(item);
  }
  list.hidden = answer.matches.length === 0;
});
result.hidden = false;
form.hidden = false;
})();
