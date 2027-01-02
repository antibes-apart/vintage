/* Optional browser smoke: run after npm install and playwright install chromium.
   Set CHROMIUM_PATH to use an existing Chromium. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const cp=require('node:child_process'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dating-browser-'));
 let server,browser;
 try{
  for(const p of ['scripts/dating-tools/build.cjs','scripts/dating-tools/validate.cjs','scripts/dating-tools/publication.json','data/dating-tools/family-memory.public.v1.json','js/dating-tools-engine.js','js/dating-tools-ui.js','js/dating-tools-counter.js','css/dating-tools.css']){
   fs.mkdirSync(path.dirname(path.join(dir,p)),{recursive:true});fs.copyFileSync(path.join(root,p),path.join(dir,p));
  }
  for(const l of ['en','fr']){fs.mkdirSync(path.join(dir,l,'guides'),{recursive:true});fs.writeFileSync(path.join(dir,l,'guides/le-creuset-dating-guide.html'),'<html><head></head><body><h1>Guide</h1></body></html>');}
  fs.writeFileSync(path.join(dir,'sitemap.xml'),'<urlset></urlset>');
  cp.execFileSync(process.execPath,[path.join(dir,'scripts/dating-tools/build.cjs')],{env:{...process.env,CC_DATING_COUNTER_PATH:''}});
  server=http.createServer((req,res)=>{
   const pathname=new URL(req.url,'http://localhost').pathname;
   const file=path.resolve(dir,'.'+pathname);
   if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
   fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'/fr/guides/vintage-cookware-dating-tools.html');
  await page.getByRole('link',{name:'Commencer l’identification'}).first().click();
  const answers={category:'cocottes',shape:'round',model:'classic',mark:'lc',base:'smooth',finish:'raw',lid:'blank',knob:'round',assembly:'compatible'};
  for(let i=0;i<20;i++){
   const radio=page.locator('[data-dating-tool] input[type=radio]').first();
   if(!await radio.count())break;
   const name=await radio.getAttribute('name'),value=answers[name]||'unknown';
   await page.locator('input[name="'+name+'"][value="'+value+'"]').check();
   await page.getByRole('button',{name:'Continuer'}).click();
  }
  await page.getByText('≈ 1970–1990').waitFor();
  await page.getByRole('button',{name:'Recommencer'}).click();
  assert.ok(await page.locator('input[name="category"]').count());
  await page.getByRole('button',{name:'Recommencer'}).click();
  assert.deepEqual(errors,[]);
  const nojs=await browser.newPage({javaScriptEnabled:false});
  await nojs.goto(base+'/en/guides/le-creuset-dating-tool.html');
  await nojs.getByText('The interactive questionnaire needs JavaScript.',{exact:false}).waitFor();
  console.log('Mobile FR flow, reset and no-JS fallback passed.');
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

