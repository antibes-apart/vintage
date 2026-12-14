"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const { chromium }=require("playwright");
const [browserPath,enquiryPath]=process.argv.slice(2);
if(!browserPath||!enquiryPath)throw Error("Use: node check-measurement-preview.cjs CHROMIUM_BINARY js/enquiry.js");
const enquiry=fs.readFileSync(enquiryPath,"utf8");
const logic=fs.readFileSync(path.join(__dirname,"measurement-preview.cjs"),"utf8");
const harness='(()=>{const module={exports:{}};'+logic+';window.previewSummary=module.exports.attach(window);})();';
const product='regular-cocotte', origin='http://127.0.0.1:41851';
const meta='<meta name="cc-shared-placement-preview" content="1"><meta name="robots" content="noindex,nofollow">';
const empty={shown:0,clicked:0,productVisit:0,enquiryOrOffer:0};
(async()=>{
 const browser=await chromium.launch({executablePath:path.resolve(browserPath),args:["--no-sandbox"]});
 const cases=[
  ["fr","purchase",true,200,1],["en","offer",true,200,1],
  ["fr","purchase",true,409,0],["en","offer",true,200,0,false],
  ["en","purchase",false,200,0],["fr","purchase",false,200,0,true,true],
 ];
 try{
 for(const [lang,action,click,code,expected,bodyOK=true,direct=false] of cases){
  let requests=0, extraneous=0;
  const guide='/'+lang+'/guides/le-creuset-dating-guide.html';
  const item='/'+lang+'/collection/'+product+'.html';
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route("**/*",route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.origin!==origin){extraneous++;return route.abort();}
   if(p===guide)return route.fulfill({contentType:"text/html",body:'<html lang="'+lang+'"><head>'+meta+'</head><body><main data-cc-cro-pilot><aside data-cc-cro-slot="lead"><a class="cc-cro-card" href="'+item+'">A regular piece</a></aside></main><script src="/private-measure.js"></script></body></html>'});
   if(p===item)return route.fulfill({contentType:"text/html",body:'<html lang="'+lang+'"><head>'+meta+'</head><body data-purchasable="true" data-item-id="'+product+'" data-item-price="100€"><a href="#fallback" data-enquiry="'+action+'">Open form</a><script src="/private-measure.js"></script><script src="/enquiry.js" data-api="'+origin+'/stub"></script></body></html>'});
   if(p==="/private-measure.js")return route.fulfill({contentType:"text/javascript",body:harness});
   if(p==="/enquiry.js")return route.fulfill({contentType:"text/javascript",body:enquiry});
   if(p==="/stub/enquiry"){
     requests++;
     assert.equal(route.request().method(),"POST");
     return route.fulfill({status:code,json:{ok:code===200&&bodyOK,reference:"TEST-REFERENCE-NOT-FOR-REPORTING"}});
   }
   if(p==="/favicon.ico")return route.fulfill({status:404,body:""});
   extraneous++;return route.abort();
  });
  const result=()=>page.evaluate(()=>window.previewSummary());
  if(click){
    await page.goto(origin+guide);
    await page.waitForFunction(()=>window.previewSummary?.().shown===1);
    await page.locator("a.cc-cro-card").click();
    assert.deepEqual(await result(),{shown:1,clicked:1,productVisit:1,enquiryOrOffer:0});
  }else if(direct)await page.goto(origin+item);
  else {
    await page.goto(origin+guide);
    await page.waitForFunction(()=>window.previewSummary?.().shown===1);
    assert.deepEqual(await result(),{...empty,shown:1});
    await page.goto(origin+item);
  }
  await page.getByText("Open form").click();
  await page.locator('[name="name"]').fill("Fixture name");
  await page.locator('[name="email"]').fill("fixture@example.invalid");
  await page.locator('[name="country"]').selectOption("FR");
  await page.locator('[name="message"]').fill("Private fixture message");
  await page.locator('[name="consent"]').check();
  if(action==="offer") await page.locator('[name="offer_amount"]').fill("80");
  const res=page.waitForResponse(r=>r.url()===origin+"/stub/enquiry");
  await page.locator('button[type="submit"]').click();await res;
  if(code===200&&bodyOK)await page.locator(".enquiry-success").waitFor();
  else await page.locator(".enquiry-submit").waitFor();
  const actual=await result();
  assert.deepEqual(actual,click?{shown:1,clicked:1,productVisit:1,enquiryOrOffer:expected}:empty);
  assert.equal(requests,1);assert.equal(extraneous,0);
  assert.ok(!JSON.stringify(actual).match(/fixture|reference|@|regular-cocotte/i));
  await page.reload();assert.deepEqual(await result(),actual);
  await page.close();
 }
 console.log("6 private Chromium journeys passed; original enquiry client, mocked responses, no external traffic.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
