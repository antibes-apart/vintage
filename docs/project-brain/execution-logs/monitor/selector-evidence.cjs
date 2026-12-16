'use strict';

const {createHash} = require('node:crypto');
const methods = Object.freeze({
  'opening-long': ['inner-rim-to-inner-rim-long', 'cm'],
  'opening-short': ['inner-rim-to-inner-rim-short', 'cm'],
  'storage-width': ['outer-grip-to-outer-grip', 'cm'],
  'capacity': ['water-at-specified-fill-line', 'l'],
});
const idPattern = /^[a-z0-9][a-z0-9-]{0,100}$/;
const photoPattern = /^(?:[1-9]\d?\.jpg)$/;
const shaPattern = /^[a-f0-9]{64}$/;

// Takes reviewed measurements, not seller copy. Emits comparable specimen
// ranges only; does not parse numbers from descriptions or rank by capacity.
function compareMeasurements(rows, verifiedSpecimens, readPhoto) {
  const groups = new Map(), duplicates = new Set(), seen = new Set();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const {id, axis, method, unit, range, status, photos, fillPoint} = row;
    if (!Object.hasOwn(methods, axis) || !idPattern.test(id) || !verifiedSpecimens.has(id)) continue;
    const identity = id + ':' + axis;
    if (seen.has(identity)) duplicates.add(identity);
    seen.add(identity);
    if (status !== 'reviewed' || method !== methods[axis][0] || unit !== methods[axis][1] ||
        !Array.isArray(range) || range.length !== 2 ||
        range.some(value => !Number.isFinite(value) || value <= 0) || range[0] > range[1] ||
        (axis === 'capacity' ? fillPoint !== 'below-interior-rim-1cm' : fillPoint !== undefined) ||
        !Array.isArray(photos) || photos.length !== (axis === 'capacity' ? 2 : 1)) continue;
    const names = new Set(), hashes = new Set();
    const requiredViews = axis === 'capacity' ? ['fill-reference', 'measured-water'] : ['tape-endpoints'];
    if (!photos.every((p, index) => {
      if (!p || p.subject !== id || !photoPattern.test(p.file) ||
          !shaPattern.test(p.sha256) || names.has(p.file) || hashes.has(p.sha256) ||
          p.view !== requiredViews[index]) return false;
      names.add(p.file);
      hashes.add(p.sha256);
      let content;
      try { content = readPhoto(id, p.file); } catch { return false; }
      return Buffer.isBuffer(content) && content.length > 0 &&
        createHash('sha256').update(content).digest('hex') === p.sha256;
    })) continue;
    if (!groups.has(axis)) groups.set(axis, []);
    groups.get(axis).push({id, range: [...range], unit});
  }
  return [...groups]
    .map(([axis, records]) => [axis, records.filter(r => !duplicates.has(r.id + ':' + axis)).sort((a,b) => a.id.localeCompare(b.id,'en'))])
    .filter(([, values]) => values.length >= 2)
    .sort(([a],[b]) => a.localeCompare(b, 'en'))
    .map(([axis, values]) => ({axis, values}));
}

module.exports = {compareMeasurements};
