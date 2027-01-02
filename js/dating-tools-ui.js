/* All comparison and navigation state stays on this page. */
(function () {
  'use strict';
  const root = document.querySelector('[data-dating-tool]');
  if (!root) return;
  const data = JSON.parse(document.getElementById('dating-data').textContent);
  const brand = root.dataset.brand;
  const lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';
  const t = (en, fr) => lang === 'fr' ? fr : en;
  const questions = new Map(data.questions.map(q => [q.id, q]));
  const photos = new Map(data.photos.map(p => [p.id, p]));
  const answers = {};
  const history = [];
  let counted = false;

  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  function button(label, action) {
    const b = el('button', label, 'dt-button');
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }

  function period(p) {
    if (p.from == null) return t('Before ', 'Avant ') + (p.to + 1);
    if (p.to == null) return t('From about ', 'À partir de ') + p.from + t('', ' environ');
    if (p.from === p.to) return String(p.from);
    return '≈ ' + p.from + '–' + p.to;
  }

  function links(parent, refs) {
    if (!refs?.length) return;
    parent.append(el('h4', t('Historical references', 'Références historiques')));
    const ul = el('ul');
    for (const ref of refs) {
      const li = el('li');
      const a = el('a', ref.title);
      a.href = ref.url;
      a.rel = 'noopener noreferrer';
      li.append(a);
      if (ref.locator) li.append(document.createTextNode(' · ' + ref.locator));
      ul.append(li);
    }
    parent.append(ul);
  }

  function label(key, value) {
    return questions.get(key)?.options.find(opt => opt.id === value)?.label[lang];
  }

  // Sticky navigation wraps to different heights by language, width and zoom.
  const menu = document.querySelector('body > nav');
  if (menu) {
    const update = () => document.documentElement.style.scrollPaddingTop = menu.offsetHeight + 12 + 'px';
    update();
    if (window.ResizeObserver) new ResizeObserver(update).observe(menu);
  }

  function focusStep(heading) {
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    root.scrollIntoView({block: 'start'});
  }

  // Editing an earlier answer invalidates all later dependent answers.
  function reviewAnswers() {
    if (!history.length) return;
    const details = el('details', null, 'dt-review');
    details.append(el('summary', t('Review your answers', 'Revoir vos réponses')));
    const list = el('ol');
    history.forEach((key, index) => {
      const row = el('li');
      const question = questions.get(key);
      row.append(el('span', question.label[lang] + ' · ' + (label(key, answers[key]) || '')));
      row.append(button(t('Edit', 'Modifier'), () => {
        const previous = answers[key];
        for (const later of history.slice(index)) delete answers[later];
        history.splice(index);
        render(previous);
      }));
      list.append(row);
    });
    details.append(list);
    root.append(details);
  }

  // Large model lists remain a native, keyboard-accessible radio group.
  function addModelFilter(form, fieldset, submit) {
    const wrap = el('div', null, 'dt-model-filter');
    const caption = el('label', t('Search model names', 'Rechercher un nom de modèle'));
    const input = el('input');
    input.type = 'search';
    input.id = 'dt-model-search';
    caption.htmlFor = input.id;
    input.autocomplete = 'off';
    const status = el('p');
    status.setAttribute('role', 'status');
    const norm = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    input.addEventListener('input', () => {
      const terms = norm(input.value).split(/\s+/).filter(Boolean);
      let visible = 0;
      for (const row of fieldset.querySelectorAll('.dt-option')) {
        const radio = row.querySelector('input');
        const text = norm(row.textContent);
        const show = ['unknown', 'other'].includes(radio.value) || terms.every(term => text.includes(term));
        row.hidden = !show;
        if (show) visible++;
        else if (radio.checked) radio.checked = false;
      }
      submit.disabled = !fieldset.querySelector('input[type="radio"]:checked');
      status.textContent = t('Options shown: ', 'Options affichées : ') + visible;
    });
    wrap.append(caption, input, status);
    form.append(wrap);
  }

  function nav() {
    const row = el('div', null, 'dt-actions');
    if (history.length) row.append(button(t('Back', 'Retour'), () => {
      const key = history.pop();
      const previous = answers[key];
      delete answers[key];
      render(previous);
    }));
    row.append(button(t('Start again', 'Recommencer'), () => {
      for (const key of history) delete answers[key];
      history.length = 0;
      counted = false;
      render();
    }));
    root.append(row);
    reviewAnswers();
  }

  function photoFor(question, opt) {
    const editorial = question.id === 'model'
      ? [...photos.values()].find(p => p.modelIds?.includes(opt.id)) : null;
    const classic = question.id === 'model' && opt.id === 'classic' && answers.category === 'cocottes'
      ? (brand === 'Le Creuset' && answers.shape === 'round' ? photos.get('lc-hero')
        : brand === 'Cousances' && answers.shape === 'oval' ? photos.get('cousances-hero') : null) : null;
    return photos.get(opt.photoId) || editorial || classic;
  }

  function option(question, opt, previous) {
    const row = el('label', null, 'dt-option');
    const input = el('input');
    input.type = 'radio';
    input.name = question.id;
    input.value = opt.id;
    input.checked = previous === opt.id;
    const title = el('span', opt.label[lang]);
    title.id = 'dt-option-' + opt.id;
    input.setAttribute('aria-labelledby', title.id);
    row.append(input, title);
    const photo = photoFor(question, opt);
    if (photo) {
      const img = el('img');
      img.src = photo.src;
      img.alt = photo.label[lang];
      img.loading = 'lazy';
      const caption = el('small', t('Example only. ', 'Exemple uniquement. ') + (photo.caption?.[lang] || photo.label[lang]));
      caption.id = 'dt-caption-' + opt.id;
      input.setAttribute('aria-describedby', caption.id);
      row.append(img, caption);
    }
    return row;
  }

  function render(previous, initial = false) {
    root.replaceChildren();
    const question = DatingEngine.next(data, brand, answers);
    if (!question) return showResult();

    if (question.id === 'model' && question.options.some(opt => !['unknown','other'].includes(opt.id) && !photoFor(question, opt))) {
      root.append(el('p', t('Some designs have no verified photograph here. Use the description or select “Not sure”.',
        'Certains modèles n’ont pas de photo vérifiée ici. Utilisez la description ou choisissez « Je ne sais pas ».')));
    }
    const form = el('form');
    const fieldset = el('fieldset');
    const legend = el('legend', question.label[lang]);
    fieldset.append(legend);
    for (const opt of question.options) fieldset.append(option(question, opt, previous));

    const submit = el('button', t('Continue', 'Continuer'), 'dt-button');
    submit.type = 'submit';
    submit.disabled = !fieldset.querySelector('input:checked');
    fieldset.addEventListener('change', () => { submit.disabled = false; });
    if (question.id === 'model' && question.options.length > 8) addModelFilter(form, fieldset, submit);
    form.append(fieldset, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const choice = new FormData(form).get(question.id);
      if (!question.options.some(opt => opt.id === choice)) return;
      history.push(question.id);
      answers[question.id] = choice;
      render();
    });
    root.append(form);
    nav();
    if (!initial) focusStep(legend);
  }

  function showVariants(signatures) {
    const matches = new Set();
    for (const {features} of signatures) {
      const traits = Object.entries(features)
        .filter(([key, values]) => answers[key] && answers[key] !== 'unknown' && [values].flat().includes(answers[key]))
        .map(([key]) => label(key, answers[key])).filter(Boolean);
      if (traits.length) matches.add(traits.join(' · '));
    }
    if (!matches.size) return;
    const details = el('details');
    const list = el('ul');
    for (const text of matches) list.append(el('li', text));
    details.append(el('summary', t('Compatible construction details', 'Détails de fabrication compatibles')),
      el('p', t('Several variants can share these features.', 'Plusieurs variantes peuvent présenter ces détails.')), list);
    root.append(details);
  }

  function showColour(family, estimate) {
    const colours = data.colours.filter(c => c.familyIds.includes(family.id) && c.label?.[lang] && c.note?.[lang]);
    if (!colours.length) return;
    const prompt = el('label', t('Original colour name (optional)', 'Nom du coloris d’origine (facultatif)'));
    const select = el('select');
    const none = el('option', t('Not sure / no refinement', 'Je ne sais pas / sans précision'));
    none.value = '';
    select.append(none);
    for (const c of colours) {
      const opt = el('option', c.label[lang]);
      opt.value = c.id;
      select.append(opt);
    }
    const detail = el('div');
    detail.setAttribute('aria-live', 'polite');
    select.addEventListener('change', () => {
      detail.replaceChildren();
      const colour = colours.find(c => c.id === select.value);
      if (!colour) return;
      detail.append(el('p', colour.note[lang]));
      const refined = DatingEngine.colourRefinement(data, brand, family.id, estimate, colour.id);
      if (!refined) {
        detail.append(el('p', t('This colour does not support a narrower estimate. Check the colour name and the construction.',
          'Ce coloris ne permet pas de préciser la période. Revérifiez son nom et la construction.')));
        return;
      }
      detail.append(el('p', t('Possible period if the named finish is confirmed', 'Période possible si le coloris est confirmé') +
        ' · ' + period(refined.period)));
      links(detail, [refined.source]);
    });
    prompt.append(select);
    root.append(prompt, detail);
  }

  function showResult() {
    const result = DatingEngine.result(data, brand, answers);
    const h = el('h2', t('Your estimated result', 'Votre estimation'));
    root.append(h);
    const conflict = result.limitations.some(key => ['component-conflict', 'brand-conflict'].includes(key));
    if (conflict) {
      root.append(el('p', t('The observations disagree. Check whether the body, lid and maker’s mark belong together.',
        'Les indices se contredisent. Vérifiez si le corps, le couvercle et la marque vont ensemble.')));
    } else if (!result.families.length) {
      root.append(el('p', t('This shape or model is outside the families covered by this guide.',
        'Cette forme ou ce modèle ne figure pas parmi les familles étudiées dans ce guide.')));
    } else {
      const list = el('ul');
      const choices = result.families.length <= 12 ? result.families : [];
      for (const family of choices) {
        const shape = label('shape', family.shape);
        list.append(el('li', [family.label[lang], shape].filter(Boolean).join(' · ')));
      }
      if (choices.length) root.append(list);
      if (result.limitations.includes('identity-uncertain')) {
        root.append(el('p', t('Check the shape and model before choosing a production period.',
          'Vérifiez la forme et le modèle avant de retenir une période de fabrication.')));
      } else if (result.limitations.includes('no-supported-interval')) {
        root.append(el('p', t('We have no supported manufacturing interval for this design.',
          'Nous ne disposons pas de période de fabrication étayée pour ce modèle.')));
      } else if (!result.estimates.length) {
        root.append(el('p', t('These observations are insufficient to date this piece.',
          'Ces observations ne suffisent pas pour dater cette pièce.')));
      }
    }
    if (result.families.length && !conflict) {
      if (answers.lid && answers.lid !== 'missing') root.append(el('p', t('We assume the parts are original unless the observations strongly disagree.',
        'Nous supposons que les éléments sont d’origine, sauf contradiction majeure entre les indices.')));
      const profile = data.brands.find(b => b.id === brand);
      if (profile?.markNote && ['unknown', 'ac', 'cousances'].includes(answers.mark)) {
        root.append(el('p', profile.markNote[lang]));
      }
      if (profile?.lidNote && answers.lidMark === 'par') root.append(el('p', profile.lidNote[lang]));
    }
    for (const estimate of result.estimates) {
      const box = el('section', null, 'dt-result');
      box.append(el('h3', period(estimate.period)), el('p', estimate.explanation[lang]),
        el('p', estimate.kind === 'conditional-alternative'
          ? t('Conditional comparison, not a confirmed manufacturing date.', 'Comparaison conditionnelle, et non date de fabrication confirmée.')
          : t('This period is an estimate. The dates can overlap.', 'La période est approximative. Les dates peuvent se chevaucher.')));
      const evidence = Object.keys(estimate.requires).map(key => label(key, answers[key])).filter(Boolean);
      if (evidence.length) {
        box.append(el('h4', t('Supporting observations', 'Indices retenus')));
        const list = el('ul');
        for (const observation of evidence) list.append(el('li', observation));
        box.append(list);
      }
      links(box, estimate.sources);
      root.append(box);
    }
    showVariants(result.signatures);
    const contextTitles = {
      reissue: t('Reissue', 'Réédition'),
      design: t('Design', 'Création'),
      retail: t('Early retail examples', 'Premières offres commerciales'),
      'museum-catalogue': t('Museum catalogue', 'Catalogue du musée')
    };
    for (const context of result.contexts) {
      const box = el('section', null, 'dt-result');
      const title = contextTitles[context.eventType] || t('Introduction or catalogue', 'Lancement ou catalogue');
      box.append(el('h3', title + ' · ' + period(context.period)),
        el('p', t('This is a historical reference. It does not date your piece.',
          'Ce repère historique ne date pas votre exemplaire.')));
      links(box, context.sources);
      root.append(box);
    }
    const vesselEstimate = result.estimates.some(r => r.scope === 'vessel');
    if (vesselEstimate && result.estimates.length === 1 && result.families.length === 1) showColour(result.families[0], result.estimates[0]);
    if (!counted && vesselEstimate && !conflict &&
        root.dataset.counterEndpoint === '/api/dating-counts' && navigator.globalPrivacyControl !== true) {
      counted = true;
      fetch('/api/dating-counts', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({brand}),
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true
      }).catch(() => {});
    }
    nav();
    focusStep(h);
  }

  render(undefined, true);
  const fallback = document.querySelector('[data-dating-fallback]');
  if (fallback) fallback.hidden = true;
})();
