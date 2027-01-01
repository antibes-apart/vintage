const {test,expect}=require('@playwright/test');

async function answer(page,values,continueLabel){
 for(let i=0;i<20;i++){
  const radio=page.locator('[data-dating-tool] input[type="radio"]').first();
  if(!await radio.count())return;
  const name=await radio.getAttribute('name');
  const value=values[name]||'unknown';
  await page.locator('[data-dating-tool] input[name="'+name+'"][value="'+value+'"]').check();
  await page.getByRole('button',{name:continueLabel}).click();
 }
 throw Error('Questionnaire did not terminate');
}
test('English guide links to the hub and a real LC estimate',async({page})=>{
 await page.goto('/en/guides/le-creuset-dating-guide.html');
 await page.getByRole('link',{name:'Le Creuset Dating Tool'}).click();
 await expect(page.getByRole('heading',{name:'Le Creuset Dating Tool',level:1})).toBeVisible();
 await answer(page,{shape:'round',model:'classic',mark:'lc',base:'smooth',finish:'raw',lid:'blank',knob:'round',assembly:'compatible'},'Continue');
 await expect(page.getByText('≈ 1970–1990')).toBeVisible();
 await page.getByRole('button',{name:'Start again'}).click();
 await expect(page.getByText('What shape is the body?')).toBeVisible();
});
test('French Cousances AC remains conditional and navigation is reversible',async({page})=>{
 await page.goto('/fr/guides/vintage-cookware-dating-tools.html');
 await page.getByRole('link',{name:'Commencer l’identification'}).nth(1).click();
 await page.locator('input[name="shape"][value="oval"]').check();
 await page.getByRole('button',{name:'Continuer'}).click();
 await page.getByRole('button',{name:'Retour'}).click();
 await expect(page.getByText('Quelle est la forme du corps ?')).toBeVisible();
 await answer(page,{shape:'oval',model:'classic',mark:'ac',base:'smooth-foot',assembly:'compatible'},'Continuer');
 await expect(page.getByText('Comparaison conditionnelle, et non date de fabrication confirmée.').first()).toBeVisible();
});
test('no JavaScript retains a useful explanation and language links',async({browser})=>{
 const page=await browser.newPage({javaScriptEnabled:false});
 try{
  await page.goto('http://127.0.0.1:8081/en/guides/cousances-dating-tool.html');
  await expect(page.getByText('The interactive questionnaire needs JavaScript.',{exact:false})).toBeVisible();
  await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute('href',/\/fr\/guides\/cousances-dating-tool.html$/);
 }finally{await page.close();}
});
