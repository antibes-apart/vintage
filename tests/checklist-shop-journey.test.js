'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {atExistingShopCta,compose,resolve}=require('../scripts/commerce/shared-placement-preview.cjs');
const {publishedStockSnapshot}=require('../scripts/commerce/internal-ads.cjs');
const {placement}=require('../scripts/commerce/internal-ads-view.cjs');
const root=path.resolve(__dirname,'..'), now=Date.now();
const file='vintage-cocotte-photo-checklist.html';
const original='../shop/vintage-le-creuset.html';
const item=(id,change={})=>({id,title:'Vintage Le Creuset cocotte',fr:{title:'Cocotte vintage Le Creuset'},price:'80 €',
  catalogBrand:'le-creuset',category:'Cocottes',cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],sold:false,directSale:true,...change});
const catalogue={items:[
  item('available-a'), item('available-b'), item('sold',{sold:true}),
  item('curated'), item('unknown',{sold:undefined}), item('other-maker',{catalogBrand:'cousances'}),
  item('other-category',{category:'Fondues'}), item('not-direct',{directSale:false})
],selection:[{id:'curated'}]};

for(const lang of ['en','fr']) {
  const page={kind:'editorial',route:`/${lang}/guides/${file}`}, approvedRoutes=new Set([page.route]);
  const html=()=>fs.readFileSync(path.join(root,page.route.slice(1)),'utf8');
  test(lang+' checklist keeps its category CTA and literal archival references, with one inline mount',()=>{
    if(process.env.CC_CRO_SHARED_ROLLOUT==='0') return;
    const h=html();
    assert.equal(h.split('data-cc-cro-mount="shared"').length,2);
    assert.ok(h.includes(`href="${original}" data-cc-cro-fallback`));
    assert.ok(h.indexOf('cc-cocotte-photo-message')<h.indexOf('data-cc-cro-mount="shared"'));
    assert.ok(h.indexOf('data-cc-cro-mount="shared"')<h.indexOf('href="'+original+'"'));
    assert.equal(h.split('href="'+original+'"').length,2);
    for(const z of ['interior','rim','base','lid']) assert.ok(h.includes(`id="photo-${z}"`));
    assert.match(h,/data-list="guide:vintage-cocotte-photo-checklist"/);
    assert.doesNotMatch(h,/data-cc-cro-slot|data-item-id=|data-cc-cro-pilot=/);
  });
  test(lang+' rehearsal gives only relevant Available cards and leaves no empty recommendation',()=>{
    const source=html().replace(/<div class="cc-cro-shared-wrap"[^>]+><template[^>]+><\/template><\/div>\n/,'')
      .replace(/ data-cc-cro-fallback/g,'');
    const preview=(state,snapshot=publishedStockSnapshot(state,now))=>compose({
      html:source,page,approvedRoutes,manifest:state,snapshot,visitSeed:'test',now
    });
    let r=preview(catalogue);
    assert.equal(r.status,'stock-preview');
    assert.deepEqual(new Set(r.picks),new Set(['available-a','available-b']));
    assert.match(r.html,/noindex,nofollow/);
    assert.match(r.html,/href="\.\.\/shop\/vintage-le-creuset\.html"/);
    assert.doesNotMatch(r.html,/cc-cro-shop-link|track\.js|data-select-item/);
    const sold={...catalogue,items:catalogue.items.map(row=>row.id.startsWith('available-')?{...row,sold:true}:row)};
    for(const run of [preview(sold),preview({items:[],selection:[]}),preview(catalogue,publishedStockSnapshot(catalogue,now-300001))]) {
      assert.equal(run.status,'no-stock');
      assert.doesNotMatch(run.html,/data-cc-cro-slot/);
      assert.match(run.html,/href="\.\.\/shop\/vintage-le-creuset\.html"/);
    }
    const p=placement(catalogue,publishedStockSnapshot(catalogue,now),{...resolve(page,approvedRoutes),format:'inline',visitSeed:'test',now,shopLink:false,selectItem:true});
    assert.match(p,/data-select-item data-item-id="available-[ab]"/);
    assert.doesNotMatch(p,/cc-cro-shop-link/);
  });
}
test('fallback boundary rejects wrong target, no approved target, or an extra promotion',()=>{
  const existing='<section class="guide-section guide-shop guide-shop-empty"><h2>Shop</h2><a href="'+original+'" class="link">Browse</a></section>';
  assert.ok(atExistingShopCta(existing,original,'marker',true).includes('class="link" data-cc-cro-fallback'));
  assert.throws(()=>atExistingShopCta(existing,'../curatedselection','bad'),/Invalid/);
  assert.throws(()=>atExistingShopCta(existing,'../shop/other.html','bad'),/approved fallback/);
  assert.throws(()=>atExistingShopCta(existing+existing,original,'bad'),/boundary changed/);
  assert.throws(()=>atExistingShopCta(existing.replace('</section>','<a class="link" href="../index.html">More</a></section>'),original,'bad'),/approved fallback/);
});
