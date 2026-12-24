'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renderShop,lidInspection}=require('../scripts/pseo/shop-model-comparisons.cjs');
const [group]=require('../scripts/pseo/shop-visual-comparisons.json');
const strings={collectionStatusAvailable:'Available',collectionStatusSold:'Sold',collectionStatusNotForSale:'Not for sale'};
const rows=group.items.map((row,i)=>({id:row.id,sold:i===2,directSale:true,images:row.views.map(v=>'items/'+row.id+'/'+v.file)}));
const render=items=>renderShop({code:'en',category:group.category,items,isPurchasable:item=>!item.sold,strings,guideExists:()=>false});
test('photo comparison uses the reviewed photos; sold specimen is evidence, not stock',()=>{
  const text=render(rows);
  assert.match(text,/Blue Doufeu<\/a> <span>\(Sold\)/);
  assert.equal((text.match(/\(Available\)/g)||[]).length,2);
  assert.equal((text.match(/href="\.\.\/\.\.\/items\//g)||[]).length,8);
  assert.doesNotMatch(text,/data-purchase|Offer|Add to cart/);
  assert.equal(render([rows[0],{...rows[1],images:[]}]),'');
  assert.equal(render([rows[0],{...rows[1],hidden:true}]),'');
});
test('both generated Cousances owners publish the same stock-neutral module without new canonicals',()=>{
  for(const locale of ['en','fr']){
    const path=locale+'/shop/vintage-cousances.html';
    const html=fs.readFileSync(path,'utf8');
    assert.match(html,/id="compare-doufeu-lids-and-marks" data-visual-comparison/);
    const section=html.match(/<section[^>]*data-visual-comparison.*?<\/section>/s)[0];
    assert.match(section,locale==='en'?/Blue Doufeu<\/a> <span>\(Sold\)/:/Doufeu bleue<\/a> <span>\(Vendu\)/);
    assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+path+'"'));
    const stock=html.split('data-list="category:vintage-cousances"')[1];
    assert.ok(!stock.includes('data-item-id="'+group.items[2].id+'"'));
  }
  assert.doesNotMatch(fs.readFileSync('en/shop/vintage-le-creuset.html','utf8'),/data-visual-comparison/);
});

test('designer owners reuse the same renderer for both curated 25 examples',()=>{
  for(const locale of ['en','fr']){
    const html=fs.readFileSync(locale+'/shop/designer-cookware.html','utf8');
    assert.match(html,/id="compare-la-mama-coquelle-25" data-visual-comparison/);
    const section=html.match(/<section[^>]*data-visual-comparison.*?<\/section>/s)[0];
    assert.match(section,/25/);
    assert.equal((section.match(/href="\.\.\/\.\.\/selection\//g)||[]).length,4);
    assert.match(section,/La Mama/);assert.match(section,/La Coquelle/);
    assert.doesNotMatch(section,/compare-doufeu/);
  }
});

test('Doufeu evidence requires the exact gallery and confirmed regular or sold status', () => {
  const panel = item => lidInspection({item,code:'en',root:process.cwd()});
  for (const row of rows) {
    assert.equal((panel(row).match(/<figure /g)||[]).length,2);
    for (const patch of [{hidden:true},{curated:true},{sold:undefined},{sold:false,directSale:false},
      {sold:false,reserved:true},{images:row.images.slice(1)}]) {
      const changed = {...row,...patch};
      assert.equal(panel(changed),'');
      assert.ok(!render(rows.map(item => item === row ? changed : item)).includes(row.id+'.html'));
    }
  }
  assert.match(panel(rows[0]),/Neither view shows the underside/);
  assert.match(panel(rows[1]),/ribbed base of the pot for the number 12/);
  assert.match(panel(rows[2]),/one blue oval pot/);
  assert.doesNotMatch(panel(rows[2]),/Available|enquire|purchase/);
});

for (const code of ['en','fr']) test(code+' Doufeu comparisons return to the exact two reviewed views', () => {
  const shop=fs.readFileSync(code+'/shop/vintage-cousances.html','utf8');
  for (const row of group.items) {
    const file=code+'/collection/'+row.id+'.html';
    const html=fs.readFileSync(file,'utf8');
    assert.ok(shop.includes('../collection/'+row.id+'.html#doufeu-lid-views'));
    assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+file+'"'));
    assert.equal(html.split('id="doufeu-lid-views"').length,2);
    assert.equal(html.split('vintage-le-creuset.html#doufeu-water-lid').length,2);
    const section=html.match(/id="doufeu-lid-views"[^>]*>([\s\S]*?)<\/section>/)[1];
    for (const view of row.views.filter(v=>v.surface!=='base')) {
      assert.ok(section.includes('src="../../items/'+row.id+'/'+view.file+'"'));
      assert.ok(section.includes(view.text[code]));
    }
  }
});
