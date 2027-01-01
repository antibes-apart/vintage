(function(){
 const e=document.querySelector('[data-dating-counter]');if(!e)return;
 const p=e.dataset.datingCounter;if(!/^\/api\/[a-z0-9/-]+$/.test(p))return;
 fetch(p,{credentials:'omit'}).then(r=>r.ok?r.json():null).then(d=>{
  if(!d)return;const n=e.dataset.brand?d.brands?.[e.dataset.brand]:d.total;
  if(!Number.isSafeInteger(n)||n<100)return;
  e.textContent=(document.documentElement.lang==='fr'?'Identifications terminées : ':'Completed identification sessions: ')+n.toLocaleString(document.documentElement.lang);e.hidden=false;
 }).catch(()=>{});
})();
