/* Export the six built pages as an isolated, static review bundle.
   No publishing, counters, credentials or private Family Memory are included. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const out=process.argv[2] && path.resolve(process.argv[2]);
if(!out || out===root || out.startsWith(root+path.sep))throw Error('Choose a preview directory outside the checkout');
if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Preview directory must be empty');
const data=require('./validate.cjs').load(root);
const slugs=['vintage-cookware-dating-tools','le-creuset-dating-tool','cousances-dating-tool'];
const routes=['en','fr'].flatMap(lang=>slugs.map(slug=>'/'+lang+'/guides/'+slug+'.html'));
const assets=['css/style.css','css/dating-tools.css','js/dating-tools-engine.js','js/dating-tools-ui.js',
 'js/dating-tools-counter.js',...data.photos.map(p=>p.src.slice(1))];
const css=fs.readFileSync(path.join(root,'css/style.css'),'utf8');
for(const m of css.matchAll(/url\(['"]?\.\.\/(fonts\/[a-zA-Z0-9._-]+)['"]?\)/g))assets.push(m[1]);
function write(rel,bytes){const dest=path.join(out,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);}
for(const rel of new Set(assets)){
 if(!/^(?:css|js|fonts|items|img)\/[a-zA-Z0-9/._-]+$/.test(rel)||rel.includes('..'))throw Error('Invalid asset');
 write(rel,fs.readFileSync(path.join(root,rel)));
}
for(const route of routes){
 let html=fs.readFileSync(path.join(root,route),'utf8');
 if(/data-dating-counter=|data-counter-endpoint="\/api\//.test(html))throw Error('Disable counters for preview');
 // Keep the six review routes local; other navigation goes to the public site.
 html=html.replace(/(<a\b[^>]*\bhref=")(\/[^"]*)/g,(all,prefix,url)=>{
  const pathname=url.split(/[?#]/)[0];
  return routes.includes(pathname)?all:prefix+'https://cookandcollect.eu'+url;
 });
 // The review bundle must not be indexed if someone hosts it accidentally.
 html=html.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
 write(route.slice(1),html);
}
write('index.html','<!doctype html><meta name="robots" content="noindex,nofollow"><title>Dating Tools review</title>'+
 '<h1>Dating Tools review</h1><p><a href="/en/guides/vintage-cookware-dating-tools.html">English</a> · '+
 '<a href="/fr/guides/vintage-cookware-dating-tools.html">Français</a></p>');
write('README.txt','Local review only. From this directory run:\n  python3 -m http.server 8080\n'+
 'Then open http://localhost:8080/ . No production deployment or counters are enabled.\n');
console.log('Dating Tools review bundle: '+routes.length+' pages');
