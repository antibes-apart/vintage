"use strict";

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {contextFor, updateCatalogueShapeContext} = require('../scripts/pseo/archive-release/catalogue-shape-context.cjs');
const pins = require('../scripts/commerce/shape-stock-evidence.json');
const base = 'https://cookandcollect.eu';
const id = 'vintage-nomar-cast-iron-cocotte-rare-french-enamel';
const product = {id, title:'Test cocotte', category:'Cocottes', description:pins[id].evidence,
  price:'€90', cover:'items/' + id + '/cover.webp', images:['items/' + id + '/cover.webp'], sold:false, directSale:true};
const shapes = ['round','oval'].map(shape => ({shape, route:'vintage-' + shape + '-cookware.html',
  objects:[{category:'Cocottes'}, {category:'Baking & Serving Dishes'}]}));
const expected = 'vintage-oval-cookware.html#cc-cocotte-shape-compare';
const shell = (route, markup) => '<html lang="' + route.split('/')[1] + '"><head><link rel="canonical" href="' + base + route + '"></head>' + markup;
const owner = route => shell(route, '<main data-shape-collection="oval"><section id="cc-cocotte-shape-compare"></section></main>');
const typed = {...product, catalogShape:'oval'};
const locales = ['en','fr'];
const itemPath = locale => '/' + locale + '/collection/' + id + '.html';
const itemPage = locale => shell(itemPath(locale), '<body data-item-id="' + id + '" data-purchasable="true">\n        <div class="shipping-note">Shipping</div></body>');

test('use the exact rendered bilingual comparison and serve no broken or loosely typed link', () => {
  assert.equal(contextFor(typed, shapes, owner).href, '../archive/' + expected);
  assert.equal(contextFor({...typed, category:'Baking & Serving Dishes'}, shapes, owner).href, '../archive/vintage-oval-cookware.html');
  for (const [row, groups, read] of [
    [{...typed,catalogShape:'rectangular'},shapes,owner],
    [{...typed,category:'Other'},shapes,owner],
    [typed,[shapes[1]],owner],
    [typed,[{...shapes[0],objects:[]},shapes[1]],owner],
    [typed,shapes,r=>r.startsWith('/en/')?owner(r):null],
    [typed,shapes,r=>owner(r).replace('id="cc-cocotte-shape-compare"','')],
    [typed,shapes,r=>owner(r).replace('</head>','<meta name="robots" content="noindex"></head>')],
    [typed,shapes,r=>owner('/de/archive/vintage-oval-cookware.html')],
  ]) assert.equal(contextFor(row, groups, read), null);
});

test('one bilingual link, idempotent and removes it when stock, exact evidence, or target disappears', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-shop-context-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const write = (route, html) => {
    const file = path.join(root, route.slice(1));
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,html);
  };
  const read = route => fs.readFileSync(path.join(root,route.slice(1)),'utf8');
  for (const locale of locales) {
    const route = '/' + locale + '/archive/vintage-oval-cookware.html';
    write(route,owner(route));
    write(itemPath(locale),itemPage(locale));
  }
  const manifest = {items:[product],selection:[]};
  const expectLink = () => {
    for (const locale of locales) {
      const html = read(itemPath(locale));
      assert.equal(html.split('data-cc-shape-context').length,2);
      assert.ok(html.includes('href="../archive/' + expected + '"'));
    }
  };
  updateCatalogueShapeContext(root,manifest,shapes);
  const once = locales.map(locale=>read(itemPath(locale)));
  expectLink();
  updateCatalogueShapeContext(root,manifest,shapes);
  assert.deepEqual(locales.map(locale=>read(itemPath(locale))),once);
  for (const [m, groups] of [
    [{items:[{...product,sold:true}]},shapes],
    [{items:[{...product,description:'One oval handle'}]},shapes],
    [{items:[product,{...product}]},shapes],
    [{items:[product],selection:[product]},shapes],
    [{items:[{...product,directSale:false}]},shapes],
    [manifest,[]],
  ]) {
    updateCatalogueShapeContext(root,m,groups);
    for (const locale of locales) assert.equal(read(itemPath(locale)),itemPage(locale));
    updateCatalogueShapeContext(root,manifest,shapes);
    expectLink();
  }
  write(itemPath('fr'),itemPage('fr').replace('data-purchasable="true"','data-purchasable="false"'));
  updateCatalogueShapeContext(root,manifest,shapes);
  assert.equal(read(itemPath('en')),itemPage('en'));
  assert.ok(!read(itemPath('fr')).includes('data-cc-shape-context'));
});
