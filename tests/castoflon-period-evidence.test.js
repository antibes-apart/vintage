const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sources = [
  'https://www.usmodernist.org/HG/HG-1964-06.pdf#page=153',
  'https://www.usmodernist.org/HG/HG-1964-06.pdf#page=157',
  'https://www.latimes.com/archives/la-xpm-1987-11-05-fo-18564-story.html',
  'https://www.lemonde.fr/archives/article/1983/08/12/ustensiles-a-tout-faire_2825854_1819218.html',
  'https://archives.lincolncountynm.gov/wp-content/uploads/publications/RUIDOSO%20NEWS/1984-12-17.pdf#page=9',
];
for (const locale of ['en','fr']) test(`Castoflon documentary scope is preserved in ${locale}`, () => {
  const html = fs.readFileSync(`${locale}/guides/le-creuset-dating-guide.html`, 'utf8');
  const section = html.match(/<div class="guide-subsection" id="cc-castoflon-mark">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(section);
  assert.match(section,/CASTOFLON/);
  assert.match(section,/1964/); assert.match(section,/Cast-O-Flon/); assert.match(section,/1983/); assert.match(section,/1984/);
  assert.match(section,locale === 'en' ? /not an individual pan or the first use/ : /pas un exemplaire ni le premier emploi/);
  assert.match(section,locale === 'en' ? /Interior colour or exterior enamel alone is insufficient/i : /La couleur de l’intérieur ou de l’émail extérieur ne suffit pas/i);
  const sourceEntry = html.match(/<dt id="cc-castoflon-sources">([\s\S]*?)<\/dd>/)?.[1];
  assert.ok(sourceEntry); assert.match(sourceEntry,/1987/); assert.match(sourceEntry,/Glissemail/);
  assert.match(sourceEntry, locale === 'en' ? /grey non-stick interior/ : /intérieur gris antiadhésif/);
  assert.match(sourceEntry, locale === 'en' ? /do not establish formula continuity/ : /ni la continuité d’une formulation/);
  assert.match(section, /href="#cc-castoflon-sources"/);
  assert.equal((html.match(/id="cc-castoflon-sources"/g)||[]).length,1);
  for(const source of sources) assert.ok(html.includes(`href="${source}"`));
  assert.ok(html.includes(`href="https://cookandcollect.eu/${locale}/guides/le-creuset-dating-guide.html"`));
  assert.ok(html.includes(`href="https://cookandcollect.eu/${locale==='fr'?'en':'fr'}/guides/le-creuset-dating-guide.html"`));
  assert.doesNotMatch(section,/\b(1962)\b|\b26\b|<img|\bPTFE\b/);
});
