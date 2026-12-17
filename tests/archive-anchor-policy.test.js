'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {validateArchiveAnchors}=require('../scripts/pseo/archive-release/archive-anchor-policy.cjs');
const root='/site';
const source='/en/guides/test.html',hub='/fr/archive/index.html',ref='/en/archive/example.html';
const markup={
 [source]:'<a href="/fr/archive/#besoin">Read the French archive</a><a href="../archive/example.html#source%2Dmark">Read the mark</a>',
 [hub]:'<section id="besoin">Example</section>',
 [ref]:'<h2 id="source-mark">Exact mark</h2>'
};
const run=(data=markup,paths=Object.keys(data))=>validateArchiveAnchors(root,new Map(paths.map(k=>[k,k.slice(1)])),{
 read:file=>{assert.ok(Object.hasOwn(data,file.slice(root.length)));return data[file.slice(root.length)];}
});
test('staged archive fragments resolve to exactly one parsed ID across archive owners',()=>{
 assert.equal(run(),2);
 assert.equal(run({...markup,[source]:markup[source]+
  '<a href="https://example.com/fr/archive/#not-ours">External</a>'+
  "<script>const text = '<a href=\"/fr/archive/#not-an-anchor\">';</script>"+
  '<!-- <a href="/fr/archive/#comment">Comment</a> -->'}),2);
});
test('archive anchor gate rejects missing release routes, missing/duplicate IDs, and wrong protocol',()=>{
 for(const bad of [
  ()=>run(markup,[source,hub]),
  ()=>run({...markup,[ref]:'<div data-id="source-mark">Not the ID</div>'}),
  ()=>run({...markup,[ref]:markup[ref]+'<h3 id="source-mark">Duplicate</h3>'}),
  ()=>run({...markup,[source]:'<a href="http://cookandcollect.eu/fr/archive/#besoin">Not HTTPS</a>'})
 ])assert.throws(bad,/Public archive fragment must resolve exactly once/);
});
