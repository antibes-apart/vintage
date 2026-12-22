'use strict';
const {test,expect}=require('@playwright/test');
const oval='orange-oval-cocotte-e-marked-lid-and-ribbed-base';
const round='round-chartreuse-cocotte-flat-ended-handles';
for(const js of [true,false])test.describe('Shape and handle exact comparison JS '+js,()=>{
 test.use({javaScriptEnabled:js});
 for(const lang of ['en','fr'])for(const shape of ['round','oval'])test(lang+' '+shape+' gallery shows exact separate handle forms and no Offer',async({page,context,baseURL})=>{
  const origin=new URL(baseURL).origin;
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
  const parent='/'+lang+'/archive/';
  await page.goto(parent+'vintage-'+shape+'-cookware.html');
  const section=page.locator('#cc-cocotte-shape-handle-evidence');
  await expect(section).toHaveCount(1);
  await expect(section.locator('img')).toHaveCount(3);
  for(const slug of [round,oval])await expect(section.locator('a[href="'+slug+'.html"]')).toHaveCount(1);
  await expect(section.locator('a[href="/img/archive-specimens/'+oval+'/view-4.webp"]')).toHaveCount(1);
  await expect(section.locator('a[href="/img/archive-specimens/'+oval+'/view-5.webp"]')).toHaveCount(1);
  if(shape==='oval')expect(await page.locator('a[href="'+oval+'.html"]').count()).toBeGreaterThan(1);
  await section.locator('a[href="'+oval+'.html"]').click();
  await expect(page).toHaveURL(origin+parent+oval+'.html');
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  expect((await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ')).not.toContain('"@type":"Offer"');
 });
});
