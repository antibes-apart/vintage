/*
 * build-archive.js — archive of documented objects (SEO pages, not for sale).
 *
 * Kept separate from build.js (shop) and build-guides.js (editorial guides): it owns only
 * these outputs, which it deletes and regenerates on every run:
 *   en/archive/index.html, fr/archive/index.html    hub, objects grouped by brand
 *   en/archive/<slug>.html, fr/archive/<slug>.html  one page per object and language
 *   sitemap-archive.xml                             pages and their photos
 * and it adds (or removes) one "Sitemap:" line in robots.txt. All of them are gitignored:
 * they are built at deploy time from the source records.
 *
 * Source: archive/<slug>/info.json, one folder per object (contract: validateObject below).
 * Photos are not in the repository: each photo is a key on the image host
 * (https://images.cookandcollect.eu/<key>), with its pixel size stored in info.json.
 * An object whose `shop_item` names an existing shop item gets no archive page of its own:
 * the hub links to the shop page instead (one page per object).
 *
 * Runs after build.js, whose manifest.json supplies the shop items for the "Available now"
 * block. Dependency-free on purpose: the deploy workflow runs the build with plain node.
 *
 * Run:  node build-archive.js
 * Local preview with the sample records:
 *   ARCHIVE_DIR=tests/fixtures/archive ARCHIVE_IMAGE_BASE=/tests/fixtures/archive-images/ node build-archive.js
 */

const fs = require('fs');
const path = require('path');
const i18n = require('./i18n.js');
const {renderBusinessAgentNavItem} = require('./scripts/commerce/business-agent-nav.cjs');

const SITE_URL = 'https://cookandcollect.eu';
const DEFAULT_IMAGE_BASE = 'https://images.cookandcollect.eu/';
const LANGS = [
  {code: 'en', legalFile: 'legal-notice.html', curated: 'curatedselection', ogLocale: 'en_GB'},
  {code: 'fr', legalFile: 'mentions-legales.html', curated: 'curated-selection.html', ogLocale: 'fr_FR'}
];

// Hub sections, in display order. An object's brand must be one of these ("other" when unknown).
const BRANDS = ['le-creuset', 'cousances', 'staub', 'copper', 'other'];
const BRAND_LABEL = {
  'le-creuset': 'archiveBrandLeCreuset', cousances: 'archiveBrandCousances', staub: 'archiveBrandStaub',
  copper: 'archiveBrandCopper', other: 'archiveBrandOther'
};
// Same list as CATEGORIES in build.js (shop categories, stored in English).
const CATEGORIES = [
  'Cocottes', 'Skillets & Pans', 'Saucepans & Casseroles', 'Baking & Serving Dishes', 'Terrines', 'Grill Pans',
  'Fondues', 'Tea Light Holders', 'Copper', 'Spare Parts', 'Ice Buckets', 'Other'
];
// Which shop items count as the same brand, for "Available now".
const SHOP_BRAND = {
  'le-creuset': item => /le\s*creuset/i.test(item.title || ''),
  cousances: item => /cousances/i.test(item.title || ''),
  staub: item => /staub/i.test(item.title || ''),
  copper: item => item.category === 'Copper' || /copper|cuivre/i.test(item.title || ''),
  other: () => false
};
// Existing guide per brand; brands without a guide get no guide link.
const BRAND_GUIDE = {
  'le-creuset': {file: 'vintage-le-creuset.html', label: 'guideLinkLeCreuset'},
  copper: {file: 'vintage-french-copper-cookware.html', label: 'guideLinkCopper'}
};
const MAX_RELATED = 4;
// Reviewed archive specimens without enough evidence for matching stock by maker or material.
const CATALOGUE_LINK_ONLY_SPECIMENS = new Set([
  'nesting-group-of-copper-coloured-saucepans-09f6fad57f',
  'pair-of-copper-toned-round-pots-with-lids-a10839223d',
  'nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad'
]);

/* ─── Validation ─── */

class RecordError extends Error {}
const fail = (field, message) => { throw new RecordError(`${field}: ${message}`); };

function onlyKeys(value, field, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(field, 'must be an object');
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(field || 'record', `unknown field "${key}"`);
  }
}
function text(value, field, max) {
  if (typeof value !== 'string' || !value.trim()) fail(field, 'must be a non-empty string');
  if (value.length > max) fail(field, `must be at most ${max} characters`);
}
function bilingual(value, field, max) {
  onlyKeys(value, field, ['en', 'fr']);
  text(value.en, `${field}.en`, max);
  text(value.fr, `${field}.fr`, max);
}
function list(value, field, min, max) {
  if (!Array.isArray(value)) fail(field, 'must be a list');
  if (value.length < min || value.length > max) fail(field, `must have ${min} to ${max} entries`);
}
function date(value, field) {
  const valid = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!valid) fail(field, 'must be a date written YYYY-MM-DD');
}
function size(value, field) {
  if (!Number.isInteger(value) || value < 1 || value > 10000) fail(field, 'must be a whole number of pixels');
}
function imageKey(value, field, slug) {
  const pattern = new RegExp(`^archive/${slug}/[a-z0-9][a-z0-9._-]*\\.(jpe?g|webp)$`);
  const local = new RegExp(`^img/archive-specimens/${slug}/view-[1-5](-small)?\\.webp$`);
  if (typeof value !== 'string' || !(pattern.test(value) || local.test(value)))
    fail(field, `must be a photo key for archive/${slug}`);
}

/** Checks one record; `folder` is its folder name. Throws with the failing field named. */
function validateObject(object, folder) {
  onlyKeys(object, '', ['schema_version', 'slug', 'brand', 'category', 'date_published', 'date_modified',
    'shop_item', 'photos', 'markings', 'dimensions', 'archive_findings', 'en', 'fr']);
  if (object.schema_version !== '1') fail('schema_version', 'must be "1"');
  if (typeof object.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(object.slug) || object.slug.length > 80) {
    fail('slug', 'must be lowercase letters, digits and hyphens');
  }
  if (object.slug !== folder) fail('slug', 'slug must match the folder name');
  if (!BRANDS.includes(object.brand)) fail('brand', `must be one of ${BRANDS.join(', ')}`);
  if (!CATEGORIES.includes(object.category)) fail('category', 'must be one of the shop categories');
  date(object.date_published, 'date_published');
  date(object.date_modified, 'date_modified');
  if (object.shop_item !== undefined && (typeof object.shop_item !== 'string' || !/^[a-z0-9-]{1,80}$/.test(object.shop_item))) {
    fail('shop_item', 'must be a shop item id');
  }
  list(object.photos, 'photos', 1, 12);
  object.photos.forEach((photo, i) => {
    const f = `photos[${i}]`;
    onlyKeys(photo, f, ['key', 'width', 'height', 'small', 'alt']);
    imageKey(photo.key, `${f}.key`, object.slug);
    size(photo.width, `${f}.width`);
    size(photo.height, `${f}.height`);
    if (photo.small !== undefined) {
      onlyKeys(photo.small, `${f}.small`, ['key', 'width', 'height']);
      imageKey(photo.small.key, `${f}.small.key`, object.slug);
      size(photo.small.width, `${f}.small.width`);
      size(photo.small.height, `${f}.small.height`);
    }
    bilingual(photo.alt, `${f}.alt`, 200);
  });
  list(object.markings, 'markings', 0, 20);
  object.markings.forEach((marking, i) => {
    onlyKeys(marking, `markings[${i}]`, ['text', 'where']);
    text(marking.text, `markings[${i}].text`, 120);
    bilingual(marking.where, `markings[${i}].where`, 60);
  });
  list(object.dimensions, 'dimensions', 0, 12);
  object.dimensions.forEach((dimension, i) => {
    onlyKeys(dimension, `dimensions[${i}]`, ['label', 'value']);
    bilingual(dimension.label, `dimensions[${i}].label`, 60);
    bilingual(dimension.value, `dimensions[${i}].value`, 60);
  });
  list(object.archive_findings, 'archive_findings', 0, 10);
  object.archive_findings.forEach((finding, i) => bilingual(finding, `archive_findings[${i}]`, 400));
  for (const lang of ['en', 'fr']) {
    onlyKeys(object[lang], lang, ['title', 'meta_description', 'intro', 'condition']);
    text(object[lang].title, `${lang}.title`, 110);
    text(object[lang].meta_description, `${lang}.meta_description`, 170);
    list(object[lang].intro, `${lang}.intro`, 1, 4);
    object[lang].intro.forEach((paragraph, i) => text(paragraph, `${lang}.intro[${i}]`, 800));
    text(object[lang].condition, `${lang}.condition`, 400);
  }
  return object;
}

function loadObjects(sourceDir) {
  if (!fs.existsSync(sourceDir)) return [];
  return fs.readdirSync(sourceDir, {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort()
    .map(folder => {
      const file = path.join(sourceDir, folder, 'info.json');
      const label = `${path.basename(sourceDir)}/${folder}/info.json`;
      try {
        return validateObject(JSON.parse(fs.readFileSync(file, 'utf8')), folder);
      } catch (error) {
        throw new Error(`${label}: ${error.message}`);
      }
    });
}

// This is an approved-output projection, never a raw archive input.
function loadThemes(sourceDir, all, linked) {
  const file = path.join(sourceDir, 'thematic-groups.json');
  if (!fs.existsSync(file)) return [];
  const input = JSON.parse(fs.readFileSync(file, 'utf8'));
  onlyKeys(input, 'archive themes', ['version', 'groups']);
  if (input.version !== 1) fail('archive themes', 'unsupported version');
  list(input.groups, 'archive themes', 0, 100);
  const known = new Map(all.map(o => [o.slug, o]));
  const ids = new Set(BRANDS);
  return input.groups.map(g => {
    onlyKeys(g, 'theme', ['id', 'brand', 'category', 'titles', 'memberSlugs']);
    if (typeof g.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.id) ||
        g.id.length > 80 || ids.has(g.id)) fail('theme.id', 'invalid or conflicting anchor');
    ids.add(g.id);
    if (!BRANDS.includes(g.brand) || !CATEGORIES.includes(g.category)) fail(g.id, 'unknown taxonomy');
    bilingual(g.titles, g.id + '.titles', 120);
    list(g.memberSlugs, g.id + '.memberSlugs', 1, all.length);
    if (new Set(g.memberSlugs).size !== g.memberSlugs.length) fail(g.id, 'duplicate member');
    const objects = [...g.memberSlugs].sort().map(slug => {
      const o = known.get(slug);
      if (!o || o.shop_item || linked.has(slug) || o.brand !== g.brand || o.category !== g.category)
        fail(g.id, 'member is not an eligible independent archive specimen: ' + slug);
      return o;
    });
    return {...g, objects};
  }).sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

function archiveOnly(lang) {
  return lang === 'fr' ? 'Pièces d’archive, non disponibles à la vente.' :
    'Archive examples, not available for sale.';
}

/* ─── Rendering helpers ─── */

// Data from info.json is escaped, including braces, so it can never be read as a {{template}} token.
function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
}
// JSON-LD inside <script>: "<" is written as \u003c so no text can close the script element.
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`;
// Static partials use i18n tokens; they are resolved here, before any data is inserted.
const fill = (html, strings) => html.replace(/\{\{(\w+)\}\}/g, (match, key) => (key in strings ? strings[key] : match));

function jpegSize(absPath) {
  let buf;
  try { buf = fs.readFileSync(absPath); } catch { return null; }
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { i += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return {height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7)};
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

const CONTACT_BUTTONS = `<!-- Floating Contact Buttons -->
  <div class="contact-buttons">
    <a href="https://wa.me/33627335434" target="_blank" rel="noopener noreferrer" class="contact-btn whatsapp" aria-label="{{ariaWhatsApp}}">
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
    </a>
    <a href="https://m.me/cookncollect" target="_blank" rel="noopener noreferrer" class="contact-btn messenger" aria-label="{{ariaMessenger}}">
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.301 2.246.464 3.443.464 6.627 0 12-4.975 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8.2l3.131 3.259L19.752 8.2l-6.561 6.763z"/></svg>
    </a>
  </div>`;

// Archive pages sit at <lang>/archive/: the language root is "../", the site root "../../".
function chrome(lang, strings, enHref, frHref) {
  const sel = code => (code === lang.code ? ' selected' : '');
  const nav = `<nav>
    <div class="nav-inner">
      <a href="../index.html" class="logo">Cook &amp; Collect</a>
      <ul class="nav-links">
        <li><a href="../index.html">{{navCollection}}</a></li>
        <li><a href="../${lang.curated}" class="nav-highlight"><span class="nav-star" aria-hidden="true">★</span>{{navOurSelection}}</a></li>
        <li><a href="../guides/index.html">{{navGuides}}</a></li>
        ${renderBusinessAgentNavItem()}
        <li><a href="../about.html">{{navAbout}}</a></li>
        <li><a href="../shipping.html">{{navShipping}}</a></li>
        <li><a href="../sold.html">{{navSold}}</a></li>
        <li class="lang-switch">
          <select onchange="location.href=this.value" aria-label="{{ariaLanguage}}">
            <option value="${enHref}"${sel('en')}>EN</option>
            <option value="${frHref}"${sel('fr')}>FR</option>
          </select>
        </li>
      </ul>
    </div>
  </nav>`;
  const footer = `<footer>
    <p>&copy; 2026 Cook &amp; Collect</p>
    <p><a href="../${lang.legalFile}">{{legal}}</a> · <a href="../privacy.html">{{privacy}}</a></p>
  </footer>`;
  return {nav: fill(nav, strings), footer: fill(footer, strings), contact: fill(CONTACT_BUTTONS, strings)};
}

function head({lang, title, description, canonical, enUrl, frUrl, image, data}) {
  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${esc(description)}">
  <title>${esc(title)}</title>
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml">
  <link rel="icon" href="../../favicon.ico" sizes="any">
  <link rel="apple-touch-icon" href="../../apple-touch-icon.png">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${enUrl}">
  <link rel="alternate" hreflang="fr" href="${frUrl}">
  <link rel="alternate" hreflang="x-default" href="${enUrl}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Cook &amp; Collect">
  <meta property="og:locale" content="${lang.ogLocale}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">${image ? `\n  <meta property="og:image" content="${esc(image)}">` : ''}
  <link rel="stylesheet" href="../../css/style.css?v=27">
  ${data.map(jsonLd).join('\n  ')}
</head>`;
}

/* ─── Shop items ─── */

// Every published item has a permanent page in both languages.
function shopHref(item) {
  return `../collection/${encodeURIComponent(item.id)}.html`;
}

const shopTitle = (item, langCode) => (langCode === 'fr' && item.fr && item.fr.title) || item.title;

function shopCard(item, langCode) {
  const title = shopTitle(item, langCode);
  const dims = item.cover ? jpegSize(path.join(__dirname, item.cover)) : null;
  const dimAttrs = dims ? ` width="${dims.width}" height="${dims.height}"` : '';
  return `
        <a href="${shopHref(item)}" class="item-card">
          <div class="image-wrapper">
            ${item.cover
              ? `<img src="../../${esc(item.cover)}" alt="${esc(title)}"${dimAttrs} loading="lazy">`
              : `<div class="no-cover">${esc(title)}</div>`}
          </div>
          <div class="card-body">
            <h3 class="card-title">${esc(title)}</h3>
          </div>
        </a>`;
}

/* ─── Pages ─── */

const localMedia = key => key.startsWith('img/archive-specimens/');
const isPromoted = object => object.photos.some(photo => localMedia(photo.key));
const photoUrl = (imageBase, key) => localMedia(key)
  ? (imageBase === DEFAULT_IMAGE_BASE ? `${SITE_URL}/${key}` : `/${key}`)
  : `${imageBase}${key}`;

function gallery(object, langCode, imageBase) {
  const photos = object.photos;
  const main = photos[0];
  const thumbs = photos.length > 1 ? photos.map((photo, i) => {
    const shown = photo.small || photo;
    return `<img src="${esc(photoUrl(imageBase, shown.key))}" data-full="${esc(photoUrl(imageBase, photo.key))}" alt="${esc(photo.alt[langCode])}" width="${shown.width}" height="${shown.height}" class="${i === 0 ? 'active' : ''}" onclick="switchImage(${i})" loading="lazy">`;
  }).join('') : '';
  return `
      <div class="gallery">
        <img src="${esc(photoUrl(imageBase, main.key))}" alt="${esc(main.alt[langCode])}" class="main-image" id="mainImage" width="${main.width}" height="${main.height}" onclick="openLightbox(window._currentImageIndex || 0)">
        ${thumbs ? `<div class="thumbnails">${thumbs}</div>` : ''}
      </div>`;
}

function archiveCard(object, langCode, imageBase, href) {
  const photo = object.photos[0];
  const shown = photo.small || photo;
  return `
        <a href="${href}" class="item-card">
          <div class="image-wrapper">
            <img src="${esc(photoUrl(imageBase, shown.key))}" alt="${esc(photo.alt[langCode])}" width="${shown.width}" height="${shown.height}" loading="lazy">
          </div>
          <div class="card-body">
            <h3 class="card-title">${esc(object[langCode].title)}</h3>
          </div>
        </a>`;
}

function themeHref(theme) {
  if (theme.parent) return `reference-${theme.parent}.html#${theme.id}`;
  return theme.landing ? theme.landing.route : `./#${theme.id}`;
}

const archiveReferenceEnquiry = require('./scripts/commerce/archive-reference-enquiry.cjs');

function objectPage(object, lang, ctx) {
  const s = i18n[lang.code];
  const t = {...object[lang.code],...ctx.duplicateSnippets.get(object.slug)?.[lang.code]};
  const enUrl = `${SITE_URL}/en/archive/${object.slug}.html`;
  const frUrl = `${SITE_URL}/fr/archive/${object.slug}.html`;
  const canonical = lang.code === 'en' ? enUrl : frUrl;
  const hubUrl = `${SITE_URL}/${lang.code}/archive/`;
  const parts = chrome(lang, s, `../../en/archive/${object.slug}.html`, `../../fr/archive/${object.slug}.html`);
  const images = object.photos.map(photo => ({
    '@type': 'ImageObject', url: photoUrl(ctx.imageBase, photo.key), width: photo.width, height: photo.height,
    caption: photo.alt[lang.code]
  }));
  const article = {
    '@context': 'https://schema.org', '@type': 'Article', headline: t.title, description: t.meta_description,
    image: images, inLanguage: lang.code, datePublished: object.date_published, dateModified: object.date_modified,
    author: {'@type': 'Organization', name: 'Cook & Collect'},
    publisher: {'@type': 'Organization', name: 'Cook & Collect'},
    mainEntityOfPage: {'@type': 'WebPage', '@id': canonical}, isAccessibleForFree: true
  };
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: s.navCollection, item: `${SITE_URL}/${lang.code}/`},
      {'@type': 'ListItem', position: 2, name: s.archiveBreadcrumb, item: hubUrl},
      {'@type': 'ListItem', position: 3, name: t.title}
    ]
  };

  const markings = object.markings.length ? `
        <table class="archive-table">
          <thead><tr><th scope="col">${s.archiveMarking}</th><th scope="col">${s.archiveMarkingWhere}</th></tr></thead>
          <tbody>${object.markings.map(m => `
            <tr><td class="archive-marking">${esc(m.text)}</td><td>${esc(m.where[lang.code])}</td></tr>`).join('')}
          </tbody>
        </table>` : '';
  const findings = object.archive_findings.length ? `
        <h3>${s.archiveFindingsTitle}</h3>
        <ul class="archive-findings">${object.archive_findings.map(f => `
          <li>${esc(f[lang.code])}</li>`).join('')}
        </ul>` : '';
  const identification = markings || findings ? `
      <section class="archive-section"${ctx.markRegister.slugs.has(object.slug) ? ` id="${markRegister.fragment}"` : ""}>
        <h2>${s.archiveIdentificationTitle}</h2>${markings}${findings}${markRegister.link(ctx.markRegister, object.slug, lang.code, esc)}${photoMarkProvenance.link(ctx.photoMarkProvenance,object.slug,lang.code,esc)}${measuredViews.backLinks(ctx.measuredViews,object.slug,lang.code,esc)}${surfaceViews.link(ctx.surfaceViews,lang.code,esc,object.slug)}${require("./scripts/pseo/copper-stamp-comparison.cjs").back(ctx.copperStampComparison,object,lang.code,esc)}
      </section>` : '';
  const dimensions = object.dimensions.length ? `
      <section class="archive-section"${ctx.cocotteFacts.bySlug.has(object.slug) ? ` id="${cocotteFacts.fragment}"` : ""}>
        <h2>${s.archiveDimensionsTitle}</h2>
        <table class="archive-table">
          <tbody>${object.dimensions.map(d => `
            <tr>
              <th scope="row">${esc(d.label[lang.code])}</th>
              <td>${esc(d.value[lang.code])}</td>
            </tr>`).join('')}
          </tbody>
        </table>${cocotteFacts.link(ctx.cocotteFacts, object.slug, lang.code)}
      </section>` : '';
  const guide = BRAND_GUIDE[object.brand];
  const catalogueLinkOnly = CATALOGUE_LINK_ONLY_SPECIMENS.has(object.slug);
  const champagne = isPromoted(object) && object.category === 'Ice Buckets';
  const fallback = (isPromoted(object) || catalogueLinkOnly) ? `
        <p class="archive-guide-link"><a href="../index.html">${s.archiveAvailableAll}</a></p>` : '';
  const themeLinks = (ctx.themes || []).filter(g => g.memberSlugs.includes(object.slug)).map(g =>
    `<p class="archive-guide-link"><a href="${themeHref(g)}">${esc(g.titles[lang.code])}</a></p>`).join('');
  const guideLink = champagne ? `
        <p class="archive-guide-link">${s.archiveRelatedGuide} <a href="../guides/vintage-french-champagne-buckets.html">${lang.code === 'fr' ? 'Guide des seaux à champagne' : 'Champagne bucket guide'}</a></p>` : guide ? `
        <p class="archive-guide-link">${s.archiveRelatedGuide} <a href="../guides/${guide.file}">${s[guide.label]}</a></p>` : fallback;
  const similar = ctx.similarFor(object);
  const similarBlock = similar.length ? `
    <section class="archive-similar" aria-labelledby="archive-similar-title">
      <h2 id="archive-similar-title">${s.archiveSimilarTitle}</h2>
      <div class="items-grid archive-grid">${similar.map(o => archiveCard(o, lang.code, ctx.imageBase, `${o.slug}.html`)).join('')}
      </div>
    </section>` : '';
  const promoted = isPromoted(object);
  const shopIntent=ctx.archiveShopIntents.scopeFor(object);
  const available = catalogueLinkOnly || shopIntent ? [] : archiveAlternatives(object,ctx.catalog,SHOP_BRAND[object.brand],MAX_RELATED);
  const availableHeading = promoted
    ? (lang.code === 'fr' ? 'Pièces similaires dans la boutique' : 'Related pieces in the shop')
    : s.archiveAvailableTitle;
  const availableBlock = shopIntent && !catalogueLinkOnly
    ? archiveShopIntents.render(shopIntent,ctx.archiveShopIntents.select(shopIntent,object,SHOP_BRAND[object.brand]),lang.code,esc,shopCard,2)
    : available.length ? `
    <section class="archive-available" aria-labelledby="archive-available-title">
      <h2 id="archive-available-title">${availableHeading}</h2>
      <div class="items-grid archive-grid">${available.map(item => shopCard(item, lang.code)).join('')}
      </div>
      <p class="archive-available-all"><a href="../index.html">${s.archiveAvailableAll}</a></p>
    </section>` : '';

  return `<!DOCTYPE html>
<html lang="${lang.code}">
${head({lang, title: `${t.title} | Cook & Collect`, description: t.meta_description, canonical, enUrl, frUrl,
    image: photoUrl(ctx.imageBase, object.photos[0].key), data: [article, breadcrumb]})
      .replace('</head>', isPromoted(object) ? `  <meta name="cc-archive-specimen" content="${object.slug}">\n</head>` : '</head>')}
<body data-page="collection-item">
  ${parts.nav}
  <main class="archive-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href="../index.html">${s.navCollection}</a></li>
        <li><a href="./">${s.archiveBreadcrumb}</a></li>
        <li aria-current="page">${esc(t.title)}</li>
      </ol>
    </nav>
    <a href="./" class="back-link">← ${s.archiveBackHub}</a>
    <div class="item-layout">
      ${gallery(object, lang.code, ctx.imageBase)}
      <div class="item-info">
        <p class="archive-eyebrow">${s.archiveEyebrow}</p>
        <h1 class="item-title">${esc(t.title)}</h1>
        ${t.intro.map(p => `<p class="archive-intro">${esc(p)}</p>`).join('\n        ')}
        <p class="archive-not-for-sale">${s.archiveNotForSale}</p>${archiveReferenceEnquiry.render(ctx.referenceEnquiries, object, lang.code, canonical, esc)}${themeLinks}${guideLink}${assembledSets.backLinks(ctx.assembledSets, object.slug, lang.code, esc)}${setInclusion.back(ctx.setInclusion,object.slug,lang.code,esc)}${collectorPhoto.backLinks(ctx.collectorPhoto,object.slug,lang.code,esc)}${archiveAnatomy.backLinks(ctx.anatomy,object.slug,lang.code,esc)}${terrineNavigation.link(ctx.terrineNavigation, object.slug, lang.code, esc)}${bakingMarks.link(ctx.bakingMarks, object.slug, lang.code, esc)}${bakingListed.link(ctx.bakingListed,object.slug,lang.code)}${grillViewEvidence.link(ctx.grillViewEvidence, object.slug, lang.code, esc)}${grillTostadorPeriod.link(ctx.grillTostadorPeriod, object.slug, lang.code, esc)}${saucepanLidSeat.link(ctx.saucepanLidSeat, object.slug, lang.code, esc)}
      </div>
    </div>${identification}${require("./scripts/pseo/inpi-design-context.cjs").renderArchive(object,lang.code,esc)}${archiveContextual.renderLinks(ctx.specimenComparisons.get(object.slug),lang.code,esc)}${dimensions}
    ${saucepanForms.back(ctx.saucepanForms, object.slug, lang.code, esc)}${setPurchaseCheck.render(ctx.setPurchaseCheck, object.slug, lang.code, esc)}<section class="archive-section">
      <h2>${s.archiveConditionTitle}</h2>
      <p>${esc(t.condition)}</p>
    </section>${availableBlock}${similarBlock}
  </main>
  ${ctx.lightbox}
  ${parts.contact}
  ${parts.footer}
  <script src="../../js/app.js?v=5"></script>
</body>
</html>
`;
}

function supportingGallery(theme, lang, imageBase, records = theme.galleryOnly, title, description, id) {
  if (!records?.length) return '';
  const fr=lang==='fr';
  return `
    <div class="archive-section archive-supporting-gallery"${id ? ` id="${esc(id)}"` : ''}>
      <h3>${esc(title ?? (fr ? 'Autres détails documentés en photos' : 'More documented details in photographs'))}</h3>${description ? `<p>${esc(description)}</p>` : ''}
      <div class="items-grid archive-grid">${records.map(o=>{
        const photo=o.photos[0], small=photo.small;
        return `<figure class="item-card" data-archive-gallery-only="${o.slug}" data-archive-owner="${theme.id}">
          <div class="image-wrapper">
            <img src="${esc(photoUrl(imageBase,small.key))}" srcset="${esc(photoUrl(imageBase,small.key))} ${small.width}w, ${esc(photoUrl(imageBase,photo.key))} ${photo.width}w" sizes="(max-width: 600px) 50vw, 260px" alt="${esc(photo.alt[lang])}" width="${small.width}" height="${small.height}" loading="lazy">
          </div>
          <figcaption class="card-body" id="${galleryDirectory.prefix+esc(o.slug)}" style="scroll-margin-top:6rem">
            <strong>${esc(o[lang].title)}</strong>
            <p>${esc(o.archive_findings[0][lang])}</p>
            <small class="archive-gallery-status">${i18n[lang].archiveNotForSale}</small>
          </figcaption>
        </figure>`;
      }).join('')}</div>
    </div>`;
}

function profileGalleries(theme, lang, imageBase, profiles) {
  return profiles.map(profile =>
    supportingGallery(theme, lang, imageBase, profile.records, profile.title[lang], profile.description?.[lang], profile.id)).join('');
}

function remainingGalleryRecords(theme, profiles) {
  const grouped = new Set(profiles.flatMap(profile => profile.records));
  return theme.galleryOnly?.filter(record => !grouped.has(record));
}

function shapeNavigation(themes, code, current) {
  const links = themes.filter(t => t.shape !== current);
  if (!links.length) return '';
  const label = code === 'fr' ? 'Explorer par forme' : 'Browse by shape';
  return `<nav class="archive-section" aria-label="${label}"><h2>${label}</h2>
    <ul class="archive-findings">${links.map(t=>`<li><a href="${esc(t.route)}">${esc(t.copy[code][0])}</a></li>`).join('')}</ul></nav>`;
}

// A display-only comparison of already approved Cocottes, never a new page or stock assertion.
function cocotteShapeComparison(current, lang, shapes) {
  const fr = lang === 'fr';
  if (!['round', 'oval'].includes(current)) return '';
  const pick = shape => shapes.find(g => g.shape === shape)?.objects.find(o => o.category === 'Cocottes');
  const round = pick('round'), oval = pick('oval');
  if (!round || !oval) return '';
  const opposite = current === 'round' ? 'oval' : 'round';
  const cross = shapes.find(g => g.shape === opposite);
  const title = fr ? 'Comparer une cocotte ronde et une cocotte ovale' : 'Compare a round and an oval cocotte';
  const examples = [[round, fr ? 'Cocotte ronde' : 'Round cocotte'], [oval, fr ? 'Cocotte ovale' : 'Oval cocotte']];
  const note = fr
    ? 'Regardez la cuve du dessus : le grand axe d’une ovale est plus long que le petit. Pour comparer l’encombrement, mesurez aussi la largeur totale avec les anses. Un contour similaire ne prouve ni le fabricant, ni le modèle, ni la compatibilité des couvercles.'
    : 'Look at the vessel from above: the long axis of an oval cocotte is longer than its short axis. To compare the space each piece needs, also measure the full span across the handles. A similar outline does not establish a maker, model or lid compatibility.';
  return `<section class="archive-section" id="cc-cocotte-shape-compare">
      <h2>${title}</h2>
      <p>${note}</p>
      <ul class="archive-findings">${examples.map(([o,label]) =>
        `<li><strong>${label} :</strong> <a href="${esc(o.slug)}.html">${esc(o[lang].title)}</a></li>`).join('')}</ul>
      <p><a href="${esc(cross.route)}">${fr ? 'Voir l’autre galerie par forme' : 'Browse the other shape gallery'}</a></p>
    </section>`;
}

function shapePage(group, lang, ctx) {
  const code = lang.code, fr = code === 'fr', s = i18n[code];
  const [title, description, compare] = group.copy[code];
  const enUrl = `${SITE_URL}/en/archive/${group.route}`;
  const frUrl = `${SITE_URL}/fr/archive/${group.route}`;
  const canonical = fr ? frUrl : enUrl;
  const shop = process.env.CC_CRO_DATING_GUIDE !== '0' && fs.existsSync(path.join(__dirname, 'js', 'cc-cro-dating-pilot.js'));
  const owner = `/${code}/archive/${group.route}`;
  const shopHeading = fr ? 'Pièces disponibles en boutique' : 'Available from our shop';
  const shopAssets = shop ? '<link rel="stylesheet" href="/css/internal-ads.css"><script defer src="/js/cc-cro-dating-pilot.js"></script>\n</head>' : '</head>';
  const parts = chrome(lang, s, `../../en/archive/${group.route}`, `../../fr/archive/${group.route}`);
  const data = {'@context':'https://schema.org','@type':'CollectionPage', name:title, description,
    url:canonical, inLanguage:code, mainEntity:{'@type':'ItemList', itemListElement:group.objects.map((o,i)=>({
      '@type':'ListItem', position:i+1, name:o[code].title, url:`${SITE_URL}/${code}/archive/${o.slug}.html`
    }))}};
  return `<!DOCTYPE html>
<html lang="${code}">
${head({lang, title:`${title} | Cook & Collect`, description, canonical, enUrl, frUrl,
    image:photoUrl(ctx.imageBase, group.objects[0].photos[0].small?.key ?? group.objects[0].photos[0].key), data:[data]}).replace('</head>', shopAssets)}
<body data-page="archive-hub">
  ${parts.nav}
  <main class="archive-page" data-shape-collection="${group.shape}"${shop?` data-cc-cro-shape-page="${code}" data-cc-cro-owner="${esc(owner)}" data-cc-cro-heading="${esc(shopHeading)}"`:''}>
    <nav class="breadcrumbs" aria-label="${fr ? 'Fil d’Ariane' : 'Breadcrumb'}"><ol>
      <li><a href="../index.html">${s.navCollection}</a></li>
      <li><a href="./">${s.archiveBreadcrumb}</a></li>
      <li aria-current="page">${esc(title)}</li>
    </ol></nav>
    <h1 class="page-title">${esc(title)}</h1>
    <p class="archive-hub-intro">${esc(description)}</p>
    <p class="archive-hub-banner">${archiveOnly(code)} <a href="../index.html"${shop?' data-cc-cro-fallback':''}>${s.archiveHubBannerLink}</a></p>
    ${shop?'<template data-cc-cro-mount="shape-shop"></template>':''}
    <section class="archive-section">
      <h2>${fr ? 'Points à comparer' : 'What to compare'}</h2>
      <p>${esc(compare)}</p>
    </section>
    ${cocotteShapeComparison(group.shape, code, ctx.shapes)}
    ${['round','oval'].includes(group.shape) ? require('./scripts/pseo/archive-release/cocotte-shape-handle-context.cjs').render(__dirname, ctx.shapes, code, esc) : ''}
    ${group.groups.map(g=>`<section class="archive-group" data-shape-group>
      <h2>${esc(g.label[code])}</h2>
      <div class="items-grid archive-grid">${g.objects.map(o=>archiveCard(o,code,ctx.imageBase,`${o.slug}.html`)).join('')}</div>
    </section>`).join('')}
    ${shapeNavigation(ctx.shapes, code, group.shape)}
    ${shop?'<template data-cc-cro-mount="mobile"></template>':''}
  </main>
  ${parts.contact}
  ${parts.footer}
</body>
</html>
`;
}

function landingPage(theme, lang, ctx) {
  const code = lang.code;
  const fr = code === 'fr';
  const s = i18n[code];
  const route = theme.landing.route;
  const title = theme.titles[code];
  const description = theme.landing.scope[code];
  const children = ctx.themes.filter(g => g.parent === theme.id);
  const enUrl = `${SITE_URL}/en/archive/${route}`;
  const frUrl = `${SITE_URL}/fr/archive/${route}`;
  const canonical = fr ? frUrl : enUrl;
  const parts = chrome(lang, s, `../../en/archive/${route}`, `../../fr/archive/${route}`);
  const data = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: title,
    description, url: canonical, inLanguage: code,
    mainEntity: {'@type': 'ItemList', itemListElement: theme.objects.map((o, i) => ({
      '@type': 'ListItem', position: i + 1, name: o[code].title, url: `${SITE_URL}/${code}/archive/${o.slug}.html`
    }))}
  };
  const profiles = ctx.galleryProfiles.get(theme.id) ?? [];
  const galleryRemainder = remainingGalleryRecords(theme, profiles);
  const available = theme.landing.archiveOnly ? [] : archiveAlternatives({category:theme.category,brand:'other'},ctx.catalog);
  const alternatives = available.length ? `
    <section class="archive-available">
      <h2>${fr ? 'Pièces similaires dans la boutique' : 'Related pieces in the shop'}</h2>
      <div class="items-grid archive-grid">${available.map(a => shopCard(a, code)).join('')}</div>
    </section>` : '';
  return `<!DOCTYPE html>
<html lang="${code}">
${head({lang, title: `${title} | Cook & Collect`, description, canonical, enUrl, frUrl,
    image: photoUrl(ctx.imageBase, theme.objects[0].photos[0].key), data:[data]})
    .replace('</head>', (ctx.anatomy.has(theme.id) || [theme, ...children].some(g => ctx.comparisons.has(g.id))) ? '<style>'+archiveComparison.css+'</style>\n</head>' : '</head>')}
<body data-page="archive-hub">
  ${parts.nav}
  <main class="archive-page">
    <nav class="breadcrumbs" aria-label="${fr ? 'Fil d’Ariane' : 'Breadcrumb'}"><ol>
      <li><a href="../index.html">${s.navCollection}</a></li>
      <li><a href="./">${s.archiveBreadcrumb}</a></li>
      <li aria-current="page">${esc(title)}</li>
    </ol></nav>
    <h1 class="page-title">${esc(title)}</h1>
    <p class="archive-hub-intro">${esc(description)}</p>${ctx.anatomy.has(theme.id) ? '\n    '+archiveAnatomy.shortcuts(ctx.anatomy,theme.id,code,esc) : ''}
    ${theme.id === photoEvidence.owner && ctx.photoLookup.length
      ? `<p><a href="#cc-cocotte-photo-lookup">${fr ? 'Comparer à partir d’une photo' : 'Compare from a photo'}</a></p>` : ''}
    <p class="archive-hub-banner">${archiveOnly(code)} <a href="../index.html">${s.archiveHubBannerLink}</a></p>
    <section class="archive-section">
      <h2>${fr ? 'Points à comparer' : 'What to compare'}</h2>
      <p>${esc(theme.landing.compare[code])}</p>${archiveMaterialEvidence.renderMaterialEvidence(theme.id, ctx.materialEvidence, code, esc)}
      ${!theme.id.startsWith('archive-') ? `<ul class="archive-findings">${theme.objects.filter(o=>o.archive_findings.length).map(o=>
        `<li><a href="${o.slug}.html">${esc(o[code].title)}</a> : ${esc(o.archive_findings[0][code])}</li>`).join('')}</ul>` : ''}
      ${children.length ? `<p>${children.map(g=>`<a href="#${g.id}">${esc(g.titles[code])}</a>`).join(' · ')}</p>` : ''}
    </section>
    ${surfaceViews.render(ctx.surfaceViews,theme.id,code,esc)}${setInclusion.render(ctx.setInclusion,theme.id,code,esc)}${ctx.measuredViews.has(theme.id) ? measuredViews.render(ctx.measuredViews,theme.id,code,esc)+'\n    ' : ''}${ctx.anatomy.has(theme.id) ? archiveAnatomy.render(ctx.anatomy,theme.id,code,esc)+'\n    ' : ''}${profileGalleries(theme, code, ctx.imageBase, profiles)}${archiveComparison.renderComparison(ctx.comparisons.get(theme.id), code, esc, 2)}${cocotteSizeMark.renderSizeMarkEvidence(theme.id, ctx.cocotteSizeEvidence, code, esc)}
    ${cocotteFacts.render(theme.id,ctx.cocotteFacts,code,esc)}${photoEvidence.renderPhotoEvidence(theme.id, ctx.photoLookup, code, esc)}${terrineNavigation.render(theme.id, ctx.terrineNavigation, code, esc)}${bakingMarks.render(theme.id, ctx.bakingMarks, code, esc)}${bakingListed.render(theme.id,ctx.bakingListed,code,esc)}${grillViewEvidence.render(theme.id, ctx.grillViewEvidence, code, esc)}${grillTostadorPeriod.render(theme.id, ctx.grillTostadorPeriod, code, esc)}
    ${children.map(g=>`<section class="archive-group" id="${g.id}" aria-labelledby="archive-group-${g.id}">
      <h2 id="archive-group-${g.id}">${esc(g.titles[code])}</h2>
      ${archiveComparison.renderComparison(ctx.comparisons.get(g.id), code, esc)}
      <ul class="archive-findings">${g.objects.map(o=>`<li><a href="${o.slug}.html">${esc(o[code].title)}</a></li>`).join('')}</ul>
      ${profileGalleries(g, code, ctx.imageBase, ctx.galleryProfiles.get(g.id) ?? [])}${supportingGallery(g, code, ctx.imageBase, remainingGalleryRecords(g, ctx.galleryProfiles.get(g.id) ?? []))}
    </section>`).join('')}
    <section class="archive-group">
      <h2>${fr ? 'Galerie des pièces documentées' : 'Gallery of documented examples'}</h2>
      <div class="items-grid archive-grid">${theme.objects.map(o => archiveCard(o, code, ctx.imageBase, `${o.slug}.html`)).join('')}</div>
      ${supportingGallery(theme,code,ctx.imageBase,galleryRemainder)}
    </section>${alternatives}
  </main>
  ${parts.contact}
  ${parts.footer}
</body>
</html>
`;
}

const {archiveAlternatives}=require('./scripts/pseo/archive-release/commerce.cjs');
const archiveShopIntents=require('./scripts/pseo/archive-release/archive-shop-intents.cjs');
const duplicateSnippet = require('./scripts/pseo/archive-release/archive-duplicate-snippets.cjs');
const cocotteFacts = require('./scripts/pseo/archive-release/cocotte-recorded-measurements.cjs');
const measuredViews = require('./scripts/pseo/archive-release/archive-measurement-views.cjs');
const surfaceViews = require('./scripts/pseo/archive-release/archive-surface-views.cjs');
const markRegister = require('./scripts/pseo/archive-release/public-archive-mark-register.cjs');
const photoMarkProvenance = require('./scripts/pseo/archive-release/mark-photo-provenance.cjs');
const setPurchaseCheck = require('./scripts/pseo/archive-release/set-purchase-check.cjs');
const galleryDirectory = require('./scripts/pseo/archive-release/archive-gallery-directory.cjs');
const archiveFinder = require('./scripts/pseo/archive-release/archive-finder-data.cjs');
const archiveShapes = require('./scripts/pseo/archive-release/shape-collections.cjs');
const archiveComparison = require('./scripts/pseo/archive-release/comparison-blocks.cjs');
const archiveContextual = require('./scripts/pseo/archive-release/specimen-comparison-links.cjs');
const archiveMaterialEvidence = require('./scripts/pseo/archive-release/material-evidence-links.cjs');
const cocotteSizeMark = require('./scripts/pseo/archive-release/cocotte-size-mark-evidence.cjs');
const photoEvidence = require('./scripts/pseo/archive-release/photo-evidence-lookup.cjs');
const saucepanForms = require('./scripts/pseo/archive-release/saucepan-forms.cjs');
const saucepanFootprint = require('./scripts/pseo/archive-release/saucepan-footprint.cjs');
const saucepanLidSeat = require('./scripts/pseo/archive-release/saucepan-lid-seat.cjs');
const decoratedWare = require('./scripts/pseo/archive-release/decorated-ware-evidence.cjs');
const collectorPhoto = require('./scripts/pseo/archive-release/collector-photo-requests.cjs');
const archiveAnatomy = require('./scripts/pseo/archive-release/archive-anatomy.cjs');
const assembledSets = require('./scripts/pseo/archive-release/assembled-set-evidence.cjs');
const setInclusion = require('./scripts/pseo/archive-release/set-inclusion-evidence.cjs');
const fondueShopping = require('./scripts/pseo/archive-release/fondue-component-shopping.cjs');
const doufeuDocument = require('./scripts/pseo/archive-release/doufeu-document-context.cjs');
const terrineNavigation = require('./scripts/pseo/archive-release/terrine-navigation.cjs');
const bakingListed = require('./scripts/pseo/archive-release/baking-listed-views.cjs');
const bakingMarks = require('./scripts/pseo/archive-release/baking-mark-cohorts.cjs');
const grillViewEvidence = require('./scripts/pseo/archive-release/grill-view-evidence.cjs');
const grillTostadorPeriod = require('./scripts/pseo/archive-release/grill-tostador-period.cjs');

const archiveNavLabels = {
  'archive-cocottes': {fr:'Cocottes',en:'Cocottes and Dutch ovens'},
  'archive-baking-serving-dishes': {fr:'Plats à four et de service',en:'Baking and serving dishes'},
  'vintage-grill-plates-and-pans': {fr:'Plaques et poêles à griller',en:'Grill plates and pans'},
  'vintage-table-food-warmers': {fr:'Chauffe-plats de table',en:'Table food warmers'},
  'archive-frying-pans': {fr:'Poêles',en:'Frying pans and skillets'},
  'archive-saucepans': {fr:'Casseroles',en:'Saucepans'},
  'archive-fondue-sets': {fr:'Services à fondue',en:'Fondue sets'},
  'archive-champagne-buckets': {fr:'Seaux à champagne',en:'Champagne buckets'}
};
const archiveNavPriority=['archive-cocottes','archive-baking-serving-dishes','archive-frying-pans','archive-saucepans'];
const archiveNavRank=g=>archiveNavPriority.includes(g.id)?archiveNavPriority.indexOf(g.id):archiveNavPriority.length;
const archiveIndexCss = `
#cc-archive-finder input{max-width:100%;margin-bottom:.55rem}
#cc-archive-facets{display:flex;flex-wrap:wrap;gap:.45rem 1rem;margin-top:.5rem;padding:.5rem;border:1px solid #d6c6b7;min-inline-size:0}
#cc-archive-facets[hidden]{display:none}
#cc-archive-facets label{display:grid;max-width:100%}
#cc-archive-facets select{min-width:0;max-width:100%;min-height:44px}
#cc-archive-finder button{min-height:44px}
#cc-archive-finder li{margin:.5rem 0;overflow-wrap:anywhere}
.archive-category-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin:1rem 0 2rem;align-items:start}
.archive-category-card{min-width:0;padding:1rem 1.15rem;border:1px solid #d6c6b7;border-radius:12px;background:#fcfaf5;scroll-margin-top:6rem}
.archive-category-card:has(details[open]){grid-column:1/-1}
.archive-category-card h3{margin:0 0 .45rem;font-size:1.13rem}
.archive-category-thumb{float:inline-end;margin:0 0 .5rem .75rem;width:72px;height:72px;object-fit:cover;border-radius:8px;background:#f2eee7}
.archive-category-shortcut{display:inline-block;padding:.6rem 0;text-decoration:underline}
.archive-category-card p{margin:0 0 .75rem;line-height:1.5}
.archive-category-examples{font-size:.875rem}
.archive-category-open,.archive-legacy-link{display:block;width:fit-content;padding:.36rem 0}
.archive-category-card a,.archive-brand-directory a,.archive-category-shortcut{color:#69422d;text-decoration:underline;text-underline-offset:.16em}
.archive-legacy-link:target{outline:2px solid currentColor;outline-offset:3px}
.archive-page :is(a,details)[id]{scroll-margin-top:6rem}
.archive-page :is(a,summary):focus-visible{outline:2px solid currentColor;outline-offset:3px}
.archive-category-details summary,.archive-brand-directory summary{padding:.75rem 0;cursor:pointer;font-weight:650}
.archive-brand-directory details{border-top:1px solid #ddd0c2}
.archive-brand-directory ul{columns:2;padding-left:1.5rem}
.archive-brand-directory li{break-inside:avoid;padding:.3rem 0}
@media(max-width:640px){.archive-category-grid{grid-template-columns:1fr}.archive-brand-directory ul{columns:1}}
`;

function hubPage(lang, ctx) {
  const s = i18n[lang.code];
  const enUrl = `${SITE_URL}/en/archive/`;
  const frUrl = `${SITE_URL}/fr/archive/`;
  const canonical = lang.code === 'en' ? enUrl : frUrl;
  const parts = chrome(lang, s, '../../en/archive/', '../../fr/archive/');
  const hrefFor = object => (ctx.linked.has(object.slug)
    ? shopHref(ctx.linked.get(object.slug))
    : `${object.slug}.html`);
  const groups = BRANDS.map(brand => ({brand, objects: ctx.objects.filter(o => o.brand === brand)}))
    .filter(group => group.objects.length);
  const collection = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: s.archiveHubTitle,
    description: s.archiveHubMetaDesc, url: canonical, inLanguage: lang.code,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: ctx.objects.filter(o => !ctx.linked.has(o.slug)).map((o, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/${lang.code}/archive/${o.slug}.html`, name: o[lang.code].title
      }))
    }
  };
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: s.navCollection, item: `${SITE_URL}/${lang.code}/`},
      {'@type': 'ListItem', position: 2, name: s.archiveBreadcrumb}
    ]
  };
  const firstImage = ctx.objects[0] ? photoUrl(ctx.imageBase, ctx.objects[0].photos[0].key) : '';

  return `<!DOCTYPE html>
<html lang="${lang.code}">
${head({lang, title: s.archiveHubDocTitle, description: s.archiveHubMetaDesc, canonical, enUrl, frUrl,
    image: firstImage, data: [collection, breadcrumb]})
      .replace('</head>', '<style>'+archiveIndexCss+(ctx.comparisons.size || ctx.assembledSets.length || ctx.collectorPhoto.length || ctx.photoMarkProvenance.length ? archiveComparison.css : '')+'</style>\n</head>')}
<body data-page="archive-hub">
  ${parts.nav}
  <main class="archive-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href="../index.html">${s.navCollection}</a></li>
        <li aria-current="page">${s.archiveBreadcrumb}</li>
      </ol>
    </nav>
    <h1 class="page-title">${s.archiveHubTitle}</h1>
    <p class="archive-hub-intro">${s.archiveHubIntro}</p>
    <p class="archive-hub-banner">${s.archiveHubBanner} <a href="../index.html">${s.archiveHubBannerLink}</a></p>
    ${shapeNavigation(ctx.shapes, lang.code)}${collectorPhoto.shortcuts(ctx.collectorPhoto, lang.code, esc)}
    ${archiveFinder.render(ctx.objects, ctx.linked, lang.code, esc, ctx.themes, ctx.markRegister.slugs.size > 0)}
${ctx.measuredViews.size ? '    '+measuredViews.shortcuts(ctx.measuredViews,lang.code,esc)+'\n' : ''}    ${markRegister.render(ctx.markRegister,lang.code,esc)}
    ${photoMarkProvenance.render(ctx.photoMarkProvenance,ctx.markRegister,lang.code,esc)}
    ${surfaceViews.link(ctx.surfaceViews,lang.code,esc)}
    ${galleryDirectory.render(ctx.themes,lang.code,esc)}
    <h2 id="archive-categories-title">${lang.code === 'fr' ? 'Explorer par type de pièce' : 'Browse by type of cookware'}</h2>
    <a class="archive-category-shortcut" href="#archive-brand-title">${lang.code === 'fr' ? 'Chercher par fabricant ↓' : 'Browse by maker ↓'}</a>
    <div class="archive-category-grid" aria-labelledby="archive-categories-title">
      ${ctx.themes.filter(g => !g.parent).sort((a,b) => archiveNavRank(a)-archiveNavRank(b)).map(g => `
      <section class="archive-category-card" id="${g.id}" aria-labelledby="archive-group-${g.id}">
        ${g.landing ? `<img class="archive-category-thumb" src="${esc(photoUrl(ctx.imageBase,g.objects[0].photos[0].small?.key ?? g.objects[0].photos[0].key))}" alt="" width="72" height="72" loading="lazy" decoding="async">` : ''}
        <h3 id="archive-group-${g.id}">${g.landing ? `<a href="${esc(g.landing.route)}">${esc(archiveNavLabels[g.id]?.[lang.code] ?? g.titles[lang.code])}</a>` : esc(archiveNavLabels[g.id]?.[lang.code] ?? g.titles[lang.code])}</h3>
        <p class="archive-category-examples">${g.objects.slice(0, 2).map(o=>`<a href="${hrefFor(o)}">${esc(o[lang.code].title)}</a>`).join(' · ')}</p>
        ${g.id==='archive-saucepans' && ctx.saucepanForms ? `<p><a href="#cc-saucepan-forms">${lang.code==='fr'?'Casserole seule ou série ?':'Single saucepan or set?'}</a></p>` : ''}${g.landing ? `
          <a class="archive-category-open"${g.landing.archiveOnly ? ` id="browse-${esc(g.id)}"` : ""} href="${esc(g.landing.route)}">${lang.code === 'fr' ? 'Voir la galerie et le comparatif' : 'View the gallery and comparison'} <span aria-hidden="true">→</span></a>
          ${[g,...ctx.themes.filter(c => c.parent === g.id)].map(c=>{
            const b=ctx.comparisons.get(c.id);
            return `${c.parent ? `<a id="${c.id}" href="${themeHref(c)}">${esc(c.titles[lang.code])}</a>` : ''}
              ${b ? `<a id="${b.id}" class="archive-legacy-link" href="${g.landing.route}#${b.id}">${esc(b.copy[lang.code].title)} <span aria-hidden="true">→</span></a>` : ''}`;
          }).join('')}` : `
          <details id="browse-${g.id}" class="archive-category-details">
            <summary>${lang.code === 'fr' ? 'Ouvrir la galerie' : 'Open the gallery'}</summary>
            ${archiveComparison.renderComparison(ctx.comparisons.get(g.id), lang.code, esc)}${saucepanFootprint.render(g.id, ctx.saucepanFootprint, lang.code, esc)}${g.id==='archive-saucepans'&&ctx.saucepanFootprint.length ? archiveShopIntents.render('measure-saucepan-footprint',ctx.archiveShopIntents.select('measure-saucepan-footprint'),lang.code,esc,shopCard):''}${profileGalleries(g, lang.code, ctx.imageBase, ctx.galleryProfiles.get(g.id) ?? [])}
            <div class="items-grid archive-grid">${g.objects.map(o => archiveCard(o, lang.code, ctx.imageBase, hrefFor(o))).join('')}</div>
            ${supportingGallery(g,lang.code,ctx.imageBase,remainingGalleryRecords(g, ctx.galleryProfiles.get(g.id) ?? []))}
          </details>`}
      </section>`).join('')}
    </div>
    ${assembledSets.render(ctx.assembledSets, lang.code, esc)}
    ${setInclusion.render(ctx.setInclusion,null,lang.code,esc)}
    ${fondueShopping.render(ctx.fondueChoices,lang.code,esc,shopCard)}
    ${collectorPhoto.render(ctx.collectorPhoto, lang.code, esc)}
    ${saucepanForms.render(ctx.saucepanForms, lang.code, esc)}
    ${saucepanLidSeat.render(ctx.saucepanLidSeat, lang.code, esc)}${ctx.saucepanLidSeat.length ? archiveShopIntents.render('check-included-saucepan-lid',ctx.archiveShopIntents.select('check-included-saucepan-lid'),lang.code,esc,shopCard):''}
    <section class="archive-brand-directory" aria-labelledby="archive-brand-title">
      <h2 id="archive-brand-title">${lang.code === 'fr' ? 'Chercher par fabricant' : 'Browse by maker'}</h2>
      ${groups.map(g=>`<details id="${g.brand}">
        <summary>${s[BRAND_LABEL[g.brand]]} <span>(${g.objects.length})</span></summary>${decoratedWare.render(g.brand, ctx.decoratedWare, lang.code, esc)}
        <ul>${g.objects.map(o=>`<li><a href="${hrefFor(o)}">${esc(o[lang.code].title)}</a></li>`).join('')}</ul>
      </details>`).join('')}
    </section>
  </main>
  ${parts.contact}
  ${parts.footer}
</body>
</html>
`;
}

function sitemap(objects, imageBase, themes = [], shapes = []) {
  const latest = [...objects,...themes.flatMap(g=>g.galleryOnly??[])].map(o => o.date_modified).sort().pop();
  const url = (loc, lastmod, images = []) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>${images.map(src => `
    <image:image><image:loc>${esc(src)}</image:loc></image:image>`).join('')}
  </url>`;
  const entries = [
    ...LANGS.map(lang => url(`${SITE_URL}/${lang.code}/archive/`, latest)),
    ...themes.filter(g=>g.landing).flatMap(g => LANGS.map(lang => url(
      `${SITE_URL}/${lang.code}/archive/${g.landing.route}`, [...g.objects,...(g.galleryOnly??[])].map(o => o.date_modified).sort().pop()))),
    ...shapes.flatMap(g => LANGS.map(lang => url(`${SITE_URL}/${lang.code}/archive/${g.route}`,g.modified))),
    ...objects.flatMap(o => LANGS.map(lang => url(`${SITE_URL}/${lang.code}/archive/${o.slug}.html`, o.date_modified,
      o.photos.map(photo => photoUrl(imageBase, photo.key)))))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`;
}

function updateRobots(outRoot, publish) {
  const file = path.join(outRoot, 'robots.txt');
  if (!fs.existsSync(file)) return;
  const line = `Sitemap: ${SITE_URL}/sitemap-archive.xml`;
  const kept = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim() !== line);
  while (kept.length && kept[kept.length - 1] === '') kept.pop();
  if (publish) kept.push(line);
  fs.writeFileSync(file, `${kept.join('\n')}\n`);
}

// Complete empty editorial shop pages only with archive pages written by this build.
function updateShopArchiveLinks(outRoot, objects, themes = []) {
  const collections = {
    'vintage-cousances': object => object.brand === 'cousances',
    'vintage-le-creuset': object => object.brand === 'le-creuset'
  };
  for (const lang of LANGS) {
    const strings = i18n[lang.code];
    for (const [slug, matches] of Object.entries(collections)) {
      const page = path.join(outRoot, lang.code, 'shop', slug + '.html');
      if (!fs.existsSync(page)) continue;
      const html = fs.readFileSync(page, 'utf8');
      if (!html.includes('<!--shop-archive-->') && !html.includes('<!--shop-archive-themes-->')) continue;
      const links = objects.filter(matches).slice(0, 3).map(object =>
        `<li><a href="../archive/${object.slug}.html">${esc(object[lang.code].title)}</a></li>`);
      const section = links.length
        ? `<section class="shop-more"><h2>${esc(strings.shopArchiveExamples)}</h2><ul>${links.join('')}</ul></section>` : '';
      let updated = html.replace(/<!--shop-archive-->[\s\S]*?<!--\/shop-archive-->/,
        () => `<!--shop-archive-->${section}<!--/shop-archive-->`);
      const familyLinks = themes.filter(g => slug === 'vintage-' + g.brand).map(g =>
        `<li><a href="../archive/${themeHref(g).replace(/^\.\//,'')}">${esc(g.titles[lang.code])} <span class="shop-count">(${g.objects.length})</span></a></li>`);
      const familySection = familyLinks.length ?
        `<section class="shop-more"><h2>${esc(strings.shopArchiveExamples)}</h2><p>${archiveOnly(lang.code)}</p><ul>${familyLinks.join('')}</ul></section>` : '';
      updated = updated.replace(/<!--shop-archive-themes-->[\s\S]*?<!--\/shop-archive-themes-->/,
        () => `<!--shop-archive-themes-->${familySection}<!--/shop-archive-themes-->`);
      if (updated !== html) fs.writeFileSync(page, updated);
    }
  }
}

function updateArchiveGuideOwners(outRoot, themes) {
  for (const lang of LANGS) {
    const byGuide = new Map();
    for (const g of themes) {
      const file = g.guides?.[lang.code];
      if (!file) continue;
      if (!byGuide.has(file)) byGuide.set(file, []);
      byGuide.get(file).push(g);
    }
    const folder = path.join(outRoot, lang.code, 'guides');
    if (!fs.existsSync(folder)) continue;
    for (const name of fs.readdirSync(folder).filter(n => n.endsWith('.html'))) {
      const file = path.join(folder, name);
      const old = fs.readFileSync(file, 'utf8');
      let next = old.replace(/<!--cc-archive-graph-owner-->[\s\S]*?<!--\/cc-archive-graph-owner-->/g, '');
      const gs = byGuide.get(name);
      if (gs?.length) {
        const close = next.lastIndexOf('</main>');
        if (close < 0) throw Error('Archive graph guide lacks a main region: ' + name);
        const title = lang.code === 'fr' ? 'Voir les exemplaires documentés' : 'See documented archive examples';
        const links = gs.map(g => `<li><a href="../archive/${themeHref(g).replace(/^\.\//,'')}">${esc(g.titles[lang.code])} (${g.objects.length})</a></li>`).join('');
        const block = `<!--cc-archive-graph-owner--><section class="shop-more"><h2>${title}</h2><p>${archiveOnly(lang.code)}</p><ul>${links}</ul></section><!--/cc-archive-graph-owner-->\n`;
        next = next.slice(0,close)+block+next.slice(close);
      }
      if(next!==old)fs.writeFileSync(file,next);
    }
    for(const name of byGuide.keys())if(!fs.existsSync(path.join(folder,name)))throw Error('Missing reviewed guide owner: '+name);
  }
}

/* ─── Build ─── */

/**
 * Builds the archive from `sourceDir` into `outRoot`. Everything this generator owns is removed first,
 * so a deleted record also loses its pages. Returns the number of object pages per language.
 */
function buildArchive({sourceDir, outRoot, manifest, imageBase = DEFAULT_IMAGE_BASE}) {
  if (!/^(https:\/\/[^/\s]+\/|\/)([^\s]*\/)?$/.test(imageBase)) {
    throw new Error('imageBase must be an https:// address or a path starting with "/", ending with "/"');
  }
  const {updateCatalogueShapeContext} = require('./scripts/pseo/archive-release/catalogue-shape-context.cjs');
  const {updateSoldReferenceContext} = require('./scripts/pseo/archive-release/sold-reference-context.cjs');
  const numbers = require("./scripts/pseo/archive-release/cocotte-number-locations.cjs");
  const baseRecords = loadObjects(sourceDir);
  const pinPath = path.join(sourceDir, 'public-photo-release.json');
  const pinManifest = fs.existsSync(pinPath) ? JSON.parse(fs.readFileSync(pinPath, 'utf8')) : {objects:{}};
  const graphPath = path.join(sourceDir, 'relationship-graph.json');
  const {galleryAssignments,projection} = require('./scripts/pseo/archive-release/archive-graph.cjs');
  const supporting=galleryAssignments(graphPath,pinManifest.objects);
  const galleryOnly = baseRecords.filter(record=>supporting.has(record.slug));
  const {records: all} = require('./scripts/pseo/archive-release/identify-evidence.cjs')
    .enrichArchive({sourceDir, outRoot, records: baseRecords.filter(record=>!supporting.has(record.slug)), pinObjects: pinManifest.objects});
  const shopItems = new Map((manifest.items || []).map(item => [item.id, item]));
  const linked = new Map();
  for (const object of all) {
    if (!object.shop_item) continue;
    const item = shopItems.get(object.shop_item);
    if (item) linked.set(object.slug, item);
    else console.warn(`archive/${object.slug}: shop item "${object.shop_item}" not found; it gets its own archive page.`);
  }
  const withPage = all.filter(object => !linked.has(object.slug));
  const legacyThemes = loadThemes(sourceDir, all, linked);
  const themes = projection(graphPath,[...all,...galleryOnly],linked,pinManifest.objects,BRANDS,CATEGORIES,legacyThemes,supporting);

  for (const lang of LANGS) fs.rmSync(path.join(outRoot, lang.code, 'archive'), {recursive: true, force: true});
  fs.rmSync(path.join(outRoot, 'sitemap-archive.xml'), {force: true});
  if (!all.length) {
    saucepanForms.update(outRoot,null,esc);
    photoMarkProvenance.updateDatingLinks(outRoot,[]);
    updateShopArchiveLinks(outRoot, []);
    updateCatalogueShapeContext(outRoot, manifest, []);
    updateSoldReferenceContext(outRoot, manifest, []);
    numbers.update({outRoot, records:[], pins:{}, linked, sourceDir}, manifest, esc);
    fondueShopping.updateLinks(outRoot,{},esc);
    doufeuDocument.update(outRoot,new Map(),esc);
    updateRobots(outRoot, false);
    return {pages: 0, objects: 0, linked: 0};
  }

  // Catch-all items with a reviewed, narrow hub group should cross-link only
  // inside it. A photographed service is not a similar kettle or trivet.
  const scopedOther = new Map();
  for (const group of themes.filter(g => g.category === 'Other' && !g.landing && !g.guides && !g.parent)) {
    for (const member of group.objects) {
      const explicit = scopedOther.get(member.slug) || new Map();
      for (const candidate of group.objects) {
        if (candidate.slug !== member.slug) explicit.set(candidate.slug, candidate);
      }
      scopedOther.set(member.slug, explicit);
    }
  }
  const similarFor = object => {
    if (scopedOther.has(object.slug)) return [...scopedOther.get(object.slug).values()].slice(0, MAX_RELATED);
    const others = withPage.filter(o => o.slug !== object.slug && (object.category !== 'Other' || !scopedOther.has(o.slug)));
    const sameBrand = others.filter(o => o.brand === object.brand && (object.brand !== 'other' || !isPromoted(object)));
    const sameCategory = others.filter(o => o.category === object.category && !sameBrand.includes(o));
    return [...sameBrand, ...sameCategory].slice(0, MAX_RELATED);
  };
  const comparisons = archiveComparison.loadComparisons(sourceDir, outRoot, themes);
  const occupied = new Set(['index.html', ...withPage.map(o=>o.slug+'.html'), ...themes.filter(g=>g.landing).map(g=>g.landing.route)]);
  const shapes = archiveShapes.selectShapes({sourceDir, outRoot, records: withPage, pinObjects: pinManifest.objects, occupied});
  const listedViews = bakingListed.select({records:withPage,pins:pinManifest.objects,themes,sourceDir,outRoot});
  const reviewedMarks = photoMarkProvenance.select({records:withPage, pins:pinManifest.objects, linked, sourceDir, outRoot});
  const inclusionProfiles=setInclusion.pick({records:withPage, pins:pinManifest.objects,linked,sourceDir,outRoot,themes});
  const fondueChoices=inclusionProfiles.has('fondue')?fondueShopping.prepare({root:outRoot,catalog:manifest}):{};
  const ctx = {
    duplicateSnippets: new Map([...duplicateSnippet.select({records:withPage,pins:pinManifest.objects,sourceDir,outRoot}), ...bakingListed.snippetLabels(listedViews, withPage)]),
    cocotteFacts: cocotteFacts.admit(sourceDir, withPage, themes),
    measuredViews:measuredViews.select({records:withPage, pins:pinManifest.objects, linked, sourceDir, outRoot,themes}),
    markRegister: markRegister.derive(sourceDir,withPage,{photoEvidence:reviewedMarks}),
    copperStampComparison: require('./scripts/pseo/copper-stamp-comparison.cjs').prepare({sourceDir,outRoot,records:withPage,linked}),
    photoMarkProvenance:reviewedMarks,
    surfaceViews:surfaceViews.pick({records:withPage,pins:pinManifest.objects,linked,sourceDir,outRoot,themes}),
    setPurchaseCheck: setPurchaseCheck.select(sourceDir, withPage, linked),
    objects: all, linked, catalog: manifest, imageBase, similarFor, themes, shapes,
    archiveShopIntents:archiveShopIntents.prepare({root:outRoot,catalog:manifest}),
    galleryProfiles: require('./scripts/pseo/archive-release/gallery-profile-groups.cjs').selectProfileGroups(sourceDir, outRoot, themes, pinManifest.objects),
    materialEvidence: archiveMaterialEvidence.selectMaterialEvidence(sourceDir, themes, pinManifest.objects, linked),
    decoratedWare: decoratedWare.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, outRoot}),
    collectorPhoto: collectorPhoto.select({records: withPage,pins:pinManifest.objects,linked,sourceDir,outRoot}),
    anatomy: archiveAnatomy.select({records: withPage,pins:pinManifest.objects,linked,sourceDir,outRoot,themes}),
    assembledSets: assembledSets.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, outRoot}),
    setInclusion: inclusionProfiles, fondueChoices,
    grillViewEvidence: grillViewEvidence.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, outRoot, themes}),
    grillTostadorPeriod: grillTostadorPeriod.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, outRoot, themes}),
    terrineNavigation: terrineNavigation.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, comparisons}),
    bakingListed: listedViews,
    bakingMarks: bakingMarks.select({records: withPage, pins: pinManifest.objects, linked, sourceDir, outRoot, themes}),
    saucepanForms: saucepanForms.select({sourceDir,outRoot,objects:withPage,themes,catalog:manifest}),
    saucepanFootprint: saucepanFootprint.select({records: withPage, themes, pins: pinManifest.objects, linked, sourceDir, outRoot}),
    saucepanLidSeat: saucepanLidSeat.select({records: withPage, themes, pins: pinManifest.objects, linked, sourceDir, outRoot}),
    photoLookup: photoEvidence.selectPhotoEvidence({
      specs: photoEvidence.rows, records: withPage, owners: themes.filter(t => t.id === photoEvidence.owner && t.landing),
      pins: pinManifest.objects, linked, sourceDir, outRoot
    }),
    cocotteSizeEvidence: cocotteSizeMark.selectSizeMarkEvidence(sourceDir, themes, comparisons, pinManifest.objects, linked),
    referenceEnquiries: archiveReferenceEnquiry.select({records: withPage, pins: pinManifest.objects, linked, sourceDir}),
    comparisons, specimenComparisons: archiveContextual.loadLinks(sourceDir, themes, comparisons, pinManifest.objects, withPage),
    lightbox: fs.readFileSync(path.join(__dirname, 'templates', 'lightbox.html'), 'utf8')
  };

  for (const lang of LANGS) {
    const dir = path.join(outRoot, lang.code, 'archive');
    fs.mkdirSync(dir, {recursive: true});
    const langCtx = {...ctx, lightbox: fill(ctx.lightbox, i18n[lang.code])};
    fs.writeFileSync(path.join(dir, 'index.html'), hubPage(lang, langCtx));
    for (const theme of themes.filter(g => g.landing)) {
      fs.writeFileSync(path.join(dir, theme.landing.route), landingPage(theme, lang, langCtx));
    }
    for (const shape of shapes) fs.writeFileSync(path.join(dir, shape.route), shapePage(shape, lang, langCtx));
    for (const object of withPage) fs.writeFileSync(path.join(dir, `${object.slug}.html`), objectPage(object, lang, langCtx));
  }
  photoMarkProvenance.updateDatingLinks(outRoot,reviewedMarks);
  saucepanForms.update(outRoot,ctx.saucepanForms,esc);
  updateShopArchiveLinks(outRoot, withPage, themes);
  updateCatalogueShapeContext(outRoot, manifest, shapes);
  updateSoldReferenceContext(outRoot, manifest, themes);
  updateArchiveGuideOwners(outRoot, themes);
  numbers.update({outRoot, records:withPage, pins:pinManifest.objects, linked, sourceDir}, manifest, esc);
  fondueShopping.updateLinks(outRoot,fondueChoices,esc);
  doufeuDocument.update(outRoot,comparisons,esc);
  fs.writeFileSync(path.join(outRoot, 'sitemap-archive.xml'), sitemap(withPage, imageBase, themes, shapes));
  updateRobots(outRoot, true);
  return {pages: withPage.length, objects: all.length, linked: linked.size};
}

module.exports = {buildArchive, validateObject, BRANDS, CATEGORIES};

if (require.main === module) {
  const manifestFile = path.join(__dirname, 'manifest.json');
  if (!fs.existsSync(manifestFile)) {
    console.error('manifest.json not found: run node build.js first.');
    process.exit(1);
  }
  try {
    const result = buildArchive({
      sourceDir: path.resolve(__dirname, process.env.ARCHIVE_DIR || 'archive'),
      outRoot: __dirname,
      manifest: JSON.parse(fs.readFileSync(manifestFile, 'utf8')),
      imageBase: process.env.ARCHIVE_IMAGE_BASE || DEFAULT_IMAGE_BASE
    });
    console.log(`Archive: ${result.pages} object page(s) per language from ${result.objects} record(s)` +
      (result.linked ? `, ${result.linked} linked to the shop instead.` : '.'));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
