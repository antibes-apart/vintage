'use strict';

const {test, expect}=require('@playwright/test');
const itemId='le-creuset-26-cast-iron-dutch-oven-cream-ivory-mad';
const guide='vintage-cocotte-photo-checklist';
const fallback='../shop/vintage-le-creuset.html';
const fixture=(id,change={})=>({id,title:'Vintage Le Creuset cocotte',fr:{title:'Cocotte vintage Le Creuset'},price:'90 €',catalogBrand:'le-creuset',
  category:'Cocottes',cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],sold:false,directSale:true,...change});
const stock=available=>({version:1,items:[
  fixture(itemId,{sold:!available}),fixture('curated'),
  fixture('wrong-brand',{catalogBrand:'cousances'}),
  fixture('wrong-category',{category:'Fondues'}),
  fixture('unknown',{sold:null})
],selection:[{id:'curated'}]});

for(const lang of ['en','fr']) {
  test(lang+' buyer can open an eligible product and the existing purchase entry point',async({page})=>{
    const route=`/${lang}/guides/${guide}.html`;
    await page.route('**/internal-ads-catalogue.json',r=>r.fulfill({json:stock(true)}));
    await page.route('**/events',r=>r.fulfill({status:200,body:''}));
    await page.goto(route);
    const cards=page.locator('[data-cc-cro-slot="inline"] a.cc-cro-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('href',`/${lang}/collection/${itemId}.html`);
    await expect(cards.first()).toHaveAttribute('data-item-id',itemId);
    await expect(page.locator('[data-cc-cro-fallback]')).toHaveAttribute('href',fallback);
    await expect(page.locator('.cc-cro-shop-link')).toHaveCount(0);
    await expect(page.locator('#cc-cocotte-photo-message')).toBeVisible();
    await expect(page.locator('#photo-rim a')).toHaveAttribute('href',/\.\.\/archive\//);
    await cards.first().click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/collection/${itemId}\\.html$`));
    await expect(page.locator('[data-enquiry="purchase"]')).toBeVisible();
    const seen=await page.evaluate(()=>window.dataLayer?.find(e=>e.event==='view_item'));
    expect(seen).toMatchObject({item_id:itemId,list:`guide:${guide}`});
  });
  test(lang+' same-visit stock transition removes card and restores fallback focus',async({page})=>{
    let available=true;
    await page.clock.install();
    await page.route('**/internal-ads-catalogue.json',r=>r.fulfill({json:stock(available)}));
    await page.goto(`/${lang}/guides/${guide}.html`);
    await page.clock.runFor(2000);
    const card=page.locator('a.cc-cro-card');
    await expect(card).toHaveCount(1);
    await card.focus();
    available=false;
    const refill=page.waitForResponse(r=>r.url().endsWith('/internal-ads-catalogue.json'));
    await page.clock.fastForward(240100);
    await refill;
    await expect(card).toHaveCount(0);
    await expect(page.locator('[data-cc-cro-fallback]')).toBeFocused();
    await expect(page.locator('#photo-interior')).toBeVisible();
  });
}
