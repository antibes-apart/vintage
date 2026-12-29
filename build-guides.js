/*
 * build-guides.js — editorial collector guides (SEO landing pages).
 *
 * Kept separate from build.js on purpose: build.js owns the shop/app
 * (manifest + item grid + locale pages) and is already large. Guides are a
 * distinct, growing content area (target: ~10 guides), so they get their own
 * small, self-contained generator.
 *
 * How it scales — to add guide #3..#10:
 *   1. Append an entry to the GUIDES registry below (including its `card`
 *      listing metadata so it appears on the Collector's Guides index).
 *   2. Create its template in templates/guides/<file>.html (use {{guideHead}},
 *      {{nav}}, {{contactButtons}}, {{footer}}, {{BASE}}, {{curatedHref}},
 *      {{guidesHref}}), and <g-figure> for every illustration.
 *   3. Add its strings to i18n.js under a unique `strKey` prefix.
 * The <head> (canonical, hreflang, Open Graph, Twitter, Article +
 * BreadcrumbList JSON-LD), navigation and bilingual wiring are generated here.
 *
 * Shared guide components (used by every guide, no per-guide CSS or markup):
 *   <g-figure>            image + caption, with an automatic same-size
 *                         placeholder while a photograph is still missing
 *   .guide-split          figure beside prose
 *   .guide-figure-pair / .guide-figure-trio   figure groups
 *   .guide-spec           compact specification block (dl)
 *   .guide-note-box       collector's note
 *   .guide-references     Research & References list
 *
 * The Collector's Guides index (en/guides/index.html + fr/guides/index.html)
 * is generated from the same GUIDES registry — its card grid grows
 * automatically as guides are added, with no per-count layout to maintain.
 *
 * Output: one file per locale, same filename in each language folder
 * (language is implied by the folder), e.g.
 *   en/guides/index.html                               (English index)
 *   fr/guides/index.html                               (French index)
 *   en/guides/vintage-french-champagne-buckets.html    (English, canonical)
 *   fr/guides/vintage-french-champagne-buckets.html    (French)
 *
 * Run:  node build-guides.js   (or: npm run build:guides)
 */

const fs = require('fs');
const path = require('path');
const i18n = require('./i18n.js');
const {renderBusinessAgentNavItem} = require('./scripts/commerce/business-agent-nav.cjs');
const inspectionCopy = require('./scripts/pseo/cocotte-inspection-i18n.json');
for (const locale of ['en','fr']) Object.assign(i18n[locale], inspectionCopy[locale]);
const castoflonCopy = require('./scripts/pseo/castoflon-dating-i18n.json');
for (const locale of ['en','fr']) Object.assign(i18n[locale], castoflonCopy[locale]);
const lcUSPeriodCopy = require('./scripts/pseo/lc-us-period-i18n.json');
for (const locale of ['en','fr']) Object.assign(i18n[locale], lcUSPeriodCopy[locale]);
const cousancesBrandCopy = require('./scripts/pseo/cousances-brand-context-i18n.json');
for (const locale of ['en','fr']) Object.assign(i18n[locale], cousancesBrandCopy[locale]);

const TEMPLATES_DIR = path.join(__dirname, 'templates');
const SITE_URL = 'https://cookandcollect.eu';
const NL_GUIDE = require('./guide-pilot.json');
const localizedEvidenceGuides = require('./scripts/pseo/localized-evidence-guides.cjs');
const comparisonsFile = path.join(__dirname, 'scripts/pseo/reviewed-comparisons.cjs');
const SIZE_GUIDE = fs.existsSync(comparisonsFile) ? require(comparisonsFile).loadReviewedComparisons().enSize : require('./guide-size-pilot.json');
const FONDUE_GUIDE = require('./guide-fondue-pilot.json');
const { renderFondueGuide } = require('./scripts/render-fondue-guide.js');
const {renderSizePilot} = require('./scripts/render-size-pilot.js');

const frSizeGuides = require('./scripts/pseo/size-guides-fr.cjs');
const frSizeMode = frSizeGuides.mode();
const approvedFrSizeGuides = frSizeMode === 'off' ? [] : frSizeGuides.prepare(__dirname);
const {renderRelatedReference} = require('./scripts/pseo/reference-navigation.cjs');
const referenceLinks = require('./scripts/pseo/reference-navigation.json');
const frReferenceOwner = '/fr/guides/european-enamelled-cast-iron-makers.html';
const frReferenceActive = new Set(frSizeMode === 'release' &&
  i18n.fr.guideCastIronCousancesModele16Section.includes('id="cousances-modele-16"') ?
  [frReferenceOwner, ...approvedFrSizeGuides.map(row => '/' + row.route)] : []);
const relatedReference = route => renderRelatedReference(route, frReferenceActive, referenceLinks);


/* ─── Guide registry ─── */
// Order here is the display order on the Collector's Guides index.
const GUIDES = [
  {
    // i18n key prefix. All of this guide's strings live in i18n.js as
    // `${strKey}...` (e.g. guideChampagneDocTitle, guideChampagneH1, …).
    strKey: 'guideChampagne',
    template: 'guides/vintage-french-champagne-buckets.html',
    // Same filename in every language folder; the folder encodes the language.
    file: 'vintage-french-champagne-buckets.html',
    // Hero / Open Graph image (site-root-relative). This is the same file used
    // as the page hero, so replacing the photo updates the social preview too.
    ogImage: 'img/guides/champagne-buckets/veuve-clicquot/1-full.jpeg',
    // Listing metadata for the Collector's Guides index card. `image` is the
    // card thumbnail (site-root-relative); the title/eyebrow/summary strings
    // live in i18n.js under `${strKey}Card…`.
    card: {image: 'img/guides/champagne-buckets/veuve-clicquot/1-full.jpeg'},
    // Manually managed publication dates (ISO 8601) for Article schema.
    // Bump `dateModified` whenever the guide's content is meaningfully revised.
    datePublished: '2026-09-17',
    dateModified: '2026-09-17'
  },
  {
    strKey: 'guideCopper',
    template: 'guides/vintage-french-copper-cookware.html',
    file: 'vintage-french-copper-cookware.html',
    ogImage: 'img/guides/copper-cookware/dehillerin-saute/1-full.jpeg',
    card: {image: 'img/guides/copper-cookware/dehillerin-saute/1-full.jpeg'},
    datePublished: '2026-09-19',
    dateModified: '2026-09-20'
  },
  {
    // Pillar / hub for a planned multi-page Le Creuset research cluster.
    // Future child guides should declare parent: 'guideLeCreuset'; do not add
    // them to the registry until their real pages exist.
    strKey: 'guideLeCreuset',
    template: 'guides/vintage-le-creuset.html',
    file: 'vintage-le-creuset.html',
    // Original Cook & Collect archive photography. Sources, crops and the
    // background cleanup applied to each file are documented in
    // img/guides/le-creuset/archive/README.md.
    ogImage: 'img/guides/le-creuset/archive/vintage-le-creuset-collection-cook-collect.jpeg',
    card: {image: 'img/guides/le-creuset/archive/vintage-le-creuset-collection-cook-collect.jpeg'},
    datePublished: '2026-09-22',
    dateModified: '2026-12-23'
  },
  {
    // First specialist child under the Le Creuset pillar. The parent field
    // drives the fourth visible/schema breadcrumb level.
    strKey: 'guideLeCreusetDating',
    parent: 'guideLeCreuset',
    template: 'guides/le-creuset-dating-guide.html',
    file: 'le-creuset-dating-guide.html',
    // Hero of the guide and identity photograph of Dating example No. 01.
    ogImage: 'img/guides/le-creuset/dating/early-le-creuset-round-cocotte-volcanique.jpeg',
    card: {image: 'img/guides/le-creuset/dating/early-le-creuset-round-cocotte-volcanique.jpeg'},
    datePublished: '2026-09-22',
    dateModified: '2026-09-24'
  },
  {
    // Top-level overview of European enamelled cast iron makers (who, where,
    // when, how they connect). Facts and their sources: docs/superpowers/specs/
    // 2026-10-28-cast-iron-makers-guide-facts.md. Photographs still to come:
    // every figure renders as a placeholder until its file exists.
    strKey: 'guideCastIron',
    template: 'guides/european-enamelled-cast-iron-makers.html',
    file: 'european-enamelled-cast-iron-makers.html',
    ogImage: 'img/guides/le-creuset/archive/vintage-le-creuset-collection-cook-collect.jpeg',
    card: {image: 'img/guides/le-creuset/archive/vintage-le-creuset-collection-cook-collect.jpeg'},
    datePublished: '2026-10-28',
    dateModified: '2026-10-28'
  },
  {
    strKey: 'guideCocotteInspect',
    parent: 'guideCastIron',
    template: 'guides/vintage-cocotte-photo-checklist.html',
    file: 'vintage-cocotte-photo-checklist.html',
    datePublished: '2026-12-16',
    dateModified: '2026-12-16'
  },
  // ── Specialist guides under the copper pillar ──
  // Each one owns the detailed case study for its maker/supplier; the pillar
  // page introduces them and links out. Keep search intents distinct.
  {
    strKey: 'guideDehillerin',
    parent: 'guideCopper',
    template: 'guides/e-dehillerin-copper-cookware.html',
    file: 'e-dehillerin-copper-cookware.html',
    ogImage: 'img/guides/copper-cookware/dehillerin-saute/1-full.jpeg',
    card: {image: 'img/guides/copper-cookware/dehillerin-saute/1-full.jpeg'},
    datePublished: '2026-09-20',
    dateModified: '2026-09-20'
  },
  {
    strKey: 'guideMauviel',
    parent: 'guideCopper',
    template: 'guides/mauviel-vintage-copper-cookware.html',
    file: 'mauviel-vintage-copper-cookware.html',
    ogImage: 'img/guides/copper-cookware/mauviel-saute/1-full.jpeg',
    card: {image: 'img/guides/copper-cookware/mauviel-saute/1-full.jpeg'},
    datePublished: '2026-09-20',
    dateModified: '2026-09-20'
  },
  {
    strKey: 'guideLecellier',
    parent: 'guideCopper',
    template: 'guides/lecellier-cuivralec.html',
    file: 'lecellier-cuivralec.html',
    ogImage: 'img/guides/copper-cookware/lecellier-cuivralec/1-set.jpeg',
    card: {image: 'img/guides/copper-cookware/lecellier-cuivralec/1-set.jpeg'},
    datePublished: '2026-09-20',
    dateModified: '2026-09-20'
  },
  // ── French design & decorative objects ──
  // Top-level guide for the "French Design & Decorative Objects" area of focus
  // on curated-selection.html. No pillar parent: it is the entry point for the
  // area, and any future maker-specific page (Limoges Castel, Longwy, …) would
  // declare parent: 'guideDecorative'.
  {
    strKey: 'guideDecorative',
    template: 'guides/french-design-decorative-objects.html',
    file: 'french-design-decorative-objects.html',
    ogImage: 'img/guides/decorative-objects/limoges-castel-porcelain-plate-original-box-certificate.jpeg',
    card: {image: 'img/guides/decorative-objects/limoges-castel-porcelain-plate-original-box-certificate.jpeg'},
    datePublished: '2026-09-28',
    dateModified: '2026-09-28'
  }
];

/* ─── Available pieces inside guides ─── */
// Guides are the site's main organic entry point; this section leads readers
// from the research to matching pieces that are actually for sale. Only
// published, unsold, direct-sale shop items (manifest.json from build.js) are
// shown, and only when they match the guide's subject: unrelated pieces are
// never used as filler. Without a match the section becomes a short link to
// the curated selection / collection instead of an empty block.
const ANALYTICS_API_BASE = (process.env.ANALYTICS_API_BASE || '').replace(/\/+$/, '');
const GUIDE_SHOP_MAX = 4;
const itemText = item => `${item.id} ${item.title}`.toLowerCase();
const isLeCreusetItem = item => /le creuset/.test(itemText(item));
const isCousancesItem = item => /cousances/.test(itemText(item));

// The manifest has no universal maker field. Use the structured maker when
// present, or a separately reviewed example, not incidental title mentions.
const datingReviewedCocottes = new Set(['le-creuset-26-cast-iron-dutch-oven-cream-ivory-mad']);
const isDatingCocotte = item => item.category === 'Cocottes' && !item.reserved &&
  (item.maker ? /^le creuset$/i.test(item.maker.trim()) : datingReviewedCocottes.has(item.id));
const datingNavCopy = {
  en:{compare:'Compare vintage cocotte lids', stock:'See Le Creuset stock', archive:'Browse documented cocottes (archive)'},
  fr:{compare:'Comparer les couvercles de cocottes vintage', stock:'Voir le stock Le Creuset', archive:'Parcourir les cocottes documentées (archives)'}
};
const datingPeriodCitations = {
  en:{heading:'Two dated advertisements in the Industriemuseum collection', notice:'Compare the listed forms or names to what you can actually read on the piece. An advertisement documents how a model was presented at the time, not when production began or when your particular piece was made.', earlier:'1959 advertisement (RE00001): includes “Dou Feu” and “Fond Régulateur”', later:'1985 advertisement (RE00032): an illustrated later comparison'},
  fr:{heading:'Deux publicités datées dans les collections de l’Industriemuseum', notice:'Comparez les formes ou noms cités à ce que vous voyez ou lisez réellement sur votre pièce. Une publicité montre comment un modèle était présenté à cette époque, sans établir le début de sa fabrication ni dater votre exemplaire.', earlier:'Publicité de 1959 (RE00001) : mentionne « Dou Feu » et « Fond Régulateur »', later:'Publicité de 1985 (RE00032) : un point de comparaison illustré plus tardif'}
};
function renderDatingPeriodCitations(code) {
  const x = datingPeriodCitations[code];
  return `<dt id="dating-period-citations">${x.heading}</dt><dd>${x.notice}<ul>
    <li><a href="https://www.industriemuseum.be/nl/collectie-item/reclame-voor-kookpotten-van-het-merk-le-creuset">${x.earlier}</a></li>
    <li><a href="https://www.industriemuseum.be/nl/collectie-item/reclame-voor-kookpotten-en-braadpannen-van-het-merk-le-creuset">${x.later}</a></li>
  </ul></dd>`;
}
const cocotteArchive = '../archive/reference-archive-cocottes.html';
function datingQuickLinks(code) {
  const copy = datingNavCopy[code];
  return '<p class="guide-shop-links" data-dating-quick-links><a href="' + cocotteArchive +
    '#cc-cocotte-lid-compare">' + copy.compare + '</a> · <a href="../shop/vintage-le-creuset.html#' +
    (code === 'fr' ? 'pieces-disponibles' : 'le-creuset-stock') + '">' + copy.stock + '</a></p>';
}

const isFrenchCastIronItem = item => isCousancesItem(item) ||
  (/cast iron|fonte/.test(itemText(item)) && /staub|nomar|invicta|fontignac|godin|chasseur|descoware|sitram|japy/.test(itemText(item)));
const isCopperItem = item => item.category === 'Copper' || /copper|cuivre/.test(itemText(item));

// strKey → which pieces to show, the heading key, and the shop category page
// (built by build.js) to link to when it exists.
const copperShop = {match: isCopperItem, heading: 'guideShopHeadingCopper', regularOnly: true};
const GUIDE_SHOP = {
  guideLeCreuset: {match: isLeCreusetItem, heading: 'guideShopHeadingLeCreuset', shop: 'vintage-le-creuset'},
  guideLeCreusetDating: {match: isDatingCocotte, heading: 'guideShopHeadingLeCreuset', shop: 'vintage-le-creuset'},
  // Cousances first: it is the maker this guide's readers search for most.
  guideCastIron: {match: isFrenchCastIronItem, rank: item => (isCousancesItem(item) ? 0 : 1), heading: 'guideShopHeadingCastIron', shop: 'vintage-cousances'},
  guideCopper: copperShop,
  guideDehillerin: copperShop,
  guideMauviel: copperShop,
  guideLecellier: copperShop,
  guideChampagne: {match: item => item.category === 'Ice Buckets' || /champagne|ice bucket|seau/.test(itemText(item)), heading: 'guideShopHeadingFallback'},
  guideDecorative: {match: () => false, heading: 'guideShopHeadingFallback'}
};

let manifestItems = [];
try {
  manifestItems = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8')).items || [];
} catch (e) {
  console.warn('build-guides: manifest.json not found (run build.js first); guides get no product section.');
}
const availableItems = manifestItems.filter(item => !item.sold && item.directSale !== false);

function guideShopItems(strKey) {
  const config = GUIDE_SHOP[strKey];
  if (!config) return [];
  const rank = config.rank || (() => 0);
  return availableItems
    .map((item, index) => ({item, index}))
    .filter(({item}) => (!config.regularOnly || !item.curated) && config.match(item))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .slice(0, GUIDE_SHOP_MAX)
    .map(({item}) => item);
}

function renderGuideShop(guide, code, strings, rootPrefix, base, curatedHref) {
  const config = GUIDE_SHOP[guide.strKey];
  if (!config) return '';
  const items = guideShopItems(guide.strKey);
  const slug = guide.file.replace(/\.html$/, '');
  const shopFile = config.shop && fs.existsSync(path.join(__dirname, code, 'shop', `${config.shop}.html`))
    ? `${rootPrefix}shop/${config.shop}.html` : null;
  const homeHref = `${rootPrefix}index.html`;
  if (!items.length) {
    const selectionLink = config.regularOnly ? '' :
      `<a href="${curatedHref}">${escapeAttr(strings.guideShopFallbackCurated)}</a> · `;
    return `
      <section class="guide-section guide-shop guide-shop-empty" aria-labelledby="guide-shop-heading">
        <h2 id="guide-shop-heading">${escapeAttr(strings.guideShopHeadingFallback)}</h2>
        <p>${escapeAttr(config.regularOnly ? strings.guideCopperEmpty : strings.guideShopFallbackText)}</p>
        <p class="guide-shop-links">${selectionLink}<a href="${homeHref}">${escapeAttr(strings.guideShopFallbackCollection)}</a></p>
      </section>
`;
  }
  const cards = items.map(item => {
    const title = (code === 'fr' && item.fr && item.fr.title) || item.title;
    const img = item.cover
      ? `<img src="${base}${encodeURI(item.cover)}" alt="${escapeAttr(title)}" loading="lazy" decoding="async">`
      : '';
    return `          <a href="${rootPrefix}collection/${encodeURIComponent(item.id)}.html" class="item-card" data-item-id="${escapeAttr(item.id)}">
            <div class="image-wrapper">${img}</div>
            <div class="card-body">
              <h3 class="card-title">${escapeAttr(title)}</h3>
              ${item.price ? `<p class="card-price">${escapeAttr(item.price)}</p>` : ''}
              <p class="card-availability">${escapeAttr(strings.guideShopAvailable)}</p>
            </div>
          </a>`;
  }).join('\n');
  const seeAll = shopFile
    ? `<a href="${shopFile}">${escapeAttr(strings[`shop${config.shop === 'vintage-le-creuset' ? 'LeCreuset' : 'Cousances'}LinkLabel`] || strings.guideShopSeeAll)} →</a>`
    : `<a href="${homeHref}">${escapeAttr(strings.guideShopSeeAll)} →</a>`;
  return `
      <section class="guide-section guide-shop" aria-labelledby="guide-shop-heading">
        <h2 id="guide-shop-heading">${escapeAttr(strings[config.heading])}</h2>
        <p class="guide-shop-intro">${escapeAttr(strings.guideShopIntro)}</p>
        <div class="items-grid guide-shop-grid" data-list="guide:${slug}">
${cards}
        </div>
        <p class="guide-shop-links">${seeAll}</p>
      </section>
`;
}

// First-party conversion events (see js/track.js); inert while no API base is set.
function trackScriptTag(base) {
  return `<script src="${base}js/track.js?v=2" data-api="${escapeAttr(ANALYTICS_API_BASE)}" defer></script>`;
}

function insertGuideShop(html, section) {
  const marker = /\n    <\/article>\n  <\/main>/;
  if (!section) return html;
  if (!marker.test(html)) throw new Error('build-guides: guide template has no closing </article></main> to insert the shop section');
  return html.replace(marker, `\n${section}    </article>\n  </main>`);
}

/* ─── Locales ─── */
// English is the canonical language for guides and lives at /en/guides/.
const LOCALES = [
  {code: 'en', dir: 'en/guides', legalFile: 'legal-notice.html'},
  {code: 'fr', dir: 'fr/guides', legalFile: 'mentions-legales.html'}
];

/* ─── Shared partials (mirror build.js so guides look native) ─── */
const CONTACT_BUTTONS = `<!-- Floating Contact Buttons -->
  <div class="contact-buttons">
    <a href="https://wa.me/33627335434" target="_blank" rel="noopener noreferrer" class="contact-btn whatsapp" aria-label="{{ariaWhatsApp}}">
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
    </a>
    <a href="https://m.me/cookncollect" target="_blank" rel="noopener noreferrer" class="contact-btn messenger" aria-label="{{ariaMessenger}}">
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.301 2.246.464 3.443.464 6.627 0 12-4.975 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8.2l3.131 3.259L19.752 8.2l-6.561 6.763z"/></svg>
    </a>
  </div>`;

const FOOTER = `<footer>
    <p>&copy; 2026 Cook &amp; Collect</p>
    <p><a href="{{legalHref}}">{{legal}}</a> · <a href="{{privacyHref}}">{{privacy}}</a></p>
  </footer>`;

// Guides sit at <locale>/guides/, one level below the locale root, so links
// to the locale root need "../". The lang switch keeps the same filename and
// only swaps the language folder.
const canonicalHomePath = code => code === 'fr' ? '/fr/index.html' : '/';
const canonicalGuidesPath = code => `/${code}/guides/`;
function canonGuideNavigation(html, code) {
  return html.replaceAll('href="../index.html"', 'href="' + canonicalHomePath(code) + '"')
    .replaceAll('href="index.html"', 'href="' + canonicalGuidesPath(code) + '"')
    .replaceAll('value="../../en/guides/index.html"', 'value="/en/guides/"')
    .replaceAll('value="../../fr/guides/index.html"', 'value="/fr/guides/"');
}
function renderNav(rootPrefix, langSwitch, curatedHref, activePage) {
  const guidesCls = activePage === 'guides' ? ' class="active"' : '';
  return `<nav>
    <div class="nav-inner">
      <a href="${rootPrefix}index.html" class="logo">Cook &amp; Collect</a>
      <ul class="nav-links">
        <li><a href="${rootPrefix}index.html">{{navCollection}}</a></li>
        <li><a href="${curatedHref}" class="nav-highlight"><span class="nav-star" aria-hidden="true">★</span>{{navOurSelection}}</a></li>
        <li><a href="index.html"${guidesCls}>{{navGuides}}</a></li>
        ${renderBusinessAgentNavItem()}
        <li><a href="${rootPrefix}about.html">{{navAbout}}</a></li>
        <li><a href="${rootPrefix}shipping.html">{{navShipping}}</a></li>
        <li><a href="${rootPrefix}sold.html">{{navSold}}</a></li>
        ${langSwitch}
      </ul>
    </div>
  </nav>`;
}

function renderLangSwitch(currentCode, enHref, frHref) {
  const sel = code => (code === currentCode ? ' selected' : '');
  return `<li class="lang-switch">
          <select onchange="location.href=this.value" aria-label="{{ariaLanguage}}">
            <option value="${enHref}"${sel('en')}>EN</option>
            <option value="${frHref}"${sel('fr')}>FR</option>
          </select>
        </li>`;
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/* ─── <g-figure> — the shared guide figure component ───
 * Every guide illustration goes through this one component, so all guides get
 * the same image treatment, caption typography and — importantly — the same
 * behaviour when a photograph has not been supplied yet.
 *
 * Usage in a guide template (attribute values may contain {{i18n}} tokens,
 * which are substituted afterwards as usual):
 *
 *   <g-figure src="img/guides/<guide>/<object>/1-full.jpeg"
 *             alt="{{guideXAlt}}"
 *             caption="{{guideXCaption}}"></g-figure>
 *
 *   variant="split"  → renders as a .guide-split-figure (image beside prose)
 *   hero="true"      → eager loading / high priority (above-the-fold image)
 *   frame="full"     → the photograph keeps its own aspect ratio instead of the
 *                      shared fixed card height. Use it where the complete
 *                      object must stay in frame (hero, object comparisons) or
 *                      where a research record is shown deliberately small.
 *   class="…"        → extra class(es) on the <figure>, for the rare shared
 *                      modifier a guide needs (e.g. .guide-figure-portrait to
 *                      cap the width of an upright frame="full" photograph).
 *
 * If the file referenced by `src` exists, a normal <figure><img> is emitted.
 * If it does not exist yet, an identically sized placeholder block is emitted
 * instead (same frame, same height, same caption), describing the photograph
 * that is still needed. Dropping the real file in at that exact path is the
 * only step required later — no template or layout change.
 */
const pendingImages = new Set();

function imageExists(src) {
  return fs.existsSync(path.join(__dirname, src));
}

/* Intrinsic pixel size of a JPEG, read from its SOFn marker.
 * Only needed for frame="full" figures: those keep their own aspect ratio, so
 * without width/height the browser cannot reserve the box and the page shifts
 * while the photograph loads (the hero image is the LCP element). Figures using
 * the shared fixed card height do not need it — CSS already fixes their box.
 * Returns null for anything it cannot parse, and the attributes are simply
 * omitted. Deliberately dependency-free: the deploy workflow runs the build
 * scripts with plain node, without installing node_modules. */
function jpegSize(src) {
  let buf;
  try {
    buf = fs.readFileSync(path.join(__dirname, src));
  } catch {
    return null;
  }
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    // Standalone markers carry no payload.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { i += 2; continue; }
    const length = buf.readUInt16BE(i + 2);
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15 — all carry the size.
    const isSof = marker >= 0xc0 && marker <= 0xcf
      && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return {height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7)};
    }
    i += 2 + length;
  }
  return null;
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([\w-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(raw)) !== null) attrs[m[1]] = m[2];
  return attrs;
}

function renderFigure(attrs, base) {
  const variant = attrs.variant || 'default';
  const baseClass = variant === 'split' ? 'guide-split-figure' : 'guide-figure';
  const classes = [baseClass];
  if (attrs.frame === 'full') classes.push('guide-figure-full');
  if (attrs.class) classes.push(attrs.class);
  const figureClass = classes.join(' ');
  const caption = attrs.caption || '';
  const alt = attrs.alt || caption;
  const src = attrs.src || '';
  const captionHtml = caption ? `\n            <figcaption>${caption}</figcaption>` : '';

  if (src && imageExists(src)) {
    const loading = attrs.hero === 'true'
      ? ' loading="eager" fetchpriority="high"'
      : ' loading="lazy"';
    // See jpegSize(): only the aspect-ratio-preserving figures need the box
    // reserved in markup.
    const size = attrs.frame === 'full' ? jpegSize(src) : null;
    const sizeAttrs = size ? ` width="${size.width}" height="${size.height}"` : '';
    return `<figure class="${figureClass}">
            <img src="${base}${src}" alt="${alt}"${sizeAttrs}${loading} decoding="async">${captionHtml}
          </figure>`;
  }

  // Photograph still to come: same frame, same height, no broken image.
  // The description lives in the <figcaption> when there is one, so the frame
  // itself only carries the "photograph to come" label and does not repeat it.
  if (src) pendingImages.add(src);
  const placeholderText = caption
    ? ''
    : `\n              <span class="guide-figure-placeholder-text">${alt}</span>`;
  return `<figure class="${figureClass} guide-figure-pending">
            <div class="guide-figure-placeholder" role="img" aria-label="${alt}">
              <span class="guide-figure-placeholder-label">{{guidePhotoPending}}</span>${placeholderText}
            </div>${captionHtml}
          </figure>`;
}

// Replace every <g-figure …></g-figure> (or self-closing <g-figure … />).
// A bare "<g-figure>" with no attributes is left untouched: the templates
// mention the component by name in their documentation comments, and those
// mentions must not be rewritten into figures.
function renderFigures(html, base) {
  return html.replace(/<g-figure\b([^>]*?)\/?>(?:\s*<\/g-figure>)?/g, (m, rawAttrs) => {
    const attrs = parseAttrs(rawAttrs);
    return attrs.src ? renderFigure(attrs, base) : m;
  });
}

// Canonical + hreflang + Open Graph + Twitter + Article/BreadcrumbList JSON-LD.
// `s` is the locale's i18n strings; `k` is the guide's strKey prefix.
function renderGuideHead(guide, code, s, k) {
  const get = suffix => s[`${k}${suffix}`] || '';
  const enUrl = `${SITE_URL}/en/guides/${guide.file}`;
  const frUrl = `${SITE_URL}/fr/guides/${guide.file}`;
  const canonical = code === 'fr' ? frUrl : enUrl;
  // Only advertise a social image once the photograph actually exists: a guide
  // may be published while its object photography is still being shot, and a
  // 404 og:image is worse than none.
  const hasOgImage = Boolean(guide.ogImage) && imageExists(guide.ogImage);
  const ogImageUrl = hasOgImage ? `${SITE_URL}/${guide.ogImage}` : '';
  const desc = get('MetaDesc');
  const ogTitle = get('OgTitle') || get('DocTitle');
  const ogDesc = get('OgDesc') || desc;
  const ogLocale = code === 'fr' ? 'fr_FR' : 'en_GB';
  const homeUrl = SITE_URL + canonicalHomePath(code);
  const guidesUrl = SITE_URL + canonicalGuidesPath(code);

  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: get('H1'),
    description: desc,
    ...(hasOgImage ? {image: [ogImageUrl]} : {}),
    inLanguage: code,
    author: {'@type': 'Organization', name: 'Cook & Collect'},
    publisher: {'@type': 'Organization', name: 'Cook & Collect'},
    mainEntityOfPage: {'@type': 'WebPage', '@id': canonical},
    ...(guide.datePublished ? {datePublished: guide.datePublished} : {}),
    ...(guide.dateModified ? {dateModified: guide.dateModified} : {}),
    isAccessibleForFree: true
  };
  // Breadcrumb mirrors the visible trail: Collection › Guides › [pillar] ›
  // this guide. A guide declares `parent: '<strKey>'` in the registry when it
  // sits under a pillar guide, and the extra level appears in both places.
  const parent = guide.parent ? GUIDES.find(g => g.strKey === guide.parent) : null;
  const trail = [
    {'@type': 'ListItem', position: 1, name: s.navCollection, item: homeUrl},
    {'@type': 'ListItem', position: 2, name: get('BreadcrumbGuides'), item: `${guidesUrl}`}
  ];
  if (parent) {
    trail.push({
      '@type': 'ListItem',
      position: 3,
      name: s[`${parent.strKey}BreadcrumbCurrent`] || s[`${parent.strKey}H1`] || '',
      item: `${guidesUrl}${parent.file}`
    });
  }
  trail.push({'@type': 'ListItem', position: trail.length + 1, name: get('BreadcrumbCurrent')});

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail
  };

  const imageMeta = hasOgImage
    ? `\n  <meta property="og:image" content="${ogImageUrl}">`
    : '';
  const twitterImageMeta = hasOgImage
    ? `\n  <meta name="twitter:image" content="${ogImageUrl}">`
    : '';

  return `  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${enUrl}">
  <link rel="alternate" hreflang="fr" href="${frUrl}">
  <link rel="alternate" hreflang="x-default" href="${enUrl}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Cook & Collect">
  <meta property="og:locale" content="${ogLocale}">
  <meta property="og:title" content="${escapeAttr(ogTitle)}">
  <meta property="og:description" content="${escapeAttr(ogDesc)}">
  <meta property="og:url" content="${canonical}">${imageMeta}
  <meta name="twitter:card" content="${hasOgImage ? 'summary_large_image' : 'summary'}">
  <meta name="twitter:title" content="${escapeAttr(ogTitle)}">
  <meta name="twitter:description" content="${escapeAttr(ogDesc)}">${twitterImageMeta}
  <script type="application/ld+json">${JSON.stringify(article)}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`;
}

function substitute(html, ctx) {
  return html.replace(/\{\{(\w+)\}\}/g, (m, key) => (key in ctx ? ctx[key] : m));
}

const tpl = name => fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf-8');

/* ─── Collector's Guides index (landing page) ───
 * Generated from the same GUIDES registry so the card grid grows on its own.
 * The card layout is a responsive CSS grid (.guide-index-grid, auto-fill) so
 * it degrades gracefully for 1, 2, 3, 4, 6+ guides with no per-count code. */
function renderGuideIndexHead(code, s) {
  const enUrl = `${SITE_URL}/en/guides/`;
  const frUrl = `${SITE_URL}/fr/guides/`;
  const canonical = code === 'fr' ? frUrl : enUrl;
  const ogLocale = code === 'fr' ? 'fr_FR' : 'en_GB';
  const homeUrl = SITE_URL + canonicalHomePath(code);
  const guidesUrl = SITE_URL + canonicalGuidesPath(code);
  const title = s.guidesIndexOgTitle || s.guidesIndexTitle;
  const desc = s.guidesIndexMetaDesc || '';

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {'@type': 'ListItem', position: 1, name: s.navCollection, item: homeUrl},
      {'@type': 'ListItem', position: 2, name: s.guidesIndexBreadcrumbCurrent}
    ]
  };
  // ItemList of the guides, in registry order, for richer indexing.
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: GUIDES.map((guide, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${guidesUrl}${guide.file}`,
      name: i18n[code][`${guide.strKey}CardTitle`] || i18n[code][`${guide.strKey}H1`] || ''
    }))
  };

  return `  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${enUrl}">
  <link rel="alternate" hreflang="fr" href="${frUrl}">
  <link rel="alternate" hreflang="x-default" href="${enUrl}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Cook & Collect">
  <meta property="og:locale" content="${ogLocale}">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(desc)}">
  <meta property="og:url" content="${canonical}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(desc)}">
  <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
  <script type="application/ld+json">${JSON.stringify(itemList)}</script>`;
}

function renderGuideIndexCards(code, base) {
  const s = i18n[code];
  const relatedLabel = s.guidesIndexRelatedLabel || '';
  const topLevel = GUIDES.filter(g => !g.parent);
  return topLevel.map(guide => {
    const k = guide.strKey;
    const get = suffix => s[`${k}${suffix}`] || '';
    const eyebrow = get('CardEyebrow') || get('Eyebrow');
    const title = get('CardTitle') || get('H1');
    const summary = get('CardSummary') || get('MetaDesc');
    const alt = get('CardImageAlt') || title;
    const cta = s.guidesIndexCardCta || '';
    const img = (guide.card && guide.card.image) || guide.ogImage;
    // Same placeholder logic as <g-figure>: a guide can be listed before its
    // photography arrives without showing a broken thumbnail.
    let media;
    if (img && imageExists(img)) {
      media = `<figure class="guide-index-card-media">
              <img src="${base}${img}" alt="${escapeAttr(alt)}" loading="lazy" decoding="async">
            </figure>`;
    } else {
      if (img) pendingImages.add(img);
      media = `<figure class="guide-index-card-media guide-figure-pending">
              <div class="guide-figure-placeholder" role="img" aria-label="${escapeAttr(alt)}">
                <span class="guide-figure-placeholder-label">${s.guidePhotoPending || ''}</span>
                <span class="guide-figure-placeholder-text">${alt}</span>
              </div>
            </figure>`;
    }
    // Specialist/maker-specific guides (e.g. Dehillerin, Mauviel, Lecellier
    // under the Copper pillar; the Dating Guide under Le Creuset) are not
    // equal top-level cards — they're listed as secondary "Related" links
    // under their pillar's card, per the registry's `parent` field. Sits
    // outside the card's own <a> to avoid nesting anchors.
    const children = GUIDES.filter(g => g.parent === guide.strKey);
    const showSizePilot = code === 'en' && guide.strKey === 'guideLeCreuset';
    const sizePilotLink = showSizePilot ? '<a href="../../' + escapeAttr(SIZE_GUIDE.route) + '">Vintage Le Creuset marked 25: dimensions</a>' : '';
    const relatedLinks = children.map(c => '<a href="' + c.file + '">' + (i18n[code][c.strKey + 'CardTitle'] || i18n[code][c.strKey + 'H1'] || '') + '</a>');
    if (sizePilotLink) relatedLinks.push(sizePilotLink);
    if (showSizePilot) {
      relatedLinks.push('<a href="../../' + escapeAttr(FONDUE_GUIDE.route) + '">Vintage Le Creuset fondue sets: buyer checklist</a>');
    }
    if (code === 'fr' && guide.strKey === 'guideCastIron') {
      relatedLinks.push(...approvedFrSizeGuides.map(row =>
        '<a href="' + escapeAttr(path.basename(row.route)) + '">' + escapeAttr(row.title) + ' : marquages et mesures</a>'));
    }
    const relatedHTML = relatedLinks.length ? `
            <div class="guide-index-card-related">
              <span class="guide-index-card-related-label">${relatedLabel}</span>
              ${relatedLinks.join(' &middot; ')}
            </div>` : '';
    return `        <article class="guide-index-card">
          <a class="guide-index-card-link" href="${guide.file}">
            ${media}
            <div class="guide-index-card-body">
              <p class="guide-index-card-eyebrow">${eyebrow}</p>
              <h2 class="guide-index-card-title">${title}</h2>
              <p class="guide-index-card-summary">${summary}</p>
              <span class="guide-index-card-cta">${cta}</span>
            </div>
          </a>${relatedHTML}
        </article>`;
  }).join('\n');
}

function buildGuideIndex(locale) {
  const strings = i18n[locale.code];
  const base = '../../';
  const rootPrefix = '../';
  const enHref = '../../en/guides/index.html';
  const frHref = '../../fr/guides/index.html';
  const langSwitch = renderLangSwitch(locale.code, enHref, frHref);
  const curatedHref = `${rootPrefix}${locale.code === 'en' ? 'curatedselection' : 'curated-selection.html'}`;
  const template = tpl('guides/index.html');

  let html = template
    .replace('{{nav}}', renderNav(rootPrefix, langSwitch, curatedHref, 'guides'))
    .replace('{{contactButtons}}', CONTACT_BUTTONS)
    .replace('{{footer}}', FOOTER)
    .replace('{{guideIndexHead}}', renderGuideIndexHead(locale.code, strings))
    .replace('{{guideIndexCards}}', renderGuideIndexCards(locale.code, base))
    .replace('</main>', '<p class="guide-index-intro" data-guide-archive-link><a href="' +
      cocotteArchive + '">' + datingNavCopy[locale.code].archive + '</a></p></main>')
    .replace('</main>', `<p class="guide-index-intro"><a href="../../${NL_GUIDE.route}" lang="nl" hreflang="nl">Cousances Doufeu herkennen en kiezen</a> (${locale.code === 'fr' ? 'en néerlandais' : 'in Dutch'})</p></main>`)
    .replace('</main>', () => localizedEvidenceGuides.discovery(locale.code) + '</main>')
    .replace('</body>', `  ${trackScriptTag(base)}\n</body>`);

  if (locale.code === 'fr' && frSizeMode === 'preview') {
    html = html.replace('</head>', '  <meta name="robots" content="noindex,nofollow">\n</head>');
  }

  const ctx = {
    ...strings,
    LANG: locale.code,
    BASE: base,
    legalHref: `${rootPrefix}${locale.legalFile}`,
    privacyHref: `${rootPrefix}privacy.html`,
    curatedHref,
    aboutHref: `${rootPrefix}about.html`
  };
  html = substitute(html, ctx);

  const outDir = path.join(__dirname, locale.dir);
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'index.html'), canonGuideNavigation(html, locale.code));
}

// Release candidate: confined to the two existing Dating Guides. Keep optional
// fallback for minimal fixtures that intentionally exclude feature files.
const datingPilotSource = path.join(__dirname, 'scripts/commerce/dating-guide-ads-release.cjs');
const datingPilotModule = fs.existsSync(datingPilotSource) ? require(datingPilotSource) : null;
const datingPilot = process.env.CC_CRO_DATING_GUIDE === '0' ? null : datingPilotModule;
if (datingPilot) datingPilot.writeAssets(__dirname);
else datingPilotModule?.removeAssets(__dirname);

const { renderModelGuide, renderDatingModelLink, renderDoufeuPeriodEvidence } = require('./scripts/pseo/le-creuset-model-field-guide.cjs');

/* ─── Generate ─── */
let generated = 0;
GUIDES.forEach(guide => {
  const template = tpl(guide.template);
  LOCALES.forEach(locale => {
    const strings = i18n[locale.code];
    // Same filename, different language folder.
    const enHref = `../../en/guides/${guide.file}`;
    const frHref = `../../fr/guides/${guide.file}`;
    const langSwitch = renderLangSwitch(locale.code, enHref, frHref);

    // Assets/root paths: guides are two folders deep (e.g. en/guides/), so
    // site-root assets resolve with "../../" and the locale root with "../".
    const base = '../../';
    const rootPrefix = '../';
    const curatedHref = `${rootPrefix}${locale.code === 'en' ? 'curatedselection' : 'curated-selection.html'}`;

    let html = template
      .replace('{{nav}}', renderNav(rootPrefix, langSwitch, curatedHref, 'guides'))
      .replace('{{contactButtons}}', CONTACT_BUTTONS)
      .replace('{{footer}}', FOOTER)
      .replace('{{guideHead}}', renderGuideHead(guide, locale.code, strings, guide.strKey));

    if (guide.strKey === 'guideDecorative') {
      html = html.replace('{{guideCorkscrewEvidence}}', () =>
        require('./scripts/pseo/corkscrew-evidence.cjs').render(__dirname, locale.code));
    }

    if (guide.strKey === 'guideCopper') {
      const {renderCopperJunctionEvidence} = require('./scripts/pseo/copper-junction-evidence.cjs');
      html = html.replace('{{copperJunctionEvidence}}', () => renderCopperJunctionEvidence(__dirname, locale.code));
      const {renderKettleLidEvidence} = require('./scripts/pseo/kettle-lid-evidence.cjs');
      html = html.replace('{{copperKettleEvidence}}', () => renderKettleLidEvidence(__dirname, locale.code));
      html = html.replace('{{copperStampComparison}}', () => require('./scripts/pseo/copper-stamp-comparison.cjs').render(__dirname, locale.code));
      const showSelector = locale.code === 'en';
      html = html
        .replace('{{copperSelectorHead}}', () => showSelector
          ? `\n  <link rel="stylesheet" href="${base}css/copper-mark-selector.css">\n  <script src="${base}js/copper-mark-selector.js" defer></script>`
          : '')
        .replace('{{copperSelectorBody}}', () => showSelector
          ? '\n\n' + tpl('guides/copper-mark-selector.html').trimEnd()
          : '');
    }

    if (guide.strKey === 'guideCocotteInspect') {
      const {render} = require('./scripts/pseo/cocotte-inspection-guide.cjs');
      html = html.replace('{{guideCocotteInspectBody}}', () => render(__dirname, locale.code));
      html = html.replace('{{guideCocotteSurfaceRequest}}', () => require('./scripts/pseo/cocotte-surface-guide.cjs').render(locale.code));
      const knob = require('./scripts/pseo/cocotte-knob-evidence.cjs');
      html = html.replace('{{guideCocotteKnobEvidence}}', () => knob.render(__dirname, locale.code));
      const askingPrice = require('./scripts/pseo/asking-price-evidence.cjs');
      html = html.replace('{{guideCocotteAskingPrice}}', () => askingPrice.render(__dirname, locale.code));
    }

    if (guide.strKey === 'guideCastIron') {
      const {render} = require('./scripts/pseo/archive-bridge-handle-evidence.cjs');
      html = html.replace('{{bridgeHandleEvidence}}', () => render(__dirname, locale.code));
    }

    if (guide.strKey === 'guideLeCreuset') {
      html = html.replace('{{modelFieldGuide}}', () => renderModelGuide(locale.code));
    }

    if (guide.strKey === 'guideLeCreusetDating') {
      html = html.replace('{{datingSurfaceNote}}', () => require('./scripts/pseo/cocotte-surface-guide.cjs').dating(locale.code));
      html = html.replace('{{datingModelLink}}', () => renderDatingModelLink(locale.code));
      const intro = '<p class="guide-intro">{{guideLeCreusetDatingIntro}}</p>';
      if (html.split(intro).length !== 2) throw Error('Dating guide intro placement changed');
      html = html.replace('{{datingPeriodCitations}}', () => renderDatingPeriodCitations(locale.code) + renderDoufeuPeriodEvidence(locale.code));
      const sourceLink = locale.code === 'fr'
        ? 'Vérifier les sources : ce qui date le modèle, et ce qui reste incertain pour l’objet'
        : 'Check the sources: what dates the design, and what remains uncertain for the object';
      if (html.split('id="guide-refs"').length !== 2) throw Error('Dating guide reference target changed');
      html = html.replace(intro, () => intro + '\n      ' + datingQuickLinks(locale.code) +
        '\n      <p class="guide-index-intro" data-dating-sources><a href="#guide-refs">' + sourceLink + '</a></p>');
    }

    if (locale.code === 'fr' && '/fr/guides/' + guide.file === frReferenceOwner) {
      const marker = '{{guideCastIronCousancesModele16Section}}';
      html = html.replace(marker, () => marker + relatedReference(frReferenceOwner));
    }

    // Shared figure component — see renderFigure() above.
    html = renderFigures(html, base);
    html = insertGuideShop(html, renderGuideShop(guide, locale.code, strings, rootPrefix, base, curatedHref));
    html = html.replace('</body>', `  ${trackScriptTag(base)}\n</body>`);

    const ctx = {
      ...strings,
      LANG: locale.code,
      BASE: base,
      legalHref: `${rootPrefix}${locale.legalFile}`,
      privacyHref: `${rootPrefix}privacy.html`,
      curatedHref,
      aboutHref: `${rootPrefix}about.html`,
      // The Collector's Guides index is a sibling file in the same folder.
      guidesHref: 'index.html',
      // Every guide is a sibling file too, so any guide can cross-link to any
      // other with {{<strKey>Href}} (e.g. {{guideChampagneHref}}). Generated
      // from the registry, so new guides are linkable with no code change.
      ...Object.fromEntries(GUIDES.map(g => [`${g.strKey}Href`, g.file]))
    };
    html = substitute(html, ctx);
    if (datingPilot && guide.file === datingPilot.FILENAME) html = datingPilot.releaseShell(html, locale.code);

    const outDir = path.join(__dirname, locale.dir);
    fs.mkdirSync(outDir, {recursive: true});
    fs.writeFileSync(path.join(outDir, guide.file), localizedEvidenceGuides.contextualDiscovery(canonGuideNavigation(html, locale.code), '/'+locale.code+'/guides/'+guide.file));
    generated++;
  });
});

// Collector's Guides index, one per locale.
let indexes = 0;
LOCALES.forEach(locale => {
  buildGuideIndex(locale);
  indexes++;
});

console.log(`Generated ${generated} guide page(s) + ${indexes} index page(s) from ${GUIDES.length} guide(s) across ${LOCALES.length} locale(s).`);

// Any <g-figure src> (or index card image) whose file does not exist yet is
// rendered as a placeholder. Listing them here keeps the outstanding
// photography visible instead of silently shipping empty frames.
if (pendingImages.size) {
  console.log(`\n${pendingImages.size} image placeholder(s) awaiting original photography:`);
  [...pendingImages].sort().forEach(src => console.log(`  - ${src}`));
}


// Publish this informational Dutch route only when the separately reviewed release is approved.
const nlGuide = tpl(NL_GUIDE.template).replace('{{nlPilotCanonical}}', SITE_URL + '/' + NL_GUIDE.route);
localizedEvidenceGuides.write(__dirname);
const nlOut = path.join(__dirname, NL_GUIDE.route);
fs.mkdirSync(path.dirname(nlOut), { recursive: true });
fs.writeFileSync(nlOut, nlGuide);

// One standalone English pilot, deliberately without an FR alternate.
const sizeOut = path.join(__dirname, SIZE_GUIDE.route);
const sizeTemplate = tpl('guides/le-creuset-size-pilot.html')
  .replace('{{nav}}', () => substitute(renderNav('../', '', '../curatedselection', 'guides'), i18n.en));
fs.mkdirSync(path.dirname(sizeOut), {recursive: true});

// One English buying guide; it is not an alternate of the French shop section.
const fondueOut = path.join(__dirname, FONDUE_GUIDE.route);
const fondueTemplate = tpl('guides/fondue-pilot.html')
  .replace('{{nav}}', () => substitute(renderNav('../', '', '../curatedselection', 'guides'), i18n.en));
fs.mkdirSync(path.dirname(fondueOut), { recursive: true });
const legacyGuideOutputs = new Map([
  [SIZE_GUIDE.route, renderSizePilot(__dirname, SIZE_GUIDE, sizeTemplate)],
  [FONDUE_GUIDE.route, renderFondueGuide(__dirname, FONDUE_GUIDE, fondueTemplate)]
]);
// The switch is limited to these two existing routes. Legacy is an emergency rollback.
const programmaticMode = process.env.CC_PSEO_GUIDE_MODE ?? 'release';
const controlledGuideOutputs = programmaticMode === 'legacy' ? legacyGuideOutputs :
  require('./scripts/pseo/public-guide-build.cjs').integrate(__dirname, {
    sizeConfig: SIZE_GUIDE, fondueConfig: FONDUE_GUIDE, sizeTemplate, fondueTemplate,
    legacy: legacyGuideOutputs, mode: programmaticMode
  });
fs.writeFileSync(sizeOut, canonGuideNavigation(controlledGuideOutputs.get(SIZE_GUIDE.route), 'en'));
fs.writeFileSync(fondueOut, localizedEvidenceGuides.contextualDiscovery(canonGuideNavigation(controlledGuideOutputs.get(FONDUE_GUIDE.route), 'en'), '/'+FONDUE_GUIDE.route));


// Reviewed French size guides stay monolingual until a real translation exists.
// The language switch leads to the guide hubs; it does not declare hreflang.
const frSizeNav = substitute(renderNav('../',
  renderLangSwitch('fr', '../../en/guides/index.html', '../../fr/guides/index.html'),
  '../curated-selection.html', 'guides'), i18n.fr);
const frSizeFooter = substitute(FOOTER, {...i18n.fr,
  legalHref: '../mentions-legales.html', privacyHref: '../privacy.html'});
for (const row of approvedFrSizeGuides) {
  const out = path.join(__dirname, row.route);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const guideHtml = frSizeGuides.render(row, tpl('guides/programmatic-size.fr.html'), {
    nav: frSizeNav, footer: frSizeFooter, preview: frSizeMode === 'preview',
    nextReference: relatedReference('/' + row.route)
  });
  const cards = require('./scripts/pseo/mixed-piece-cards.cjs');
  const cardMode = cards.mode();
  const cardConfig = require('./scripts/pseo/mixed-piece-cards.json');
  let outputHtml = guideHtml;
  if (cardMode !== 'off' && cardConfig.route === row.route) {
    outputHtml = cards.mount(guideHtml, cards.getRows(__dirname, cardConfig.pieces, cardConfig.locale), cardConfig.locale,
      {preview: cardMode === 'preview' && frSizeMode === 'release'});
  }
  fs.writeFileSync(out, canonGuideNavigation(outputHtml, 'fr'));
}
