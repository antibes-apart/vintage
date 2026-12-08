const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const pilot = require('../guide-size-pilot.json');
const {renderSizePilot} = require('../scripts/render-size-pilot.js');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const site = 'https://cookandcollect.eu/';
const title = 'Vintage Le Creuset marked 25: dimensions';
test('size pilot is indexable in English only and linked from the EN hub', () => {
  const page = read(pilot.route);
  assert.match(page, /<html lang="en">/);
  assert.equal((page.match(/<h1>/g) ?? []).length, 1);
  assert.ok(page.includes('rel="canonical" href="' + site + pilot.route + '"'));
  assert.doesNotMatch(page, /noindex|\{\{|rel="alternate"|<form|<script/);
  assert.equal(read('sitemap.xml').split('<loc>' + site + pilot.route + '</loc>').length, 2);
  assert.ok(!fs.existsSync(path.join(root, pilot.route.replace(/^en\//, 'fr/'))));
  assert.ok(read('en/guides/index.html').includes('href="../../' + pilot.route + '">' + title));
  assert.ok(!read('fr/guides/index.html').includes(pilot.route));
  assert.ok(fs.existsSync(path.join(root, 'en/shop/vintage-le-creuset.html')));
  assert.ok(page.includes('href="../shop/vintage-le-creuset.html"'));
});
test('three specimens, with present files and fixed same-axis measurements', () => {
  const page = read(pilot.route);
  assert.equal((page.match(/<article>/g) ?? []).length, 3);
  assert.deepEqual([...page.matchAll(/class="size-value">About ([\d.]+) cm/g)].map(x => +x[1]), [30, 29.5, 31.5]);
  assert.equal((page.match(/<img /g) ?? []).length, 6);
  for (const s of pilot.specimens) {
    for (const p of [s.mark, s.tape]) {
      assert.ok(fs.existsSync(path.join(root, 'selection', s.id, p.file)));
      assert.ok(page.includes('src="../../selection/' + s.id + '/' + p.file + '"'));
    }
    assert.ok(fs.existsSync(path.join(root, 'en/collection', s.id + '.html')));
  }
});
test('changed or missing evidence cannot render a size pilot', () => {
  const tpl = read('templates/guides/le-creuset-size-pilot.html');
  for (const [change, error] of [
    [p => { p.specimens[0].lengthText = 'Length approx. 30 cm across the opening'; }, /Size evidence changed/],
    [p => { p.specimens[0].mark.sha256 = 'f'.repeat(64); }, /Size evidence photo changed/],
    [p => { delete p.specimens[0].tape; }, /Invalid size evidence photo/],
    [p => { p.specimens[1].id = p.specimens[0].id; }, /Invalid size pilot route or specimen count/]
  ]) {
    const p = structuredClone(pilot);
    change(p);
    assert.throws(() => renderSizePilot(root, p, tpl), error);
  }
});
