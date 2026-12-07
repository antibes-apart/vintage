const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.join(__dirname, '..');
const route = lang => lang + '/guides/vintage-french-champagne-buckets.html';
const read = file => fs.readFileSync(path.join(root,file),'utf8');

test('French buyer aid differentiates the bottle-fit check from historical identification',()=>{
  const fr = read(route('fr')), en = read(route('en'));
  const block = fr.match(/<section class="guide-section" aria-labelledby="guide-seau-choisir">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(block);
  assert.match(block,/largeur intérieure du seau à son point le plus étroit/);
  assert.match(block,/pas une liste de stock/);
  assert.doesNotMatch(block,/disponible maintenant|€|\b75 cl\b/);
  const links=[...block.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links,['../collection/veuve-clicquot-ponsardin-champagne-bucket-orange-fr.html',
    '../collection/taittinger-champagne-bucket-guy-degrenne-stainless.html','../shipping.html']);
  for (const link of links) assert.ok(fs.existsSync(path.resolve(root,'fr/guides',link)));
  assert.doesNotMatch(en,/guide-seau-choisir|largeur intérieure/);
});
