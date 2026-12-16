'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function selectProfileGroups(sourceDir, outRoot, themes, pins) {
  const config = path.join(sourceDir, 'gallery-profile-groups.json');
  if (!fs.existsSync(config)) return new Map();
  const groups = new Map();
  for (const [owner, configured] of Object.entries(JSON.parse(fs.readFileSync(config, 'utf8')))) {
    // The renderers place only gallery records inside the top-level archive owner.
    const theme = themes.find(group => group.id === owner && !group.guides && !group.parent);
    if (!theme) continue;
    const rows = new Map(theme.galleryOnly.map(record => [record.slug, record]));
    const seen = new Set();
    const profiles = Array.isArray(configured) ? configured : [configured];
    groups.set(owner, profiles.map(profile => {
      const records = profile.records.map(({specimen, recordSha256, thumbnail}) => {
        const record = rows.get(specimen);
        const pin = pins[specimen];
        if (!record || pin?.gallery_owner !== owner || pin.record_sha256 !== recordSha256 ||
            '/' + record.photos[0].small?.key !== thumbnail.path ||
            !pin.assets.some(asset => asset.path === thumbnail.path && asset.sha256 === thumbnail.sha256) ||
            digest(path.join(sourceDir, specimen, 'info.json')) !== recordSha256 ||
            digest(path.join(outRoot, thumbnail.path.slice(1))) !== thumbnail.sha256) {
          throw Error('Archive profile requires its reviewed record and image: ' + specimen);
        }
        if (seen.has(specimen)) throw Error('Archive profile requires distinct records');
        seen.add(specimen);
        return record;
      });
      if (records.length < 2)
        throw Error('Archive profile requires distinct records');
      return {title: profile.title, description: profile.description, records};
    }));
  }
  return groups;
}

module.exports = {selectProfileGroups};
