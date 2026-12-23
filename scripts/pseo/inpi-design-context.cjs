'use strict';

// Evidence-bound editorial context. Never alters catalogue facts, inventory,
// product descriptions, feeds, or archive identity.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const records=Object.freeze({
  grill:{
    owner:'round-ribbed-grill-plate-with-a-folding-wire-handle-ce13b7d9a9',
    photo:'img/archive-specimens/round-ribbed-grill-plate-with-a-folding-wire-handle-ce13b7d9a9/view-1.webp',
    sha:'d1b639e7ba6a0cebe048aa0dabd87f0ad4e5cc1b38cea4d4ee0118de341bce1b',
    source:'https://data.inpi.fr/dessins_modeles/FR93645-001?q=#FR93645-001', sourceId:'FR93645-001',
    en:{
      heading:'A documented mono-grill design',
      context:'A French Le Creuset design filing from 23 November 1967, published on 2 August 1968, depicts a shallow round grill with parallel ribs, a rim projection and a long wire loop handle. The archive photograph shows closely comparable features.',
      limit:'Its underside is not documented here, so neither the exact registered model, maker nor the manufacture date of this specimen is established.',
      sourceLabel:'INPI design FR93645-001',photoLabel:'View the archive photograph'
    },
    fr:{
      heading:'Un dessin et modèle de mono-gril documenté',
      context:'Un dépôt français de dessin et modèle de Le Creuset, daté du 23 novembre 1967 et publié le 2 août 1968, montre un gril rond peu profond à nervures parallèles, avec une saillie du bord et une longue poignée en fil. L’exemplaire d’archive présente des caractéristiques visuelles très proches.',
      limit:'Son dessous n’étant pas documenté ici, ni le modèle exact, ni le fabricant, ni sa date de fabrication ne sont établis.',
      sourceLabel:'INPI, modèle FR93645-001',photoLabel:'Voir la photographie d’archive'
    }
  },
  fondue:{
    owner:'vintage-le-creuset-fondue-set-complete-cast-iron-o',
    photo:'items/vintage-le-creuset-fondue-set-complete-cast-iron-o/cover.jpg',
    sha:'5276e642cdcc076c3cb7f6a700d6df40351cf7b3e98a6ca8ee3d5c59e8a57e08',
    source:'https://data.inpi.fr/dessins_modeles/FR108915-001?q=#FR108915-001',sourceId:'FR108915-001',
    en:{
      heading:'A documented fondue service design',
      context:'A Le Creuset fondue-service design filed on 1 February 1973 and published on 18 May 1973 shows a round, tapered pot with two short downward-turned handles and six forks. These elements are visually comparable to the documented pieces here, but the registered design has a different, enclosed heater rather than this open cradle.',
      limit:'The filing does not establish that the sets share an exact model or manufacture date.',
      sourceLabel:'INPI design FR108915-001',photoLabel:'View the photographed set'
    },
    fr:{
      heading:'Un dessin et modèle de service à fondue documenté',
      context:'Un dessin et modèle de service à fondue Le Creuset, déposé le 1er février 1973 et publié le 18 mai 1973, montre un récipient rond légèrement évasé à deux anses courtes recourbées vers le bas et six fourchettes. Ces éléments sont visuellement comparables aux pièces photographiées ici, mais le réchaud enveloppant du modèle déposé diffère du support ouvert de cet ensemble.',
      limit:'Le dépôt ne suffit pas à établir un modèle commun exact ni une date de fabrication.',
      sourceLabel:'INPI, modèle FR108915-001',photoLabel:'Voir l’ensemble photographié'
    }
  }
});

function samePhoto(record,readFile=fs.readFileSync){
  try{return crypto.createHash('sha256').update(readFile(path.join(root,record.photo))).digest('hex')===record.sha;}
  catch{return false;}
}
function section(record,locale,escape,readFile){
  if(!['en','fr'].includes(locale)||!samePhoto(record,readFile))return '';
  const c=record[locale];
  return `<section class="archive-section" id="cc-inpi-design-context" aria-labelledby="cc-inpi-design-title">
        <h2 id="cc-inpi-design-title">${escape(c.heading)}</h2>
        <p>${escape(c.context)}</p>
        <p class="guide-note">${escape(c.limit)}</p>
        <p><a href="${escape(record.source)}">${escape(c.sourceLabel)}</a> · <a href="${escape('../../'+record.photo)}">${escape(c.photoLabel)}</a></p>
      </section>`;
}
function renderArchive(object,locale,escape,readFile){
  const r=records.grill;
  if(object?.slug!==r.owner||object.category!=='Grill Pans'||!object.photos?.some(p=>p.key===r.photo))return '';
  return section(r,locale,escape,readFile);
}
function renderCollection(item,locale,escape,readFile){
  const r=records.fondue;
  if(item?.id!==r.owner||item.category!=='Fondues'||item.cover!==r.photo||!item.images?.includes(r.photo))return '';
  // Independent of availability: historic design context is not a sales claim.
  return section(r,locale,escape,readFile);
}
module.exports={renderArchive,renderCollection,samePhoto,records};
