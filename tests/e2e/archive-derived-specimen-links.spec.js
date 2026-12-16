const {test,expect}=require('@playwright/test');
const slug='blue-fondue-pot-with-a-stand-and-separate-forks-8d33cad355';
const id='cc-fondue-configuration-compare';
for(const locale of ['en','fr']){
 test('the archive specimen returns to the visible fondue comparison ('+locale+')', async({page})=>{
  const prefix='/'+locale+'/archive/';
  const specimen=prefix+slug+'.html';
  await page.goto(specimen);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  const related=page.locator('.archive-contextual-comparison').getByRole('link');
  await expect(related).toHaveAttribute('href','index.html#'+id);
  await related.click();
  await expect(page).toHaveURL(new RegExp(prefix+'index[.]html#'+id+'$'));
  const comparison=page.locator('#'+id);
  await expect(comparison).toBeVisible();
  const exactCard=comparison.locator('a[href="'+slug+'.html"]');
  await expect(exactCard).toBeVisible();
  await exactCard.click();
  await expect(page).toHaveURL(new RegExp(specimen.replace('.html','[.]html')+'$'));
 });
}
