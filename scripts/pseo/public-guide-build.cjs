"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { build, defaults } = require("./engine.cjs");
const { familyRenderer } = require("./site-render.cjs");
const { fondueJobs, fondueRenderer } = require("./fondue-family.cjs");
const photoPins = require("./fondue-photo-pins.json");

const SIZE = "en/guides/vintage-le-creuset-25-dimensions.html";
const FONDUE = "en/guides/vintage-le-creuset-fondue-sets.html";
const FONDUE_INTENT = "compare:le-creuset:fondue";
const ROUTES = new Map([["/"+SIZE, "size"], ["/"+FONDUE, "fondue"]]);
const SITE = "https://cookandcollect.eu";
const MARK = /^(?:[1-9]\d{0,2})$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE = /^(?:cover|[0-9]{2})\.jpg$/;
const ROBOTS = '<meta name="robots" content="noindex">';
const START = "<!-- CC-PSEO-CARDS-BEGIN -->";
const END = "<!-- CC-PSEO-CARDS-END -->";
const SHELL = ROBOTS + START + "{{cards}}" + END;
const SOURCE = "reviewed-site-guide-input/v1";
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function readInfo(root, dir, id) {
  if (!ID.test(id)) throw Error("Invalid guide specimen ID");
  const file = path.join(root,dir,id,"info.json");
  if (fs.realpathSync(file)!==file || !fs.statSync(file).isFile()) throw Error("Invalid guide specimen file");
  return JSON.parse(fs.readFileSync(file,"utf8"));
}
function normalize(root, size, fondue) {
  if (size.route !== SIZE || fondue.route !== FONDUE) throw Error("Route outside reviewed release");
  const sources={};
  const specimens=size.specimens.map(row=>{
    const i=readInfo(root,"selection",row.id);
    const length=/^Length approx\. ([1-9]\d*(?:\.\d+)?) cm handle to handle$/.exec(row.lengthText);
    const matches=[...new Set(String(i.marks).match(/\b\d+\b/g)??[])];
    if (i.marks!==row.markText || matches.length!==1 || !MARK.test(matches[0]) ||
        i.dimensions?.split(",")[0]!==row.lengthText || !length)
      throw Error("Reviewed size evidence changed: "+row.id);
    const base="selection/"+row.id, sourceRef=base+"/info.json";
    const media=["mark","tape"].map(role=>{
      const p=row[role];
      if (!/^[0-9]{2}\.jpg$/.test(p?.file) || !p.alt?.trim()) throw Error("Missing size proof");
      return {role,sourcePath:base+"/"+p.file,expectedSha256:p.sha256,alt:p.alt};
    });
    if (media[0].sourcePath===media[1].sourcePath) throw Error("Duplicate size proof");
    return {id:"vintage:selection:"+row.id,label:row.label,makerId:"le-creuset",sourceRef,
      marks:[{text:matches[0],surface:"base",sourceRef}],
      measurements:[{kind:"length-including-handles",unit:"cm",value:Number(length[1]),approximate:true,sourceRef}],media};
  });
  const fondueEditorial=fondue.models.map(row=>{
    readInfo(root,"items",row.id);
    const base="items/"+row.id, sourceRef=base+"/info.json", visited=new Set();
    sources[sourceRef]=true;
    const media=row.sources.map(([alt,file])=>{
      if(!FILE.test(file)||visited.has(file)||!alt?.trim())throw Error("Invalid fondue reference");
      visited.add(file);
      return {alt,sourcePath:base+"/"+file};
    });
    return {specimenId:"vintage:items:"+row.id,label:row.name,observation:row.found,limitation:row.limitation,
       editorialSource:{selector:row.id,commit:SOURCE},sourceRef,media};
  });
  return {version:"CC-PSEO/1", mode:"private-preview-input",commit:SOURCE,specimens,sources,fondueEditorial};
}
function once(doc, marker, value) {
  if (doc.split(marker).length!==2) throw Error("Unexpected guide template boundary: "+marker);
  return doc.replace(marker,()=>value);
}
function pickCards(raw) {
  if (!raw.startsWith(ROBOTS+START)||!raw.endsWith(END)||
      raw.split(START).length!==2||raw.split(END).length!==2) throw Error("Unexpected guide card output");
  return raw.slice(ROBOTS.length+START.length,-END.length)
    .replace(/href="https:\/\/cookandcollect\.eu\/en\/collection\/([a-z0-9-]+\.html)"/g,'href="../collection/$1"')
    .replace(/href="https:\/\/cookandcollect\.eu\/items\/([a-z0-9-]+\/(?:[0-9]{2}|cover)\.jpg)"/g,'href="../../items/$1"');
}
// Temporary rollout guard: exact native renderer parity before replacing either page.
// Preview always adds noindex; the normal build never copies preview metadata.
function integrate(root,{sizeConfig,fondueConfig,sizeTemplate,fondueTemplate,legacy,mode="release"}) {
  if(!["preview","release"].includes(mode)) throw Error("Invalid integration mode");
  root=fs.realpathSync(root);
  const input=normalize(root,sizeConfig,fondueConfig);
  const assets={set(){}};
  const renderSize=familyRenderer({root,template:SHELL,assets});
  const order=new Map(sizeConfig.specimens.map((s,i)=>["vintage:selection:"+s.id,i]));
  const result=build(input,{...defaults,
    owners:[...defaults.owners,{intentId:FONDUE_INTENT,locale:"en",path:"/"+FONDUE}],
    extensions:[fondueJobs],
    fondueCohorts:[{intentId:FONDUE_INTENT,slug:path.basename(FONDUE,".html"),
      title:fondueConfig.title,description:fondueConfig.description,breadcrumb:fondueConfig.title,
      intro:"Compare documented examples.",displayOrder:fondueConfig.models.map(x=>"vintage:items:"+x.id),
      members:"all-reviewed"}],
    renderers:{
      size:ctx=>renderSize({...ctx,specimens:ctx.specimens.slice().sort((a,b)=>order.get(a.id)-order.get(b.id))}),
      fondue:fondueRenderer({root,template:SHELL,pilot:fondueConfig,sourceCommit:SOURCE,assets,
        sourcePhotoHashes:photoPins,nativeCards:true})
    }
  });
  const manifest=result.manifest;
  if (manifest.mode!=="preview"||manifest.fixture||manifest.productionWrites.length||manifest.rejected.length||
      manifest.routes.length!==ROUTES.size||manifest.routes.some(r=>ROUTES.get(r.route)!==r.family))
    throw Error("Generated guides do not match the reviewed release");
  const current={
    size:once(once(sizeTemplate,'  '+ROBOTS+'\n',''),'{{canonical}}',SITE+"/"+SIZE),
    fondue:once(once(fondueTemplate.replaceAll('{{title}}',()=>esc(fondueConfig.title)),
      '{{description}}',esc(fondueConfig.description)),'{{canonical}}',SITE+"/"+FONDUE)
  };
  return new Map(manifest.routes.map(row=>{
    const relative=row.route.slice(1);
    const file=result.files.find(f=>f.path===row.relativeOutput);
    const html=once(current[row.family],'{{cards}}',pickCards(file.html));
    if(/<meta\b[^>]*\bnoindex\b/i.test(html)||html!==legacy.get(relative))
      throw Error("Release output differs from approved guide: "+relative);
    return [relative,mode==="preview"?once(html,"</head>","  "+ROBOTS+"\n</head>"):html];
  }));
}
module.exports={integrate};
