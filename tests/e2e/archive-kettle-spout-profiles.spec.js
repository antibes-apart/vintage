'use strict';
const {test,expect}=require('@playwright/test');
const graph=require('../../archive/relationship-graph.json');
const members=graph.typedEdges.filter(e=>e.value==='kettle-spout-profile');
for(const lang of ['en','fr'])test(lang+' follows the canonical kettle spout gallery and back without JS',async({browser,baseURL},info)=>{
 const viewport=info.project.use.viewport;
 const context=await browser.newContext({baseURL,viewport,javaScriptEnabled:false});
 try{
  const path='/'+lang+'/archive/';
  const route=path+'reference-kettle-spout-profiles.html';
  const page=await context.newPage();
  await page.goto(path);
  await page.locator('a[href="reference-kettle-spout-profiles.html"]').first().click();
  await expect(page).toHaveURL(new URL(route,baseURL).href);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  await expect(page.locator('main .archive-hub-banner')).toContainText(lang==='en'?'not available for sale':'non disponibles à la vente');
  await expect(page.locator('main .archive-available')).toHaveCount(0);
  await expect(page.locator('main .archive-grid img')).toHaveCount(members.length);
  const target=members.find(x=>x.specimen.startsWith('round-green')).specimen;
  await page.locator('main .archive-grid a[href="'+target+'.html"]').first().click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await page.locator('main a[href="reference-kettle-spout-profiles.html"]').first().click();
  await expect(page).toHaveURL(new URL(route,baseURL).href);
 }finally{await context.close();}
});
