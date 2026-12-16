"use strict";

const fs = require('node:fs');
const path = require('node:path');
const {compactCatalogue} = require('../../commerce/dating-guide-ads-release.cjs');

const base = 'https://cookandcollect.eu';
const locales = ['en', 'fr'];
const marker = /\n        <p class="collection-related-links" data-cc-shape-context>[^\n]*<\/p>/g;
const labels = {
  'Cocottes': {
    en: 'See round and oval cocottes side by side in the archive',
    fr: 'Comparer les cocottes rondes et ovales dans les archives'
  },
  'Baking & Serving Dishes': {
    en: 'See other oval oven dishes in the archive',
    fr: 'Voir d’autres plats à four ovales dans les archives'
  }
};

function verified(html, locale, relative) {
  return typeof html === 'string' && html.includes('<html lang="' + locale + '"') &&
    html.split('rel="canonical"').length === 2 &&
    html.includes('rel="canonical" href="' + base + relative + '"') &&
    !/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
}

function contextFor(item, shapes, read) {
  const shape = item?.catalogShape, category = item?.category;
  if (!Object.hasOwn(labels, category) ||
      (category === 'Cocottes' ? !['round','oval'].includes(shape) : shape !== 'oval')) return null;
  const route = 'vintage-' + shape + '-cookware.html';
  const hasCategory = s => shapes.some(g => g.shape === s &&
    g.route === 'vintage-' + s + '-cookware.html' &&
    g.objects.some(o => o.category === category));
  if (!hasCategory(shape) || (category === 'Cocottes' && !['round','oval'].every(hasCategory))) return null;
  const anchor = category === 'Cocottes' ? 'cc-cocotte-shape-compare' : '';
  if (!locales.every(locale => {
    const relative = '/' + locale + '/archive/' + route, html = read(relative);
    return verified(html, locale, relative) &&
      html.includes('data-shape-collection="' + shape + '"') &&
      (!anchor || html.split('id="' + anchor + '"').length === 2);
  })) return null;
  return {href: '../archive/' + route + (anchor ? '#' + anchor : ''), labels: labels[category]};
}

function updateCatalogueShapeContext(outRoot, manifest, shapes) {
  const regular = Array.isArray(manifest?.items) ? manifest.items : [];
  const eligible = new Map(compactCatalogue(manifest).items.map(row => [row.id, row]));
  const read = relative => {
    const f = path.join(outRoot, relative.slice(1));
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  for (const id of new Set(regular.map(item => item?.id).filter(x => typeof x === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(x)))) {
    const context = contextFor(eligible.get(id), shapes, read);
    const pages = locales.map(locale => {
      const relative = '/' + locale + '/collection/' + id + '.html';
      const original = read(relative);
      return {locale, relative, original, html: original?.replace(marker, '')};
    });
    const mount = /\n        <div class="shipping-note">/;
    const add = context && pages.every(({locale, relative, html}) => verified(html, locale, relative) &&
      html.includes('data-item-id="' + id + '"') && html.includes('data-purchasable="true"') &&
      html.split(mount).length === 2);
    for (const {locale, relative, original, html} of pages) {
      if (original === null) continue;
      const updated = add ? html.replace(mount, match => '\n        <p class="collection-related-links" data-cc-shape-context><a href="' +
        context.href + '">' + context.labels[locale] + '</a></p>' + match) : html;
      if (updated !== original) fs.writeFileSync(path.join(outRoot, relative.slice(1)), updated);
    }
  }
}

module.exports = {contextFor, updateCatalogueShapeContext};
