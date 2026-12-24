"use strict";
const fs=require("node:fs"),path=require("node:path"),hash=require("node:crypto");
const {build,defaults}=require("./engine.cjs");
const reviewed=require("./reviewed-comparisons.cjs").loadReviewedComparisons().frSizes;
const SITE="https://cookandcollect.eu", KIND="opening-rim-span";
const SAFE=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ITEM=/^[a-z0-9]+(?:-[a-z0-9]+)*-?$/;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const intent=c=>"size:"+c.makerId+":"+c.mark;
const route=(c,mark=c.mark)=>"/fr/guides/cocotte-"+c.makerId+"-"+mark+"-dimensions.html";
const headline=c=>"Cocotte "+c.makerLabel+" "+c.mark;
const source=(root,rel)=>{
 const f=path.join(root,rel);if(fs.realpathSync(f)!==f||!fs.statSync(f).isFile())throw Error("Invalid evidence file");
 return fs.readFileSync(f);
};
function photo(root,row,[file,sha]){
 if(!/^[1-9][0-9]?\.jpg$/.test(file)||!(/^[a-f0-9]{64}$/.test(sha)))throw Error("Invalid photo reference");
 const rel="items/"+row.id+"/"+file;
 if(hash.createHash("sha256").update(source(root,rel)).digest("hex")!==sha)
   throw Error("Reviewed photograph changed: "+rel);
 return rel;
}
function prepare(root, cohorts=reviewed){
 root=fs.realpathSync(root);
 const owners=[...defaults.owners], specimens=[], signals={}, sizeProfiles=[], makers=new Set(), byIntent=new Map();
 for(const c of cohorts){
   if(!SAFE.test(c.makerId)||!c.makerLabel?.trim()||c.locale!=="fr"||!/^[1-9]\d{0,2}$/.test(c.mark)||
       !/^\.\.\/shop\/[a-z0-9-]+\.html$/.test(c.shopPath)||typeof c.evidenceSignal!=="string"||!c.evidenceSignal.trim())
      throw Error("Unreviewed size profile");
   if(byIntent.has(intent(c)))throw Error("Duplicate approved size route");
   byIntent.set(intent(c),c);
   if(!makers.has(c.makerId)){
     sizeProfiles.push({makerId:c.makerId,locale:c.locale,markets:c.markets,comparisonKind:KIND,
      sourceNamespace:"vintage:items",surfaces:["base","lid"],pathForMark:mark=>route(c,mark)});
     makers.add(c.makerId);
   }
   signals[intent(c)]={distinctIntent:true,sourceRef:c.evidenceSignal};
   for(const row of c.specimens){
     if(!ITEM.test(row.id)||!row.label?.trim())throw Error("Invalid guide specimen");
     const info=JSON.parse(source(root,"items/"+row.id+"/info.json"));
     if(info.issueNumber!==row.issue)throw Error("Reviewed specimen identity changed");
     const markPhoto=photo(root,row,row.markPhoto),tapePhoto=photo(root,row,row.tapePhoto);
     if(markPhoto===tapePhoto)throw Error("Repeated photograph");
     specimens.push({id:"vintage:items:"+row.id,makerId:c.makerId,label:row.label,slug:row.id,
       marks:[{text:c.mark,surface:row.surface,sourceRef:markPhoto}],
       measurements:[{kind:KIND,unit:"cm",approximate:true,range:row.range,sourceRef:tapePhoto}]});
   }
 }
 const ordered=new Map();
 const result=build({version:"CC-PSEO/1",mode:"private-preview-input",specimens},{...defaults,owners,signals,sizeProfiles,
   renderers:{size(ctx){ordered.set(ctx.page.intentId,ctx);return "";}}});
 if(result.manifest.mode!=="preview"||result.manifest.fixture||result.manifest.productionWrites.length||
    result.manifest.routes.length!==byIntent.size||result.manifest.rejected.length)throw Error("Approved size-guide evidence rejected");
 return result.manifest.routes.map(r=>{
   const c=byIntent.get(r.intentId), ctx=ordered.get(r.intentId);
   if(!c||!ctx||r.route!==route(c)||r.locale!=="fr"||r.family!=="size")throw Error("Unexpected size-guide route");
   return {comparison:comparisonNote(root,c),route:r.route.slice(1),title:headline(c),c,ctx};
 });
}
function comparisonNote(root,c){
 if(c.makerId!=='cousances'||c.mark!=='24')return '';
 const note='<p>Le 24 est un marquage. Pour connaître la largeur de chaque cocotte en fonte Cousances, lisez le mètre au bord de la cuve sur les photos ci-dessous. Pour comparer une pièce marquée 22 ou 32, demandez la même vue avec un mètre, sans déduire le diamètre du numéro.</p>';
 const slug='grey-round-cousances-cocotte-with-ribbed-base-and-24-lid';
 const file=path.join(root,'archive',slug,'info.json');
 if(!fs.existsSync(file)||hash.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!=='8441807abf787cd24927e7e7cfbc3a5bd1a12358c0ef2b876303147a5bc5d83e')return note;
 return note+'<p>Sur la <a href="../archive/'+slug+'.html">cocotte grise des archives, hors vente</a>, le 24 figure à la fois sous la cuve et sous le couvercle. Ce double marquage ne prouve pas que les deux pièces étaient associées à l’origine.</p>';
}

function render(row,template,{nav,footer,preview=false,nextReference=''}){
 const {c,ctx}=row;
 const title=headline(c)+" : où lire le marquage et quoi mesurer ?";
 const description="Repérez le nombre et comparez la largeur de l’ouverture de cocottes "+c.makerLabel+" marquées "+c.mark+", photographiées avec un mètre.";
 const figure=(rel,alt)=>'<figure><a href="../../'+esc(rel)+'"><img width="1200" height="1600" src="../../'+
   esc(rel)+'" alt="'+esc(alt)+'" decoding="async"></a><figcaption>'+esc(alt)+'</figcaption></figure>';
 const cards=ctx.specimens.map(s=>{
   const k=s.marks[0],m=s.measurements[0],where={base:"sous la cuve",lid:"sous le couvercle"}[k.surface];
   return '<article><h3>'+esc(s.label)+'</h3><p>« '+esc(c.makerLabel.toUpperCase()+" "+k.text)+' » '+esc(where)+
    '. Mètre en travers du bord : environ '+esc(m.range[0])+' à '+esc(m.range[1])+
    ' cm, d’après la photo.</p><div class="evidence">'+figure(k.sourceRef,"Marquage "+where)+
    figure(m.sourceRef,"Mètre en travers de l’ouverture")+'</div><p><a href="../collection/'+esc(s.slug)+
    '.html">Voir la fiche de la pièce photographiée</a></p></article>';
 }).join("\n");
 const tokens={comparison:row.comparison,title,description,shortTitle:row.title,canonical:SITE+"/"+row.route,shop:c.shopPath,maker:c.makerLabel,
   nav,footer,cards,nextReference,eyebrow:preview?"Aperçu privé · non publié":"Guide d’identification",
   robots:preview?'<meta name="robots" content="noindex,nofollow">\n':""};
 return template.replace(/\{\{([A-Za-z]+)\}\}/g,(_,k)=>{
    if(!Object.hasOwn(tokens,k))throw Error("Unknown size-guide template token");
    return ["comparison","nav","footer","cards","robots","nextReference"].includes(k)?tokens[k]:esc(tokens[k]);
 });
}
function mode(){
 const m=process.env.CC_PSEO_FR_SIZE_MODE??"release";
 if(!["release","preview","off"].includes(m))throw Error("Invalid French size-guide build mode");
 return m;
}
function routesForSitemap(root){
 return mode()==="release"?prepare(root).map(row=>row.route):[];
}
module.exports={prepare,render,mode,routesForSitemap};
