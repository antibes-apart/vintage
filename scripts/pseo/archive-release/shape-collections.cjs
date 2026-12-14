"use strict";

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const labels = {
  'Baking & Serving Dishes': {en: 'Baking and serving dishes', fr: 'Plats de cuisson et de service'},
  'Cocottes': {en: 'Cocottes and Dutch ovens', fr: 'Cocottes'},
  'Terrines': {en: 'Terrines', fr: 'Terrines'},
  'Skillets & Pans': {en: 'Frying pans', fr: 'Poêles'},
  'Saucepans & Casseroles': {en: 'Saucepans and casseroles', fr: 'Casseroles'},
  'Grill Pans': {en: 'Grill pans and plates', fr: 'Poêles et plaques de gril'},
  'Tea Light Holders': {en: 'Table warmers and stands', fr: 'Réchauds et supports de table'}
};
const copy = {
  round: {
    en: ['Round vintage cookware', 'Compare round cocottes, oven dishes, terrines, frying pans and grill pans through photographed archive examples.', 'A round outline does not make two pieces interchangeable. On a cocotte, check the rim and how the lid seats. On a frying or grill pan, compare the flat cooking surface and how far the handle projects. On an oven dish, check the usable width as well as the width across both grips.'],
    fr: ['Ustensiles anciens de forme ronde', 'Comparez les cocottes, plats à four, terrines, poêles et grils de forme ronde à partir de pièces d’archive photographiées.', 'Un contour rond ne rend pas deux pièces interchangeables. Sur une cocotte, observez le bord et l’assise du couvercle. Pour une poêle ou un gril, comparez la surface de cuisson et l’encombrement du manche. Pour un plat, distinguez la largeur utile de la largeur totale avec les anses.']
  },
  oval: {
    en: ['Oval vintage cookware', 'Compare photographed oval cocottes, baking dishes, terrines and table warmers from the archive.', 'Measure the long and short axes separately. For a lidded piece, note where the lid meets the rim. For an oven dish or terrine, compare the usable interior with the full footprint including the grips. On a warmer, check where the vessel would rest, not just the outside silhouette.'],
    fr: ['Ustensiles anciens de forme ovale', 'Comparez les cocottes, plats à four, terrines et réchauds ovales photographiés dans les archives.', 'Mesurez séparément le grand et le petit axe. Sur une pièce avec couvercle, repérez la zone où celui-ci repose sur le bord. Pour un plat ou une terrine, distinguez les dimensions utiles de l’encombrement avec les anses. Sur un réchaud, regardez la surface qui reçoit le plat, pas seulement le contour extérieur.']
  },
  rectangular: {
    en: ['Rectangular vintage cookware', 'Compare rectangular oven dishes, grill plates and table warmers using photographed archive pieces.', 'Compare the flat area and the corners. Handles and a raised rim can change how a dish fits on a rack. For a grill plate, distinguish the ridged cooking face from its outside dimensions; for a warmer, check the support surface and the feet.'],
    fr: ['Ustensiles anciens de forme rectangulaire', 'Comparez des plats à four, plaques de gril et réchauds rectangulaires à partir de pièces d’archive photographiées.', 'Comparez le fond plat et les angles. Des anses ou un rebord peuvent changer l’encombrement du plat sur la grille du four. Pour une plaque de gril, distinguez la surface de cuisson striée de ses dimensions extérieures. Pour un réchaud, regardez la surface d’appui et les pieds.']
  }
};
const route = shape => 'vintage-' + shape + '-cookware.html';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const shaPattern = /^[a-f0-9]{64}$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function selectShapes({sourceDir, outRoot, records, pinObjects, occupied}) {
  const file = path.join(sourceDir, 'shape-collections.json');
  if (!fs.existsSync(file)) return [];
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!c || c.version !== 1 || !c.shapes || Array.isArray(c.shapes) || Object.keys(c).length !== 2)
    throw Error('Invalid archive shape configuration');
  const current = new Map(records.map(o => [o.slug, o]));
  const taken = new Set();
  return Object.keys(c.shapes).sort().flatMap(shape => {
    if (!Object.hasOwn(copy, shape) || occupied.has(route(shape)) || !Array.isArray(c.shapes[shape]))
      throw Error('Invalid or occupied archive shape route: ' + shape);
    const groups = new Map();
    const publicAssets = new Set();
    for (const entry of c.shapes[shape]) {
      const {slug,recordSha256} = entry ?? {};
      if (!slugPattern.test(slug ?? '') || !shaPattern.test(recordSha256 ?? '') ||
          Object.keys(entry).length !== 2 || taken.has(slug))
        throw Error('Invalid or duplicate archive shape member: ' + slug);
      taken.add(slug);
      const o = current.get(slug), pin = pinObjects[slug];
      if (!o || o.shop_item || !Object.hasOwn(labels, o.category) || pin?.record_sha256 !== recordSha256)
        continue;
      const bytes = fs.readFileSync(path.join(sourceDir, slug, 'info.json'));
      const original = JSON.parse(bytes);
      const evidence = new Set((original.en?.title?.match(/\b(round|oval|rectangular|square)\b/gi) ?? []).map(x => x.toLowerCase()));
      if (digest(bytes) !== recordSha256 || evidence.size !== 1 || !evidence.has(shape) || original.category !== o.category)
        continue;
      const cover = original.photos?.[0];
      const shown = cover?.small ?? cover;
      if (!shown?.key?.startsWith('img/archive-specimens/' + slug + '/') ||
          !/^img\/archive-specimens\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(shown.key))
        continue;
      const pinImage = pin.assets.find(a => a.path === '/' + shown.key);
      if (!shaPattern.test(pinImage?.sha256 ?? '') || publicAssets.has(pinImage.sha256))
        continue;
      const asset = path.join(outRoot, shown.key);
      if (!fs.existsSync(asset) || digest(fs.readFileSync(asset)) !== pinImage.sha256)
        continue;
      publicAssets.add(pinImage.sha256);
      if (!groups.has(o.category)) groups.set(o.category, []);
      groups.get(o.category).push({...o, photos: [cover]});
    }
    const grouped = Object.keys(labels).filter(k => groups.has(k)).map(k => ({label: labels[k],
      objects: groups.get(k).sort((a,b) => a.slug.localeCompare(b.slug,'en'))}));
    const objects = grouped.flatMap(g => g.objects);
    if (grouped.length < 3 || objects.length < 6) return [];
    return [{shape, route: route(shape), copy: copy[shape], groups: grouped, objects,
      modified: objects.map(o=>o.date_modified).sort().pop()}];
  });
}
module.exports = {selectShapes};
