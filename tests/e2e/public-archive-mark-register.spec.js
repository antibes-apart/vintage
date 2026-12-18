'use strict';
const {test,expect}=require('@playwright/test');
test.use({javaScriptEnabled:false,viewport:{width:320,height:740}});
for(const code of ['en','fr'])test(code+' archive literal mark and location stay available without JavaScript',async({page})=>{
 await page.goto('/'+code+'/archive/');
 const owner=page.locator('#cc-archive-mark-register');
 await owner.locator('[data-cc-mark-group="symbols"] summary').click();
 const example=owner.locator('a[href^="nomar-paul-bocuse-oval-automijoteur"][href$="#cc-archive-recorded-markings"]');
 await expect(example).toBeVisible();
 await expect(example.locator('..')).toContainText(code==='fr'?'Couvercle':'Lid');
 await example.click();
 const onRecord=page.locator('#cc-archive-recorded-markings');
 await expect(onRecord).toContainText('31');
 await onRecord.locator('a[href="index.html#cc-archive-mark-register"]').click();
 await expect(owner).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

for(const code of ['en','fr'])test(code+' exact shared mark opens all three same-reading references without JavaScript',async({page})=>{
 const base='/'+code+'/archive/';
 await page.goto(base+'baking-dish-listed-ref-32-91956b9a2f.html');
 const compare=page.locator('a[href="index.html#cc-archive-mark-3332"]');
 await expect(compare).toHaveText('32');
 await compare.click();
 await expect(page).toHaveURL(/#cc-archive-mark-3332$/);
 const mark=page.locator('#cc-archive-mark-3332');
 await expect(mark).toBeVisible();
 const entries=mark.locator('xpath=following-sibling::dd[1]').locator('li');
 await expect(entries).toHaveCount(3);
 await expect(entries.filter({hasText:code==='fr'?'Dessous':'Underside'})).toHaveCount(3);
 for(const link of await entries.locator('a').evaluateAll(as=>as.map(a=>a.pathname)))expect(link.startsWith(base)).toBeTruthy();
 await entries.locator('a').filter({hasText:/le creuset/i}).first().click();
 await expect(page.locator('#cc-archive-recorded-markings')).toContainText('32');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
