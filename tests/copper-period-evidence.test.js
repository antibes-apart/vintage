'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const base='img/guides/copper-cookware/';
const pins={
 'dehillerin-saute/6-interior.jpeg':'142c6837422ba6b1b408f83a06d649787811f385',
 'lecellier-cuivralec/3-label.jpeg':'a12960776f9ff498ec8e4d1cacf2079ea5f7364d',
 'lecellier-cuivralec/1-set.jpeg':'bd2eceb8954a17d198905b921e37935d5fb76e45',
 'dehillerin-saute/2-mark.jpeg':'2d36a752f81666170eb1d6f1e0df55974a4e81f8',
 'dehillerin-saute/5-rivets.jpeg':'8e3bc30e996e426557bdb9d13b7576307570fd78',
 'mauviel-saute/2-mark.jpeg':'a5cf2d90bd7db36695e5681a6a8ec6ec851c6568',
 'mauviel-saute/1-full.jpeg':'49039e37492cf01a10d64f12ea524fa730182da6',
 'mauviel-saute/3-detail.jpeg':'a318a75519bfd367f20460f6d629f35accd12d1e',
 'mauviel-dehillerin-confiturier/1-full.jpeg':'e52b529883742e8fb925c7298f91b31df10a0f28',
 'mauviel-dehillerin-confiturier/2-mark.jpeg':'14b4e1d5abea46db065e87e98265700f2a60c46d'
};
const read=(lang,slug)=>fs.readFileSync(path.join(root,lang,'guides',slug+'.html'),'utf8');
const section=(html,id)=>html.match(new RegExp('<section[^>]*aria-labelledby="'+id+'"[^>]*>([\\s\\S]*?)</section>'))?.[1];
test('Historic copper owner photos match reviewed public byte pins',()=>{
 for(const [rel,expected] of Object.entries(pins)){
  const bytes=fs.readFileSync(path.join(root,base,rel));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected,rel);
 }
});
for(const lang of ['en','fr'])test(lang+' copper guides cite dated commercial range versus individual object comparison',()=>{
 const deh=read(lang,'e-dehillerin-copper-cookware'),mau=read(lang,'mauviel-vintage-copper-cookware'),pillar=read(lang,'vintage-french-copper-cookware');
 const d=section(deh,'cc-dehillerin-1984'),m=section(mau,'cc-mauviel-2013');
 assert.ok(d&&m);
 assert.match(d,/CUPRONIL/);
 assert.match(d,/301.*304.*402.*406.*403/);
 assert.match(d,lang==='en'?/not a match to this nickel-lined range/:/non une correspondance avec cette gamme à revêtement nickelé/);
 assert.match(d,lang==='en'?/neither its workshop meaning, a diameter, nor a year has been established/:/ni son sens en atelier, ni un diamètre, ni une année/);
 assert.match(d,/dehillerin-1984-price-list\.pdf#page=2/);
 assert.match(m,/M’tradition.*M’heritage/);
 assert.match(m,/M’passion/);
 assert.match(m,lang==='en'?/2\.5 mm and 1\.5 mm/:/2,5 mm et 1,5 mm/);
 assert.match(m,lang==='en'?/not manufacturing dates for surviving objects/:/ce ne sont pas des dates de fabrication des objets conservés/);
 assert.match(m,/Mauviel-2013-catalog\.pdf#page=21/);
 assert.match(mau,lang==='en'?/complete wording is not independently verified/:/libellé complet n’est pas vérifié indépendamment/);
 assert.match(pillar,lang==='en'?/precise wording remains to be verified/:/libellé précis reste à vérifier/);
 for(const [route,html] of [['e-dehillerin-copper-cookware',deh],['mauviel-vintage-copper-cookware',mau],['vintage-french-copper-cookware',pillar]]){
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/guides/'+route+'.html"'));
  assert.ok(html.includes('https://cookandcollect.eu/'+(lang==='en'?'fr':'en')+'/guides/'+route+'.html'));
 }
});

for (const lang of ['en', 'fr']) test(lang + ' copper lining comparison ties each claim to its own source', () => {
  const pillar = 'vintage-french-copper-cookware';
  const answer = section(read(lang, pillar), 'guide-s6');
  assert.match(answer, lang === 'fr' ? /La couleur seule ne permet pas/ : /Colour alone cannot/);
  const photos = [...answer.matchAll(/<figure[^>]*>([\s\S]*?)<\/figure>/g)];
  assert.equal(photos.length, 2);
  assert.match(photos[0][1], /6-interior\.jpeg[\s\S]*<figcaption>[^<]*29 cm/);
  assert.match(photos[1][1], /3-label\.jpeg[\s\S]*<figcaption>[^<]*sans étamage/);
  const items = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'))).items;
  for (const [slug, anchor] of [[pillar], ['e-dehillerin-copper-cookware', 'guide-s3'],
    ['lecellier-cuivralec', 'guide-s5'], ['mauviel-vintage-copper-cookware', 'guide-s4']]) {
    const html = read(lang, slug);
    const url = code => 'https://cookandcollect.eu/' + code + '/guides/' + slug + '.html';
    assert.ok(html.includes('rel="canonical" href="' + url(lang) + '"'));
    for (const code of ['en', 'fr']) assert.ok(html.includes('hreflang="' + code + '" href="' + url(code) + '"'));
    if (anchor) {
      assert.ok(section(html, anchor).includes('href="' + pillar + '.html#guide-s6"'));
      if (anchor !== 'guide-s4') assert.ok(answer.includes('href="' + slug + '.html#' + anchor + '"'));
    }
    const shop = section(html, 'guide-shop-heading');
    assert.doesNotMatch(shop, /curated|selection\//i);
    for (const [, id] of shop.matchAll(/data-item-id="([^"]+)"/g)) {
      assert.ok(items.some(item => item.id === id && !item.sold && !item.curated && item.directSale !== false));
    }
  }
});
