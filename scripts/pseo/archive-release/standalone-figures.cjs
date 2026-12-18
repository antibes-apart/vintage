'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const selection = /^\/selection\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(?:cover|[0-9]{2})\.jpg$/;
const sha = /^[a-f0-9]{64}$/;

// Admit only an entire set of reviewed photos, already published on the
// exact collection owner. No new media, remote fetches, or stock status.
function readFigures(root, row, verified, read) {
  const sources = new Set(row.links.map(({ path }) => path));
  const images = new Set();
  for (const section of row.sections) {
    if (!Object.hasOwn(section, 'figures')) continue;
    const figures = section.figures;
    if (!Array.isArray(figures) || figures.length !== 2) return false;
    for (const figure of figures) {
      const match = figure && selection.exec(figure.path);
      if (!match || figure.source !== `/en/collection/${match[1]}.html` ||
          !sources.has(figure.source) || !verified(figure.source) ||
          !read(figure.source)?.includes(`src="../..${figure.path}"`) ||
          !sha.test(figure.sha256) || images.has(figure.path) ||
          typeof figure.caption !== 'string' || !figure.caption.trim() ||
          ![figure.width, figure.height].every(n => Number.isSafeInteger(n) && n > 0 && n <= 10000)) return false;
      const file = path.join(root, figure.path.slice(1));
      let bytes;
      try { bytes = fs.readFileSync(file); }
      catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
        throw error;
      }
      if (createHash('sha256').update(bytes).digest('hex') !== figure.sha256) return false;
      images.add(figure.path);
    }
  }
  return true;
}

module.exports = { readFigures };
