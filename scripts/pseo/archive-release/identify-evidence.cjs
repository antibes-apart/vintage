"use strict";

// Offline adapter for *reviewed* Identify Agent visual observations. The public
// bundle carries only typed observations and pins to already-public media, never
// raw model output, capture paths, private lot ids, prompts, or catalogue scans.
// A bundle can be absent while the archive continues publishing ordinary records.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const BUNDLE_FILE = "identify-reviewed-evidence.json";
const SCHEMA = "CC-IDENTIFY-PUBLIC-EVIDENCE/1";
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const HASH = /^[a-f0-9]{64}$/;
const VERSION = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MARK = /^[\p{L}\p{N}][\p{L}\p{N} .&/’'×-]{0,39}$/u;
const LOCUS = {
  base: { en: "Underside of the base", fr: "Dessous du fond" },
  lid: { en: "Underside of the lid", fr: "Dessous du couvercle" },
  handle: { en: "Handle", fr: "Poignée" },
  body: { en: "Body", fr: "Corps de la pièce" }
};
const DETAIL = {
  "side-handles": { en: "The view shows side handles.", fr: "La vue montre des poignées latérales." },
  "pouring-spout": { en: "The view shows a pouring spout.", fr: "La vue montre un bec verseur." },
  "concentric-lid-ribs": { en: "The view shows concentric ribs on the lid.", fr: "La vue montre des nervures concentriques sur le couvercle." },
  "raised-base-ring": { en: "The view shows a raised ring on the underside.", fr: "La vue montre un anneau en relief sous la pièce." }
};
const hash = data => crypto.createHash("sha256").update(data).digest("hex");
const owns = (object, key) => Object.hasOwn(object, key);
const match = (rx, v) => typeof v === "string" && rx.test(v);
const fail = reason => { throw Error("Identify evidence: " + reason); };
function keys(o, names) {
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).length !== names.length ||
      names.some(k => !owns(o, k))) fail("unknown or missing field");
}

// This key is safe to use in the private analysis-cache index. On a hit, reuse
// candidate extraction only; a cache hit never implies approved publication.
function visualCacheKey(photoSha256, extractionVersion) {
  if (!match(HASH, photoSha256) || !match(VERSION, extractionVersion)) fail("invalid cache inputs");
  return hash(JSON.stringify([SCHEMA, extractionVersion, photoSha256]));
}
function enrichArchive({ sourceDir, outRoot, records, pinObjects }) {
  const bundlePath = path.join(sourceDir, BUNDLE_FILE);
  if (!fs.existsSync(bundlePath)) return { records, applied: 0, matched: 0 };
  const b = JSON.parse(fs.readFileSync(bundlePath, "utf8"));
  keys(b, ["schema", "claims"]);
  if (b.schema !== SCHEMA || !Array.isArray(b.claims) || b.claims.length > 20000) fail("invalid bundle");
  const bySlug = new Map(records.map(r => [r.slug, r]));
  const views = new Map();
  const recordVersions = new Map();
  const added = new Map();
  const seen = new Set();
  const claims = [];
  for (const c of b.claims) {
    keys(c, ["id", "specimen", "basis", "scope", "review", "extractionVersion", "cacheKey", "photo", "photoSha256", "recordSha256", "kind", "value", "location"]);
    if (!match(ID, c.id) || !match(ID, c.specimen) || seen.has(c.id)) fail("invalid or duplicate claim id");
    seen.add(c.id);
    // catalogue numbers, name/model attribution, production years, dimensions,
    // condition/safety, and compatibility are not visual observation types.
    if (c.basis !== "identify-agent-visual" || c.scope !== "same-specimen-visible-only" ||
        c.review !== "editor-approved-for-publication") fail("claim is not approved specimen evidence");
    if (c.cacheKey !== visualCacheKey(c.photoSha256, c.extractionVersion) || !match(HASH,c.recordSha256)) fail("stale claim key");
    const record = bySlug.get(c.specimen), pinned = pinObjects[c.specimen];
    if (!record || record.shop_item || !pinned || c.recordSha256 !== pinned.record_sha256) fail("specimen not pinned to this revision");
    if (!recordVersions.has(c.specimen)) {
      recordVersions.set(c.specimen, hash(fs.readFileSync(path.join(sourceDir, c.specimen, "info.json"))));
    }
    if (recordVersions.get(c.specimen) !== c.recordSha256) fail("public record bytes differ from reviewed hash");
    if (typeof c.photo !== "string" || !record.photos.some(p => p.key === c.photo) ||
        !c.photo.startsWith("img/archive-specimens/" + c.specimen + "/") ||
        !pinned.assets.some(a => a.path === "/" + c.photo && a.sha256 === c.photoSha256)) fail("photo does not match specimen and public pin");
    if (!views.has(c.photo)) {
      // Prevent a manipulated or stale disk file from authorizing evidence reuse.
      views.set(c.photo, hash(fs.readFileSync(path.join(outRoot, c.photo))));
    }
    if (views.get(c.photo) !== c.photoSha256) fail("public photo bytes differ from reviewed hash");

    if (c.kind === "literal-marking") {
      if (!match(MARK, c.value) || c.value.replace(/[^0-9]/g, "").length > 7 || !owns(LOCUS,c.location)) fail("invalid literal marking");
    } else if (c.kind === "visible-detail") {
      if (!owns(DETAIL,c.value) || c.location !== null) fail("invalid visible detail");
    } else fail("unsupported claim type");
    claims.push(c);
  }

  let applied = 0;
  // Ordering cannot depend on the private export order.
  for (const c of claims.sort((a,b) => a.id.localeCompare(b.id,"en"))) {
    if (!added.has(c.specimen)) added.set(c.specimen, structuredClone(bySlug.get(c.specimen)));
    const o = added.get(c.specimen);
    if (c.kind === "literal-marking") {
      const where = LOCUS[c.location];
      if (o.markings.some(m => m.text === c.value && m.where.en === where.en && m.where.fr === where.fr)) continue;
      if (o.markings.length >= 20) fail("markings exceed public schema capacity");
      o.markings.push({text: c.value, where});
    } else {
      const t = DETAIL[c.value];
      if (o.archive_findings.some(f => f.en === t.en && f.fr === t.fr)) continue;
      if (o.archive_findings.length >= 10) fail("findings exceed public schema capacity");
      o.archive_findings.push(t);
    }
    applied++;
  }
  return { records: records.map(o => added.get(o.slug) ?? o), applied, matched: b.claims.length };
}

module.exports = { BUNDLE_FILE, SCHEMA, enrichArchive, visualCacheKey };
