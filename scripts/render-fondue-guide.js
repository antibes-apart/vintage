const fs = require('node:fs');
const path = require('node:path');
const ROUTE = 'en/guides/vintage-le-creuset-fondue-sets.html';
const escape = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function renderFondueGuide(root, data, template) {
  if (data.route !== ROUTE || !data.title?.trim() || !data.description?.trim() ||
      !Array.isArray(data.models) || data.models.length !== 3) throw new Error('Invalid fondue guide configuration');
  const ids = new Set();
  const validString = value => typeof value === 'string' && value.trim();
  const cards = data.models.map((row, i) => {
    const { id, name, found, limitation, sources, alt, caption } = row;
    if (!/^[a-z0-9-]+$/.test(id) || ids.has(id) || ![name, found, limitation, alt, caption].every(validString) ||
        !Array.isArray(sources) || sources.length < 2) throw new Error('Incomplete fondue specimen evidence');
    ids.add(id);
    if (!fs.existsSync(path.join(root, 'items', id, 'info.json'))) throw new Error('Missing fondue specimen');
    const used = new Set();
    const images = sources.map(([label, file]) => {
      if (!validString(label) || !/^(?:cover|[0-9]{2})\.jpg$/.test(file) || used.has(file) ||
          !fs.existsSync(path.join(root, 'items', id, file))) throw new Error('Invalid fondue photograph');
      used.add(file);
      return '../../items/' + id + '/' + file;
    });
    return `      <section>
        <h2>${escape(name)}</h2>
        <figure>
          <img src="${images[0]}" width="1200" height="1600" alt="${escape(alt)}"${i ? ' loading="lazy"' : ''}>
          <figcaption>${escape(caption)}</figcaption>
        </figure>
        <p>${escape(found)}</p>
        <p class="guide-note"><strong>Limit:</strong> ${escape(limitation)}</p>
        <ul>${sources.map(([label], j) => '<li><a href="' + images[j] + '">' + escape(label) + '</a></li>').join('')}</ul>
        <p><a href="../collection/${id}.html">View this photographed set</a></p>
      </section>`;
  }).join('\n');
  return template
    .replaceAll('{{title}}', () => escape(data.title))
    .replace('{{description}}', () => escape(data.description))
    .replace('{{canonical}}', 'https://cookandcollect.eu/' + ROUTE)
    .replace('{{cards}}', () => cards);
}

module.exports = { renderFondueGuide };
