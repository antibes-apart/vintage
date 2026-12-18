'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' archive title search finds exact record and clears by keyboard at 320px',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.goto('/'+l+'/archive/');
 const area=page.locator('#cc-archive-finder');
 await expect(area).toBeVisible();
 const input=area.locator('#cc-archive-query');
 await input.fill(l==='fr'?'bouilloire blanche':'white kettle');
 await expect(area.locator('a[href="/'+l+'/archive/white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html"]')).toBeVisible();
 await input.fill('zzznotacatalogueword');
 await expect(area.locator('ul li')).toHaveCount(0);
 await expect(area.getByRole('status')).toContainText(l==='fr'?'Aucun titre':'No title');
 await area.getByRole('button').focus();
 await page.keyboard.press('Enter');
 await expect(input).toHaveValue('');
 await expect(input).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
test.describe('archive without JavaScript',()=>{
 test.use({javaScriptEnabled:false});
 test('existing archive links remain without finder',async({page})=>{
  await page.goto('/en/archive/');
  await expect(page.locator('#cc-archive-finder')).toBeHidden();
  await expect(page.locator('a[href="white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html"]').first()).toHaveCount(1);
 });
});

for(const l of ['en','fr'])test(l+' archive facets and show-more reach existing reference pages without a new URL',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 const landing='/'+l+'/archive/';
 await page.goto(landing);
 const area=page.locator('#cc-archive-finder'),type=area.locator('#cc-archive-type'),
  group=area.locator('#cc-archive-group'),list=area.locator('ul li'),more=area.locator('#cc-archive-more');
 await expect(type).toBeVisible();
 await type.selectOption('cocottes');
 await expect(list).toHaveCount(8);
 await expect(more).toBeVisible();
 await more.focus();
 await page.keyboard.press('Enter');
 await expect(list.nth(8).locator('a')).toBeFocused();
 expect(await list.count()).toBeGreaterThan(8);
 for(const link of await area.locator('ul a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))){
  expect(link.startsWith(landing)).toBe(true);
  expect(link.endsWith('.html')).toBe(true);
 }
 await group.selectOption('le-creuset');
 await expect(list.first()).toBeVisible();
 await expect(page).toHaveURL(new RegExp(landing+'$'));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 const destination=await list.first().locator('a').getAttribute('href');
 await list.first().locator('a').click();
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+destination);
 await page.goBack();
 await area.locator('#cc-archive-clear').click();
 await expect(type).toHaveValue('');
 await expect(group).toHaveValue('');
 await expect(area.locator('#cc-archive-query')).toBeFocused();
});

for(const l of ['en','fr'])for(const width of [320,1440])test(l+' gallery result opens the actual photo at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:740});
 const hub='/'+l+'/archive/';
 for(const family of ['archive-fondue-sets','vintage-grill-plates-and-pans']){
  await page.goto(hub);
  const existing=page.locator('#cc-archive-gallery-directory [data-cc-gallery-index="'+family+'"] a').first();
  const href=await existing.getAttribute('href'), title=(await existing.textContent()).trim();
  const finder=page.locator('#cc-archive-finder'), result=finder.locator('a[href="'+hub+href+'"]');
  await finder.locator('#cc-archive-query').fill(title);
  await expect(result).toHaveCount(0);
  await finder.locator('#cc-archive-photos').check();
  await expect(result).toBeVisible();
  await expect(result).toContainText(l==='fr'?'(en galerie)':'(gallery example)');
  await result.click();
  const target=page.locator('#'+href.split('#')[1]);
  await expect(target).toBeVisible();
  await expect(target.locator('.archive-gallery-status')).toBeVisible();
 }
});

for(const l of ['en','fr'])test(l+' literal mark finder reaches the recorded lid, without guessing other stock',async({page},info)=>{
 await page.setViewportSize({width:info.project.name==='mobile-chromium'?320:1440,height:840});
 const base='/'+l+'/archive/';
 await page.goto(base);
 const area=page.locator('#cc-archive-finder'),input=area.locator('#cc-archive-query'),results=area.locator('ul li');
 const mark=area.locator('#cc-archive-marks'),photos=area.locator('#cc-archive-photos');
 const part=area.locator('#cc-archive-mark-part');
 await expect(mark).toBeVisible();
 await expect(part).toBeHidden();
 await photos.check();
 await mark.check();
 await expect(photos).toBeDisabled();
 await expect(photos).not.toBeChecked();
 await expect(part).toBeVisible();
 await part.selectOption('lid');
 await expect(results.first()).toBeVisible();
 await input.fill('32');
 await expect(results).toHaveCount(0);
 await part.selectOption('underside');
 await expect(results).toHaveCount(3);
 await part.selectOption('');
 await input.fill('29');
 await expect(results).toHaveCount(0);
 await expect(area.getByRole('status')).toContainText(l==='fr'?'Ce relevé est partiel':'not exhaustive');
 await input.fill('32');
 await expect(results).toHaveCount(3);
 await expect(results.filter({hasText:l==='fr'?'32 · Dessous':'32 · Underside'})).toHaveCount(3);
 await input.fill('25');
 await expect(results).toHaveCount(1);
 await expect(results).toContainText(l==='fr'?'25 · Dessous':'25 · Underside');
 await input.fill('31');
 await part.selectOption('body');
 await expect(results).toHaveCount(0);
 await part.selectOption('lid');
 await expect(results).toHaveCount(1);
 await expect(results).toContainText(l==='fr'?'31 · Couvercle':'31 · Lid');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width+1);
 await results.locator('a').click();
 await expect(page).toHaveURL(/#cc-archive-recorded-markings$/);
 await expect(page.locator('#cc-archive-recorded-markings')).toContainText('31');
 await page.goBack();
 await area.locator('#cc-archive-clear').click();
 await expect(input).toBeFocused();
 await expect(mark).not.toBeChecked();
 await expect(part).toBeHidden();
 await expect(part).toHaveValue('');
 await expect(photos).toBeEnabled();
 await input.fill(l==='fr'?'bouilloire blanche':'white kettle');
 await expect(results.first().locator('a')).toBeVisible();
});
