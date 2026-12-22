'use strict';
const {test,expect}=require('@playwright/test');
const id='cocotte-fontignac-vintage-31-cm-fonte-maille';
const guide='european-enamelled-cast-iron-makers';
for(const lang of ['en','fr'])for(const js of [true,false]){
 test.describe('Fontignac reference '+lang+' JS '+js,()=>{
  test.use({javaScriptEnabled:js});
  test('sold photo reference links to exact maker section and back without shopping claim',async({page,context,baseURL})=>{
   const origin=new URL(baseURL).origin;
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
   const route='/'+lang+'/collection/'+id+'.html';
   await page.goto(route);
   await expect(page.locator('body')).toHaveAttribute('data-item-status','sold');
   await expect(page.locator('body')).toHaveAttribute('data-purchasable','false');
   await expect(page.locator('[data-enquiry]')).toHaveCount(0);
   await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
   const link=page.locator('a[href="../guides/'+guide+'.html#maker-fontignac"]');
   await expect(link).toHaveCount(1);
   await link.click();
   await expect(page).toHaveURL(origin+'/'+lang+'/guides/'+guide+'.html#maker-fontignac');
   const section=page.locator('section[aria-labelledby="maker-fontignac"]');
   await expect(section.locator('img[src="../../items/'+id+'/cover.jpg"]')).toHaveCount(1);
   const back=section.locator('a[href="../collection/'+id+'.html"]');
   await expect(back).toHaveCount(1);
   await back.click();
   await expect(page).toHaveURL(origin+route);
   await expect(page.locator('body')).toHaveAttribute('data-item-status','sold');
  });
 });
}
