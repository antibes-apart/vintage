'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const approved = require('./publication.json');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function validate(bytes) {
  // Check exact bytes before consuming any values from the supplied JSON.
  assert.equal(digest(bytes), approved.sha256, 'Unreviewed Family Memory snapshot');
  const {version, ...data} = JSON.parse(bytes);
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.scope, 'public-dating-tools');
  assert.equal(digest(JSON.stringify(data)).slice(0, 16), version, 'Projection version mismatch');
  for (const rows of [data.brands, data.photos, data.questions, data.families, data.colours,
    data.families.flatMap(f => f.variants)]) {
    assert(rows.length && new Set(rows.map(r => r.id)).size === rows.length, 'Invalid or duplicate IDs');
  }
  const options = new Map(data.questions.map(q => [q.id, new Set(q.options.map(o => o.id))]));
  const check = condition => {
    for (const [field, choices] of Object.entries(condition.requires)) {
      assert(choices.length && choices.every(value => options.get(field)?.has(value)), 'Invalid condition ' + field);
    }
  };
  for (const f of data.families) {
    assert(typeof f.hasLid === 'boolean' && f.label.en && f.label.fr);
    assert(options.get('category').has(f.category) && options.get('shape').has(f.shape) && options.get('model').has(f.design));
    for (const r of f.rules) {
      assert(['lid','vessel'].includes(r.scope) && r.sources.length);
      check(r);
    }
    for (const v of f.variants) for (const [field, values] of Object.entries(v.features)) {
      if (values) assert([values].flat().every(x => options.get(field)?.has(x)));
    }
  }
  data.conflicts.forEach(check);
  for (const q of data.questions) {
    assert(options.get(q.id).has('unknown') && options.get(q.id).size === q.options.length);
    for (const o of q.options) assert(!o.photoId || data.photos.some(p => p.id === o.photoId));
  }
  return {...data, version};
}

function available(root, photo, items) {
  const {src, sourcePage} = photo;
  if (!/^\/(?:items|img\/guides)\/[a-z0-9/-]+\.jpe?g$/.test(src)) return false;
  const file = path.join(root, src);
  if (!fs.existsSync(file) || fs.realpathSync(file) !== file ||
      digest(fs.readFileSync(file)) !== approved.photoHashes[photo.id]) return false;
  if (src.startsWith('/items/') && !items.some(item => !item.hidden && !item.curated &&
      item.id === src.split('/')[2] && item.images.includes(src.slice(1)))) return false;
  return ['en', 'fr'].every(lang => {
    const published = path.join(root, sourcePage.replace('/en/', '/' + lang + '/'));
    return fs.existsSync(published) && fs.readFileSync(published, 'utf8').includes(src.slice(1));
  });
}

function load(root) {
  const data = validate(fs.readFileSync(path.join(root, 'data/dating-tools/family-memory.public.v1.json')));
  const catalogue = path.join(root, 'manifest.json');
  const items = fs.existsSync(catalogue) ? JSON.parse(fs.readFileSync(catalogue)).items : [];
  // Never reuse a replaced image or republish a withdrawn listing by path alone.
  data.photos = data.photos.filter(p => available(root, p, items));
  // Editorial photographs are a public, pinned visual aid, never chronology.
  const editorialBytes=fs.readFileSync(path.join(root,'docs/dating-tools/public-photo-editorial-catalogue.json'));
  assert.equal(digest(editorialBytes),approved.editorialCatalogueSha256,'Unreviewed editorial catalogue');
  const editorial=JSON.parse(editorialBytes);
  assert.equal(editorial.schemaVersion,1);
  for(const entry of editorial.images.filter(p=>p.modelIds)){
    assert(!data.photos.some(p=>p.id===entry.id),'Duplicate editorial photo');
    assert(entry.modelIds.length && entry.modelIds.every(id=>data.families.some(f=>f.id===id)),
      'Unknown editorial model');
    const photo={id:entry.id,src:'/'+entry.path,sourcePage:entry.sourcePage,
      label:{en:entry.en.label,fr:entry.fr.label},caption:{en:entry.en.caption,fr:entry.fr.caption},modelIds:entry.modelIds};
    if(available(root,photo,items))data.photos.push(photo);
  }
  return data;
}
module.exports = {load, validate, available};
