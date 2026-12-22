'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const base='img/archive-specimens/red-round-frying-pan-wooden-handle/';
const pins={'view-1.webp':'2129a099b2c91180bd0d8a57c9ea549dad471391be4a393be24c809c88da442a','view-3.webp':'770a318dccc54e65cad1a82870a3f13cd9e4069155e357f705317979bc588454'};
test('US distribution comparison uses the exact existing owner views',()=>{for(const [file,sha] of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,base,file))).digest('hex'),sha);});
for(const lang of ['en','fr'])test(lang+' dates period commercial sources, not an archive specimen',()=>{
 const route=lang+'/guides/vintage-le-creuset.html';
 const html=fs.readFileSync(path.join(root,route),'utf8');
 const block=html.match(/<article class="guide-timeline-item" id="lc-us-period">([\s\S]*?)<\/article>/)?.[1];
 assert.ok(block); assert.match(block,/1958–1966/); assert.match(block,/Bazar Français/); assert.match(block,/Schiller & (?:amp;)?Asmus/);
 assert.match(block,/LE CREUSET, 26 et MADE IN FRANCE|LE CREUSET, 26 and MADE IN FRANCE/);
 assert.match(block,lang==='en'?/do not establish the model.*year of manufacture/:/sans établir le modèle.*l’année de fabrication/);
 for(const u of ['https://www.usmodernist.org/HG/HG-1958-05.pdf#page=161','https://www.usmodernist.org/HG/HG-1958-09.pdf#page=120','https://www.usmodernist.org/HG/HG-1966-04.pdf#page=189'])assert.ok(block.includes('href="'+u+'"'));
 assert.ok(block.includes('href="/'+lang+'/archive/red-round-frying-pan-wooden-handle.html"'));
 assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
 assert.ok(html.includes('https://cookandcollect.eu/'+(lang==='en'?'fr':'en')+'/guides/vintage-le-creuset.html'));
 assert.equal((html.match(/id="lc-us-period"/g)||[]).length,1);
});

for(const lang of ['en','fr'])test(lang+' Mama chronology preserves lecture vs printed publication and body-side handle evidence',()=>{
 const html=fs.readFileSync(path.join(root,lang+'/guides/vintage-le-creuset.html'),'utf8');
 const chronology=html.match(/<article class="guide-timeline-item" id="lc-mari">([\s\S]*?)<\/article>/)?.[1];
 const reference=html.match(/<dd id="lc-mari-source">([\s\S]*?)<\/dd>/)?.[1];
 assert.ok(chronology); assert.ok(reference);
 assert.match(chronology,lang==='en'?/October 1974 lecture/:/conférence en octobre 1974/);
 assert.match(chronology,lang==='en'?/T-shaped body side handles.*round dark central lid knob/:/anses latérales en T du corps.*bouton central rond et sombre/);
 assert.doesNotMatch(chronology,/T-shaped lid handles|poignées de couvercle caractéristiques en T|published in 1974|publié en 1974/);
 assert.match(reference,/1975/); assert.match(reference,/1972/);assert.match(reference,/1973/);assert.match(reference,/1974/);
 assert.ok(reference.includes('Id44-5-1974.pdf#page=81'));assert.ok(reference.includes('PF1-4-1975.pdf#page=116'));
 assert.match(reference,lang==='en'?/not manufacturing dates/:/non des dates de fabrication/);
});
