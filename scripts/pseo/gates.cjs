// CC-PSEO/1 — normalized preview admission. Source adapters and fingerprint checks are external.
function decide(x, verifiedClaimIds) {
  const err = [];
  const need = (ok, code) => { if (!ok) err.push(code); };
  need(x.version === "CC-PSEO/1", "VERSION");
  const p = x.page, o = x.opportunity;
  need(p.family === "size", "FAMILY_VALIDATOR_PENDING");
  need(p.intentId === o.intentId && p.locale === o.locale, "INTENT_LINK");
  need(/^(en|fr|nl|de|it|es|pt)$/.test(p.locale), "LOCALE");
  need(new Set(p.markets).size === p.markets.length &&
    p.markets.every(m => /^(FR|NL|BE|DE|IT|ES|PT|INTL)$/.test(m)), "MARKET");
  const own = x.routeOwners.filter(r => r.intentId === p.intentId && r.locale === p.locale);
  need(own.length <= 1, "MULTIPLE_OWNERS");
  need(!x.routeOwners.some(r => r.path === p.path &&
    (r.intentId !== p.intentId || r.locale !== p.locale)), "PATH_COLLISION");
  need(p.path.startsWith("/" + p.locale + "/") &&
    /^\/[a-z]{2}\/(?:[a-z0-9-]+\/)+[a-z0-9-]+\.html$/.test(p.path), "PATH");
  if (p.mode === "reuse") need(own.length === 1 && own[0].path === p.path, "CHANGE_EXISTING_PATH");
  else if (p.mode === "new") need(own.length === 0 && o.distinctIntent === true &&
    o.signalRef !== null, "NEW_ROUTE_NOT_JUSTIFIED");
  else need(false, "MODE");
  const active = x.specimens.filter(s => p.specimenIds.includes(s.id));
  need(new Set(p.specimenIds).size === p.specimenIds.length &&
    active.length === p.specimenIds.length &&
    new Set(active.map(s => s.id)).size === active.length, "SPECIMEN_REF");
  for (const s of active) {
    for (const m of s.measurements) need(
      ["body-length","length-including-handles","inner-rim-width","lid-seat-width","usable-depth","opening-rim-span"].includes(m.kind) &&
      ((m.range===undefined && Number.isFinite(m.value) && m.value > 0)||
       (m.kind==="opening-rim-span" && m.approximate===true && m.value===undefined &&
        Array.isArray(m.range)&&m.range.length===2&&m.range.every(x=>Number.isFinite(x)&&x>0)&&m.range[1]>m.range[0])) &&
      m.unit === "cm" &&
      typeof m.approximate === "boolean" && Boolean(m.sourceRef), "TYPED_MEASUREMENT");
    for (const k of s.marks) need(typeof k.text === "string" && k.text.length > 0 &&
      ["lid","base","handle","other"].includes(k.surface) && Boolean(k.sourceRef), "MARK_PROVENANCE");
  }
  for (const id of p.claimIds) need(verifiedClaimIds.has(id), "UNVERIFIED_CLAIM");
  const eligible = p.family === "size" ? active.filter(s => s.makerId === p.makerId &&
     s.marks.some(m => m.text === p.markKey) &&
     s.measurements.some(m => m.kind === p.comparisonKind)).length : null;
  // v1 deliberately does not implement the qualified catalogue-table exception.
  if (p.family === "size") need(eligible >= 2, "SIZE_EVIDENCE_INSUFFICIENT");
  const offerIds = x.offers.map(o => o.id);
  need(new Set(offerIds).size === offerIds.length, "DUPLICATE_OFFER");
  const offers = x.offers.filter(o => p.specimenIds.includes(o.specimenId) &&
      o.state === "available" && o.reservationChecked === true &&
      o.freshness === "verified-current").map(o => o.id);
  return { previewAccepted: err.length === 0, errors: [...new Set(err)],
    ctaOfferIds: err.length ? [] : offers, keepPublicPathAtZeroStock: p.mode === "reuse",
    releaseAllowed: false, sitemapWriteAllowed: false };
}

// CC-PSEO plan/1, preview routing only. Input must have passed CC-PSEO/1 admission.
function compilePreview(jobs, otherRoutes) {
  const owned = new Set(otherRoutes);
  const seen = new Set();
  const valid = /^\/(en|fr|nl|de|it|es|pt)\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
  const rows = [];
  for (const {page, result} of jobs) {
    if (!result.previewAccepted) continue;
    if (result.releaseAllowed !== false || result.sitemapWriteAllowed !== false)
      throw Error("missing preview-only verdict");
    if (!valid.test(page.path)) throw Error("unsafe or unsupported route");
    if (owned.has(page.path) || seen.has(page.path)) throw Error("route collision");
    seen.add(page.path);
    rows.push({intentId:page.intentId, locale:page.locale, family:page.family,
      route:page.path, relativeOutput:"pages"+page.path, robots:"noindex,nofollow"});
  }
  rows.sort((a,b)=>a.route<b.route?-1:a.route>b.route?1:0);
  return {version:"CC-PSEO-plan/1", mode:"preview", routes:rows,
    productionSitemapRoutes:[], productionGuideIndexRoutes:[], productionWrites:[]};
}
module.exports={decide,compilePreview};
