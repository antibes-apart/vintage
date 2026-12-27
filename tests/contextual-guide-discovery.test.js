'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {contextualDiscovery}=require('../scripts/pseo/localized-evidence-guides.cjs');
const domain='https://cookandcollect.eu';
const pairs=[
 ['/en/guides/vintage-le-creuset.html','/en/guides/vintage-cocotte-photo-checklist.html'],
 ['/fr/guides/vintage-le-creuset.html','/fr/guides/vintage-cocotte-photo-checklist.html'],
 ['/fr/guides/vintage-le-creuset.html','/pt/guides/cacarola-ferro-fundido-usada-verificar-esmalte.html'],
 ['/en/guides/le-creuset-dating-guide.html','/nl/guides/vintage-le-creuset-braadpan-markeringen.html'],
 ['/fr/guides/european-enamelled-cast-iron-makers.html','/de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html'],
 ['/en/guides/vintage-le-creuset-fondue-sets.html','/es/guides/fondue-vintage-soporte-quemador.html']
];
const shell=(donor,body='') => '<link rel="canonical" href="'+domain+donor+'"><main>'+body+'</main>';
test('six contextual target routes are exact and idempotent',()=>{
 for(const [donor,target] of pairs){
  const html=contextualDiscovery(shell(donor),donor);
  assert.equal(html.split('href="'+target+'"').length,2);
  assert.equal(contextualDiscovery(html,donor),html);
  assert.equal((html.match(/data-contextual-guide-link/g)||[]).length,pairs.filter(p=>p[0]===donor).length);
 }
});
test('existing relative links remain unchanged and no unrelated routes change',()=>{
 const [donor,target]=pairs[0];
 const html=shell(donor,'<a href="'+target.split('/').pop()+'">Existing</a>');
 assert.equal(contextualDiscovery(html,donor),html);
 const other=shell('/en/guides/other.html');
 assert.equal(contextualDiscovery(other,'/en/guides/other.html'),other);
});
test('donor safeguards fail closed on changed canonical or missing main',()=>{
 const [donor]=pairs[0];
 assert.throws(()=>contextualDiscovery(shell('/wrong.html'),donor),/canonical changed/);
 assert.throws(()=>contextualDiscovery(shell(donor).replace('</main>',''),donor),/boundary changed/);
});

test('preserves the article/main boundary required by archive-owner navigation',()=>{
 const [donor,target]=pairs[pairs.length-1];
 const html=shell(donor,'<article><p>Existing content</p></article>\n  ');
 const next=contextualDiscovery(html,donor);
 assert.match(next,/<\/article>\s*<\/main>/i);
 assert.ok(next.indexOf('href="'+target+'"')<next.indexOf('</article>'));
 assert.ok(next.includes('<p>Existing content</p>'));
 assert.equal(contextualDiscovery(next,donor),next);
});
