'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const engine=require('../scripts/pseo/localized-evidence-guides.cjs');
const root=path.resolve(__dirname,'..');
const guide=engine.registered().find(x=>x.slug==='alte-bratpfanne-griff-pruefen');
const dutch=engine.registered().find(x=>x.slug==='vintage-koekenpan-handvat-controleren');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('German pan-handle buying guide reuses four approved views and archive destinations, not stock',()=>{
 assert.equal(guide.locale,'de');
 const refs=engine.evidence(root,guide), nl=engine.evidence(root,dutch);
 assert.equal(refs.length,3);
 assert.deepEqual(refs.map(c=>c.specimen),nl.map(c=>c.specimen));
 assert.deepEqual(refs.flatMap(c=>c.views.map(v=>v.src)),nl.flatMap(c=>c.views.map(v=>v.src)));
 const html=read(guide.route);
 assert.match(html,/<html lang="de">/);
 assert.match(html,/Stielansatz an der Pfanne/);
 assert.match(html,/stehen nicht zum Verkauf/);
 assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu'+guide.route+'"'));
 assert.doesNotMatch(html,/rel="alternate"|hreflang|noindex|koekenpan|data-item-id=|€|\/collection\/[^"<]+\.html/);
 assert.equal([...html.matchAll(/<img /g)].length,4);
 for(const {specimen} of refs)assert.match(read('/en/archive/'+specimen+'.html'),/archive-not-for-sale/);
});

test('German pan-handle photo guide is a single main-sitemap route, discovered by both guide indexes',()=>{
 const loc='<loc>https://cookandcollect.eu'+guide.route+'</loc>';
 assert.equal(read('sitemap.xml').split(loc).length,2);
 assert.ok(!read('sitemap-archive.xml').includes(guide.route));
 for(const lang of ['en','fr']) assert.ok(read(lang+'/guides/index.html').includes('<a href="'+guide.route+'" lang="de">'));
 assert.ok(read(guide.route).includes('href="/en/shipping.html"'));
});
