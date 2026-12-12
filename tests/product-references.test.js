'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {productReference}=require('../scripts/pseo/shop-model-comparisons.cjs');
const [profile]=require('../scripts/pseo/product-references.json');
const root=path.resolve(__dirname,'..');
const id=profile.specimenId;
const images=[profile.reference.source,...profile.measurements.map(x=>x.source)].map(x=>'items/'+id+'/'+x.file);

test('reviewed stock and sold records share the same neutral reference; an unknown listing cannot inherit it',()=>{
  const item={id,images};
  const shown=productReference({item,code:'en',root});
  assert.match(shown,/Mark visible.*<strong>26<\/strong> on the underside/);
  assert.match(shown,/excluding handles: approximately 26 cm/);
  assert.match(shown,/does not confirm lid fit or capacity/);
  assert.equal(productReference({item:{...item,sold:true},code:'en',root}),shown);
  assert.equal(productReference({item:{...item,id:'another-26'},code:'en',root}),'');
  assert.equal(productReference({item:{id,images:[]},code:'en',root}),'');
  const markOnly=productReference({item:{id,images:[images[0]]},code:'en',root});
  assert.match(markOnly,/Mark visible/);
  assert.doesNotMatch(markOnly,/26 cm/);
});

test('both generated canonicals link the same owned evidence already in gallery',()=>{
  for(const code of ['fr','en']){
    const url=code+'/collection/'+id+'.html';
    const html=fs.readFileSync(path.join(root,url),'utf8');
    assert.match(html,/data-product-reference/);
    assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+url+'"'));
    for(const file of images) assert.ok(html.includes('href="../../'+file+'"'));
  }
});
