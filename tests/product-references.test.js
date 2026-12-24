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

const {sizeShopLink, renderShop} = require('../scripts/pseo/shop-model-comparisons.cjs');
const pair = require('../scripts/pseo/size-guides-fr.json')[0].specimens;
const catalogue = JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).items;
const regular = pair.map(row => catalogue.find(item => item.id === row.id));

test('Cousances 24 comparison switches off with either listing or photo, keeping neutral sold evidence', () => {
  const options = {code:'en',category:'vintage-cousances',root,strings:{},isPurchasable:()=>true,guideExists:()=>false};
  const eligible = regular.every(item => item && !item.sold && !item.curated && item.directSale);
  for (const patch of [{}, {sold:true}, {hidden:true}, {curated:true}, {directSale:false}, {reserved:true}, {images:[]}]) {
    const items = [regular[0], {...regular[1], ...patch}];
    const active = eligible && !Object.keys(patch).length;
    assert.equal(renderShop({...options,items}).includes('id="compare-cousances-24"'),active);
    assert.equal(!!sizeShopLink({...options,items,id:items[0].id}),active);
  }
  for (const [i,row] of pair.entries()) {
    const item = {...regular[i],sold:true};
    for (const code of ['fr','en']) {
      const html = productReference({item,code,root});
      assert.match(html,/24–25 cm/);
      for (const [file] of [row.markPhoto,row.tapePhoto]) assert.ok(html.includes('../../items/'+row.id+'/'+file));
      assert.doesNotMatch(html,/Available|Disponible/);
    }
  }
});

test('French 24 guide contrasts the released grey reference with the two measured listings', () => {
  const html = fs.readFileSync(path.join(root,'fr/guides/cocotte-cousances-24-dimensions.html'),'utf8');
  assert.match(html,/22 ou 32/);
  const archive = 'grey-round-cousances-cocotte-with-ribbed-base-and-24-lid.html';
  assert.equal(html.split('../archive/'+archive).length,2);
  assert.match(fs.readFileSync(path.join(root,'fr/archive',archive),'utf8'),/24, COUSANCES et MADE IN FRANCE/);
});
