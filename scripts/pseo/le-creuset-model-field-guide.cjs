'use strict';

const owner = 'vintage-le-creuset.html';
const section = 'cc-le-creuset-model-field-guide';
const languages = new Set(['fr', 'en']);
const rows = [
  {
    id: 'la-mama',
    name: 'La Mama',
    en: 'Compare the shallow oval dish with the deeper lidded cocotte. Look at the sculpted side handles and the rim profile together. A dish is not automatically a cocotte missing its lid.',
    fr: 'Comparez le plat ovale peu profond et la cocotte plus haute avec couvercle. Observez ensemble les anses sculptées et le profil du rebord. Un plat n’est pas forcément une cocotte à laquelle il manque le couvercle.',
    periodEvidence: {
      id: 'cc-la-mama-smithsonian',
      en: 'A separate six-quart La Mama cocotte, donated by Julia Child, is catalogued by the Smithsonian as circa 1976. Its recorded overall measurements are 22 × 33 × 26.5 cm. These are measurements of that complete museum object, not the mouth diameter, interior capacity of another vessel, or lid-fit dimensions. Compare the body profile and handle construction first; measure your rim and the underside seating profile separately. The museum’s approximate date cannot be transferred to the brown archive cocotte or the shallow oval dish.',
      fr: 'Une autre cocotte La Mama, de six quarts américains et donnée par Julia Child, est cataloguée par la Smithsonian Institution vers 1976. Ses dimensions hors tout sont de 22 × 33 × 26,5 cm. Elles concernent cet objet de musée complet, et non le diamètre d’ouverture, la capacité intérieure d’un autre récipient ou les dimensions d’emboîtement du couvercle. Comparez d’abord le profil du corps et la construction des anses ; mesurez séparément le rebord et la portée sous le couvercle. La date approximative du musée ne peut être transposée ni à la cocotte brune des archives ni au plat ovale peu profond.'
    },
    links: [
      ['https://americanhistory.si.edu/collections/object/nmah_1001137', 'Smithsonian, object 2001.0253.0709 (separate museum example)', 'Smithsonian, objet 2001.0253.0709 (exemplaire de musée distinct)'],
      ['../collection/vintage-le-creuset-la-mama-dish-by-enzo-mari-size-.html', 'Photos of the dish', 'Photos du plat'],
      ['#cc-la-mama-photo', 'La Mama cocotte archive photo', 'Photo d’archive de la cocotte La Mama'],
      ['../collection/vintage-le-creuset-la-mama-cocotte-by-enzo-mari-si.html', 'More photographs: sold La Mama cocotte (reference)', 'Autres photographies : cocotte La Mama vendue (référence)']
    ]
  }, {
    id: 'coquelle',
    name: 'Coquelle',
    en: 'Start with the angular, oblong body in the turquoise reference. Compare the body and lid separately. A number cast into a base is a mark to record, not a measured length or proof that the lid belongs to that body.',
    fr: 'Partez de la silhouette oblongue et anguleuse de l’exemplaire turquoise. Comparez séparément le corps et le couvercle. Un numéro moulé sous le fond est un marquage à relever, pas une longueur mesurée ni la preuve que le couvercle correspond.',
    periodEvidence: {
      id: 'cc-coquelle-1963-retail',
      en: 'A Village Wine Shop advertisement dated 14 March 1963 offered the Coquelle and Sauteuse with an interchangeable lid and fryer basket. Our sold pale-yellow reference shows two similarly outlined vessels side by side; the photographs reviewed do not establish that the shallow piece is the advertised Sauteuse, that the lid fits both, or that a basket belonged to this set. Measure and photograph each rim and the lid underside before selecting a replacement. The advertisement dates that retail offer, not the pictured objects.',
      fr: 'Une publicité du Village Wine Shop datée du 14 mars 1963 proposait la Coquelle et la Sauteuse avec un couvercle interchangeable et un panier à friture. Notre référence jaune pâle vendue montre deux récipients aux contours proches, côte à côte ; les photos examinées ne démontrent ni que le récipient bas est cette Sauteuse, ni que le couvercle s’adapte aux deux, ni que le panier appartenait à cet ensemble. Mesurez et photographiez séparément chaque rebord et le dessous du couvercle avant de choisir une pièce de remplacement. La publicité date cette offre commerciale, non les objets photographiés.'
    },
    links: [
      ['#cc-coquelle-photo', 'Turquoise Coquelle archive photo', 'Photo d’archive de la Coquelle turquoise'],
      ['../collection/rare-vintage-le-creuset-raymond-loewy-coquelle-n45.html', 'Compare the sold pale-yellow reference', 'Comparer la référence jaune pâle vendue'],
      ['https://digitize.gp.lib.mi.us/history/newspapers/grossePointeNews/year_ranges/1960s/1963/pdf/1963-03-14.pdf#page=17', 'Grosse Pointe News, 14 March 1963, p. 17 (retail advertisement)', 'Grosse Pointe News, 14 mars 1963, p. 17 (publicité commerciale)']
    ]
  }, {
    id: 'doufeu',
    name: 'Doufeu / Cousances',
    en: 'The water well is the hollow on top of a Doufeu lid. Check the underside separately for raised dots. A listing may mention Le Creuset because of its connection with Cousances. Read the lettering on the lid and body separately before recording a maker.',
    fr: 'La réserve d’eau est le creux sur le dessus du couvercle Doufeu. Cherchez les picots au revers. Une annonce peut mentionner Le Creuset en raison de ses liens avec Cousances. Relevez séparément les inscriptions sur la cuve et le couvercle avant d’attribuer la pièce.',
    links: [
      ['../shop/vintage-cousances.html#compare-doufeu-lids-and-marks', 'Compare documented Doufeu lids and marks', 'Comparer les couvercles et marquages Doufeu documentés'],
      ['european-enamelled-cast-iron-makers.html#cc-cousances-brand-context', 'Why Cousances and Le Creuset appear together', 'Pourquoi Cousances et Le Creuset sont associés']
    ]
  }, {
    id: 'futura',
    name: 'Futura',
    en: 'The pictured Futura has a ribbed body. Compare those ribs and the handle outline with the archive photo. Not every ribbed or brown cocotte is Futura, and the photo gives no production date for the piece.',
    fr: 'L’exemplaire Futura photographié a un corps nervuré. Comparez ces nervures et le profil des poignées avec la photo d’archive. Toute cocotte nervurée ou brune n’est pas une Futura, et cette photo ne date pas la pièce.',
    links: [['#cc-futura-photo', 'Futura archive photo', 'Photo d’archive de la Futura']]
  }
];

const copy = {
  en: {
    title: 'Compare four vintage cookware designs',
    intro: 'When a listing shows only one angle, ask for a side view, the lid from above and below, and a clear photo of the base. These documented examples show what each view can tell you.',
    note: 'Describe enamel as it appears in the photo, not as an official shade name. A replaceable knob, a matching colour or the same number on two parts cannot establish a date or guarantee fit.',
    date: 'Check the base, lid and markings in the dating guide',
    back: 'Compare La Mama, Coquelle, Doufeu and Futura on the vintage Le Creuset guide'
  },
  fr: {
    title: 'Comparer quatre modèles d’ustensiles vintage',
    intro: 'Si une annonce ne montre qu’un seul angle, demandez une vue de profil, le dessus et le dessous du couvercle, ainsi qu’une photo nette du fond. Ces exemples documentés montrent ce que chaque vue permet de vérifier.',
    note: 'Décrivez la couleur de l’émail telle qu’elle apparaît sur la photo, sans lui attribuer un nom officiel. Un bouton remplaçable, une couleur assortie ou le même numéro sur deux pièces ne suffisent ni à dater l’objet ni à garantir que les pièces s’emboîtent.',
    date: 'Examiner le fond, le couvercle et les marquages avec le guide de datation',
    back: 'Comparer La Mama, Coquelle, Doufeu et Futura dans le guide Le Creuset vintage'
  }
};
const escape = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

function renderModelGuide(locale) {
  if (!languages.has(locale)) throw new Error('Unsupported Le Creuset model field guide locale');
  const c = copy[locale];
  const cards = rows.map(r => `<article class="guide-preview-card" data-cc-model="${escape(r.id)}"${r.id === 'doufeu' ? ' id="doufeu-water-lid"' : ''}>
          <h3>${escape(r.name)}</h3>
          <p>${escape(r[locale])}</p>${r.periodEvidence ? `\n          <p id="${escape(r.periodEvidence.id)}">${escape(r.periodEvidence[locale])}</p>` : ''}
          <ul>${r.links.map(([href, en, fr]) => `<li><a href="${escape(href)}">${escape(locale === 'fr' ? fr : en)}</a></li>`).join('')}</ul>
        </article>`).join('\n        ');
  return `<section class="guide-section" id="${section}" aria-labelledby="${section}-title">
      <h2 id="${section}-title">${escape(c.title)}</h2>
      <p>${escape(c.intro)}</p>
      <div class="guide-preview-grid">
        ${cards}
      </div>
      <p class="guide-note">${escape(c.note)}</p>
      <p class="guide-inline-cta"><a href="le-creuset-dating-guide.html#dating-step-1">${escape(c.date)}</a></p>
    </section>`;
}
function renderDatingModelLink(locale) {
  if (!languages.has(locale)) throw new Error('Unsupported Le Creuset model field guide locale');
  return `<p class="guide-inline-cta"><a href="${owner}#${section}">${escape(copy[locale].back)}</a></p>`;
}

module.exports = { renderModelGuide, renderDatingModelLink };
