const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const test = require('node:test');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const item = 'vintage-le-creuset-cousances-cast-iron-crepe-pan-n';
const pinned = {
  'img/guides/champagne-buckets/moet-chandon/3-mark.jpeg': '0313f4c8a47064fb5ccc3e7e03928e7f95558008',
  'selection/enzo-mari-mama-oval-cocotte-le-creuset-enamelled-c/03.jpg': '5530cc98a75e0f8283cc46a6e439ce2b2e2aa120',
  'selection/enzo-mari-mama-oval-dish-le-creuset-enamelled-cast/04.jpg': '9f360e7a878ad6536fc073d3e47cb680c1b9f1fa',
  [`items/${item}/cover.jpg`]: '1a585b255b2b1899f936fea874698083a6383564',
  [`items/${item}/4.jpg`]: 'f495b00f276c10874055fb8e7ea87eecde1cdfac',
  [`items/${item}/6.jpg`]: '5377e1ea522967874ec47c2116cf700ffa8f190e'
};
test('historical corrections are pinned to the reviewed public photographs', () => {
  for (const [file, hash] of Object.entries(pinned)) {
    const bytes = fs.readFileSync(path.join(root, file));
    assert.equal(crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), hash, file);
  }
});
test('bilingual guide captions describe the exact base photograph and qualify designer dating', () => {
  for (const lang of ['en', 'fr']) {
    const champagne = read(`${lang}/guides/vintage-french-champagne-buckets.html`);
    const caption = champagne.match(/<img[^>]*moet-chandon\/3-mark\.jpeg[^>]*>[\s\S]*?<figcaption>(.*?)<\/figcaption>/)?.[1];
    assert.match(caption, /MADE IN FRANCE/);
    assert.match(caption, lang === 'en' ? /Underside/ : /Dessous/);
    const designer = read(`${lang}/guides/vintage-le-creuset.html`);
    assert.match(designer, lang === 'en' ? /T-shaped body side handles/ : /anses latérales en T du corps/);
    assert.doesNotMatch(designer, /T-shaped lid handles|poignées de couvercle caractéristiques en T/);
    assert.match(designer, /raymondloewy\.com\/raymond-loewy-limited-edition-le-creuset-cast-iron-coquelle-launches-in-south-korea\//);
    assert.match(designer, lang === 'en' ? /limited 2014 reissue/ : /réédition limitée en 2014/);
  }
});
test('No. 5 remains a sold reference at its historical price and canonical pair', () => {
  const d = JSON.parse(read(`items/${item}/info.json`));
  assert.equal(d.sold, true);
  assert.equal(d.price, '150€');
  for (const lang of ['en', 'fr']) {
    const html = read(`${lang}/collection/${item}.html`);
    const other = lang === 'en' ? 'fr' : 'en';
    assert.ok(html.includes(`https://cookandcollect.eu/${lang}/collection/${item}.html`));
    assert.ok(html.includes(`https://cookandcollect.eu/${other}/collection/${item}.html`));
    assert.match(html, /SoldOut/);
    assert.match(html, /150\s?€/);
    assert.match(html, /COUSANCES \/ MADE IN FRANCE \/ 5/);
    assert.doesNotMatch(html, /1950[–-]1960|premium line|gamme premium/);
  }
});
