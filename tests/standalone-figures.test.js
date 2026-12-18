'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readFigures } = require('../scripts/pseo/archive-release/standalone-figures.cjs');
const rows = require('../scripts/pseo/archive-release/standalone.json');

const root = path.join(__dirname, '..');
const row = rows.find(x => x.intentId === 'ch-vessel-marking-pt');
const read = p => fs.readFileSync(path.join(root,p.slice(1)), 'utf8');
const verify = p => read(p).includes('rel="canonical" href="https://cookandcollect.eu'+p+'"');

test('standalone pairs require the real owner, gallery membership and exact unique photo bytes', () => {
  assert.equal(readFigures(root,row,verify,read),true);
  assert.equal(readFigures(root,row,()=>false,read),false);
  assert.equal(readFigures(root,row,verify,()=>'<html></html>'),false);
  for (const change of [
    r=>r.sections[0].figures.pop(),
    r=>r.sections[0].figures[0].sha256='0'.repeat(64),
    r=>r.sections[0].figures[0].source=r.sections[1].figures[0].source,
    r=>r.sections[0].figures[0].width=0,
    r=>r.sections[0].figures[0].path='/selection/../private.jpg',
    r=>r.sections[0].figures[1]=r.sections[0].figures[0]
  ]) {
    const changed = structuredClone(row);
    change(changed);
    assert.equal(readFigures(root,changed,verify,read),false);
  }
});

test('Portuguese canonical is crawlable, linked once, with three native evidence pairs and no stock claims', () => {
  const page=read(row.route);
  assert.match(page,/<html lang="pt">/);
  assert.ok(page.includes('rel="canonical" href="https://cookandcollect.eu'+row.route+'"'));
  assert.doesNotMatch(page,/noindex|\bhreflang="(?:fr|it|de|es)"|\b(?:in_stock|OutOfStock)|checkout|Produto disponível/i);
  assert.equal((page.match(/class="guide-figure-pair"/g)||[]).length,3);
  assert.equal((page.match(/<figcaption>/g)||[]).length,6);
  for(const figure of row.sections.flatMap(s=>s.figures)){
    assert.ok(page.includes('<img src="'+figure.path+'" width="'+figure.width+'" height="'+figure.height+'" loading="lazy" decoding="async"'));
  }
  assert.equal(read('/sitemap.xml').split('https://cookandcollect.eu'+row.route).length,2);
  assert.ok(read('/en/guides/index.html').includes('href="'+row.route+'" hreflang="pt" lang="pt"'));
});
