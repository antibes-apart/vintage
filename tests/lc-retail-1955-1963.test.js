'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');const {renderModelGuide,renderDatingModelLink}=require('../scripts/pseo/le-creuset-model-field-guide.cjs');
const pins={
 'img/archive-specimens/le-creuset-frying-pan-listed-ref-20-18d9c5f1a9/view-1.webp':'ec4b520bf3bd128048367fe3a6e476c53cb8ca9c6fe4b2e4ce33e516f0f8cb2d',
 'img/archive-specimens/pair-of-black-frying-pans-with-long-wood-toned-grips-d35407a19b/view-1.webp':'0c8ba13d9cfd108578c6b529460db6638ea721a7bd44da7d532bbc9d80e9fe41',
 'img/guides/le-creuset/archive/le-creuset-raymond-loewy-coquelle-turquoise.jpeg':'9729d304481cb9ffb4baea56a138abaa3b835f10c9e853d5c7920a35296a8d1f',
 'items/rare-vintage-le-creuset-raymond-loewy-coquelle-n45/cover.jpg':'fcc9bb90ae5d29fa314bb06e4160fb2a1f677711f737e19316e90a6049a9324c',
 'items/rare-vintage-le-creuset-raymond-loewy-coquelle-n45/10.jpg':'21d9fc1d58bfbc8f1c579f68a27280ea9720b9407c57d472bef299a454e42c4a',
 'items/rare-vintage-le-creuset-raymond-loewy-coquelle-n45/11.jpg':'1f1bdb19bb2296771df9e108a29f23e25914026d5974cd0549a1f6702f92849e'
};
const pontiac='https://our.oakland.edu/server/api/core/bitstreams/f5a5c26a-7f0e-44e9-a339-da7ad5218d11/content#page=17';
const grosse='https://digitize.gp.lib.mi.us/history/newspapers/grossePointeNews/year_ranges/1960s/1963/pdf/1963-03-14.pdf#page=17';
const routes=['archive/le-creuset-frying-pan-listed-ref-20-18d9c5f1a9.html','archive/pair-of-black-frying-pans-with-long-wood-toned-grips-d35407a19b.html','collection/rare-vintage-le-creuset-raymond-loewy-coquelle-n45.html'];
test('all six already public owner image bytes remain the reviewed ones',()=>{for(const [p,h] of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex'),h);});
for(const lang of ['en','fr'])test(lang+' dated retail records, specimen limits and existing references',()=>{
 const p=lang+'/guides/vintage-le-creuset.html';const html=fs.readFileSync(path.join(root,p),'utf8');const retail=html.match(/<div id="cc-lc-1955-retail">([\s\S]*?)<\/div>/)?.[1];const coquelle=html.match(/<article class="guide-preview-card" data-cc-model="coquelle">([\s\S]*?)<\/article>/)?.[1];assert.ok(retail&&coquelle);
 assert.match(retail,/Wiggs/);assert.match(retail,lang==='en'?/9 March 1955/:/9 mars 1955/);assert.match(retail,lang==='en'?/not a first-import date or a manufacturing date/:/non de la première importation ni d’une date de fabrication/);
 assert.match(coquelle,/Village Wine Shop/);assert.match(coquelle,lang==='en'?/interchangeable lid and fryer basket/:/couvercle interchangeable et un panier à friture/);assert.match(coquelle,lang==='en'?/do not establish.*lid fits both.*basket belonged/:/ne démontrent ni.*couvercle s’adapte aux deux.*panier appartenait/);
 assert.match(coquelle,lang==='en'?/retail offer, not the pictured objects/:/offre commerciale, non les objets photographiés/);
 assert.ok(retail.includes('href="'+pontiac+'"'));assert.ok(coquelle.includes('href="'+grosse+'"'));
 for(const r of routes){assert.ok((retail+coquelle).includes('href="../'+r+'"'));assert.ok(fs.existsSync(path.join(root,lang,r)));}
 assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+p+'"'));assert.ok(html.includes('https://cookandcollect.eu/'+(lang==='en'?'fr':'en')+'/guides/vintage-le-creuset.html'));
 assert.equal((html.match(/id="cc-lc-1955-retail"/g)||[]).length,1);assert.equal((html.match(/id="cc-coquelle-1963-retail"/g)||[]).length,1);
 assert.doesNotMatch(retail+coquelle,/<img\b|<form\b|<script\b/);assert.doesNotMatch(renderDatingModelLink(lang),/1955|1963|Pontiac|Grosse Pointe/);assert.equal((renderModelGuide(lang).match(/id="cc-coquelle-1963-retail"/g)||[]).length,1);
});
