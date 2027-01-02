(function(){
 const e=document.querySelector('[data-dating-counter]');if(!e)return;
 const p=e.dataset.datingCounter;if(p!=='/api/dating-counts'||navigator.globalPrivacyControl===true)return;
 fetch(p,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}).then(r=>r.ok?r.json():null).then(d=>{
  if(!d)return;const n=e.dataset.brand?d.brands?.[e.dataset.brand]:d.total;
  if(!Number.isSafeInteger(n)||n<100)return;
  e.textContent=(document.documentElement.lang==='fr'?'Séances d’identification terminées : ':'Completed identification sessions: ')+n.toLocaleString(document.documentElement.lang);e.hidden=false;
 }).catch(()=>{});
})();
