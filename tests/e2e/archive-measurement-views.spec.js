'use strict';
const {test,expect}=require('@playwright/test');
const data=require('../../scripts/pseo/archive-release/archive-measurement-views.json');
for(const l of ['fr','en'])test(l+' reaches photographed tape measurements and exact archive references without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const home='/'+l+'/archive/', route='reference-archive-cocottes.html', id='cc-measured-cocotte-photo-spans';
 try{
  const p=await ctx.newPage();await p.goto(home);
  await p.locator('a[href="'+route+'#'+id+'"]').click();
  await expect(p).toHaveURL(new URL(home+route+'#'+id,baseURL).href);
  const family=p.locator('#'+id);await expect(family.locator('tbody tr')).toHaveCount(2);
  await expect(family.locator('tbody')).toContainText('24–26 cm');
  await expect(family.locator('tbody')).toContainText(l==='fr'?'Aucun relevé sur cet axe':'Not recorded for this axis');
  const box=family.locator('[role="region"]');
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute('tabindex','0');
  expect(await box.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1)).toBe(true);
  for(const q of data.families[0].specimens){
   const row=family.locator('#'+id+'-'+q.specimen);
   for(const v of q.observations)await expect(row.locator('a[href="'+v.full.path+'"]')).toBeVisible();
   await row.locator('a[href="'+q.specimen+'.html"]').click();
   await expect(p.locator('.archive-not-for-sale')).toBeVisible();
   await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+home+q.specimen+'.html');
   await p.locator('a[href="'+route+'#'+id+'-'+q.specimen+'"]').click();
   await expect(p).toHaveURL(new URL(home+route+'#'+id+'-'+q.specimen,baseURL).href);
  }
 }finally{await ctx.close();}
});
