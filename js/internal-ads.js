(function(){
 "use strict";
 // Kept pure and exposed only to the Node regression tests.
 function shouldShow({progress,inlineVisible,interactiveFocus,tallEnough,width,viewportHeight}) {
   const mobile=width<=600&&viewportHeight>=420;
   const desktop=width>=1320&&viewportHeight>=560;
   return {mobile:mobile&&tallEnough&&progress>=.25&&progress<.96&&!inlineVisible&&!interactiveFocus,desktop:desktop&&tallEnough};
 }
 const DISMISS_KEY="cc-cro:dating-guide:floating-dismissed:v1";
 function dismissal(getStorage,key=DISMISS_KEY){
   let dismissed=false;
   try{dismissed=getStorage()?.getItem(key)==="1";}catch{}
   return {get value(){return dismissed;},dismiss(){
     dismissed=true;
     try{getStorage()?.setItem(key,"1");}catch{}
   }};
 }
 if(typeof module==="object"&&module.exports){module.exports={shouldShow,dismissal};return;}
 const main=document.querySelector(".cc-cro-main,[data-cc-cro-shape-page]");
 const shapePage=!!main?.dataset.ccCroShapePage;
 const article=shapePage?main:main?.querySelector(":scope > .guide");
 const panels=()=>["mobile","desktop"].map(k=>main?.querySelector(`[data-cc-cro-slot="${k}"]`));
 if(!article||(!shapePage&&!main.dataset.ccCroPilot&&!panels().some(Boolean)))return;
 const dismissState=dismissal(()=>window.sessionStorage,shapePage?"cc-cro:archive-shape:floating-dismissed:v1":DISMISS_KEY);
 let scheduled=false;
 const visible=element=>{
   const box=element.getBoundingClientRect();
   return box.bottom>0&&box.top<window.innerHeight;
 };
 const focusFallback=panels=>{
   if(panels.some(p=>p?.contains(document.activeElement))) {
     main.querySelector("[data-cc-cro-fallback]")?.focus({preventScroll:true});
   }
 };
 const update=()=>{
   scheduled=false;
   const [mobile,desktop]=panels();
   const box=article.getBoundingClientRect();
   const span=Math.max(1,box.height-window.innerHeight);
   const active=document.activeElement;
   const focusBox=active?.getBoundingClientRect();
   const isControl=active?.matches("a,button,input,textarea,select,summary,[contenteditable]");
   const interactiveFocus=!!(isControl&&!mobile?.contains(active)&&(
     active.matches("input,textarea,select,[contenteditable]") ||
     (focusBox.bottom>window.innerHeight-180 && focusBox.top<window.innerHeight && focusBox.left<window.innerWidth-74)
   ));
   const state=shouldShow({progress:-box.top/span,inlineVisible:[...main.querySelectorAll(".cc-cro-inline, .cc-cro-lead")].some(visible),interactiveFocus,tallEnough:box.height>window.innerHeight*1.5,width:window.innerWidth,viewportHeight:window.innerHeight});
   const rail=!!desktop&&state.desktop&&!dismissState.value;
   main.toggleAttribute("data-cc-cro-rail",rail);
   if(desktop){if(!rail)focusFallback([desktop]);desktop.hidden=!rail;}
   if(mobile){const show=state.mobile&&!dismissState.value;if(!show)focusFallback([mobile]);mobile.hidden=!show;}
 };
 const queue=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}};
 function dismiss(){dismissState.dismiss();focusFallback(panels());update();}
 main.addEventListener("click",event=>{if(event.target.closest("[data-cc-cro-dismiss]"))dismiss();});
 main.addEventListener("keydown",event=>{
   if(event.key==="Escape"&&event.target.closest("[data-cc-cro-slot] [data-cc-cro-dismiss], .cc-cro-mobile, .cc-cro-desktop")){
     event.preventDefault();dismiss();
   }
 });
 main.addEventListener("cc:ads-updated",update);
 addEventListener("scroll",queue,{passive:true});
 addEventListener("resize",queue,{passive:true});
 addEventListener("load",queue,{once:true});
 document.addEventListener("focusin",queue);
 document.addEventListener("focusout",queue);
 update();
})();
