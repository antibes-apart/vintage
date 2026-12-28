'use strict';
const {test,expect}=require('@playwright/test');
const {targets}=require('../../scripts/pseo/archive-release/sold-reference-context.cjs');
test.use({javaScriptEnabled:false});
for(const locale of ['en','fr'])for(const [id,target] of Object.entries(targets)){
 test('sold reference reaches existing archive without JavaScript '+locale+' '+target.owner,async({page})=>{
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8081/')?r.continue():r.abort());
   await page.goto('/'+locale+'/collection/'+id+'.html');
   await expect(page.locator('.sold-badge')).toBeVisible();
   await expect(page.locator('[data-enquiry="purchase"],[data-enquiry="offer"]')).toHaveCount(0);
   const link=page.locator('[data-cc-sold-reference] a');
   await expect(link).toBeVisible();
   await link.click();
   await expect(page).toHaveURL(new RegExp('/'+locale+'/archive/reference-'+target.owner+'\\.html$'));
   await expect(page.locator('h1')).toBeVisible();
   await expect(page.locator('body')).toHaveAttribute('data-page','archive-hub');
 });
 test('old item route static fallback reaches sold canonical '+locale+' '+target.owner,async({page})=>{
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8081/')?r.continue():r.abort());
   await page.goto('/'+locale+'/item.html?id='+id);
   await expect(page.locator('.legacy-loading')).toBeHidden();
   const fallback=page.locator('#item-detail a[href="sold.html"]');
   await expect(fallback).toBeVisible();
   await fallback.click();
   const item=page.locator('a.item-card[data-item-id="'+id+'"]');
   await expect(item).toBeVisible();
   await item.click();
   await expect(page).toHaveURL(new RegExp('/'+locale+'/collection/'+id+'\\.html$'));
   await expect(page.locator('.sold-badge')).toBeVisible();
 });
}
