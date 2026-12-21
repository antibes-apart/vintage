'use strict';

// These two published listings label dimensions but do not distinguish every
// measurement endpoint. Keep a buyer question separate from catalogue facts.
const exact = {
  'cousances-le-creuset-cast-iron-casserole-dish-mode': {
    en:/Model 16, 31 cm\b/u, fr:/Modèle 16, 31 cm\b/u, kind:'model16'
  },
  'le-creuset-cousances-doufeu-cast-iron-cocotte': {
    en:/^Dimensions: 33 × 25 cm\s*$/mu, fr:/^Dimensions\s*:\s*33 × 25 cm\s*$/mu, kind:'doufeu'
  }
};
const copy={
 en:{heading:'Before you enquire: check the measurements and what is included',
   model16:'“Model 16” is the listing’s model reference. It is not a diameter. The description says 31 cm; ask which points were measured before comparing it with your space.',
   doufeu:'The listing gives 33 × 25 cm. If space matters, ask for the opening size, the outside span including the handles, and the total height with the lid on.',
   included:'Review the actual photographs, then ask for rim and interior close-ups and confirmation of which lid or accessories are included.',
   shipping:'Add your destination country and postal code to request a shipping quote. Shipping costs are confirmed in the reply.',
   link:'Go to the purchase enquiry'
 },fr:{heading:'Avant d’écrire : vérifier les mesures et les pièces comprises',
   model16:'« Modèle 16 » est la référence indiquée, pas un diamètre. La fiche indique 31 cm ; demandez entre quels points la mesure a été prise avant de comparer avec la place dont vous disposez.',
   doufeu:'La fiche indique 33 × 25 cm. Si la place compte, demandez les dimensions de l’ouverture, l’encombrement extérieur avec les anses et la hauteur totale avec le couvercle.',
   included:'Consultez les photos de cette pièce, puis demandez des gros plans du rebord et de l’intérieur ainsi que la liste du couvercle et des accessoires compris.',
   shipping:'Indiquez le pays de destination et le code postal pour un devis de livraison. Les frais sont confirmés dans la réponse.',
   link:'Accéder à la demande d’achat'
 }
};

const fondueId='vintage-le-creuset-fondue-set-complete-cast-iron-o';
const fondue={
 en:{
  heading:'What comes with this boxed fondue set?',
  included:'The set includes the enamelled cast iron pot, metal stand, burner, six wooden-handled forks, original booklet and original box.',
  pictured:'The photo with the forks laid out in front of the pot shows a separate wooden case. Please ask whether the case comes with the forks.',
  link:'Compare three photographed fondue sets in the archive (for reference only)'
 },
 fr:{
  heading:'Que comprend ce service à fondue en boîte ?',
  included:'Le service comprend le poêlon en fonte émaillée, le support métallique, le brûleur, six fourchettes à manche en bois, la notice et la boîte d’origine.',
  pictured:'Sur la photo où les fourchettes sont disposées devant le poêlon, on voit un coffret en bois distinct de la boîte. Sa présence dans le lot reste à confirmer.',
  link:'Comparer trois services à fondue photographiés dans les archives (pour référence uniquement)'
 }
};

function render(item,locale,escape){
 if(!item||item.sold!==false||item.directSale!==true||item.curated||!Object.hasOwn(copy,locale))return '';
 if(item.id===fondueId){
  if(item.category!=='Fondues'||!item.images?.includes(`items/${fondueId}/15.jpg`)||
     !item.description?.includes('Enameled cast iron fondue pot\nMetal stand\nBurner (fuel holder)\n6 original fondue forks with wooden handles\nOriginal booklet/manual\n✔️ Original box included')||
     !item.fr?.description?.includes('Poêlon à fondue en fonte émaillée\nSupport en métal\nRéchaud (brûleur à combustible)\n6 fourchettes à fondue d’origine à manche en bois\nLivret / notice d’origine\n✔️ Boîte d’origine incluse'))return '';
  const c=fondue[locale];
  return checklist(c.heading,[c.included,c.pictured],'../archive/#cc-fondue-configuration-compare',c.link,escape);
 }
 if(!Object.hasOwn(exact,item.id)||item.category!=='Cocottes')return '';
 const p=exact[item.id], c=copy[locale];
 if(typeof item.description!=='string'||typeof item.fr?.description!=='string'||
   !p.en.test(item.description)||!p.fr.test(item.fr.description))return '';
 return checklist(c.heading,[c[p.kind],c.included,c.shipping],'#enquire',c.link,escape);
}

function checklist(heading,points,href,link,escape){
 return `<details class="item-buyer-checks" id="cc-item-buyer-checks"><summary>${escape(heading)}</summary><ul>`+
   points.map(s=>`<li>${escape(s)}</li>`).join('')+
   `</ul><p><a href="${escape(href)}">${escape(link)}</a></p></details>`;
}

module.exports={render};
