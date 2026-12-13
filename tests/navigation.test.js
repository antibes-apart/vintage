const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');

test('permanent item breadcrumbs use the shared ordered-list structure', () => {
  const directory = path.join(root, 'en/collection');
  const files = fs.readdirSync(directory).filter(file => file.endsWith('.html'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const html = fs.readFileSync(path.join(directory, file), 'utf8');
    const breadcrumbs = html.match(/<nav class="breadcrumbs"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(breadcrumbs, file);
    assert.match(breadcrumbs[1], /<ol>[\s\S]*<\/ol>/, file);
    assert.equal((breadcrumbs[1].match(/<li\b/g) || []).length, 3, file);
    assert.match(breadcrumbs[1], /<li aria-current="page"(?: lang="[a-z]+")?>[^<]+<\/li>/, file);
    const links = [...breadcrumbs[1].matchAll(/href="([^"]+)"/g)].map(match => match[1]);
    const list = html.includes('class="sold-badge"') ? '../sold.html' : '../../';
    assert.equal(new URL(links[0], 'https://cookandcollect.eu/en/collection/'+file).href, 'https://cookandcollect.eu/', file);
    assert.equal(links[0], '../../', file);
    // Curated pieces sit under the Curated Selection.
    if (html.includes('class="sel-detail-fields item-details"') || links[1] === '../curatedselection') {
      assert.equal(links[1], '../curatedselection', file);
      continue;
    }
    // Available pieces with a shop collection page sit under it.
    if (list === '../../' && /^\.\.\/shop\/[a-z-]+\.html$/.test(links[1])) {
      assert.ok(fs.existsSync(path.join(__dirname, '..', 'en', links[1].slice(3))), file);
    } else {
      assert.equal(links[1], list, file);
    }
  }
});

test('every guide breadcrumb retains an ordered list and a current-page label', () => {
  for (const locale of ['en', 'fr']) {
    const directory = path.join(root, locale, 'guides');
    for (const file of fs.readdirSync(directory).filter(file => file.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(directory, file), 'utf8');
      const breadcrumbs = html.match(/<nav class="guide-breadcrumb"[^>]*>([\s\S]*?)<\/nav>/);
      assert.ok(breadcrumbs, `${locale}/${file}`);
      assert.match(breadcrumbs[1], /<ol>[\s\S]*<\/ol>/);
      assert.match(breadcrumbs[1], /<li aria-current="page">[^<]+<\/li>/);
    }
  }
});

test('sticky navigation styling is limited to the top-level menu', () => {
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /body > nav\s*\{[^}]*position: sticky;/);
  assert.doesNotMatch(css, /(?:^|\n)nav\s*\{/);
  assert.match(css, /\.breadcrumbs ol,\s*\.guide-breadcrumb ol\s*\{/);
});

test('the cast iron makers guide is built in both languages and listed in the sitemap', () => {
  const file = 'european-enamelled-cast-iron-makers.html';
  const makers = ['le-creuset', 'cousances', 'staub', 'invicta', 'fontignac', 'descoware', 'dru'];
  for (const locale of ['en', 'fr']) {
    const page = path.join(root, locale, 'guides', file);
    assert.ok(fs.existsSync(page), `${locale}/guides/${file}`);
    const html = fs.readFileSync(page, 'utf8');
    assert.doesNotMatch(html, /\{\{\w+\}\}/, `${locale}: unresolved template token`);
    assert.match(html, /href="vintage-le-creuset\.html"/, `${locale}: link to the Le Creuset guide`);
    assert.match(html, /href="le-creuset-dating-guide\.html"/, `${locale}: link to the dating guide`);
    assert.match(html, /class="guide-section guide-references"/, `${locale}: references section`);
    const ids = [...html.matchAll(/<h2 id="maker-([a-z-]+)"/g)].map(m => m[1]);
    assert.deepEqual(ids, makers, `${locale}: one profile per maker, in order`);
    assert.match(html, /<p class="guide-cta"><a href="\.\.\/archive\/index\.html">/, `${locale}: link to the archive of documented pieces`);
    assert.match(html, /<img [^>]*src="\.\.\/\.\.\/img\/guides\/le-creuset\/archive\/vintage-le-creuset-collection-cook-collect\.jpeg"/,
      `${locale}: the hero has its photograph`);
    const photos = {
      cousances: 'cousances-le-creuset-cast-iron-casserole-dish-mode',
      staub: 'staub-cast-iron-tealight-food-warmer-vintage-19701',
      invicta: 'invicta-cast-iron-rectangular-dish-red-made-in-fra',
      fontignac: 'cocotte-fontignac-vintage-31-cm-fonte-maille'
    };
    for (const [maker, slug] of Object.entries(photos)) {
      const section = html.match(new RegExp(`<section[^>]*aria-labelledby="maker-${maker}"[^>]*>([\\s\\S]*?)</section>`));
      assert.ok(section, `${locale}: ${maker} section`);
      assert.ok(section[1].includes(`src="../../items/${slug}/cover.jpg"`), `${locale}: ${maker} uses the selected cover`);
      assert.ok(fs.existsSync(path.join(root, 'items', slug, 'cover.jpg')), `${maker}: cover exists`);
    }
    assert.doesNotMatch(html, /guide-figure-pending/, `${locale}: no photo placeholders`);
    for (const maker of ['descoware', 'dru']) {
      const section = html.match(new RegExp(`<section[^>]*aria-labelledby="maker-${maker}"[^>]*>([\\s\\S]*?)</section>`));
      assert.ok(section, `${locale}: ${maker} section`);
      assert.doesNotMatch(section[1], /<figure|guide-split/, `${locale}: ${maker} has a text-only layout`);
      assert.match(section[1], /<p>.+<\/p>/, `${locale}: ${maker} retains its description`);
    }
  }
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, new RegExp(`/en/guides/${file.replace(/\./g, '\\.')}<`));
  assert.match(sitemap, new RegExp(`/fr/guides/${file.replace(/\./g, '\\.')}<`));
  // Its card on the Guides index shows the photograph, not a placeholder.
  for (const locale of ['en', 'fr']) {
    const index = fs.readFileSync(path.join(root, locale, 'guides', 'index.html'), 'utf8');
    const card = index.match(new RegExp(`<a class="guide-index-card-link" href="${file.replace(/\./g, '\\.')}">([\\s\\S]*?)</a>`));
    assert.ok(card, `${locale}: card on the index`);
    assert.match(card[1], /<img src="\.\.\/\.\.\/img\/guides\/le-creuset\/archive\/vintage-le-creuset-collection-cook-collect\.jpeg"/, `${locale}: selected archive photograph on the card`);
    assert.doesNotMatch(card[1], /guide-figure-pending/, `${locale}: no placeholder on the card`);
  }
});

test('English commercial home links use the root, while the legacy and FR routes still resolve',()=>{
  const domain='https://cookandcollect.eu';
  for (const [locale, home] of [['en','../../'],['fr','../index.html']]) {
    const effective=locale==='en'?domain+'/':domain+'/fr/index.html';
    const links=(html)=>[...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]);
    for (const group of ['collection','shop']) {
      const prefix=locale+'/'+group+'/';
      const files=fs.readdirSync(path.join(root,prefix)).filter(x=>x.endsWith('.html'));
      assert.ok(files.length>0,prefix);
      for(const file of files) {
        const html=fs.readFileSync(path.join(root,prefix,file),'utf8');
        assert.ok(links(html).includes(home),file);
        if(locale==='en') assert.ok(!links(html).includes('../index.html'),file);
        assert.equal(new URL(home,domain+'/'+prefix+file).href,effective,file);
      }
    }
  }
  assert.ok(fs.readFileSync(path.join(root,'en/index.html'),'utf8').includes('rel="canonical" href="'+domain+'/"'));
});
