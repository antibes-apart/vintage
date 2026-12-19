const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = (file, dir = root) => fs.readFileSync(path.join(dir, file), 'utf8');
const route = lang => lang + '/shop/vintage-le-creuset.html';

test('French second-hand collection retains real product and shipping routes', () => {
  const page = read(route('fr'));
  assert.match(page, /<title>Le Creuset d’occasion et vintage en fonte/);
  assert.match(page, /Bien choisir une pièce Le Creuset d’occasion/);
  assert.match(page, /<a href="#pieces-disponibles">Voir les pièces disponibles<\/a>/);
  assert.equal((page.match(/id="pieces-disponibles"/g) || []).length, 1);
  assert.match(page, /href="\.\.\/shipping\.html">Consulter les informations de livraison/);
  assert.ok(fs.existsSync(path.join(root, 'fr/shipping.html')));
  assert.match(page, /class="item-card"/);
  assert.match(page, /rel="canonical" href="https:\/\/cookandcollect\.eu\/fr\/shop\/vintage-le-creuset\.html"/);
  assert.match(page, /hreflang="en" href="https:\/\/cookandcollect\.eu\/en\/shop\/vintage-le-creuset\.html"/);
  assert.doesNotMatch(read(route('en')), /Bien choisir une pièce|pieces-disponibles/);
  assert.doesNotMatch(read('fr/shop/vintage-cousances.html'), /Bien choisir une pièce Le Creuset/);
});

test('same French guide works without stock but does not advertise availability', t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'le-creuset-fr-buyers-'));
  t.after(() => fs.rmSync(fixture, {recursive:true,force:true}));
  fs.symlinkSync(path.join(root,'templates'), path.join(fixture,'templates'));
  for (const input of ['build.js','guide-pilot.json','i18n.js']) {
    fs.copyFileSync(path.join(root,input),path.join(fixture,input));
  }
  fs.cpSync(path.join(root, 'scripts', 'images'), path.join(fixture, 'scripts', 'images'), {recursive: true});
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'similar-piece.cjs'), path.join(fixture, 'scripts', 'commerce', 'similar-piece.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'business-agent-nav.cjs'), path.join(fixture, 'scripts', 'commerce', 'business-agent-nav.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-product-condition.cjs'), path.join(fixture, 'scripts', 'commerce', 'reviewed-product-condition.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'), path.join(fixture, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'));
  execFileSync(process.execPath,[path.join(fixture,'build.js')],{env:{},stdio:'pipe'});
  const page=read(route('fr'),fixture);
  assert.match(page,/Bien choisir une pièce Le Creuset d’occasion/);
  assert.match(page,/Aucune pièce de cette collection/);
  assert.doesNotMatch(page,/Voir les pièces disponibles|class="item-card"/);
  assert.match(page,/"numberOfItems":0/);
  assert.ok(read('sitemap.xml',fixture).includes('https://cookandcollect.eu/fr/shop/vintage-le-creuset.html'));
});
