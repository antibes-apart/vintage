const {test,expect}=require('@playwright/test');
const shop=require('../../scripts/pseo/archive-release/fondue-component-shopping.cjs');
const proof=require('../../scripts/pseo/archive-release/set-inclusion-evidence.json');
const expectedViews=proof.shelves.find(p=>p.id==='fondue').cards.flatMap(c=>c.observations);
const newlyLinked=['blue-fondue-pot-and-ribbed-plate-on-shared-base','red-long-handled-fondue-pot-with-separate-ring'];

for(const javaScriptEnabled of [true,false]){
 test.describe(`fondue component journey with JS ${javaScriptEnabled?'on':'off'}`,()=>{
  test.use({javaScriptEnabled});
  for(const locale of ['en','fr'])test(`${locale} pinned archive components and distinct current catalogue choices`,async({page})=>{
   const archive=`/${locale}/archive/`, anchor='#cc-set-include-fondue';
   const guide=`/${locale}/guides/`+(locale==='en'?'vintage-le-creuset-fondue-sets.html':'pieces-service-fondue-le-creuset-vintage.html');
   await page.goto(guide);
   const origin=new URL(page.url()).origin;
   await page.locator('a[href="../archive/#cc-set-include-fondue"]').click();
   await expect(page).toHaveURL(origin+archive+anchor);
   const block=page.locator(anchor);
   await expect(block.locator('figure')).toHaveCount(expectedViews.length);
   for(const v of expectedViews){
    const figure=block.locator(`figure:has(img[src="${v.small.path}"])`);
    await expect(figure).toHaveCount(1);
    const image=figure.locator('img');
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(figure.locator('a')).toHaveAttribute('href',v.full.path);
   }
   for(const id of newlyLinked){
    await block.locator(`a[href="${id}.html"]`).click();
    await expect(page).toHaveURL(origin+archive+id+'.html');
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await page.locator('a[href="./#cc-set-include-fondue"]').click();
    await expect(page).toHaveURL(origin+archive+anchor);
   }
   const groups=shop.prepare({root:process.cwd(),catalog:require('../../manifest.json')});
   const stock=page.locator('#cc-fondue-shop-choices');
   const all=[...groups.set,...groups.vessel];
   if(!all.length){await expect(stock).toHaveCount(0);return;}
   await expect(stock).toBeVisible();
   for(const kind of ['set','vessel']){
    const lane=stock.locator(`[data-fondue-shop-kind="${kind}"] .item-card`);
    await expect(lane).toHaveCount(groups[kind].length);
   }
   for(const {item,proof} of all){
    const link=stock.locator(`a[href="../collection/${item.id}.html"]`);
    await expect(link).toHaveCount(1);
    if(!proof.returnLink)continue; // This boxed product retains its earlier distinct #308 return.
    await link.click();
    await expect(page).toHaveURL(origin+`/${locale}/collection/${item.id}.html`);
    await expect(page.locator('[data-purchasable="true"]')).toHaveCount(1);
    await page.locator('a[href="../archive/#cc-set-include-fondue"]').click();
    await expect(page).toHaveURL(origin+archive+anchor);
   }
  });
 });
}

for(const javaScriptEnabled of [true,false]){
 test.describe(`Nomar reference with JS ${javaScriptEnabled}`,()=>{
  test.use({javaScriptEnabled});
  for(const lang of ['en','fr'])test(lang+' opens four distinct component photographs',async({page})=>{
   const archive='/'+lang+'/archive/';
   await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(test.info().project.use.baseURL).origin?route.continue():route.abort());
   await page.goto(archive+'nomar-cast-iron-fondue-set-with-floral-motif-c719f0.html');
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await page.locator('a[href="./#cc-set-include-fondue"]').click();
   const comparison=page.locator('#cc-set-include-fondue [data-fondue-parts]');
   await expect(comparison).toContainText(lang==='en'?'six forks':'six fourchettes');
   for(const [key,file] of Object.entries({ring:/orange-fondue.*view-3/,stand:/grey-fondue.*view-3/,dark:/grey-fondue.*view-2/,floral:/white-floral.*view-3/})){
    const target='#cc-fondue-detail-'+key;
    await comparison.locator('a[href="'+target+'"]').click();
    await expect(page).toHaveURL(new RegExp(target+'$'));
    const img=page.locator(target+' img');
    await expect(img).toBeInViewport();
    await expect(img).toHaveAttribute('src',file);
    await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
 });
}
