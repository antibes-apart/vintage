"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const OWNER = "archive-cocottes";
const sources = require("./cocotte-size-mark-evidence.json");

function selectSizeMarkEvidence(sourceDir, themes, comparisons, pins, linked) {
  const owner = themes.find(theme => theme.id === OWNER && theme.landing);
  const comparison = comparisons.get(OWNER);
  const {mark, references} = sources;
  if (comparison?.id !== mark.comparisonId ||
      !comparison.cards.some(card => card.views.some(view =>
        view.path === mark.asset && view.sha256 === mark.sha256))) return [];

  const examples = [];
  for (const ref of references) {
    const specimen = owner?.objects.find(record => record.slug === ref.specimen);
    const pin = pins[ref.specimen];
    if (!specimen || !pin || pin.gallery_owner || pin.record_sha256 !== ref.recordSha256 ||
        linked.has(ref.specimen) || specimen.shop_item) return [];
    const bytes = fs.readFileSync(path.join(sourceDir, ref.specimen, "info.json"));
    if (createHash("sha256").update(bytes).digest("hex") !== ref.recordSha256) return [];
    const finding = JSON.parse(bytes).archive_findings?.[ref.finding];
    if (finding?.en !== `Reference in the archive listing: ${ref.number} (not a measured dimension).` ||
        finding.fr !== `Référence indiquée dans la fiche d’archive : ${ref.number} (ce n’est pas une dimension mesurée).`) return [];
    examples.push(ref);
  }
  return examples;
}

const copy = {
  en: {
    title: "Does 29 identify a lid that will fit?",
    mark: "Photographed lid mark",
    photo: "See the 29 between two ridges on the underside of the photographed lid.",
    reference: "Listing reference",
    note: "These archive records list 29. Their public findings do not record a photographed 29 mark or a measured size. The lid photograph above is a separate example.",
    fit: "For a replacement lid, measure the pot across its seating ledge and the lid across the rim that sits on that ledge. Record both axes for an oval piece, and measure across the handles separately if you need to check shelf space.",
  },
  fr: {
    title: "Un numéro 29 permet-il de trouver un couvercle adapté ?",
    mark: "Marque photographiée sur un couvercle",
    photo: "Voir le 29 entre deux nervures sur le dessous du couvercle photographié.",
    reference: "Référence de la fiche",
    note: "Ces fiches d’archive indiquent 29. Leurs observations publiques ne relèvent ni marque 29 photographiée ni dimension mesurée. La photo du couvercle ci-dessus est un exemple distinct.",
    fit: "Pour remplacer un couvercle, mesurez la portée de la cocotte et le rebord du couvercle qui vient s’y poser. Pour une pièce ovale, relevez les deux axes. Pour vérifier l’encombrement, mesurez séparément la largeur totale, anses comprises.",
  },
};

function renderSizeMarkEvidence(owner, examples, locale, escape) {
  if (owner !== OWNER || !examples.length) return "";
  const t = copy[locale];
  return `
    <section id="cc-cocotte-size-mark" class="archive-section" aria-labelledby="cc-cocotte-size-mark-title">
      <h2 id="cc-cocotte-size-mark-title">${escape(t.title)}</h2>
      <dl>
        <dt><strong>${escape(t.mark)} · ${escape(sources.mark.number)}</strong></dt>
        <dd><a href="#${escape(sources.mark.comparisonId)}">${escape(t.photo)}</a></dd>
        <dt><strong>${escape(t.reference)}</strong></dt>
        <dd><p>${escape(t.note)}</p><ul>${examples.map(ref =>
          `<li><a href="${escape(ref.specimen)}.html">${escape(ref.label[locale])} · ${escape(ref.number)}</a></li>`).join("")}</ul></dd>
      </dl>
      <p>${escape(t.fit)}</p>
    </section>`;
}

module.exports = {selectSizeMarkEvidence, renderSizeMarkEvidence};
