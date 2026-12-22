const {test,expect}=require('@playwright/test');
const c=require('../../scripts/pseo/archive-release/doufeu-document-context.cjs');
for(const javaScriptEnabled of [true,false]){
 test.describe(`Doufeu documentary comparison (JS ${javaScriptEnabled?'on':'off'})`,()=>{
  test.use({javaScriptEnabled});
  for(const locale of ['en','fr'])test(`${locale} lid comparison, archive images and source navigation`,async({page})=>{
   const guide='/'+locale+'/'+c.guide,archive='/'+locale+'/'+c.archive;
   await page.goto(guide+'#dating-step-5');
   const origin=new URL(page.url()).origin;
   await page.locator('#dating-step-5 a[href="../'+c.archive+'#'+c.comparisonId+'"]').click();
   await expect(page).toHaveURL(origin+archive+'#'+c.comparisonId);
   const area=page.locator('#'+c.comparisonId);
   await expect(area.locator('article')).toHaveCount(4);
   await expect(area.locator('img')).toHaveCount(6);
   for(const p of c.pins){
    const photograph=area.locator('img[src="'+p.path+'"]');
    await expect(photograph).toHaveCount(1);
    await photograph.scrollIntoViewIfNeeded();
    await expect(photograph).toBeVisible();
    await expect.poll(()=>photograph.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
   }
   await area.locator('a[href="../'+c.guide+'#'+c.refId+'"]').click();
   await expect(page).toHaveURL(origin+guide+'#'+c.refId);
   const source=page.locator('#'+c.refId+' + dd');
   await expect(source.locator('a')).toHaveAttribute('href',c.pdf);
   await expect(source).toContainText('INT. PATENT');
   await expect(page.locator('#guide-refs')).toHaveCount(1);
   // Do not open the external document or initiate a request to a service.
   await page.goto(guide+'#dating-step-5');
   await page.locator('#dating-step-5 a[href="#'+c.refId+'"]').click();
   await expect(page).toHaveURL(origin+guide+'#'+c.refId);
  });
 });
}
