const {test,expect}=require("@playwright/test");
const shapes=require("../../scripts/commerce/shape-stock-evidence.json");
const {compactCatalogue}=require("../../scripts/commerce/dating-guide-ads-release.cjs");
const fixture=manifestShape=>compactCatalogue({
  items:Object.entries(shapes).filter(([,v])=>v.shape===manifestShape).map(([id,v])=>({
    id,title:"Shop cookware",fr:{title:"Ustensile en boutique"},description:v.evidence,
    category:"Cocottes",price:"89 €",cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],
    sold:false,directSale:true
  })),selection:[]
});
for(const locale of ["en","fr"])for(const shape of ["round","oval","rectangular"]){
 test(`shape shop: ${locale} ${shape} has strict stock and an optional mobile banner`,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route("**/internal-ads-catalogue.json",r=>r.fulfill({json:fixture(shape)}));
  await page.route("**/items/**/cover.jpg",r=>r.fulfill({contentType:"image/svg+xml",
    body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"></svg>'}));
  const fetched=page.waitForResponse(r=>r.url().endsWith("/internal-ads-catalogue.json"));
  await page.goto(`/${locale}/archive/vintage-${shape}-cookware.html`);
  await fetched;
  await expect(page.locator("main[data-cc-cro-shape-page]")).toHaveCount(1);
  const inline=page.locator('[data-cc-cro-slot="inline"]');
  const floating=page.locator('[data-cc-cro-slot="mobile"]');
  if(shape==="rectangular"){
    await expect(inline).toHaveCount(0);
    await expect(floating).toHaveCount(0);
  }else{
    await expect(inline.locator("a.cc-cro-card")).toHaveCount(2);
    for(const href of await inline.locator("a.cc-cro-card").evaluateAll(as=>as.map(a=>a.getAttribute("href")))){
      const id=href.split("/").at(-1).replace(/\.html$/,"");
      expect(href.startsWith(`/${locale}/collection/`)).toBe(true);
      expect(shapes[id].shape).toBe(shape);
    }
    await expect(floating).toBeHidden();
    await page.evaluate(()=>{
      const x=document.querySelector("main");const box=x.getBoundingClientRect();
      scrollTo(0,scrollY+box.top+(box.height-innerHeight)*.55);
    });
    await expect(floating).toBeVisible();
    await floating.locator("[data-cc-cro-dismiss]").click();
    await expect(floating).toBeHidden();
  }
  await expect(page.locator(".archive-hub-banner")).toBeAttached();
  await expect(page.locator(".archive-grid").first()).toBeAttached();
 });
}
