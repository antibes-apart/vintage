'use strict';
const {test,expect}=require('@playwright/test');
const pairs=[
 ['/en/guides/vintage-le-creuset.html','/en/guides/vintage-cocotte-photo-checklist.html'],
 ['/fr/guides/vintage-le-creuset.html','/fr/guides/vintage-cocotte-photo-checklist.html'],
 ['/fr/guides/vintage-le-creuset.html','/pt/guides/cacarola-ferro-fundido-usada-verificar-esmalte.html'],
 ['/en/guides/le-creuset-dating-guide.html','/nl/guides/vintage-le-creuset-braadpan-markeringen.html'],
 ['/fr/guides/european-enamelled-cast-iron-makers.html','/de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html'],
 ['/en/guides/vintage-le-creuset-fondue-sets.html','/es/guides/fondue-vintage-soporte-quemador.html']
];
for(const [donor,target] of pairs){
 test('contextual discovery '+target,async({page,request})=>{
  await page.goto(donor);
  const link=page.locator('main a').filter({hasText:/\S/});
  const direct=await link.evaluateAll((anchors,target)=>anchors.filter(a=>new URL(a.href).pathname===target).length,target);
  expect(direct).toBe(1);
  const anchor=page.locator('main a[href$="'+target.split('/').pop()+'"]');
  await expect(anchor).toBeVisible();
  await anchor.click();
  await expect(page.locator('html')).toHaveAttribute('lang',target.split('/')[1]);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+target);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  const sitemap=await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  expect((await sitemap.text()).split('<loc>https://cookandcollect.eu'+target+'</loc>').length).toBe(2);
 });
}
