'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {test}=require('node:test');
const {renderRelatedReference}=require('../scripts/pseo/reference-navigation.cjs');
const rows=require('../scripts/pseo/reference-navigation.json');
const [a,b]=rows;
const live=new Set([a.from,b.from]);

test('links the different Cousances collector questions without touching page ownership',()=>{
  assert.match(renderRelatedReference(a.from,live,rows),/href="cocotte-cousances-24-dimensions\.html"/);
  assert.match(renderRelatedReference(b.from,live,rows),/href="european-enamelled-cast-iron-makers\.html#cousances-modele-16"/);
  assert.equal(renderRelatedReference(a.from,new Set([a.from]),rows),'');
  assert.equal(renderRelatedReference(b.from,new Set([a.from]),rows),'');
});

test('rejects spoofed, cross-language, self, fragmented and duplicate links; escapes label',()=>{
  for (const to of ['//example.com/fr/guides/example.html','/en/guides/example.html',a.from,'/fr/guides/example.html#foo'])
    assert.throws(()=>renderRelatedReference(a.from,live,[{...a,to}]),/Invalid related reference/);
  assert.throws(()=>renderRelatedReference(a.from,live,[{...a,fragment:'bad"'}]),/Invalid related reference/);
  assert.throws(()=>renderRelatedReference(a.from,live,[a,a]),/Duplicate related reference/);
  assert.match(renderRelatedReference(a.from,live,[{...a,label:'Test < b & c'}]),/Test &lt; b &amp; c/);
});

test('actual generated guides have reciprocal contextual links and unchanged index ownership',()=>{
  for (const row of rows) {
    const html=fs.readFileSync(row.from.slice(1),'utf8');
    assert.match(html,/data-related-reference/);
    const target=row.to.split('/').pop()+(row.fragment?'#'+row.fragment:'');
    assert.ok(html.includes('href="'+target+'"'));
    if(row.fragment) assert.ok(fs.readFileSync(row.to.slice(1),'utf8').includes('id="'+row.fragment+'"'));
    assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu'+row.from+'"'));
  }
  assert.doesNotMatch(fs.readFileSync('en/guides/european-enamelled-cast-iron-makers.html','utf8'),/data-related-reference/);
});
