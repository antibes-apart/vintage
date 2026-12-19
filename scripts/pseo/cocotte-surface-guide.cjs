'use strict';

const text={
 en:{title:'Distinguish a colour transition from a possible surface mark',
 exterior:'Exterior: ask for two side views from opposing sides under the same neutral light. A gradual colour transition that stays in the same position is easier to distinguish from moving highlights.',
 interior:'Interior: ask for one overhead photo of the whole basin, then a close-up of the area of concern from another angle. If the mark is still visible, ask the seller what they see in person rather than diagnosing it from the image.',
 parts:'Rim, base and handles: photograph them separately; include the lid seating edge and where the handles join the pot. Check the same areas on both sides, not just the brightest angle.',
 limit:'This is a way to ask for better evidence, not a way to grade the condition, establish food safety or identify a factory colour.',
 dating:'Do not assign a model or date from colour alone. Check whether a change of tone stays in place under a second lighting angle, then keep the colour observation separate from marks or documentation.',
 link:'See which surface photos to ask for'},
 fr:{title:'Distinguer un dégradé d’une éventuelle marque de surface',
 exterior:'Extérieur : demandez deux vues de profil, prises de côtés opposés sous la même lumière neutre. Un changement progressif de teinte qui reste au même endroit se distingue plus facilement d’un reflet qui se déplace.',
 interior:'Intérieur : demandez une vue de toute la cuve prise de dessus, puis un gros plan de la zone concernée sous un autre angle. Si la marque reste visible, demandez au vendeur ce qu’il voit sur la pièce plutôt que de tirer une conclusion à partir de la photo.',
 parts:'Rebord, fond et anses : photographiez-les séparément, sans oublier la portée du couvercle et les jonctions des anses. Demandez les mêmes zones des deux côtés, pas seulement la vue la plus lumineuse.',
 limit:'Ces photos aident à poser les bonnes questions. Elles ne suffisent pas à noter l’état, à établir l’aptitude au contact alimentaire ou à reconnaître une teinte de fabricant.',
 dating:'La couleur seule ne permet pas de reconnaître le modèle ou de dater la pièce. Vérifiez si un changement de teinte reste au même endroit sous un autre éclairage, puis distinguez cette observation des marquages et des documents.',
 link:'Voir quelles photos de surface demander'}
};
const anchor='cc-surface-photo-request';
function render(locale){const c=text[locale];return c?`<section class="guide-section" id="${anchor}"><h2>${c.title}</h2><ul><li>${c.exterior}</li><li>${c.interior}</li><li>${c.parts}</li></ul><p>${c.limit}</p></section>`:'';}
function dating(locale){const c=text[locale];return c?`<p>${c.dating} <a href="vintage-cocotte-photo-checklist.html#${anchor}">${c.link}</a>.</p>`:'';}
module.exports={render,dating};
