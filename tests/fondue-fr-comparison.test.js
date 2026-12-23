const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const route = lang => lang + '/shop/vintage-le-creuset.html';
const section = html => html.match(/<details class="shop-intro" id="comparer-services-fondue" data-list="category:fondue-comparison">([\s\S]*?)<\/details>/)?.[1];
const ids = [
  'vintage-le-creuset-fondue-bourguignonne-set-6420-c',
  'vintage-le-creuset-fondue-set-complete-cast-iron-o',
  'vintage-le-creuset-paon-fondue-set-made-in-france'
];
const read = (file, d=root) => fs.readFileSync(path.join(d,file),'utf8');

test('links to three documented specimens without asserting availability', () => {
  const block = section(read(route('fr')));
  assert.ok(block);
  assert.match(block, /Comparer trois services à fondue Le Creuset vintage/);
  assert.match(block, /sur les photos de ces exemplaires/);
  assert.match(block, /Consultez chaque fiche/);
  assert.doesNotMatch(block, /disponibles en stock|stock garanti|années 1970|€|ensemble complet/i);
  assert.deepEqual([...block.matchAll(/href="([^"]+)"/g)].map(m=>m[1]), ids.map(id=>'../collection/'+id+'.html'));
  assert.deepEqual([...block.matchAll(/data-select-item data-item-id="([^"]+)"/g)].map(m=>m[1]), ids);
  for (const id of ids) assert.ok(fs.existsSync(path.join(root,'fr/collection',id+'.html')));
  assert.equal(section(read(route('en'))),undefined);
  assert.equal(section(read('fr/shop/vintage-cousances.html')),undefined);
});

test('withholds the comparison when fewer than two existing specimen pages can be generated', t => {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fr-fondue-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  fs.symlinkSync(path.join(root,'templates'),path.join(temp,'templates'));
  for(const file of ['build.js','guide-pilot.json','i18n.js']) fs.copyFileSync(path.join(root,file),path.join(temp,file));
  fs.cpSync(path.join(root, 'scripts', 'images'), path.join(temp, 'scripts', 'images'), {recursive: true});
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'similar-piece.cjs'), path.join(temp, 'scripts', 'commerce', 'similar-piece.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'business-agent-nav.cjs'), path.join(temp, 'scripts', 'commerce', 'business-agent-nav.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-product-condition.cjs'), path.join(temp, 'scripts', 'commerce', 'reviewed-product-condition.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'), path.join(temp, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'));
  fs.mkdirSync(path.join(temp, 'scripts', 'pseo'), {recursive: true});
  fs.copyFileSync(path.join(root, 'scripts', 'pseo', 'inpi-design-context.cjs'), path.join(temp, 'scripts', 'pseo', 'inpi-design-context.cjs'));
  const run=()=>execFileSync(process.execPath,[path.join(temp,'build.js')],{env:{},stdio:'pipe'});
  for(const id of ids.slice(0,2)) {
    const item=path.join(temp,'items',id);
    fs.mkdirSync(item,{recursive:true});
    fs.copyFileSync(path.join(root,'items',id,'info.json'),path.join(item,'info.json'));
  }
  run();
  assert.ok(section(read(route('fr'),temp)));
  fs.rmSync(path.join(temp,'items',ids[0]),{recursive:true});
  run();
  assert.equal(section(read(route('fr'),temp)),undefined);
  assert.ok(read('sitemap.xml',temp).includes('https://cookandcollect.eu/fr/shop/vintage-le-creuset.html'));
});
