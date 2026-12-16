// Built into the Dating Guide pilot bundle with the existing engine and renderer.
(function(){
 const pilot=document.querySelector("[data-cc-cro-pilot]");
 const shared=document.querySelector("[data-cc-cro-shared]");
 const shapePage=document.querySelector("[data-cc-cro-shape-page]");
 const main=pilot||shared||shapePage;
 const locale=main?.dataset.ccCroPilot??main?.dataset.ccCroShared??shapePage?.dataset.ccCroShapePage;
 if(!main||!["fr","en"].includes(locale))return;
 if(pilot?location.pathname!==`/${locale}/guides/le-creuset-dating-guide.html`:
     location.pathname!==main.dataset.ccCroOwner||!new RegExp(`^/${locale}/(?:guides|archive)/[a-z0-9-]+\\.html$`).test(location.pathname))return;
 const shape=shapePage?.dataset.shapeCollection;
 const keepShop=shared?.dataset.ccCroKeepShop==="1";
 if(shapePage&&(!["round","oval","rectangular"].includes(shape)||location.pathname!==`/${locale}/archive/vintage-${shape}-cookware.html`))return;
 if(navigator.connection?.saveData)return;
 const path="/internal-ads-catalogue.json";
 const context=pilot?{maker:"le-creuset",category:"Cocottes"}:shapePage?{shape}:{
   category:main.dataset.ccCroCategory,
   ...(main.dataset.ccCroMaker?{maker:main.dataset.ccCroMaker}:{}),
   ...(main.dataset.ccCroModel?{model:main.dataset.ccCroModel,strictModel:true}:{})
 };
 const editorialExclusions=pilot?[]:(main.dataset.ccCroExclude??"").split(",").filter(id=>/^[a-z0-9-]{1,120}$/.test(id));
 const slots=(pilot?[["lead","lead"],["shape","inline"],["lid","inline"],["mobile","mobile"],["desktop","desktop"]]:shapePage?[["shape-shop","inline"],["mobile","mobile"]]:[["shared","inline"]])
   .map(([key,format])=>({key,format,marker:main.querySelector(`[data-cc-cro-mount="${key}"]`),node:null,html:""}));
 if(slots.some(x=>!x.marker))return;
 const visitSeed=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(2))).join("-");
 const originalFallback=pilot||shapePage?main.querySelector("[data-cc-cro-fallback]"):document.querySelector("[data-cc-cro-fallback],.archive-not-for-sale + a,.back-link");
 let timer,expiryTimer,pending=false,expires=0;
 function set(slot,html){
   if(slot.html===html)return false;
   if(slot.node?.contains(document.activeElement))originalFallback?.focus({preventScroll:true});
   slot.node?.remove();
   slot.html=html;
   slot.node=null;
   if(html){slot.marker.insertAdjacentHTML("afterend",html);slot.node=slot.marker.nextElementSibling;}
   return true;
 }
 function render(catalogue,snapshot,now) {
   const appeared=new Set(editorialExclusions);
   const changes=slots.map(({key,format})=>catalogue?views.placement(catalogue,snapshot,{
     locale,now,visitSeed:visitSeed+":"+((key==="mobile"||key==="desktop")?"rail":key),
     context:format==="inline"?{...context,excludeIds:[...appeared]}:context,format,section:key,heading:(shared||shapePage)?.dataset.ccCroHeading,
     shopLink:!keepShop,selectItem:keepShop,
     onProducts:items=>{if(format==="lead"||format==="inline")items.forEach(p=>appeared.add(p.id));}
   }):"");
   if(slots.map((slot,i)=>set(slot,changes[i])).some(Boolean))main.dispatchEvent(new Event("cc:ads-updated"));
 }
 function clear(){expires=0;clearTimeout(expiryTimer);render(null,null,Date.now());}
 async function refresh(){
   if(pending||document.visibilityState==="hidden")return;
   pending=true;clearTimeout(timer);
   const abort=new AbortController();
   const timeout=setTimeout(()=>abort.abort(),3500);
   try {
    const response=await fetch(path,{cache:"no-cache",credentials:"omit",redirect:"error",signal:abort.signal});
    if(!response.ok||new URL(response.url).origin!==location.origin||
        new URL(response.url).pathname!==path||!/^application\/json\b/i.test(response.headers.get("content-type")||""))throw Error("Catalogue unavailable");
    const ageHeader=response.headers.get("age");
    if(ageHeader!==null&&!/^\d+$/.test(ageHeader))throw Error("Invalid catalogue age");
    const age=Number(ageHeader??0)*1000;
    const ago=Date.parse(response.headers.get("date")??"");
    const now=Date.now();
    const effectiveAge=Math.max(age,Number.isFinite(ago)?now-ago:0);
    if(effectiveAge>=commerce.SNAPSHOT_MAX_AGE_MS)throw Error("Stale catalogue");
    const body=await response.json();
    if(body?.version!==1||!Array.isArray(body.items)||!Array.isArray(body.selection))throw Error("Malformed catalogue");
    const checkedAt=now-effectiveAge;
    const snapshot=commerce.publishedStockSnapshot(body,checkedAt);
    expires=checkedAt+commerce.SNAPSHOT_MAX_AGE_MS;
    if(Date.now()>=expires)throw Error("Expired while loading");
    render(body,snapshot,Date.now());
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(clear,Math.max(1,expires-Date.now()));
   }catch{clear();}
   finally{clearTimeout(timeout);pending=false;timer=setTimeout(refresh,240000);}
 }
 function resume(){
   if(Date.now()>=expires)clear();
   if(document.visibilityState==="visible"&&expires-Date.now()<65000)refresh();
 }
 document.addEventListener("visibilitychange",resume);
 window.addEventListener("pageshow",event=>{if(event.persisted)resume();});
 // The no-script/static CTA is always usable; fetch only after the load event.
 function deferred(){if("requestIdleCallback" in window)requestIdleCallback(resume,{timeout:1500});else setTimeout(resume,150);}
 if(document.readyState==="complete")deferred();else window.addEventListener("load",deferred,{once:true});
})();
