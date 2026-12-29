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
      ['european-enamelled-cast-iron-makers.html#cc-cousances-brand-context', 'Why Cousances and Le Creuset appear together', 'Pourquoi Cousances et Le Creuset sont associés'],
      ['le-creuset-dating-guide.html#dating-doufeu-period-evidence', 'Why the water well alone cannot date a Doufeu: original documents from 1933 to 1992', 'Pourquoi la seule réserve d’eau ne date pas une Doufeu : documents originaux de 1933 à 1992']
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

const doufeuPeriodEvidence = {
  en: {
    heading: 'Doufeu: original retail and technical evidence, 1933–1992',
    rows: [
      ['https://gallica.bnf.fr/ark:/12148/bd6t513963327/f4.item', 'L’Union républicaine, 19 May 1933 (scan 4)', 'A Mâcon retailer’s advertisement illustrates a raised lid reservoir and paired side grips, with DOUFEU lettering in the illustration. It does not show the exterior bottom or identify the manufacturer.'],
      ['https://gallica.bnf.fr/ark:/12148/bpt6k70546960/f19.item', 'Au Bon Marché, 1933, printed p. 17 (scan 19)', 'The catalogue offers named Doufeu cocottes in oxidised or enamelled cast iron. This is contemporary retail evidence by 1933, not proof of the first launch or of the first manufacturer.'],
      ['https://gallica.bnf.fr/ark:/12148/bpt6k7407288k/f12.item', 'Système D, October 1934, p. 202 (scan 12)', 'The labelled cross-section shows the water reservoir and condensation points. Label F denotes an internal bottom depression, not exterior underside ribs.'],
      ['https://gallica.bnf.fr/ark:/12148/bd6t5959297w/f32.item', 'Strassburger neueste Nachrichten, 22 December 1934 (scan 32)', 'Retail text expressly offers round and oval Doufeu pots; the illustration alone does not establish both shapes.'],
      ['https://www.industriemuseum.be/nl/collectie-item/reclame-voor-kookpotten-van-het-merk-le-creuset', 'Industriemuseum, advertisement RE00001, 1959', 'Separate panels show a Dou Feu and a Fond Régulateur underside. The regulator illustration is not established as the exact underside of the pictured Dou Feu.'],
      ['https://resolver.kb.nl/resolve?urn=ABCDDD:010822351:mpeg21:p041', 'Trouw, 19 September 1992 (page scan 41)', 'A contemporary photograph shows a deep round-looking Cousances Doufeu with ice in its central reservoir and side grips; the text describes round and oval offerings. The exterior underside is not visible.']
    ],
    limits: 'A central reservoir and side grips appear in both early and later sources, so these features alone cannot date your piece. Record the lid top, lid underside, body underside and literal marks separately. None of these documents establishes a manufacturing interval for an individual object or an exterior-base variant.'
  },
  fr: {
    heading: 'Doufeu : documents commerciaux et techniques originaux, 1933–1992',
    rows: [
      ['https://gallica.bnf.fr/ark:/12148/bd6t513963327/f4.item', 'L’Union républicaine, 19 mai 1933 (vue 4)', 'La publicité d’un détaillant de Mâcon illustre un couvercle à réserve surélevée et des anses latérales, avec le mot DOUFEU dans le dessin. Elle ne montre ni le fond extérieur ni l’identité du fabricant.'],
      ['https://gallica.bnf.fr/ark:/12148/bpt6k70546960/f19.item', 'Au Bon Marché, 1933, p. 17 imprimée (vue 19)', 'Le catalogue propose des cocottes nommées Doufeu en fonte oxydée ou émaillée. Il atteste une offre commerciale dès 1933, sans prouver la date du lancement ni l’identité du premier fabricant.'],
      ['https://gallica.bnf.fr/ark:/12148/bpt6k7407288k/f12.item', 'Système D, octobre 1934, p. 202 (vue 12)', 'La coupe légendée montre la réserve d’eau et les points de condensation. Le repère F désigne une dépression du fond intérieur, et non des nervures sous le fond extérieur.'],
      ['https://gallica.bnf.fr/ark:/12148/bd6t5959297w/f32.item', 'Strassburger neueste Nachrichten, 22 décembre 1934 (vue 32)', 'Le texte commercial propose explicitement des cocottes Doufeu rondes et ovales ; le dessin seul ne permet pas de reconnaître les deux formes.'],
      ['https://www.industriemuseum.be/nl/collectie-item/reclame-voor-kookpotten-van-het-merk-le-creuset', 'Industriemuseum, publicité RE00001, 1959', 'Deux panneaux distincts montrent un Dou Feu et un dessous Fond Régulateur. Rien ne démontre que ce fond régulateur est exactement celui du Dou Feu illustré.'],
      ['https://resolver.kb.nl/resolve?urn=ABCDDD:010822351:mpeg21:p041', 'Trouw, 19 septembre 1992 (vue 41)', 'Une photographie d’époque montre une Doufeu Cousances profonde, d’apparence ronde, avec des glaçons dans sa réserve centrale et des anses latérales ; le texte décrit des modèles ronds et ovales. Le dessous extérieur n’est pas visible.']
    ],
    limits: 'La réserve centrale et les anses latérales figurent dans les documents anciens comme plus récents : ces seuls traits ne permettent donc pas de dater votre pièce. Relevez séparément le dessus et le dessous du couvercle, le fond de la cuve et les inscriptions littérales. Aucun de ces documents ne fixe un intervalle de fabrication pour un objet individuel ou une variante de fond extérieur.'
  }
};

function renderDoufeuPeriodEvidence(locale) {
  if (!languages.has(locale)) throw new Error('Unsupported Doufeu evidence locale');
  const x = doufeuPeriodEvidence[locale];
  return `<dt id="dating-doufeu-period-evidence">${escape(x.heading)}</dt><dd><ul>${x.rows.map(([href,label,detail]) => `<li><a href="${escape(href)}">${escape(label)}</a> — ${escape(detail)}</li>`).join('')}</ul><p>${escape(x.limits)}</p></dd>`;
}

module.exports = { renderModelGuide, renderDatingModelLink, renderDoufeuPeriodEvidence };
