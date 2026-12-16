'use strict';

const {test, expect}=require('@playwright/test');

for (const [locale, label] of [['fr','Poser une question à Cook & Collect dans ChatGPT'],['en','Ask Cook & Collect in ChatGPT']]) {
 test(locale+': accessible guide hub link can be activated by keyboard',async({page})=>{
  const publicUrl='https://chatgpt.com/b/cookandcollect-eu';
  await page.route(publicUrl,route=>route.fulfill({status:200,contentType:'text/html',body:'<title>Agent link navigation fixture</title>'}));
  await page.goto('/'+locale+'/guides/');
  const link=page.getByRole('link',{name:label,exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href',publicUrl);
  const fits=await link.evaluate(el=>[...el.getClientRects()].every(r=>r.left>=0 && r.right<=document.documentElement.clientWidth));
  expect(fits).toBe(true);
  await link.focus();
  await expect(link).toBeFocused();
  await link.press('Enter');
  await expect(page).toHaveURL(publicUrl);
  await expect(page).toHaveTitle('Agent link navigation fixture');
 });
}
