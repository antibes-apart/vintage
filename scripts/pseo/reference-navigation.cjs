'use strict';

const routePattern = /^\/(en|fr)\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const anchorPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const escape = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Link a distinct collector question to an existing reviewed owner. Never
// generate routes, change stock state, or treat a reference as a measurement.
function renderRelatedReference(from, eligible, entries) {
  if (!eligible.has(from)) return '';
  const locale = routePattern.exec(from)?.[1];
  if (!locale) throw Error('Invalid source reference');
  const seen = new Set();
  const links = [];
  for (const row of entries.filter(row => row.from === from)) {
    if (row.to === from || routePattern.exec(row.to)?.[1] !== locale ||
        (row.fragment && !anchorPattern.test(row.fragment)) ||
        typeof row.label !== 'string' || !row.label.trim()) throw Error('Invalid related reference');
    if (!eligible.has(row.to)) continue;
    const href = row.to.split('/').pop() + (row.fragment ? '#' + row.fragment : '');
    if (seen.has(href)) throw Error('Duplicate related reference');
    seen.add(href);
    links.push('<a href="' + href + '">' + escape(row.label) + '</a>');
  }
  return links.length ? '<p class="guide-note-box" data-related-reference>' + links.join(' · ') + '</p>' : '';
}

module.exports={renderRelatedReference};
