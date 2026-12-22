'use strict';
const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const id='vintage-le-creuset-cast-iron-saucepan-orange-new-n';
for(const javaScriptEnabled of [true,false]){
 test.describe('Orange saucepan shape distinction (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  for(const l of ['en','fr'])test(l+' buyer can distinguish saucepan from cocotte and reach current catalogue without fixed alternative',async({page,baseURL})=>{
   await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   const product='/'+l+'/collection/'+id+'.html',shop='/'+l+'/shop/vintage-le-creuset.html';
   await page.goto(product);
   const aid=page.locator('#cc-item-buyer-checks');
   const item=JSON.parse(fs.readFileSync('manifest.json','utf8')).items.find(x=>x.id===id);
   if(item.sold||!item.directSale||item.curated){await expect(aid).toHaveCount(0);return;}
   await expect(aid).toBeVisible();
   await aid.locator('summary').click();
   await expect(aid).toContainText(l==='en'?'one side handle':'un seul manche');
   await expect(aid.locator('a')).toHaveCount(1);
   await expect(aid.locator('a')).toHaveAttribute('href','../shop/vintage-le-creuset.html');
   await aid.locator('a').click();
   await expect(page).toHaveURL(new URL(shop,baseURL).href);
   await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+shop);
  });
 });
}
