const {readFileSync, existsSync} = require('node:fs');
const {join, resolve} = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const root = resolve(__dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8');
const route = require('../guide-pilot.json').route;
const site = 'https://cookandcollect.eu';
const page = read(route);

test('one distinct Dutch editorial route, with canonical and sitemap', () => {
  assert.match(page, /<html lang="nl">/);
  assert.match(page, /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.equal((page.match(/<h1>/g) ?? []).length, 1);
  assert.equal((page.match(/rel="canonical"/g) ?? []).length, 1);
  assert.ok(page.includes('href="' + site + '/' + route + '"'));
  assert.doesNotMatch(page, /noindex|\{\{|rel="alternate"|<form|<script/);
  assert.equal(read('sitemap.xml').split('<loc>' + site + '/' + route + '</loc>').length, 2);
});

test('both guide hubs link to the Dutch page without false hreflang relationships', () => {
  for (const lang of ['en', 'fr']) {
    const hub = read(lang + '/guides/index.html');
    assert.ok(hub.includes('href="../../' + route + '" lang="nl"'));
    const commercial = read(lang + '/shop/vintage-cousances.html');
    assert.ok(!commercial.includes(route));
  }
});

test('product links resolve locally and shipping is only an estimate', () => {
  const productLinks = [...page.matchAll(/href="https:\/\/cookandcollect[.]eu\/(en\/collection\/[^"]+)"/g)];
  assert.equal(productLinks.length, 2);
  assert.equal(new Set(productLinks.map(x => x[1])).size, 2);
  for (const [, path] of productLinks) assert.ok(existsSync(join(root, path)), path);
  assert.match(page, /geen actuele voorraadlijst/);
  assert.match(page, /Richtprijs: ongeveer €25 voor een pakket van circa 7 kg/);
  assert.match(page, /Vraag de exacte prijs/);
  assert.equal((page.match(/€/g) ?? []).length, 1);
});
