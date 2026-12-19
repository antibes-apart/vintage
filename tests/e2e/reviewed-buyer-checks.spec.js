'use strict';

const {test,expect}=require('@playwright/test');
const eligible=['cousances-le-creuset-cast-iron-casserole-dish-mode','le-creuset-cousances-doufeu-cast-iron-cocotte'];
const sold='vintage-le-creuset-cast-iron-terrine-with-lid-whit';
for(const lang of ['en','fr'])for(const device of ['mobile','desktop']){
 const width=device==='mobile'?360:1280;
 test.describe(`reviewed buyer checks ${lang} ${device}`,()=>{
  test.use({viewport:{width,height:820}});
  test('local purchase and offer dialogs open and close, with all outbound traffic blocked',async({page,context,baseURL})=>{
    const loc='/'+lang+'/collection/',origin=new URL(baseURL).origin;
    let externalNavigation=0,mutations=0;
    await context.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!==origin){if(req.isNavigationRequest())externalNavigation++;return route.abort();}
      if(req.method()!=='GET'){mutations++;return route.abort();}
      if(eligible.some(id=>u.pathname===loc+id+'.html')&&req.resourceType()==='document'){
       const resp=await route.fetch(),html=await resp.text();
       const replaced=html.replace(/(<script\b[^>]*\benquiry\.js[^>]*\bdata-api=")[^"]*/i,'$1https://buyer-check.invalid');
       expect(replaced).not.toEqual(html);
       return route.fulfill({response:resp,body:replaced});
      }
      return route.continue();
    });
    for(const id of eligible){
      await page.goto(loc+id+'.html');
      await page.evaluate(()=>{window.__buyerActions=[];window.ccTrack=kind=>window.__buyerActions.push(kind);});
      const block=page.locator('#cc-item-buyer-checks');
      await block.locator('summary').click();
      await expect(block).toHaveAttribute('open','');
      await expect(block.locator('li')).toHaveCount(3);
      await expect(block.locator('a')).toHaveAttribute('href','#enquire');
      for(const action of ['purchase','offer']){
        const btn=page.locator(`[data-enquiry="${action}"]`);
        const u=new URL(await btn.getAttribute('href'));
        expect(u.hostname).toBe('wa.me');
        expect(u.searchParams.get('text')).toContain('https://cookandcollect.eu'+loc+id+'.html');
        await btn.click();
        await expect(page.locator('dialog.enquiry-dialog')).toBeVisible();
        await expect(page.locator('dialog.enquiry-dialog').locator('form')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.enquiry-dialog')).not.toBeVisible();
      }
      expect(await page.evaluate(()=>window.__buyerActions)).toEqual(['begin_purchase_enquiry','begin_make_offer']);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.goto(loc+sold+'.html');
    await expect(page.locator('[data-enquiry]')).toHaveCount(0);
    await expect(page.locator('#cc-item-buyer-checks')).toHaveCount(0);
    await expect(page.locator('dialog.enquiry-dialog')).toHaveCount(0);
    expect(mutations).toBe(0);
    // External thumbnails/contact icons are harmless but aborted; no navigation or
    // real enquiry leaves the browser during this test.
    expect(externalNavigation).toBe(0);
  });
  test.describe('unconfigured WhatsApp fallback',()=>{
   test.use({javaScriptEnabled:false});
   test('plain hrefs have separate intent and same public product reference, without opening WhatsApp',async({page,context,baseURL})=>{
    const loc='/'+lang+'/collection/',origin=new URL(baseURL).origin;
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
    for(const id of eligible){
     await page.goto(loc+id+'.html');
     const cta=page.locator('[data-enquiry]');
     await expect(cta).toHaveCount(2);
     const messages=[];
     for(const kind of ['purchase','offer']){
      const a=page.locator(`[data-enquiry="${kind}"]`);
      const u=new URL(await a.getAttribute('href'));
      expect(u.hostname).toBe('wa.me');
      expect(u.searchParams.get('text')).toContain('https://cookandcollect.eu'+loc+id+'.html');
      messages.push(u.searchParams.get('text'));
      await expect(a).toHaveAttribute('rel','noopener noreferrer');
     }
     expect(messages[0]).not.toEqual(messages[1]);
    }
   });
  });
 });
}
