'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const imgPins={
 'img/archive-comparisons/archive-cocottes/doufeu-22-lid-top.webp':'3837ad16b27ecdae4e55ee5015de626f5bb068bf5501abd8980fd03e059a4ec9',
 'img/archive-specimens/cousances-labelled-tall-orange-pot-with-box-reference-3191/view-4.webp':'882e5c5c87ba0451e2f70b2924ed4eb15ddd7cdfe9759d55050d41461bfd3b4a'
};
test('exact comparator photos: cast lid mark vs separately photographed carton',()=>{
 for(const [rel,sha] of Object.entries(imgPins))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,rel))).digest('hex'),sha);
});
for(const lang of ['en','fr'])test(lang+' Cousances documents distinguish corporate, brand and material evidence from object age',()=>{
 const route=lang+'/guides/european-enamelled-cast-iron-makers.html';
 const html=fs.readFileSync(path.join(root,route),'utf8');
 const block=html.match(/<section id="cc-cousances-brand-context"[^>]*>([\s\S]*?)<\/section>/)?.[1];assert.ok(block);
 for(const term of ['1957','1961','1969','2024','A.C., André, Doufeu', 'le Gril','LA DOUFEU COUSANCES']) assert.ok(block.includes(term),term);
 assert.match(block,lang==='en'?/board majority.*newly issued shares.*capital increase/:/majoritaire au conseil d’administration.*augmentation du capital/);
 assert.match(block,lang==='en'?/not a legal merger date.*date for your piece/:/sans établir une date de fusion juridique.*date pour votre pièce/);
 assert.match(block,lang==='en'?/sheet-metal kitchenware workshop/:/ustensiles de cuisine en tôle/);
 assert.match(block,lang==='en'?/carton.*ENAMELED CAST IRON.*Neither.*manufacturing date.*original box or lid pairing/s:/carton.*FONTE ÉMAILLÉE.*Ni.*année de fabrication.*assemblage d’origine/s);
 for(const term of ['1961_num_1_4_2419.pdf#page=4','1961_num_1_4_2419.pdf#page=13','240207_AP%20n%C2%B02024-287_SurveillanceEauxSuper.pdf#page=1','../archive/reference-archive-cocottes.html#cc-cocotte-lid-compare','../archive/cousances-labelled-tall-orange-pot-with-box-reference-3191.html']) assert.ok(block.includes(term),term);
 assert.equal((html.match(/id="cc-cousances-brand-context"/g)||[]).length,1);
 assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
 assert.ok(html.includes('https://cookandcollect.eu/'+(lang==='en'?'fr':'en')+'/guides/european-enamelled-cast-iron-makers.html'));
});
