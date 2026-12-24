'use strict';

// This editorial link is not a recommendation or a stock claim. Only the two
// reviewed sold references may lead to the corresponding existing archive owner.
const fs = require('node:fs');
const path = require('node:path');
const base = 'https://cookandcollect.eu';
const locales = ['en','fr'];
const marker = /\n        <p class="collection-related-links" data-cc-sold-reference>[^\n]*<\/p>/g;
const targets = Object.freeze({
  'cocotte-fontignac-vintage-31-cm-fonte-maille': {
    category:'Cocottes', owner:'archive-cocottes',
    labels:{en:'Compare photographed cocotte shapes, lids and marks in the archive',fr:'Comparer les formes, couvercles et marques de cocottes dans les archives'}
  },
  'vintage-le-creuset-cousances-cast-iron-crepe-pan-n': {
    category:'Skillets & Pans', owner:'archive-frying-pans',
    labels:{en:'Compare photographed frying-pan and skillet profiles in the archive',fr:'Comparer les profils de poêles photographiées dans les archives'}
  }
});

function verified(html, locale, relative) {
  return typeof html === 'string' && html.includes('<html lang="' + locale + '"') &&
    html.split('rel="canonical"').length === 2 &&
    html.includes('rel="canonical" href="' + base + relative + '"') &&
    !/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*noindex/i.test(html);
}

function contextFor(item, themes, read) {
  const target = targets[item?.id];
  if (!target || item.sold!==true || item.curated || item.hidden || item.category!==target.category) return null;
  const route = 'reference-' + target.owner + '.html';
  const owners = themes.filter(g=>g.id===target.owner && g.category===target.category
    && g.landing?.route===route && !g.parent && Array.isArray(g.objects) && g.objects.length>=3);
  if (owners.length!==1 || !locales.every(locale=>{
    const relative = '/' + locale + '/archive/' + route, html = read(relative);
    return verified(html,locale,relative) && html.includes('data-page="archive-hub"') &&
      locales.every(other => html.includes('hreflang="' + other + '" href="' + base + '/' + other + '/archive/' + route + '"'));
  })) return null;
  return {href:'../archive/' + route, labels:target.labels};
}

function updateSoldReferenceContext(outRoot, manifest, themes) {
  const rows = Array.isArray(manifest?.items) ? manifest.items : [];
  const read = relative => {
    const file = path.join(outRoot,relative.slice(1));
    return fs.existsSync(file) ? fs.readFileSync(file,'utf8') : null;
  };
  for (const id of Object.keys(targets)) {
    const matches=rows.filter(item=>item?.id===id);
    const context=matches.length===1 ? contextFor(matches[0],themes,read) : null;
    const pages=locales.map(locale=>{
      const relative='/' + locale + '/collection/' + id + '.html';
      const original=read(relative);
      return {locale,relative,original,html:original?.replace(marker,'')};
    });
    const mount=/<p class="sold-note">[^\n]*<\/p>/;
    const add=context && pages.every(({locale,relative,html})=>
      verified(html,locale,relative) && html.includes('data-item-id="' + id + '"') &&
      html.includes('data-item-status="sold"') && html.includes('data-purchasable="false"') &&
      html.includes('"availability":"https://schema.org/SoldOut"') &&
      !/data-enquiry="(?:purchase|offer)"/.test(html) &&
      !html.includes('href="' + context.href + '"') && html.split(mount).length===2);
    for (const {locale,relative,original,html} of pages) {
      if (original===null) continue;
      const updated=add ? html.replace(mount, match => match +
        '\n        <p class="collection-related-links" data-cc-sold-reference><a href="' +
        context.href + '">' + context.labels[locale] + '</a></p>') : html;
      if (updated!==original) fs.writeFileSync(path.join(outRoot,relative.slice(1)),updated);
    }
  }
}

module.exports={targets,contextFor,updateSoldReferenceContext};
