const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { renderFondueGuide } = require('../scripts/render-fondue-guide');
const data = require('../guide-fondue-pilot.json');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const occurrences = (source, part) => source.split(part).length - 1;
const template = read('templates/guides/fondue-pilot.html');

test('one English fondue guide, linked and indexable without an invented translation', () => {
  const page = read(data.route);
  assert.match(page, /<html lang="en">/);
  assert.ok(page.includes('<link rel="canonical" href="https://cookandcollect.eu/' + data.route + '">'));
  assert.doesNotMatch(page, /noindex|\bhreflang=|data-api=|\{\{\w+\}\}/i);
  assert.equal(occurrences(read('sitemap.xml'), '<loc>https://cookandcollect.eu/' + data.route + '</loc>'), 1);
  assert.equal(occurrences(read('en/guides/index.html'), data.route), 1);
  assert.equal(occurrences(read('fr/guides/index.html'), data.route), 0);
  assert.equal(occurrences(page, '<strong>Limit:</strong>'), 3);
  assert.equal(occurrences(page, '<img src="../../items/'), 3);
  assert.equal(occurrences(page, '<a href="../../items/'), 7);
  assert.match(page, /Four photographs to ask for/);
  assert.match(page, /href="\.\.\/shop\/vintage-le-creuset\.html"/);
});

test('missing, duplicate or unsafe records cannot silently enter the fondue guide', () => {
  const edit = replacement => ({ ...data, models: [replacement, ...data.models.slice(1)] });
  assert.throws(() => renderFondueGuide(root, edit({ ...data.models[0], id: data.models[1].id }), template), /Incomplete|Invalid/);
  assert.throws(() => renderFondueGuide(root, edit({ ...data.models[0], sources: [['fake', '../17.jpg'], ['grate', '10.jpg']] }), template), /Invalid fondue photograph/);
  assert.throws(() => renderFondueGuide(root, edit({ ...data.models[0], sources: [['missing', '99.jpg'], ['grate', '10.jpg']] }), template), /Invalid fondue photograph/);
  assert.throws(() => renderFondueGuide(root, edit({ ...data.models[0], limitation: '' }), template), /Incomplete/);
  assert.match(renderFondueGuide(root, edit({ ...data.models[0], name: '<test>' }), template), /&lt;test&gt;/);
});

test('Paon buying guide reports the particular photographed contents and pot size without attributing the entire set', () => {
  const id = 'vintage-le-creuset-paon-fondue-set-made-in-france';
  const source = JSON.parse(read('items/' + id + '/info.json'));
  assert.match(source.description, /pot with its lid, a stand, forks and matching divided plates/);
  assert.match(source.description, /13 cm high and 14 cm in diameter/);
  assert.match(source.description, /One plate shows the words LE CREUSET and MADE IN FRANCE/);
  const page = read(data.route);
  assert.match(page, /pot with lid, a stand, forks and matching divided plates/);
  assert.match(page, /approximately 13 cm high and 14 cm in diameter/);
  assert.match(page, /maker mark belongs to the plate/);
  assert.match(page, /does not identify every component or establish the original factory contents or a production date/);
  assert.equal(occurrences(page, 'href="../collection/' + id + '.html"'), 1);
});
