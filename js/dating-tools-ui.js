/* Browser UI: no inference or network calls except the optional first-party counter. */
(function(){
 'use strict';
 const root=document.querySelector('[data-dating-tool]');if(!root)return;
 const data=JSON.parse(document.getElementById('dating-data').textContent);
 const brand=root.dataset.brand,lang=document.documentElement.lang==='fr'?'fr':'en';
 const t=(en,fr)=>lang==='fr'?fr:en;
 const words={
  back:t('Back','Retour'),reset:t('Start again','Recommencer'),next:t('Continue','Continuer'),
  result:t('Your estimated result','Votre estimation'),unknown:t('No supported production interval. Check the visible details or consult the historical context.','Aucune période de fabrication suffisamment étayée. Vérifiez les détails visibles ou consultez le contexte historique.'),
  conflict:t('The body and lid or brand answers conflict. Recheck them before dating.','Les réponses sur le corps, le couvercle ou la marque sont contradictoires. Vérifiez-les avant de dater.'),
  identity:t('Several families remain possible. No single period can be assigned.','Plusieurs familles restent possibles. Aucune période unique ne peut être attribuée.'),
  conditional:t('Conditional comparison, not a confirmed manufacturing date.','Comparaison conditionnelle, et non date de fabrication confirmée.'),
  estimate:t('Approximate working interval, not a certificate.','Intervalle de travail approximatif, sans valeur de certificat.'),
  context:t('Historical context only; not a specimen production interval.','Contexte historique uniquement ; ce n’est pas une période de fabrication de cette pièce.'),
  sources:t('Historical references','Références historiques'),colour:t('Optional: named historical finish','Facultatif : émail historique nommé'),
  colourNone:t('Not sure / no refinement','Je ne sais pas / sans précision'),colourNote:t('A named finish is a conditional clue, not proof of date.','Un émail nommé est un indice conditionnel, pas une preuve de date.')
 };
 let answers={},history=[],pending=null,finished=false,counted=false;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(label,fn)=>{const b=el('button',label,'dt-button');b.type='button';b.addEventListener('click',fn);return b;};
 const period=p=>p.from==null?t('Before ','Avant ')+(p.to+1):p.to==null?t('Circa ','Vers ')+p.from+' – '+t('onward','et après'):'≈ '+p.from+'–'+p.to;
 function links(parent,refs){
  if(!refs.length)return;
  parent.append(el('h3',words.sources));
  const ul=el('ul');for(const r of refs){const li=el('li'),a=el('a',r.title);a.href=r.url;a.rel='noopener noreferrer';li.append(a,document.createTextNode(r.locator?' · '+r.locator:''));ul.append(li);}parent.append(ul);
 }
 function nav(container){
  const n=el('div',null,'dt-actions');
  if(history.length)n.append(button(words.back,()=>{const h=history.pop();answers=h.answers;finished=false;pending=null;render();}));
  n.append(button(words.reset,()=>{answers={};history=[];finished=false;counted=false;pending=null;render();}));container.append(n);
 }
 function render(){
  root.replaceChildren();
  const q=finished?null:DatingEngine.next(data,brand,answers);
  if(!q){showResult();return;}
  const form=el('form'),fieldset=el('fieldset'),legend=el('legend',q.label[lang]);fieldset.append(legend);
  let choice=null;
  for(const opt of q.options){
   const label=el('label',null,'dt-option'),input=el('input');input.type='radio';input.name=q.id;input.value=opt.id;
   input.addEventListener('change',()=>{choice=opt.id;pending=choice;});
   label.append(input);
   const photo=data.photos.find(p=>p.id===opt.photoId);
   if(photo){const img=el('img');img.src=photo.src;img.alt='';img.loading='lazy';label.append(img);}
   label.append(el('span',opt.label[lang]));if(photo)label.append(el('small',t('Illustrative detail; other features may differ.','Détail illustratif ; les autres caractéristiques peuvent différer.')));fieldset.append(label);
  }
  form.append(fieldset);
  const submit=el('button',words.next,'dt-button');submit.type='submit';submit.disabled=true;
  fieldset.addEventListener('change',()=>{submit.disabled=false;});
  form.append(submit);
  form.addEventListener('submit',e=>{e.preventDefault();if(!choice)return;history.push({answers:{...answers}});answers[q.id]=choice;pending=null;render();});
  root.append(form);nav(root);legend.tabIndex=-1;legend.focus();
 }
 function showResult(){
  finished=true;const r=DatingEngine.result(data,brand,answers);
  const h=el('h2',words.result);h.tabIndex=-1;root.append(h);
  if(r.families.length){const ul=el('ul');for(const f of r.families)ul.append(el('li',f.label[lang]));root.append(ul);}
  if(r.limitations.includes('component-conflict')||r.limitations.includes('brand-conflict'))root.append(el('p',words.conflict));
  else if(r.limitations.includes('identity-uncertain'))root.append(el('p',words.identity));
  else if(!r.estimates.length)root.append(el('p',words.unknown));
  for(const x of r.estimates){
   const box=el('section',null,'dt-result');box.append(el('h3',period(x.period)),el('p',x.explanation[lang]),el('p',x.kind==='conditional-alternative'?words.conditional:words.estimate));
   links(box,x.sources);root.append(box);
  }
  if(r.signatures.length){
   const details=el('details'),summary=el('summary',t('Possible manufacturing signatures','Signatures de fabrication possibles'));
   details.append(summary,el('p',t('These are candidate variants, not confirmed matches.','Ce sont des variantes candidates, pas des correspondances confirmées.')));
   const list=el('ul');for(const v of r.signatures)list.append(el('li',v.id));details.append(list);root.append(details);
  }

  for(const c of r.contexts){
   const box=el('section',null,'dt-result');box.append(el('h3',words.context),el('p',c.eventType==='reissue'?t('Reissue context','Contexte de réédition'):t('Introduction or catalogue context','Contexte de lancement ou de catalogue')),el('p',period(c.period)));links(box,c.sources);root.append(box);
  }
  if(r.estimates.length&&r.families.length===1){
   const familyId=r.families[0].id,available=data.colours.filter(c=>c.familyIds.includes(familyId));
   if(available.length){
    const label=el('label',words.colour),select=el('select'),none=el('option',words.colourNone);none.value='';select.append(none);
    for(const c of available){const o=el('option',c.id.replace(/-/g,' '));o.value=c.id;select.append(o);}
    const detail=el('p');select.addEventListener('change',()=>{
     detail.replaceChildren();if(!select.value)return;
     const refined=DatingEngine.colourRefinement(data,brand,familyId,r.estimates[0],select.value);
     detail.append(document.createTextNode(words.colourNote+' '));
     if(refined){detail.append(document.createTextNode(period(refined.period)+' '));const a=el('a',refined.source.title);a.href=refined.source.url;detail.append(a);}
    });label.append(select);root.append(label,detail);
   }
  }
  if(!counted&&r.estimates.length){counted=true;const endpoint=root.dataset.counterEndpoint;
   if(endpoint&&/^\/[a-z0-9/-]+$/.test(endpoint)&&navigator.globalPrivacyControl!==true){
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({brand}),credentials:'omit',keepalive:true}).catch(()=>{});
   }
  }
  nav(root);h.focus();
 }
 render();
 const fallback=document.querySelector('[data-dating-fallback]');if(fallback)fallback.hidden=true;
})();

