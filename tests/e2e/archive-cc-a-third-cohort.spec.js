'use strict';
const {test,expect}=require('@playwright/test');
const rows=[
 ['reflective-ring-handled-cooler-with-two-round-rests','./','#other',3],
 ['floral-accessory-group-with-framed-panel-and-removable-top','./','#other',4],
 ['lidded-saucepan-group-on-a-slotted-rack','./','#browse-archive-saucepans',4],
 ['grill-plate-with-curved-ribs-and-end-channel','reference-vintage-grill-plates-and-pans.html','',3],
 ['rounded-pale-vessel-with-red-brown-decoration-and-base-mark','./','#other',3]
];
for(const l of ['fr','en'])test(l+' reaches the next five distinct archive specimens and exact owner without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const root='/'+l+'/archive/';
 try{
  const page=await ctx.newPage();
  for(const [slug,owner,details,views] of rows){
   const initial=new URL(owner,new URL(root,baseURL)).href;
   await page.goto(initial);
   const area=page.locator(details||'main');
   if(details&&await area.getAttribute('open')===null)await area.locator(':scope > summary').click();
   await area.locator('a[href="'+slug+'.html"]').first().click();
   await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await expect(page.locator('.gallery .thumbnails img')).toHaveCount(views);
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+root+slug+'.html');
   await expect(page.locator('link[hreflang="'+(l==='fr'?'en':'fr')+'"]')).toHaveAttribute('href','https://cookandcollect.eu/'+(l==='fr'?'en':'fr')+'/archive/'+slug+'.html');
   const reverse=details.includes('saucepans')?'./#archive-saucepans':owner;
   await page.locator('main a[href="'+reverse+'"]').first().click();
   await expect(page).toHaveURL(reverse.includes('#')?new URL(reverse,initial).href:initial);
  }
 }finally{await ctx.close();}
});

