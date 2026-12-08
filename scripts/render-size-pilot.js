const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SITE = 'https://cookandcollect.eu';
const esc = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

function renderSizePilot(root, pilot, template) {
  const {route, specimens} = pilot;
  if (!/^en\/guides\/[a-z0-9-]+\.html$/.test(route) ||
      !Array.isArray(specimens) || specimens.length < 3 ||
      new Set(specimens.map(s => s.id)).size !== specimens.length) {
    throw new Error('Invalid size pilot route or specimen count');
  }
  const cards = specimens.map(s => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.id)) throw new Error('Invalid size pilot specimen ID');
    const folder = path.join(root, 'selection', s.id);
    const info = JSON.parse(fs.readFileSync(path.join(folder, 'info.json'), 'utf8'));
    const length = /^Length approx\. ([1-9]\d*(?:\.\d+)?) cm handle to handle$/.exec(s.lengthText);
    if (!length || info.dimensions?.split(',')[0] !== s.lengthText ||
        !/\b25\b/.test(s.markText) || info.marks !== s.markText) {
      throw new Error('Size evidence changed: ' + s.id);
    }
    function photo(p, caption) {
      if (!/^\d{2}\.jpg$/.test(p?.file) || !p.alt?.trim()) throw new Error('Invalid size evidence photo');
      const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(folder, p.file))).digest('hex');
      if (hash !== p.sha256) throw new Error('Size evidence photo changed: ' + s.id + '/' + p.file);
      const href = '../../selection/' + s.id + '/' + p.file;
      return '<figure><a href="' + href + '"><img src="' + href + '" alt="' + esc(p.alt) + '" decoding="async"></a><figcaption>' + caption + '</figcaption></figure>';
    }
    const specimen = '../collection/' + s.id + '.html';
    return '<article><h2>' + esc(s.label) + '</h2><p class="size-value">About ' + esc(length[1]) + ' cm</p>' +
      '<p>Listed total length, including handles.</p><div class="size-photos">' +
      photo(s.mark, 'Base mark') + photo(s.tape, 'Tape position') + '</div>' +
      '<a href="' + specimen + '">View this ' + esc(s.label) + '</a></article>';
  });
  return template.replace('  <meta name="robots" content="noindex">\n', '')
    .replace('{{canonical}}', () => SITE + '/' + route)
    .replace('{{cards}}', () => cards.join('\n'));
}

module.exports = {renderSizePilot};
