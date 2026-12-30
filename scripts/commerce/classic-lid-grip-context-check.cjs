const assert = require('node:assert/strict');
const fs = require('node:fs');
const links = [
 'https://www.usmodernist.org/HG/HG-1969-02.pdf#page=85',
 'https://www.usmodernist.org/HG/HG-1970-06.pdf#page=100',
 'https://www.usmodernist.org/AH/AH-1973-12.pdf#page=49'
];
for (const lang of ['en','fr']) {
 const html = fs.readFileSync(lang+'/guides/le-creuset-dating-guide.html','utf8');
 const start='<!--cc-classic-lid-grip-context-->', end='<!--/cc-classic-lid-grip-context-->';
 assert.equal(html.split(start).length,2); assert.equal(html.split(end).length,2);
 const section=html.split(start)[1].split(end)[0];
 assert.equal((section.match(/<a /g)||[]).length,3);
 for (const link of links) assert.ok(section.includes('href="'+link+'"'));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.includes('dating-classic-lid-grips'));
 console.log(lang+': three exact source locators, unique IDs');
}
