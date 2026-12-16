const {test} = require('node:test');
const assert = require('node:assert/strict');
const {renderSimilarPiece} = require('../scripts/commerce/similar-piece.cjs');

const item = {id:'public-item', sold:true, curated:false, price:'198 EUR', acquisition:'private', buyer:'private'};
const canonical = locale => `https://cookandcollect.eu/${locale}/collection/public-item.html`;
const title = 'Cocotte & couvercle « modèle 29 »';

for (const locale of ['en','fr']) {
  test(`sold regular catalogue: ${locale} enquiry only opens a draft with the public reference`, () => {
    const html = renderSimilarPiece(item,locale,title,canonical(locale));
    const href = new URL(html.match(/href="([^"]+)"/)[1]);
    assert.equal(href.origin,'https://wa.me');
    assert.equal(href.pathname,'/33627335434');
    assert.deepEqual([...href.searchParams.keys()],['text']);
    assert.ok(href.searchParams.get('text').endsWith(`${title}\n${canonical(locale)}`));
    assert.match(html,/aria-describedby="similar-piece-note"/);
    assert.match(html,/rel="noopener noreferrer"/);
    assert.doesNotMatch(html,/198|private|data-enquiry|<form|<script/);
  });
}

test('unknown, available, curated, invalid or mismatched references receive no enquiry', () => {
  for (const candidate of [null, {}, {...item,sold:false}, {...item,sold:'true'}, {...item,curated:true}, {...item,id:'../item'}]) {
    assert.equal(renderSimilarPiece(candidate,'en',title,canonical('en')),'');
  }
  for (const [locale,name,url] of [
    ['nl',title,canonical('en')], ['__proto__',title,canonical('en')],
    ['en',' ',canonical('en')], ['en',title,canonical('fr')],
    ['en',title,'https://cookandcollect.eu/en/archive/public-item.html'],
    ['en',title,'https://example.com/en/collection/public-item.html']
  ]) assert.equal(renderSimilarPiece(item,locale,name,url),'');
});

test('host and attributes are fixed even with punctuation in the translated title', () => {
  const html = renderSimilarPiece(item,'fr','" <image> & + # ?',canonical('fr'));
  assert.doesNotMatch(html,/<image>|javascript:/i);
  const href = new URL(html.match(/href="([^"]+)"/)[1]);
  assert.ok(href.searchParams.get('text').includes('" <image> & + # ?'));
});
