const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

test('permanent bilingual shop routes survive stock cycles while unflagged facets keep the threshold', t => {
  const root = path.resolve(__dirname, '..');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-stock-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.symlinkSync(path.join(root, 'templates'), path.join(fixture, 'templates'));
  fs.copyFileSync(path.join(root, 'i18n.js'), path.join(fixture, 'i18n.js'));
  fs.copyFileSync(path.join(root, 'guide-pilot.json'), path.join(fixture, 'guide-pilot.json'));
  fs.cpSync(path.join(root, 'scripts', 'images'), path.join(fixture, 'scripts', 'images'), {recursive: true});
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'similar-piece.cjs'), path.join(fixture, 'scripts', 'commerce', 'similar-piece.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'business-agent-nav.cjs'), path.join(fixture, 'scripts', 'commerce', 'business-agent-nav.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-product-condition.cjs'), path.join(fixture, 'scripts', 'commerce', 'reviewed-product-condition.cjs'));
  fs.cpSync(path.join(root, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'), path.join(fixture, 'scripts', 'commerce', 'reviewed-buyer-checks.cjs'));
  fs.mkdirSync(path.join(fixture, 'scripts', 'pseo'), {recursive: true});
  fs.copyFileSync(path.join(root, 'scripts', 'pseo', 'inpi-design-context.cjs'), path.join(fixture, 'scripts', 'pseo', 'inpi-design-context.cjs'));
  const generator = fs.readFileSync(path.join(root, 'build.js'), 'utf8');
  fs.writeFileSync(path.join(fixture, 'build.js'), generator.replace('const SHOP_CATEGORIES = [',
    "const SHOP_CATEGORIES = [{slug: 'fixture-facet', key: 'shopCousances', match: i => /Cousances|Facette/.test(i.title), guides: []},"));
  const read = name => fs.readFileSync(path.join(fixture, name), 'utf8');
  function item(slug, data) {
    const folder = path.join(fixture, 'items', slug);
    fs.mkdirSync(folder, {recursive: true});
    fs.writeFileSync(path.join(folder, 'info.json'), JSON.stringify({title: 'Cousances pan', ...data}));
  }
  function build(count, facetActive = false) {
    execFileSync(process.execPath, [path.join(fixture, 'build.js')], {env: {}, stdio: 'pipe'});
    const sitemap = read('sitemap.xml');
    for (const slug of ['vintage-cousances', 'vintage-le-creuset', 'designer-cookware']) {
      for (const lang of ['en', 'fr']) {
        const file = `${lang}/shop/${slug}.html`;
        const html = read(file);
        const url = 'https://cookandcollect.eu/' + file;
        assert.equal(sitemap.split(`<loc>${url}</loc>`).length - 1, 1);
        assert.ok(html.includes(`rel="canonical" href="${url}"`));
        assert.doesNotMatch(html, /noindex/i);
        for (const alt of ['en', 'fr']) assert.ok(html.includes(`hreflang="${alt}" href="https://cookandcollect.eu/${alt}/shop/${slug}.html"`));
        if (slug === 'vintage-cousances') {
          assert.equal((html.match(/class="item-card"/g) || []).length, count);
          assert.ok(html.includes(`"numberOfItems":${count}`));
          if (!count) {
            assert.ok(html.includes(lang === 'fr' ? 'Aucune pièce de cette collection' : 'no pieces for sale'));
            assert.doesNotMatch(html.match(/<title>([^<]+)<[/]title>/)[1], /for sale|à vendre/i);
            assert.match(html.match(/<meta name="description" content="([^"]+)">/)[1], /no pieces for sale|n’est en vente/i);
          }
        }
      }
    }
    assert.equal(sitemap.includes('/shop/fixture-facet.html'), facetActive);
    for (const lang of ['en','fr']) assert.equal(fs.existsSync(path.join(fixture,lang,'shop/fixture-facet.html')),facetActive);
  }
  build(0);
  for (const lang of ['en','fr']) assert.doesNotMatch(read(`${lang}/shop/vintage-cousances.html`), /<section class="shop-more">/);
  const { buildArchive } = require('../build-archive.js');
  const archiveOptions = {outRoot: fixture, sourceDir: path.join(root,'tests/fixtures/archive'), manifest: {items:[]}};
  buildArchive(archiveOptions);
  for (const lang of ['en','fr']) {
    const target = 'archive/cousances-oval-cocotte-orange.html';
    assert.ok(read(`${lang}/shop/vintage-cousances.html`).includes(`href="../${target}"`));
    assert.doesNotMatch(read(`${lang}/shop/vintage-cousances.html`), /archive\/cousances-oval-cocotte-orange[.]html[^<]+[^\n]* — (Sold|Vendu)/i);
    assert.doesNotMatch(read(`${lang}/${target}`), /data-purchase-actions/);
  }
  buildArchive({...archiveOptions, sourceDir: path.join(fixture,'no-archive')});
  for (const lang of ['en','fr']) assert.doesNotMatch(read(`${lang}/shop/vintage-cousances.html`), /href="\.\.\/archive\//);
  for (const id of ['x','y','z']) item(id, {title:'Facette unrelated'});
  build(0, true);
  for (const lang of ['en','fr']) assert.doesNotMatch(read(`${lang}/shop/vintage-cousances.html`), /href="fixture-facet.html"/);
  for (const id of ['x','y','z']) item(id, {hidden:true});
  const reserved = path.join(fixture, 'selection', 'reserved-cousances');
  fs.mkdirSync(reserved, {recursive:true});
  fs.writeFileSync(path.join(reserved,'info.json'), JSON.stringify({title:'Cousances cocotte', status:'Reserved'}));
  item('sample', {directSale:false});
  build(0);
  for (const lang of ['en','fr']) {
    assert.doesNotMatch(read(`${lang}/shop/vintage-cousances.html`), /collection\/(?:sample|reserved-cousances)/);
    assert.equal(fs.existsSync(path.join(fixture, lang, 'collection/reserved-cousances.html')), false);
    assert.doesNotMatch(read(`${lang}/collection/sample.html`), /data-purchase-actions/);
  }
  item('sample', {sold:true});
  build(0);
  for (const lang of ['en','fr']) {
    const html = read(`${lang}/shop/vintage-cousances.html`);
    assert.match(html, /href="\.\.\/collection\/sample.html">[^<]+<\/a> — (Sold|Vendu)/i);
    assert.doesNotMatch(read(`${lang}/collection/sample.html`), /data-purchase-actions/);
  }
  item('alternative', {title:'Le Creuset skillet'});
  build(0);
  for (const lang of ['en','fr']) assert.ok(read(`${lang}/shop/vintage-cousances.html`).includes('href="vintage-le-creuset.html"'));
  item('sample', {});
  build(1);
  item('second', {}); item('third', {});
  build(3,true);
  item('second', {sold:true});
  build(2);
});
