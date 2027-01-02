const {test,expect}=require('@playwright/test');

async function answer(page,values,continueLabel){
 for(let i=0;i<20;i++){
  const radio=page.locator('[data-dating-tool] input[type="radio"]').first();
  if(!await radio.count())return;
  const name=await radio.getAttribute('name');
  const value=values[name]||(name==='category'?'cocottes':'unknown');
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
 const tool=page.locator('[data-dating-tool]');
 await expect(tool.getByRole('heading',{name:'Supporting observations'})).toBeVisible();
 await expect(tool).not.toContainText(/S3-[A-F0-9]+/);
 await tool.locator('select').selectOption('caviar');
 await expect(tool.locator('[aria-live]')).toContainText('1981–1990');
 await expect(tool.getByText('≈ 1970–1990')).toBeVisible();
 await page.getByRole('button',{name:'Start again'}).click();
 await expect(page.getByText('What kind of vessel is it?')).toBeVisible();
 await expect(tool.locator('input:checked')).toHaveCount(0);
});
test('French Cousances AC remains conditional and navigation is reversible',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.goto('/fr/guides/vintage-cookware-dating-tools.html');
 await page.getByRole('link',{name:'Commencer l’identification'}).nth(1).click();
 await page.locator('input[name="category"][value="cocottes"]').check();
 await page.getByRole('button',{name:'Continuer'}).click();
 const oval=page.locator('input[name="shape"][value="oval"]');
 await expect(oval).toHaveAccessibleName('Ovale');
 await expect(oval).toHaveAccessibleDescription(/Exemple/);
 await oval.focus();
 await page.keyboard.press('Space');
 await page.getByRole('button',{name:'Continuer'}).click();
 await page.getByRole('button',{name:'Retour'}).click();
 await expect(page.getByText('Quelle est la forme du corps ?')).toBeVisible();
 await expect(oval).toBeChecked();
 await expect(page.getByRole('button',{name:'Continuer'})).toBeEnabled();
 await answer(page,{shape:'oval',model:'classic',mark:'ac',base:'smooth-foot',assembly:'compatible'},'Continuer');
 await expect(page.getByText('Comparaison conditionnelle, et non date de fabrication confirmée.').first()).toBeVisible();
 await expect(page.locator('[data-dating-tool]')).toContainText('avant ou après le rachat');
 await expect(page.locator('[data-dating-tool] h2')).toBeFocused();
 expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth &&
  document.activeElement.getBoundingClientRect().top>=document.querySelector('body>nav').getBoundingClientRect().bottom)).toBe(true);
 await page.getByRole('button',{name:'Retour'}).click();
 await expect(page.locator('[data-dating-tool] input:checked')).toHaveCount(1);
});
test('no JavaScript retains a useful explanation and language links',async({browser,baseURL})=>{
 const page=await browser.newPage({javaScriptEnabled:false});
 try{
  await page.goto(baseURL+'/en/guides/cousances-dating-tool.html');
  await expect(page.getByText('The interactive questionnaire needs JavaScript.',{exact:false})).toBeVisible();
  await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute('href',/\/fr\/guides\/cousances-dating-tool.html$/);
 }finally{await page.close();}
});

test('unsupported pieces stay undated and are distinct from ambiguous answers',async({page})=>{
 await page.goto('/en/guides/le-creuset-dating-tool.html');
 await answer(page,{shape:'other'},'Continue');
 const tool=page.locator('[data-dating-tool]');
 await expect(tool).toContainText('outside the families covered');
 await expect(tool.locator('.dt-result')).toHaveCount(0);
 await page.getByRole('button',{name:'Start again'}).click();
 await answer(page,{},'Continue');
 await expect(tool).toContainText('Check the shape and model');
 await expect(tool.locator('.dt-result')).toHaveCount(0);
});

test('a mocked counter receives only one brand when revisiting a result',async({page})=>{
 const posts=[];
 await page.route('**/api/dating-counts',async route=>{
  const request=route.request();
  posts.push({body:request.postDataJSON(),referrer:request.headers().referer});
  await route.fulfill({status:204});
 });
 await page.goto('/en/guides/le-creuset-dating-tool.html');
 const tool=page.locator('[data-dating-tool]');
 await expect(tool).toHaveAttribute('data-counter-endpoint','');
 await tool.evaluate(e=>{e.dataset.counterEndpoint='/api/dating-counts';});
 await answer(page,{shape:'round',model:'classic',mark:'lc',base:'smooth',finish:'raw',lid:'blank',knob:'round',assembly:'compatible'},'Continue');
 await expect.poll(()=>posts.length).toBe(1);
 await page.getByRole('button',{name:'Back'}).click();
 await page.getByRole('button',{name:'Continue'}).click();
 await expect(tool.getByText('≈ 1970–1990')).toBeVisible();
 expect(posts).toEqual([{body:{brand:'Le Creuset'},referrer:undefined}]);
});

test('named designs keep catalogue entries and reissues separate from any estimate',async({page})=>{
 await page.goto('/fr/guides/le-creuset-dating-tool.html');
 await answer(page,{shape:'rectangular',model:'coquelle',mark:'lc',base:'ribbed'},'Continuer');
 const tool=page.locator('[data-dating-tool]');
 await expect(tool.getByRole('heading',{name:'Réédition · 2005'})).toBeVisible();
 await expect(tool.getByRole('heading',{name:'Catalogue du musée · ≈ 1958–1975'})).toBeVisible();
 await expect(tool).not.toContainText('2005–2005');
 await expect(tool).not.toContainText('1959–1975');
});

test('Global Privacy Control suppresses a configured completion request',async({page})=>{
 const sent=[];
 await page.route('**/api/dating-counts',async route=>{
  sent.push(route.request().method());
  await route.fulfill({status:204});
 });
 await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
 await page.goto('/en/guides/cousances-dating-tool.html');
 const tool=page.locator('[data-dating-tool]');
 await tool.evaluate(e=>{e.dataset.counterEndpoint='/api/dating-counts';});
 await answer(page,{shape:'round',model:'classic',mark:'cousances-lc',base:'unknown'},'Continue');
 await expect(tool.getByRole('heading',{name:'Supporting observations'})).toBeVisible();
 expect(sent).toEqual([]);
});

test('a joint lid inscription does not date the body',async({page})=>{
 await page.goto('/en/guides/cousances-dating-tool.html');
 await answer(page,{shape:'round',model:'classic',mark:'unknown',lidMark:'par'},'Continue');
 const tool=page.locator('[data-dating-tool]');
 await expect(tool).toContainText('It does not establish the date of the body.');
 await expect(tool).toContainText('before or after the acquisition');
 await expect(tool.locator('.dt-result')).toHaveCount(0);
});

test('expanded saucepan family can reach a conditional period without a lid',async({page})=>{
 await page.goto('/en/guides/le-creuset-dating-tool.html');
 await answer(page,{category:'saucepans',shape:'round',model:'S2-8C3AA0E8F561',mark:'lc',base:'smooth',finish:'raw'},'Continue');
 const tool=page.locator('[data-dating-tool]');
 await expect(tool.getByText('≈ 1970–1990')).toBeVisible();
 await expect(tool).toContainText('conditional');
});
