"use strict";
// Preview integration checks on captured first-party output. Not a publisher.
const fs=require('node:fs'),path=require('node:path');
const BASE="https://cookandcollect.eu";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function insert(html,{owner,title,contacts,lead},allowed){
 if(!/^\/(fr|nl|en)\/guides\/[a-z0-9-]+\.html$/.test(owner)||!allowed.has(owner))throw Error("Unverified owner route");
 const canonical=(html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)??[]);
 if(canonical.length!==1||!canonical[0].includes('href="'+BASE+owner+'"'))throw Error("Unexpected original canonical");
 if(/<meta\b[^>]*\bname=["']robots["']/i.test(html)||/id="cc-archive-owner-module"/i.test(html))throw Error("Conflicting robots or duplicate section");
 const main=html.match(/<\/main\s*>/gi)??[];if(main.length!==1)throw Error("Unexpected main structure");
 const list=contacts.filter((x,i,all)=>all.findIndex(k=>k[1]===x[1])===i);
 if(!list.length||list.some(([label,route])=>!allowed.has(route)||!/^\/(fr|nl|en)\/(?:collection|shop|archive)\/[a-z0-9-]+\.html$/.test(route)))throw Error("Unverified collection or evidence link");
 const marker='<meta name="robots" content="noindex,nofollow" data-cc-staging>';
 const insert='<section class="guide-section" id="cc-archive-owner-module" aria-labelledby="cc-archive-owner-heading"><h2 id="cc-archive-owner-heading">'+esc(title)+'</h2><p>'+esc(lead)+'</p><ul>'+list.map(([label,route])=>'<li><a href="'+BASE+esc(route)+'" hreflang="'+route.split('/')[1]+'">'+esc(label)+'</a></li>').join('')+'</ul></section>';
 return html.replace(/<\/head>/i,marker+'</head>').replace(/<\/main\s*>/i,m=>insert+m);
}
if(require.main===module){
 const [html,content,routes,output]=process.argv.slice(2);
 const staged=insert(fs.readFileSync(html,'utf8'),JSON.parse(fs.readFileSync(content,'utf8')),new Set(JSON.parse(fs.readFileSync(routes,'utf8')).occupied));
 if(!/data-cc-staging/.test(staged))throw Error("No noindex staging marker");
 fs.writeFileSync(output,staged,{flag:'wx'});
}
module.exports={insert};
