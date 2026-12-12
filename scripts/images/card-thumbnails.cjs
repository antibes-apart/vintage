'use strict';

const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const tracked = require('./cousances-thumbnails.json');

// Lazy images use their actual layout width where supported. The fallback
// mirrors the existing auto-fill grid, its 24px gap and 48px main padding.
const sizes = 'auto, (max-width: 571px) calc(100vw - 48px), (max-width: 768px) calc((100vw - 72px) / 2), (max-width: 995px) calc((100vw - 72px) / 2), calc((min(100vw, 1200px) - 96px) / 3)';
const cache = new Map();

function variantsFor(cover, root, entries) {
  if (typeof cover !== 'string' || !/^items\/[a-z0-9-]+\/cover\.jpe?g$/.test(cover)) return [];
  const entry = entries[cover];
  if (!entry || !Array.isArray(entry.widths) || !/^[a-f0-9]{64}$/.test(entry.sourceSha256)) return [];
  try {
    const source = fs.readFileSync(path.join(root, cover));
    if (createHash('sha256').update(source).digest('hex') !== entry.sourceSha256) return [];
    return [480, 768].filter(width => entry.widths.includes(width)).flatMap(width => {
      const file = path.posix.join(path.posix.dirname(cover), 'thumbs', `cover-${width}.webp`);
      try {
        const size = fs.statSync(path.join(root, file));
        return size.isFile() && size.size > 0 && size.size < source.length ? [{file, width}] : [];
      } catch { return []; }
    });
  } catch { return []; }
}

function cardThumbnailAttrs(cover, base) {
  if (!cache.has(cover)) cache.set(cover, variantsFor(cover, path.join(__dirname, '../..'), tracked));
  const options = cache.get(cover);
  return options.length ? ` srcset="${options.map(({file, width}) => `${base}${file} ${width}w`).join(', ')}" sizes="${sizes}"` : '';
}

module.exports = {cardThumbnailAttrs, variantsFor};
