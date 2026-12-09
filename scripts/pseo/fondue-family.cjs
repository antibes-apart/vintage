"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const SITE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bind=(row,id)=>row.specimenId===id;
const ref=/^vintage:items:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const str=v=>typeof v==="string"&&v.trim().length>0;
const sort=(a,b)=>a<b?-1:a>b?1:0;
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");

function fondueJobs(input,cfg) {
  const fixtures=cfg.mode==="fixture";
  const corpus=input.fondueEditorial??[];
  if(new Set(corpus.map(r=>r.specimenId)).size!==corpus.length)throw Error("Duplicate comparison specimen");
  return (cfg.fondueCohorts??[]).map(c=>{
    const route="/en/guides/"+c.slug+".html", id=c.intentId;
    const owner=cfg.owners.filter(o=>o.intentId===id&&o.locale==="en");
    const errors=[];
    if(!slug.test(c.slug)||!str(id)||!str(c.title)||!str(c.description)||!str(c.breadcrumb)||!str(c.intro))errors.push("INVALID_COHORT");
    if(owner.length>1||(owner.length===1&&owner[0].path!==route))errors.push("FONDUE_OWNERSHIP");
    if(!owner.length && !(c.distinctIntent===true&&str(c.signalRef)))errors.push("NEW_ROUTE_NOT_JUSTIFIED");
    const ids=c.members==="all-reviewed"?corpus.map(r=>r.specimenId):c.members;
    if(!Array.isArray(ids)||new Set(ids).size!==ids.length)throw Error("Invalid cohort member list");
    const sortRank=new Map((c.displayOrder??[]).map((id,i)=>[id,i]));
    const rows=ids.map(id=>corpus.find(row=>bind(row,id))).filter(Boolean).sort((a,b)=>
       (sortRank.get(a.specimenId)??999)-(sortRank.get(b.specimenId)??999)||sort(a.specimenId,b.specimenId));
    if(rows.length!==ids.length||rows.length<2)errors.push("INSUFFICIENT_COMPARISON");
    for(const r of rows) {
      if(!ref.test(r.specimenId)||!str(r.label)||!str(r.observation)||!str(r.limitation))errors.push("SOURCE_OR_LIMIT_MISSING");
      if(!fixtures&&(!Object.hasOwn(input.sources,r.sourceRef)||r.editorialSource?.commit!==input.commit||
         !Array.isArray(r.media)||r.media.length<2))errors.push("UNVERIFIED_FONDUE_EVIDENCE");
    }
    const page={path:route,mode:owner.length?"reuse":"new",intentId:id,locale:"en",family:"fondue",
      title:c.title,description:c.description,breadcrumb:c.breadcrumb,intro:c.intro};
    return {page,result:{previewAccepted:errors.length===0,errors:[...new Set(errors)],releaseAllowed:false,
      sitemapWriteAllowed:false},specimens:rows};
  });
}
function fondueRenderer({root,template,pilot,sourceCommit,assets,sourcePhotoHashes,nativeCards=false}) {
  const actualRoot=fs.realpathSync(root);
  return ({page,specimens,fixture})=>{
    const photos=(s,old,id)=>{
      if(s.media.length!==old.sources.length)throw Error("Photo references changed");
      const refs=s.media.map((p,i)=>{
        const [label,file]=old.sources[i], refPath="items/"+id+"/"+file;
        if(!/^(?:cover|[0-9]{2})\.jpg$/.test(file)||p.sourcePath!==refPath||p.alt!==label)throw Error("Unreviewed reference");
        const abs=path.join(actualRoot,refPath);
        if(fs.realpathSync(abs)!==abs||!fs.statSync(abs).isFile())throw Error("Invalid proof file");
        const bytes=fs.readFileSync(abs), hash=sha(bytes);
        if(hash!==sourcePhotoHashes[refPath])throw Error("Photo bytes changed in preview");
        // Main specimen photos stay in this private preview. Documentary image 19 of 6420 is link-only.
        if(i===0)assets.set(refPath,bytes);
        return {href:SITE+"/"+refPath,display:"../../"+refPath,label};
      });
      return refs;
    };
    const cards=specimens.map((s, index)=>{
      const id=s.specimenId.slice("vintage:items:".length);
      let visual="", sources="", listing="";
      if(!fixture){
        const old=pilot.models.find(p=>p.id===id);
        if(!old||s.editorialSource?.selector!==id||s.editorialSource?.commit!==sourceCommit||
          [s.label,s.observation,s.limitation].some((v,i)=>v!==[old.name,old.found,old.limitation][i]))throw Error("Unreviewed editorial change");
        const mm=photos(s,old,id);
        if (nativeCards) return `      <section>
        <h2>${esc(s.label)}</h2>
        <figure>
          <img src="${mm[0].display}" width="1200" height="1600" alt="${esc(old.alt)}"${index ? ' loading="lazy"' : ''}>
          <figcaption>${esc(old.caption)}</figcaption>
        </figure>
        <p>${esc(s.observation)}</p>
        <p class="guide-note"><strong>Limit:</strong> ${esc(s.limitation)}</p>
        <ul>${mm.map(m=>'<li><a href="'+m.href+'">'+esc(m.label)+'</a></li>').join("")}</ul>
        <p><a href="${SITE}/en/collection/${id}.html">View this photographed set</a></p>
      </section>`;
        visual='<figure><img src="'+mm[0].display+'" width="1200" height="1600" alt="'+esc(old.alt)+'"><figcaption>'+esc(old.caption)+'</figcaption></figure>';
        sources='<ul>'+mm.map(m=>'<li><a href="'+m.href+'">'+esc(m.label)+'</a></li>').join("")+'</ul>';
        listing='<p><a href="'+SITE+'/en/collection/'+id+'.html">View this photographed set</a></p>';
      }
      return '<section><h2>'+esc(s.label)+'</h2>'+visual+'<p>'+esc(s.observation)+'</p><p class="guide-note"><strong>Limit:</strong> '+esc(s.limitation)+'</p>'+sources+listing+'</section>';
    }).join("\n");
    let shell=template;
    if(fixture)shell=shell.replace(/ *<link rel="canonical" href="\{\{canonical\}\}">\n/,"");
    const nav='<header style="padding:1rem" aria-label="Private preview"><a href="'+SITE+'/">Cook &amp; Collect</a> · '+(fixture?"Synthetic test only":"Private preview · stock not verified")+'</header>';
    const map={title:esc(page.title),description:esc(page.description),breadcrumb:esc(page.breadcrumb),
       intro:esc(page.intro),canonical:SITE+page.path,cards,nav};
    const html=shell.replace(/\{\{([A-Za-z]+)\}\}/g,(_,k)=>{
       if(!Object.hasOwn(map,k))throw Error("Unknown token");
       return map[k];
    }).replace(/href="(\.\.\/index\.html|\.\/|\.\.\/shop\/vintage-le-creuset\.html|\.\.\/legal-notice\.html|\.\.\/privacy\.html)"/g,(_,u)=>
      'href="'+new URL(u,SITE+page.path).href+'"');
    if(!html.includes('<meta name="robots" content="noindex">'))throw Error("Indexing prohibited");
    return html;
  };
}
module.exports={fondueJobs,fondueRenderer};
