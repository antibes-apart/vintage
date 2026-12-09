"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {build,defaults}=require("./engine.cjs");
const SITE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
const proofPath=/^selection\/[a-z0-9]+(?:-[a-z0-9]+)*\/[0-9]{2}\.jpg$/;

function familyRenderer({root, template, assets}) {
  const actualRoot=fs.realpathSync(root);
  return ({page,specimens,fixture})=>{
    if(page.locale!=="en"||!/^[1-9][0-9]{0,2}$/.test(page.markKey))throw Error("Unsupported template key");
    const count=specimens.length, countWord=({2:"two",3:"three",4:"four",5:"five"})[count]??String(count);
    const label="Vintage Le Creuset marked "+page.markKey, title=label+": dimensions of "+countWord+" pieces";
    const intro="Found a "+page.markKey+" on the base? These "+countWord+" Le Creuset pieces carry that mark, but their listed lengths with handles are not the same. "+(fixture?"The entries below are synthetic.":"Compare the photos and measure the piece itself before buying.");
    const description=fixture?"Synthetic test data for the private renderer.":"Compare the approximate lengths of "+countWord+" photographed vintage Le Creuset pieces marked "+page.markKey+", and see what to measure before you buy.";
    function photo(p, base, role) {
      if(!p||p.role!==role||!proofPath.test(p.sourcePath)||path.posix.dirname(p.sourcePath)!==base||
        !/^[a-f0-9]{64}$/.test(p.expectedSha256)||!p.alt)throw Error("Unapproved media reference");
      // Preview inherits only owned photo paths exactly pinned by the reviewed live pilot.
      const source=path.join(actualRoot,p.sourcePath);
      if(fs.realpathSync(source)!==source||!fs.statSync(source).isFile())throw Error("Unexpected proof file");
      const bytes=fs.readFileSync(source);
      if(sha(bytes)!==p.expectedSha256)throw Error("Proof photo changed");
      assets.set(p.sourcePath,bytes);
      const href="../../"+p.sourcePath;
      return '<figure><a href="'+href+'"><img src="'+href+'" alt="'+esc(p.alt)+'" decoding="async"></a><figcaption>'+
        (role==="mark"?"Base mark":"Tape position")+'</figcaption></figure>';
    }
    const cards=specimens.map(s=>{
      const m=s.measurements.find(m=>m.kind==="length-including-handles");
      if(!m)throw Error("Missing typed measurement");
      let media="", link="";
      if(!fixture) {
        const id=s.id.replace(/^vintage:selection:/,"");
        const base="selection/"+id;
        if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||s.media?.length!==2)throw Error("Missing two reviewed proofs");
        media='<div class="size-photos">'+photo(s.media.find(x=>x.role==="mark"),base,"mark")+
          photo(s.media.find(x=>x.role==="tape"),base,"tape")+'</div>';
        link='<a href="'+SITE+'/en/collection/'+id+'.html">View this '+esc(s.label)+'</a>';
      }
      return '<article><h2>'+esc(s.label)+'</h2><p class="size-value">'+(m.approximate?'About ':'')+
        esc(m.value)+' cm</p><p>Listed total length, including handles.</p>'+media+link+'</article>';
    });
    let shell=template;
    if(fixture){
      shell=shell.replace(/ *<link rel="canonical" href="\{\{canonical\}\}">\n/,"");
    }
    const nav='<header style="padding:1rem clamp(1rem,4vw,3rem)" aria-label="Private preview">'+
      '<a href="'+SITE+'/">Cook &amp; Collect</a> · '+(fixture?'Synthetic test only':'Private preview · stock not verified')+'</header>';
    const map={title:esc(title),description:esc(description),mark:esc(page.markKey),intro:esc(intro),countWord:esc(countWord),
      nav,cards:cards.join("\n"),canonical:SITE+page.path};
    let html=shell.replace(/\{\{([A-Za-z]+)\}\}/g,(_,k)=>{
      if(!Object.hasOwn(map,k))throw Error("Unknown template token");
      return map[k];
    });
    html=html.replace(/href="(\.\.\/index\.html|\.\/|le-creuset-dating-guide\.html|\.\.\/shop\/vintage-le-creuset\.html|\.\.\/legal-notice\.html|\.\.\/privacy\.html)"/g,(_,url)=>
      'href="'+new URL(url,SITE+page.path).href+'"');
    if(!html.includes('<meta name="robots" content="noindex">'))throw Error("Preview indexing forbidden");
    return html;
  };
}
function buildSite(input, template, root, cfg=defaults){
 const assets=new Map();
 const result=build(input,{...cfg,renderers:{size:familyRenderer({root,template,assets})}});
 return {...result,assets};
}
module.exports={buildSite,familyRenderer};
