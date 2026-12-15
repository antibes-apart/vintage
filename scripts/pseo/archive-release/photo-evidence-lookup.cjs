'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const rows = require('./cocotte-photo-lookup.json');

const owner = 'archive-cocottes';
const permitted = {handles: ['flat','loop'], lid: ['recessed'], marks: ['lid-only','base-no-text']};
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digest = /^[a-f0-9]{64}$/;
function hasDigest(file, sha256) {
  try {
    return digest.test(sha256) && createHash('sha256').update(fs.readFileSync(file)).digest('hex') === sha256;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
}

// This projects observations, never inferred identities. A matching photo must
// already belong to a canonical public archive record and the reviewed release.
function selectPhotoEvidence({specs, records, owners, pins, linked, sourceDir, outRoot, features = permitted}) {
  const members = new Set(owners.flatMap(group => group.objects.map(o => o.slug)));
  const bySlug = new Map(records.map(o => [o.slug, o]));
  const seen = new Set();
  const results = [];
  for (const spec of specs) {
    if (!Object.hasOwn(features, spec.group) || !features[spec.group].includes(spec.feature) || !slug.test(spec.specimen)) continue;
    const record = bySlug.get(spec.specimen);
    const pin = Object.hasOwn(pins, spec.specimen) ? pins[spec.specimen] : null;
    const expectedDir = '/img/archive-specimens/' + spec.specimen + '/';
    if (!record || !members.has(spec.specimen) || linked.has(spec.specimen) || record.shop_item ||
        !pin || pin.gallery_owner || pin.record_sha256 !== spec.recordSha256 ||
        !spec.asset.path.startsWith(expectedDir) ||
        !/^view-[1-9][0-9]*-small\.webp$/.test(spec.asset.path.slice(expectedDir.length)) ||
        !pin.assets.some(a => a.path === spec.asset.path && a.sha256 === spec.asset.sha256)) continue;
    const photo = record.photos.find(p => '/' + p.small?.key === spec.asset.path);
    if (!photo || !photo.alt.en || !photo.alt.fr ||
        !hasDigest(path.join(sourceDir, spec.specimen, 'info.json'), spec.recordSha256) ||
        !hasDigest(path.join(outRoot, spec.asset.path.slice(1)), spec.asset.sha256)) continue;
    const key = [spec.group,spec.feature,spec.specimen].join(':');
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({group:spec.group, feature:spec.feature, specimen:spec.specimen, image:spec.asset.path,
      width:photo.small.width, height:photo.small.height, alt:photo.alt});
  }
  return results;
}

function resolveFeature(results, group, feature) {
  const examples = results.filter(r => r.group === group && r.feature === feature);
  return {state: examples.length === 0 ? 'no-source' : examples.length === 1 ? 'example' : 'ambiguous', examples};
}

const copy = {
  en: {
    title:'What does your cocotte photo show?',
    lead:'Choose the part you can see. These photos are comparison examples, not an identification or a list of items for sale.',
    handles:['Side handles', 'Ask for a side view that shows how each grip joins the body and whether it has an open loop.'],
    lid:['Lid profile', 'Ask for a side view at rim height and a separate view of the lid underside.'],
    marks:['Lettering or marks', 'Photograph the underside of the body and both sides of the lid separately. Note where each mark appears.'],
    flat:'Short handle with a flat end', loop:'Rounded loop handle', recessed:'Recessed lid',
    'lid-only':'Lettering on the lid', 'base-no-text':'Base photographed, no mark verified',
    ambiguous:'Both examples show the same feature. It cannot identify a model or maker on its own.',
    none:'Missing or unreadable photo? Ask for a sharp close-up in angled light. No verified reading is not proof that the piece is unmarked.',
    example:'Open archive specimen'
  },
  fr: {
    title:'Que montre la photo de votre cocotte ?',
    lead:'Choisissez la partie visible. Ces photos servent à comparer les pièces, pas à les identifier ni à les proposer à la vente.',
    handles:['Anses latérales', 'Demandez une vue de profil pour voir la jonction de chaque anse avec la cuve et distinguer une anse ajourée.'],
    lid:['Profil du couvercle', 'Demandez une vue de profil à hauteur du rebord et une photo séparée du dessous du couvercle.'],
    marks:['Inscriptions ou marquages', 'Photographiez séparément le dessous de la cuve et les deux faces du couvercle. Notez l’emplacement de chaque marque.'],
    flat:'Anse courte à extrémité plate', loop:'Anse arrondie et ajourée', recessed:'Couvercle en creux',
    'lid-only':'Inscription sur le couvercle', 'base-no-text':'Fond photographié, sans marquage vérifié',
    ambiguous:'Les deux exemples montrent le même détail. Ce seul indice ne permet pas de reconnaître le modèle ou le fabricant.',
    none:'Photo manquante ou illisible ? Demandez un gros plan net en lumière rasante. L’absence de lecture vérifiée ne prouve pas l’absence de marquage.',
    example:'Voir la fiche d’archive'
  }
};

function renderPhotoEvidence(themeId, evidence, locale, esc) {
  if (themeId !== owner || !evidence.length || !Object.hasOwn(copy,locale)) return '';
  const c = copy[locale];
  const id = 'cc-cocotte-photo-lookup';
  return `<section class="archive-section cc-compare" id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">${esc(c.title)}</h2><p>${esc(c.lead)}</p>
    ${Object.entries(permitted).map(([group, features]) => {
      const blocks = features.map(feature => {
        const {state, examples} = resolveFeature(evidence,group,feature);
        if (state === 'no-source') return '';
        return `<div data-cc-evidence-state="${state}"><h4>${esc(c[feature])}</h4>
        ${state === 'ambiguous' ? `<p>${esc(c.ambiguous)}</p>` : ''}
        <div class="cc-cards">${examples.map(r => `<figure>
          <img src="${esc(r.image)}" width="${r.width}" height="${r.height}" loading="lazy" decoding="async" alt="${esc(r.alt[locale])}">
          <figcaption><a href="${esc(r.specimen)}.html">${esc(c.example)} : ${esc(r.alt[locale])}</a></figcaption>
        </figure>`).join('')}</div></div>`;
      }).filter(Boolean);
      return blocks.length ? `<details data-cc-photo-view="${group}"><summary>${esc(c[group][0])}</summary>
        <p>${esc(c[group][1])}</p>${blocks.join('')}</details>` : '';
    }).join('')}
    <p data-cc-photo-no-source>${esc(c.none)}</p>
  </section>`;
}

module.exports = {selectPhotoEvidence, resolveFeature, renderPhotoEvidence, rows, owner};
