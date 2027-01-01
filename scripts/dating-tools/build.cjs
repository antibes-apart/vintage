/* Build static bilingual landing pages and connect the existing generated guide.
   Run after build.js and build-guides.js. No network or provider calls. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const data=JSON.parse(fs.readFileSync(path.join(root,'data/dating-tools/family-memory.public.v1.json'),'utf8'));
if(data.schemaVersion!==1||!data.version||!Array.isArray(data.families))throw Error('Invalid public Family Memory projection');
const site='https://cookandcollect.eu';
const photo=id=>{const p=data.photos.find(p=>p.id===id);if(!p)throw Error('Missing public photo '+id);return p.src;};
const brands=[{id:'Le Creuset',slug:'le-creuset',image:photo('lc-hero')},
 {id:'Cousances',slug:'cousances',image:photo('cousances-hero')}];
const copy={
 en:{hub:'Vintage Cookware Dating Tools',intro:'Compare your cookware with real photographs and select the details you can see. The tools suggest compatible families and approximate periods where the historical record supports them.',
 method:'Examine the body, base, lid and markings together. These estimates are not certificates; colours and individual marks can be ambiguous.',
 start:'Start identification',guide:'Read the Le Creuset dating guide',home:'Dating tools',lc:'Le Creuset Dating Tool',co:'Cousances Dating Tool',
 lcText:'Compare base types, lid designs, markings and enamel finishes.',coText:'Explore Cousances construction, André and AC markings, and historical models.',
 nojs:'The interactive questionnaire needs JavaScript. You can still read the methodology and historical guide below.',
 counter:'Completed identification sessions',back:'All dating tools',methodTitle:'How the estimate works'},
 fr:{hub:'Outils de datation des ustensiles de cuisine anciens',intro:'Comparez votre ustensile aux photographies et sélectionnez les détails visibles. Les outils proposent des familles compatibles et des périodes approximatives lorsque les sources le permettent.',
 method:'Examinez ensemble le corps, le fond, le couvercle et les marquages. Ces estimations ne sont pas des certificats ; les couleurs et les marques isolées peuvent être ambiguës.',
 start:'Commencer l’identification',guide:'Lire le guide de datation Le Creuset',home:'Outils de datation',lc:'Outil de datation Le Creuset',co:'Outil de datation Cousances',
 lcText:'Comparez les fonds, les couvercles, les marquages et les émaux.',coText:'Explorez les constructions Cousances, les marques André et AC et les modèles anciens.',
 nojs:'Le questionnaire nécessite JavaScript. La méthode et le guide historique restent accessibles ci-dessous.',
 counter:'Identifications terminées',back:'Tous les outils de datation',methodTitle:'Comment fonctionne l’estimation'}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const route=(lang,slug)=>'/'+lang+'/guides/'+slug+'.html';
const hub='vintage-cookware-dating-tools';
const tool=b=>b.slug+'-dating-tool';
const endpoint=process.env.CC_DATING_COUNTER_PATH||'';
if(endpoint&&!/^\/api\/[a-z0-9/-]+$/.test(endpoint))throw Error('Invalid same-origin counter path');
const publicData=(brand)=>({...data,families:data.families.filter(f=>f.brand===brand),colours:data.colours.filter(c=>c.familyIds.some(id=>data.families.some(f=>f.id===id&&f.brand===brand)))});
function siteNav(lang,slug){
 const t=lang==='fr'?['Collection','Notre sélection','Guides','À propos','Livraison','Vendus']:['Collection','Our Selection','Guides','About','Shipping','Sold'];
 const links=['/'+lang+'/',(lang==='en'?'/en/curatedselection':'/fr/curated-selection.html'),'/'+lang+'/guides/','/'+lang+'/about.html','/'+lang+'/shipping.html','/'+lang+'/sold.html'];
 return '<nav><div class="nav-inner"><a href="/'+lang+'/" class="logo">Cook &amp; Collect</a><ul class="nav-links">'+
  links.map((url,i)=>'<li><a href="'+url+'"'+(i===2?' class="active"':'')+'>'+esc(t[i])+'</a></li>').join('')+
  '<li class="lang-switch"><select aria-label="Language" onchange="location.href=this.value">'+
  ['en','fr'].map(l=>'<option value="'+route(l,slug)+'"'+(l===lang?' selected':'')+'>'+l.toUpperCase()+'</option>').join('')+'</select></li></ul></div></nav>';
}
function shell(lang,slug,title,description,body,interactive=false){
 const other=lang==='en'?'fr':'en',url=site+route(lang,slug);
 const structured={'@context':'https://schema.org','@type':'WebPage',name:title,description,url,inLanguage:lang,
  isPartOf:{'@type':'WebSite',name:'Cook & Collect',url:site}};
 return '<!doctype html>\n<html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<title>'+esc(title)+' | Cook &amp; Collect</title><meta name="description" content="'+esc(description)+'">'+
 '<link rel="canonical" href="'+url+'"><link rel="alternate" hreflang="'+lang+'" href="'+url+'">'+
 '<link rel="alternate" hreflang="'+other+'" href="'+site+route(other,slug)+'"><link rel="alternate" hreflang="x-default" href="'+site+route('en',slug)+'">'+
 '<link rel="stylesheet" href="/css/style.css?v=27"><link rel="stylesheet" href="/css/dating-tools.css"><script type="application/ld+json">'+JSON.stringify(structured).replace(/</g,'\\u003c')+'</script></head><body class="dt-page guide-page">'+
 siteNav(lang,slug)+
 '<main class="dt-main"><nav class="guide-breadcrumb" aria-label="Breadcrumb"><ol><li><a href="/'+lang+'/">Cook &amp; Collect</a></li><li><a href="/'+lang+'/guides/">Guides</a></li><li aria-current="page">'+esc(title)+'</li></ol></nav>'+body+'</main><footer class="dt-footer"><a href="'+route(lang,hub)+'">'+esc(copy[lang].home)+'</a></footer>'+
 (interactive?'<script defer src="/js/dating-tools-engine.js"></script><script defer src="/js/dating-tools-ui.js"></script>':'')+
 '</body></html>\n';
}
function card(lang,b){
 const t=copy[lang],name=b.slug==='le-creuset'?t.lc:t.co,desc=b.slug==='le-creuset'?t.lcText:t.coText;
 return '<article class="dt-card"><img src="'+b.image+'" alt="'+esc(name)+'" loading="lazy"><div><h2>'+esc(name)+'</h2><p>'+esc(desc)+'</p><a class="dt-button" href="'+route(lang,tool(b))+'">'+esc(t.start)+'</a></div></article>';
}
function write(file,html){const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,html);}
const urls=[];
for(const lang of ['en','fr']){
 const t=copy[lang],guide=route(lang,'le-creuset-dating-guide');
 const counter=endpoint?'<p data-dating-counter="'+esc(endpoint)+'" hidden></p><script defer src="/js/dating-tools-counter.js"></script>':'';
 let body='<h1>'+esc(t.hub)+'</h1><p>'+esc(t.intro)+'</p>'+counter+
 '<section class="dt-grid">'+brands.map(b=>card(lang,b)).join('')+'</section><section><h2>'+esc(t.methodTitle)+'</h2><p>'+esc(t.method)+'</p><a href="'+guide+'">'+esc(t.guide)+'</a></section>';
 write(lang+'/guides/'+hub+'.html',shell(lang,hub,t.hub,t.intro,body));urls.push(site+route(lang,hub));
 for(const b of brands){
  const title=b.slug==='le-creuset'?t.lc:t.co,desc=b.slug==='le-creuset'?t.lcText:t.coText;
  const embedded=JSON.stringify(publicData(b.id)).replace(/</g,'\\u003c');
  body='<p><a href="'+route(lang,hub)+'">'+esc(t.back)+'</a></p><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p>'+
   '<p>'+esc(t.method)+'</p><section data-dating-tool data-brand="'+esc(b.id)+'" data-counter-endpoint="'+esc(endpoint)+'"></section>'+
   (endpoint?'<p data-dating-counter="'+esc(endpoint)+'" data-brand="'+esc(b.id)+'" hidden></p><script defer src="/js/dating-tools-counter.js"></script>':'')+
   '<noscript><p>'+esc(t.nojs)+'</p></noscript><script id="dating-data" type="application/json">'+embedded+'</script>'+
   '<p><a href="'+guide+'">'+esc(t.guide)+'</a></p>';
  write(lang+'/guides/'+tool(b)+'.html',shell(lang,tool(b),title,desc,body,true));urls.push(site+route(lang,tool(b)));
 }
 // The existing guide is generated upstream. Mount links after its first h1.
 const guideFile=path.join(root,lang,'guides/le-creuset-dating-guide.html');
 let html=fs.readFileSync(guideFile,'utf8');
 html=html.replace(/<!--dating-tools-links-->[\s\S]*?<!--\/dating-tools-links-->/g,'');
 const links='<!--dating-tools-links--><aside class="dating-tools-discovery"><h2>'+esc(t.home)+'</h2><p>'+
  brands.map(b=>'<a class="dt-button" href="'+route(lang,tool(b))+'">'+esc(b.slug==='le-creuset'?t.lc:t.co)+'</a>').join(' · ')+
  ' · <a href="'+route(lang,hub)+'">'+esc(t.home)+'</a></p></aside><!--/dating-tools-links-->';
 if(!/<\/h1>/i.test(html))throw Error('Missing guide h1 '+lang);
 html=html.replace(/<\/h1>/i,'</h1>'+links);
 if(!html.includes('/css/dating-tools.css'))html=html.replace(/<\/head>/i,'<link rel="stylesheet" href="/css/dating-tools.css"></head>');
 fs.writeFileSync(guideFile,html);
}
const sitemap=path.join(root,'sitemap.xml');
if(!fs.existsSync(sitemap))throw Error('Run main build before dating tools');
let xml=fs.readFileSync(sitemap,'utf8');
if(!xml.includes('</urlset>'))throw Error('Invalid sitemap');
const additions=urls.filter(u=>!xml.includes('<loc>'+u+'</loc>')).map(u=>'  <url><loc>'+u+'</loc></url>\n').join('');
xml=xml.replace('</urlset>',additions+'</urlset>');fs.writeFileSync(sitemap,xml);
console.log('Dating tools: '+urls.length+' bilingual routes; Family Memory '+data.version);

