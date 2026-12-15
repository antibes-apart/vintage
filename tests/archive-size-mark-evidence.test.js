"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const root = path.join(__dirname, "..");
const sourceDir = path.join(root, "archive");
const evidence = require("../scripts/pseo/archive-release/cocotte-size-mark-evidence.json");
const {selectSizeMarkEvidence} = require("../scripts/pseo/archive-release/cocotte-size-mark-evidence.cjs");

test("the bilingual cocotte owner distinguishes a pictured mark, listing references and fit measurements", () => {
  for (const locale of ["en", "fr"]) {
    const route = `${locale}/archive/reference-archive-cocottes.html`;
    const html = fs.readFileSync(path.join(root, route), "utf8");
    const [section] = html.match(/<section id="cc-cocotte-size-mark"[\s\S]*?<\/section>/);
    assert.ok(section.includes(`href="#${evidence.mark.comparisonId}"`));
    assert.ok(html.includes(`id="${evidence.mark.comparisonId}"`));
    assert.ok(html.includes(evidence.mark.asset));
    for (const ref of evidence.references) {
      assert.ok(section.includes(`href="${ref.specimen}.html"`));
      assert.ok(fs.existsSync(path.join(root, locale, "archive", ref.specimen + ".html")));
    }
    assert.doesNotMatch(section, /\b29\s*cm|<img|collection\//);
    assert.ok(html.includes(`rel="canonical" href="https://cookandcollect.eu/${route}"`));
    assert.ok(html.includes(`hreflang="${locale === "en" ? "fr" : "en"}"`));
  }
});

test("current record pins, public ownership and the reviewed comparison asset are required", () => {
  const pins = require("../archive/public-photo-release.json").objects;
  const owner = "archive-cocottes";
  const block = require("../archive/comparisons.json").groups.find(group => group.owner === owner);
  const comparisons = new Map([[owner, block]]);
  const records = evidence.references.map(ref => ({slug: ref.specimen}));
  const themes = [{id: owner, landing: {}, objects: records}];
  const slug = records[0].slug;
  const select = (owners = themes, blocks = comparisons, rights = pins, linked = new Set()) =>
    selectSizeMarkEvidence(sourceDir, owners, blocks, rights, linked);
  assert.equal(select().length, 2);
  assert.deepEqual(select([{...themes[0], objects: records.slice(1)}]), []);
  assert.deepEqual(select(themes, new Map([[owner, {...block, cards: block.cards.slice(0, 2)}]])), []);
  assert.deepEqual(select(themes, comparisons, {...pins, [slug]: {...pins[slug], record_sha256: "0".repeat(64)}}), []);
  assert.deepEqual(select(themes, comparisons, pins, new Set([slug])), []);
});
