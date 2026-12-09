"use strict";
const crypto=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const {decide,compilePreview}=require("./gates.cjs");
const SITE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digest=s=>crypto.createHash("sha256").update(s).digest("hex");
const sort=(a,b)=>a<b?-1:a>b?1:0;
const sizeKind="length-including-handles";
const SIZE_PATH=mark=>"/en/guides/vintage-le-creuset-"+mark+"-dimensions.html";
const defaults={mode:"catalogue",owners:[{intentId:"size:le-creuset:25",locale:"en",path:SIZE_PATH("25")}],
  occupied:[],signals:{}};

const legacySizeProfile = {makerId:"le-creuset",locale:"en",markets:["INTL"],
  comparisonKind:sizeKind,surfaces:["base"],sourceNamespace:"vintage:selection"};
function groupSize(specimens, profile=legacySizeProfile) {
  const groups=new Map();
  const ids=new Set();
  for(const s of specimens) {
    if(ids.has(s.id))throw Error("Duplicate specimen");
    ids.add(s.id);
    // Keep the adapter's verified scope; do not infer maker from title or UID.
    if(s.makerId!==profile.makerId||!s.id.startsWith(profile.sourceNamespace+":")||
      !/^[a-z0-9-]+$/.test(s.id.slice(profile.sourceNamespace.length+1)))continue;
    const marks=[...new Set(s.marks.filter(m=>profile.surfaces.includes(m.surface)&&/^[1-9][0-9]{0,2}$/.test(m.text)).map(m=>m.text))];
    const cm=s.measurements.filter(m=>m.kind===profile.comparisonKind);
    if(marks.length!==1||cm.length!==1)continue;
    const key=marks[0];
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(s);
  }
  for(const list of groups.values()) list.sort((a,b)=>sort(a.id,b.id));
  return groups;
}
const templates={
 size({page,specimens,fixture}){
   const mark=page.markKey, title="Vintage Le Creuset marked "+mark+": dimensions compared";
   const descriptor="Compare handle-to-handle lengths from photographed examples marked "+mark+". The marking does not establish capacity or lid fit.";
   const h=esc;
   const body=specimens.map(s=>{
     const m=s.measurements.find(m=>m.kind===sizeKind);
     return '<li><strong>'+h(s.label)+'</strong>: '+(m.approximate?'about ':'')+h(m.value)+' cm</li>';
   }).join("\n");
   const banner=fixture?"Synthetic test input; no real cookware facts.":"Private draft from the reviewed catalogue records. Photographs and availability are not verified in this build.";
   return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+h(title)+'</title><meta name="description" content="'+h(descriptor)+'"><style>body{font:1.04rem/1.6 system-ui,sans-serif;max-width:42rem;margin:auto;padding:1rem}li{margin:.65rem 0}aside{background:#f4f2ee;padding:.8rem}h1{line-height:1.18}</style></head><body><main><aside>'+h(banner)+'</aside><h1>'+h(title)+'</h1><p>'+h(descriptor)+'</p><h2>Length including both handles</h2><ul>'+body+'</ul><p>For a replacement lid, measure the inner rim or lid seat separately.</p>'+(fixture?'':'<p><a href="'+SITE+'/en/shop/vintage-le-creuset.html">Browse the Le Creuset collection</a> for current listings.</p>')+'</main></body></html>\n';
 }
};
function build(input, cfg=defaults) {
  if(input.version!=="CC-PSEO/1"||input.mode!=="private-preview-input")throw Error("Unexpected input contract");
  if(!["catalogue","fixture"].includes(cfg.mode))throw Error("Unexpected build mode");
  const fixture=cfg.mode==="fixture";
  const jobs=[], rejected=[];
  for(const profile of [legacySizeProfile,...(cfg.sizeProfiles??[])]) {
    for(const [mark,specimens] of [...groupSize(input.specimens,profile)].sort(([a],[b])=>sort(a,b))) {
      const locale=profile.locale, intentId="size:"+profile.makerId+":"+mark;
      const own=cfg.owners.find(r=>r.intentId===intentId&&r.locale===locale);
      const signal=cfg.signals[intentId]??null;
      const page={locale,markets:profile.markets,intentId,path:own?.path??(profile.pathForMark?.(mark)??SIZE_PATH(mark)),mode:own?"reuse":"new",
         family:"size",makerId:profile.makerId,markKey:mark,comparisonKind:profile.comparisonKind,claimIds:[],
         specimenIds:specimens.map(s=>s.id)};
      // No archival assertions or live offers consumed by this renderer.
      const result=decide({version:input.version,page,opportunity:{intentId,locale,
          distinctIntent:signal?.distinctIntent===true,signalRef:signal?.sourceRef??null},
          routeOwners:cfg.owners,specimens,offers:[]},new Set());
      jobs.push({page,result,specimens});
      if(!result.previewAccepted)rejected.push({intentId,errors:result.errors});
    }
  }
  for(const adapter of cfg.extensions??[]) {
    for(const job of adapter(input,cfg)) {
      jobs.push(job);
      if(!job.result.previewAccepted)rejected.push({intentId:job.page.intentId,errors:job.result.errors});
    }
  }
  const claimed=new Set(jobs.filter(j=>j.result.previewAccepted&&j.page.mode==="reuse").map(j=>j.page.path));
  const otherRoutes=[...cfg.occupied,...cfg.owners.filter(o=>!claimed.has(o.path)).map(o=>o.path)];
  const manifest=compilePreview(jobs,otherRoutes);
  const files=manifest.routes.map(row=>{
    const j=jobs.find(j=>j.page.path===row.route&&j.result.previewAccepted);
    const renderer=cfg.renderers?.[row.family]??templates[row.family];
    const html=renderer({page:j.page,specimens:j.specimens,fixture});
    return {path:row.relativeOutput,html,sha256:digest(html)};
  });
  return {manifest:{...manifest,fixture,rejected},files};
}
function writePreview(result) {
  const out=fs.mkdtempSync(path.join(fs.realpathSync(process.cwd()),"pseo-preview-"));
  function write(rel, body) {
    const filename=path.resolve(out,rel);
    if(!filename.startsWith(out+path.sep))throw Error("Output escaped isolated directory");
    const parent=path.dirname(filename);
    fs.mkdirSync(parent,{recursive:true});
    const actual=fs.realpathSync(parent);
    if(actual!==parent||!(actual===out||actual.startsWith(out+path.sep)))throw Error("Unexpected output directory");
    fs.writeFileSync(filename,body,{flag:"wx",mode:0o600});
  }
  for(const file of result.files)write(file.path,file.html);
  write("preview-manifest.json",JSON.stringify({...result.manifest,files:result.files.map(({path,sha256})=>({path,sha256}))},null,2)+"\n");
  return out;
}
module.exports={build,defaults,writePreview,groupSize};
if(require.main===module){
  // Operator passes the revision-pinned and verified normalized checkpoint.
  const input=JSON.parse(fs.readFileSync(process.argv[2]??"catalog.json","utf8"));
  const out=writePreview(build(input));
  console.log(out);
}
